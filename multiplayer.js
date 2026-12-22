(() => {
  const key = activeSaveSlot === 1 ? "mon-game-room-session" : `mon-game-room-session-slot-${activeSaveSlot}`;
  const message = $("online-message");
  const create = $("online-create");
  const join = $("online-join");
  const leave = $("online-leave");
  const sync = $("online-sync");
  const endSync = $("online-end-sync");
  const codeInput = $("online-code");
  const dialog = $("online-consent");
  let session = null;
  let friend = null;
  let room = null;
  let busy = false;
  let verified = false;
  let consent = null;
  let lastBlock = "";
  let lastRivalRound = null;
  let lastRivalState = null;

  function validJourney(journey) {
    return journey && /^[A-F0-9]{12}$/.test(journey.code) && /^[a-f0-9]{48}$/.test(journey.token) &&
      /^[a-z0-9-]{8,80}$/.test(journey.id) && ["inviting", "accepting", "active"].includes(journey.phase) &&
      (journey.wonEvent === null || (Number.isSafeInteger(journey.wonEvent) && journey.wonEvent >= 0));
  }

  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (saved && /^[A-F0-9]{12}$/.test(saved.code) && /^[a-f0-9]{48}$/.test(saved.token)) session = saved;
  } catch (error) {
    console.error("Could not restore the multiplayer session.", error);
    message.textContent = "Could not restore the room session; browser session storage is unavailable or invalid.";
  }
  const savedJourney = progress.campaign.sharedJourney;
  if (validJourney(savedJourney)) session = { code: savedJourney.code, token: savedJourney.token };

  function ownState() {
    const world = progress.campaign.world;
    if (!world?.avatar) return null;
    return { ...fernlightWorld.networkPosition(world),
      avatar: world.avatar, visible: !$("world-screen").hidden ||
        (worldMenuOpen && gameMode === "adventure" && !state.active && world.phase === "explore") };
  }

  function adventureState() {
    const campaign = progress.campaign;
    const journey = campaign.sharedJourney;
    return { milestone: campaign.nextEventIndex,
      ready: Boolean(campaign.starterCreatureId && campaign.nextEventIndex < campaignEvents.length),
      battling: state.active,
      pending: validJourney(journey) && journey.phase === "active" ? journey.wonEvent : null,
      party: window.rivalPartySnapshot?.() ?? [] };
  }

  function storyBlockReason() {
    const journey = progress.campaign.sharedJourney;
    if (!journey) return room?.shared
      ? "This room has a shared journey missing from your save. Leave the room before continuing." : "";
    if (!validJourney(journey)) return "The shared journey in your save is invalid; your story is paused.";
    if (journey.phase !== "active") return "Waiting for the shared journey invitation to be resolved.";
    if (!verified || room?.shared?.id !== journey.id) {
      return "Shared journey disconnected or ended. Reconnect, or end it to continue alone.";
    }
    if (journey.wonEvent !== null) return "You won this challenge. Waiting for your friend to win too.";
    if (room.shared.milestone !== progress.campaign.nextEventIndex || room.shared.youWon) {
      return "Shared journey progress does not match your save. Your story is paused.";
    }
    return "";
  }

  function rivalBattleBlockReason() {
    return room?.rival?.phase === "active"
      ? "Finish or forfeit the rival duel before starting another battle." : "";
  }

  function friendInLineOfSight() {
    if (!friend || !fernlightWorld.hasLineOfSight) return false;
    const own = fernlightWorld.localPosition(ownState());
    const visitor = fernlightWorld.localPosition(friend);
    if (!own?.visible || !visitor?.visible || own.scene !== visitor.scene || own.place !== visitor.place) return false;
    const town = own.scene === "town" || (own.scene === "region" && typeof regionAreas !== "undefined" &&
      regionAreas.some((area) => area.id === own.place && area.kind === "town"));
    return fernlightWorld.hasLineOfSight(own.scene, own.x, own.y, visitor.x, visitor.y, town);
  }

  function refreshBlock() {
    const current = storyBlockReason();
    if (current !== lastBlock) {
      lastBlock = current;
      renderSelection();
    }
  }

  function draw() {
    const map = $("world-map");
    map.querySelector(".friend-avatar")?.remove();
    const own = ownState();
    const visitor = fernlightWorld.localPosition(friend);
    const local = fernlightWorld.localPosition(own);
    const visible = visitor?.visible && local?.visible &&
      visitor.scene === local.scene && visitor.place === local.place;
    if (map.dataset.renderer === "3d") {
      fernlight3d.setVisitor(visible ? visitor : null, worldView(), regionAreas);
      return;
    }
    if (!visible) return;
    const avatar = document.createElement("div");
    avatar.className = "world-avatar friend-avatar";
    avatar.dataset.worldX = visitor.x;
    avatar.dataset.worldY = visitor.y;
    const projection = typeof renderedWorldCamera === "undefined" ? undefined : renderedWorldCamera?.projection;
    const position = fernlightWorld.avatarPosition(visitor.x, visitor.y,
      fernlightWorld.cameraFor(worldView(), regionAreas, projection));
    avatar.style.left = `${position.left}%`;
    avatar.style.top = `${position.top}%`;
    avatar.style.zIndex = (projection === "overhead"
      ? visitor.y > local.y : visitor.x + visitor.y > local.x + local.y) ? "3" : "1";
    avatar.setAttribute("role", "img");
    avatar.setAttribute("aria-label", "Your friend");
    avatar.innerHTML = fernlightWorld.overworldAvatarSvg(own.avatar);
    map.append(avatar);
  }

  function controls() {
    const journey = progress.campaign.sharedJourney;
    $("connection-status").textContent = session ? "Creature RPG · Private room" : "Creature RPG · Local play";
    create.disabled = busy || Boolean(session) || Boolean(journey);
    join.disabled = busy || Boolean(session) || Boolean(journey);
    codeInput.disabled = busy && !session;
    codeInput.readOnly = Boolean(session);
    leave.hidden = !session;
    leave.disabled = busy;
    sync.hidden = !session || Boolean(journey) || Boolean(room?.shared);
    sync.disabled = busy || !friend;
    endSync.hidden = !journey && !room?.shared;
    endSync.disabled = busy;
    $("online-consent-accept").disabled = busy;
    $("online-consent-decline").disabled = busy;
    const rival = room?.rival;
    $("online-rival-challenge").hidden = !session || !room?.shared || Boolean(rival) ||
      progress.campaign.sharedJourney?.phase !== "active";
    $("online-rival-challenge").disabled = busy || !friendInLineOfSight() || state.active;
    $("online-rival-accept").hidden = !rival || rival.phase !== "inviting" || rival.fromSelf;
    $("online-rival-accept").disabled = busy || state.active;
    $("online-rival-decline").hidden = !rival || rival.phase !== "inviting" || rival.fromSelf;
    $("online-rival-decline").disabled = busy;
    $("online-rival-end").hidden = !rival || rival.phase !== "complete";
    $("online-rival-end").disabled = busy;
  }

  async function request(action, body) {
    if (!["http:", "https:"].includes(location.protocol)) {
      throw new Error("Open the game through the multiplayer server, not as a file.");
    }
    const response = await fetch(`/api/room/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000)
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.error || `Server error (${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function payload(journeyId = progress.campaign.sharedJourney?.id) {
    return { ...session, state: ownState(), adventure: adventureState(), journeyId };
  }

  function closeConsent() {
    consent = null;
    if (dialog.open) dialog.close();
  }

  function showConsent(kind, invite = null) {
    if (dialog.open || state.active) return;
    consent = { kind, invite };
    $("online-consent-title").textContent = kind === "invite" ? "Invite your friend?" : "Your friend wants to sync journeys";
    $("online-consent-description").textContent = "Both players must be at the same story milestone. You will each keep your own team and must each win the current challenge before the story advances.";
    dialog.showModal();
  }

  function handleRoom(result) {
    room = result;
    verified = true;
    friend = result.friend;
    const journey = progress.campaign.sharedJourney;
    if (journey && !validJourney(journey)) {
      message.textContent = "The shared journey in your save is invalid. Your progress has not been changed.";
    } else if (journey && result.shared?.id === journey.id) {
      if (journey.phase !== "active") {
        const previous = journey.phase;
        journey.phase = "active";
        if (!saveProgress()) {
          journey.phase = previous;
          verified = false;
          message.textContent = "Could not save your shared journey. Restore browser storage to continue.";
          draw();
          refreshBlock();
          controls();
          return;
        }
      }
      if (result.shared.milestone === progress.campaign.nextEventIndex + 1 &&
          journey.wonEvent === progress.campaign.nextEventIndex && !state.active) {
        if (!settleSharedJourney()) {
          verified = false;
          draw();
          refreshBlock();
          controls();
          return;
        }
      }
      message.textContent = storyBlockReason() || (result.shared.friendWon
        ? "Your friend won this story challenge first—your rival is ahead! Win yours too, then advance together against the Gloam Accord."
        : "Shared journey active: you’re friendly rivals. Challenge each other optionally, and work together against the Gloam Accord.");
    } else if (journey && ["declined", "cancelled", "expired"].includes(result.outcome)) {
      if (settleSharedJourney(true)) message.textContent = "The invitation ended. Your adventure remains separate.";
    } else if (journey) {
      message.textContent = result.outcome === "ended"
        ? "Your friend ended the shared journey. End it here to keep your victory and continue alone."
        : journey.phase === "active"
          ? "Your shared journey is unavailable. Reconnect or end it to continue alone."
          : "Waiting for your friend to accept. You can end the invitation at any time.";
    } else if (result.shared) {
      message.textContent = storyBlockReason();
    } else {
      message.textContent = friend
        ? `Room ${session.code}: friend connected. Your stories are separate until both agree to sync.`
        : `Room ${session.code}: waiting for a friend. Share the code above.`;
    }
    if (!progress.campaign.sharedJourney && result.invite && !result.invite.fromSelf) {
      showConsent("accept", result.invite);
    } else if (consent?.kind === "accept" && (!result.invite || result.invite.id !== consent.invite.id)) {
      closeConsent();
    }
    draw();
    renderRival(result.rival);
    refreshBlock();
    controls();
  }

  function renderRival(duel) {
    const snapshot = JSON.stringify(duel);
    if (snapshot === lastRivalState) return;
    lastRivalState = snapshot;
    const panel = $("online-rival-battle");
    const teams = $("online-rival-teams");
    const moves = $("online-rival-moves");
    moveAnimations.clear(teams);
    panel.hidden = !duel;
    teams.innerHTML = "";
    moves.innerHTML = "";
    if (!duel) {
      lastRivalRound = null;
      return;
    }
    const newRound = lastRivalRound?.id === duel.id && duel.turn > lastRivalRound.turn;
    lastRivalRound = { id: duel.id, turn: duel.turn };
    if (duel.phase === "inviting") {
      $("online-rival-message").textContent = duel.fromSelf
        ? "Waiting for your friend to accept the friendly rival battle."
        : "Your friend challenged you to an optional rival battle.";
      return;
    }
    if (duel.phase === "complete") {
      $("online-rival-message").textContent = duel.winner === null
        ? "The rival battle ended in a draw. Your adventure and team are unchanged."
        : `${duel.winner === "you" ? "You won" : "Your rival won"} the friendly battle. No XP, HP, or story progress changed.`;
    } else {
      $("online-rival-message").textContent = duel.yourSubmitted
        ? `Turn ${duel.turn}: waiting for your rival’s move.`
        : `Turn ${duel.turn}: choose a move. Rival battles do not change your adventure save.`;
    }
    let restoreActive = false;
    const featuredMons = new Map();
    [
      { title: "Your party", side: "you", party: duel.yourTeam, active: duel.yourActive },
      { title: "Rival party", side: "friend", party: duel.friendTeam, active: duel.friendActive }
    ].forEach(({ title, side, party, active }) => {
      const card = document.createElement("div");
      card.className = "rival-team";
      const heading = document.createElement("h4");
      heading.textContent = title;
      card.append(heading);
      const activeMon = party[active];
      const move = newRound ? duel.lastMoves?.find((entry) => entry.side === side) : null;
      const actingMon = move && party.find((mon) => mon.id === move.id && mon.name === move.name);
      const displayedMon = actingMon || activeMon;
      if (actingMon && actingMon !== activeMon) restoreActive = true;
      if (displayedMon && ["active", "complete"].includes(duel.phase)) {
        const featured = document.createElement("div");
        featured.className = "rival-featured";
        const sprite = creatureArtwork({ name: displayedMon.name, emoji: "✦" });
        featured.append(sprite);
        featuredMons.set(side, featured);
        if (actingMon) animateMonAttack(sprite);
        const info = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = `${displayedMon.name} · Lv ${displayedMon.level}`;
        const types = document.createElement("small");
        types.textContent = displayedMon.types.join(" / ");
        info.append(name, document.createElement("br"), types);
        featured.append(info);
        card.append(featured);
        const health = document.createElement("div");
        health.className = "rival-health";
        const fill = document.createElement("span");
        fill.style.width = `${Math.max(0, displayedMon.hp / displayedMon.maxHp * 100)}%`;
        health.append(fill);
        card.append(health);
      }
      party.forEach((mon, index) => {
        const row = document.createElement("p");
        row.textContent = `${mon.name} · Lv ${mon.level} · ${mon.hp}/${mon.maxHp} HP${mon.status ? ` · ${mon.status.toUpperCase()}` : ""}${mon.confused ? " · CONFUSED" : ""}${mon.seeded ? " · SEEDED" : ""}${mon.trapped ? " · TRAPPED" : ""}`;
        if (index === active && duel.phase === "active") row.className = "rival-mon-active";
        card.append(row);
        const ability = document.createElement("p");
        ability.textContent = `Ability: ${mon.ability || "None"}${mon.disabled ? ` · ${mon.disabled} disabled` : ""}`;
        card.append(ability);
      });
      teams.append(card);
    });
    if (newRound) {
      (duel.lastMoves || []).forEach((entry) => {
        const source = featuredMons.get(entry.side)?.firstElementChild;
        const target = featuredMons.get(entry.side === "you" ? "friend" : "you")?.firstElementChild;
        if (entry.move && source && target) {
          moveAnimations.play(teams, source, target, entry.move, { missed: entry.missed });
        }
      });
    }
    if (restoreActive) {
      window.setTimeout(() => {
        if (lastRivalState !== snapshot) return;
        lastRivalState = null;
        renderRival(duel);
      }, moveAnimations.duration);
    }
    $("online-rival-log").textContent = [
      duel.weather ? `Weather: ${duel.weather}` : "",
      ...duel.log
    ].filter(Boolean).join("\n");
    const activeMon = duel.yourTeam[duel.yourActive];
    if (duel.phase === "active" && !duel.yourSubmitted && activeMon) {
      const availableMoves = activeMon.moves
        .map((move, index) => ({ move, index }))
        .filter(({ move }) => activeMon.disabled !== move.name && (!activeMon.lockedMove || activeMon.lockedMove === move.name));
      if (!availableMoves.length) availableMoves.push({
        move: { name: "Struggle", type: "Normal", category: "Physical", power: 12 }, index: -1
      });
      availableMoves.forEach(({ move, index }) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "onboarding-secondary";
        button.textContent = move.category === "Status"
          ? `${move.name} · STATUS` : `${move.name} · ${move.type} · ${move.power}`;
        button.addEventListener("click", () => rivalMove(index));
        moves.append(button);
      });
      if (!activeMon.trapped && !activeMon.lockedMove) {
        duel.yourTeam.forEach((mon, index) => {
          if (index === duel.yourActive || mon.hp <= 0) return;
          const button = document.createElement("button");
          button.type = "button";
          button.className = "onboarding-secondary";
          button.textContent = `Switch to ${mon.name} · ${mon.hp}/${mon.maxHp} HP`;
          button.addEventListener("click", () => rivalSwitch(index));
          moves.append(button);
        });
      }
    }
  }

  async function rivalRequest(action, extra = {}) {
    if (!session || busy) return;
    if (action === "challenge" && !friendInLineOfSight()) {
      message.textContent = "Move into a clear line of sight of your friend before challenging them.";
      return;
    }
    const duel = room?.rival;
    busy = true;
    controls();
    try {
      const result = await request(`rival/${action}`, {
        ...payload(), rivalId: duel?.id, ...extra
      });
      handleRoom(result);
    } catch (error) {
      message.textContent = `Rival battle: ${error.message}`;
    } finally {
      busy = false;
      controls();
    }
  }

  async function rivalMove(moveIndex) {
    await rivalRequest("move", { moveIndex });
  }

  async function rivalSwitch(switchIndex) {
    await rivalRequest("move", { switchIndex });
  }

  async function enter(action) {
    if (busy || session || progress.campaign.sharedJourney) return;
    const state = ownState();
    if (!state) { message.textContent = "Create your character before joining a room."; return; }
    const code = codeInput.value.trim().toUpperCase();
    if (action === "join" && !/^[A-F0-9]{12}$/.test(code)) {
      message.textContent = "Enter the 12-character room code your friend shared.";
      return;
    }
    busy = true;
    controls();
    try {
      session = await request(action, { code, state, adventure: adventureState() });
      try { sessionStorage.setItem(key, JSON.stringify(session)); }
      catch (error) { console.error("Could not save the room session.", error); message.textContent = "Connected, but this room cannot be restored after a reload."; }
      codeInput.value = session.code;
      if (!message.textContent.startsWith("Connected, but")) message.textContent = `Room ${session.code}: share this code with your friend.`;
    } catch (error) {
      message.textContent = `Could not ${action} room: ${error.message}`;
    } finally {
      busy = false;
      controls();
    }
  }

  async function update() {
    if (!session || busy) return;
    if (!ownState()) return;
    const journey = progress.campaign.sharedJourney;
    if (validJourney(journey) && journey.wonEvent !== null && !saveProgress()) {
      verified = false;
      message.textContent = "Could not save your victory. Restore browser storage before syncing it.";
      refreshBlock();
      return;
    }
    busy = true;
    controls();
    try {
      handleRoom(await request("update", payload()));
    } catch (error) {
      friend = null;
      room = null;
      verified = false;
      draw();
      if (error.status === 404) {
        session = null;
        try { sessionStorage.removeItem(key); }
        catch (storageError) { console.error("Could not clear the room session.", storageError); }
      }
      message.textContent = `Multiplayer connection: ${error.message}${journey ? " End the shared journey to recover your own victory if reconnection is impossible." : ""}`;
      refreshBlock();
    } finally {
      busy = false;
      controls();
    }
  }

  async function agree() {
    if (!consent || busy || !session) return;
    if (state.active || !adventureState().ready) {
      message.textContent = "Choose a starter and finish your battle before syncing journeys.";
      closeConsent();
      return;
    }
    const choice = consent;
    if (choice.kind === "accept" && choice.invite.milestone !== progress.campaign.nextEventIndex) {
      message.textContent = "You and your friend must be at the same story milestone.";
      closeConsent();
      return;
    }
    const id = choice.kind === "accept" ? choice.invite.id
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    progress.campaign.sharedJourney = { ...session, id,
      phase: choice.kind === "invite" ? "inviting" : "accepting", wonEvent: null };
    if (!saveProgress()) {
      progress.campaign.sharedJourney = null;
      message.textContent = "Could not save your agreement. Restore browser storage before syncing.";
      closeConsent();
      return;
    }
    closeConsent();
    verified = false;
    refreshBlock();
    busy = true;
    controls();
    try {
      handleRoom(await request(`sync/${choice.kind}`, payload(id)));
    } catch (error) {
      if (error.status === 400 || error.status === 409) settleSharedJourney(true);
      message.textContent = `Could not sync journeys: ${error.message}${error.status ? "" : " Reconnect or end the invitation before continuing."}`;
      refreshBlock();
    } finally {
      busy = false;
      controls();
    }
  }

  async function decline() {
    if (!consent || busy) return;
    const choice = consent;
    closeConsent();
    if (choice.kind !== "accept") return;
    busy = true;
    controls();
    try {
      handleRoom(await request("sync/decline", payload(choice.invite.id)));
    } catch (error) {
      message.textContent = `Could not decline the invitation: ${error.message}`;
    } finally {
      busy = false;
      controls();
    }
  }

  async function leaveRoom() {
    if (busy) return;
    const journey = progress.campaign.sharedJourney;
    if ((journey || room?.shared) && state.active) {
      message.textContent = "Finish your battle before ending the shared journey.";
      return;
    }
    if ((journey || room?.shared) && !window.confirm(
      "End the shared journey and leave the room? Any challenge you already won will be saved to your solo story. If disconnected, your friend may not be notified immediately."
    )) return;
    busy = true;
    controls();
    let warning = "";
    if (session) {
      try { await request("leave", session); }
      catch (error) { warning = ` Could not notify the server: ${error.message}`; }
    }
    session = null;
    friend = null;
    room = null;
    verified = false;
    closeConsent();
    try { sessionStorage.removeItem(key); }
    catch (error) { console.error("Could not clear the room session.", error); warning += " Could not clear the saved room session."; }
    if (journey && !settleSharedJourney(true)) {
      message.textContent = "The room ended, but your shared progress could not be saved. Restore browser storage and try ending it again.";
    } else {
      message.textContent = `Left the room. Your adventure save is on this device.${warning}`;
    }
    draw();
    refreshBlock();
    busy = false;
    controls();
  }

  create.addEventListener("click", () => enter("create"));
  join.addEventListener("click", () => enter("join"));
  leave.addEventListener("click", leaveRoom);
  endSync.addEventListener("click", leaveRoom);
  sync.addEventListener("click", () => showConsent("invite"));
  $("online-consent-accept").addEventListener("click", agree);
  $("online-consent-decline").addEventListener("click", decline);
  $("online-rival-challenge").addEventListener("click", () => rivalRequest("challenge"));
  $("online-rival-accept").addEventListener("click", () => rivalRequest("accept"));
  $("online-rival-decline").addEventListener("click", () => rivalRequest("decline"));
  $("online-rival-end").addEventListener("click", () => rivalRequest("end"));
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); decline(); });
  window.multiplayer = {
    draw, storyBlockReason, rivalBattleBlockReason, friendInLineOfSight,
    interactWithFriend() {
      if (!friendInLineOfSight()) return false;
      message.textContent = progress.campaign.sharedJourney?.phase === "active"
        ? "You greet your friend, your friendly rival. Challenge them when you’re ready."
        : "You greet your friend. Sync your journeys to become friendly rivals.";
      return true;
    }
  };
  controls();
  if (session) codeInput.value = session.code;
  refreshBlock();
  update();
  setInterval(update, 1200);
})();
