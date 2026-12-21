const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { server } = require("../multiplayer-server.js");

test("live events use server time, include the last day, and respect host changes on every claim", async (t) => {
  const directory = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "mon-game-event-"));
  const configPath = path.join(directory, "event.json");
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "live-event.json"), "utf8"));
  fs.writeFileSync(configPath, JSON.stringify(config));
  let time = Date.parse(config.startsAt) - 1;
  const instance = server({ liveEventConfigPath: configPath, now: () => time });
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve()));
    fs.unlinkSync(configPath);
    fs.rmdirSync(directory);
  });
  const base = `http://127.0.0.1:${instance.address().port}`;
  const claim = () => fetch(`${base}/api/live-event/claim`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{}"
  });
  let response = await fetch(`${base}/api/live-event`);
  assert.equal((await response.json()).status, "upcoming");
  assert.equal((await claim()).status, 409);
  time++;
  response = await claim();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.deepEqual((await response.json()).rewards, [{ id: "luminieve", level: 50 }, { id: "twinkindle", level: 50 }]);
  time = Date.parse(config.endsAt) - 1;
  assert.equal((await claim()).status, 200);
  time++;
  assert.equal((await claim()).status, 409);
  assert.equal((await (await fetch(`${base}/api/live-event`)).json()).status, "ended");
  time = Date.parse(config.startsAt);
  fs.writeFileSync(configPath, JSON.stringify({ ...config, enabled: false }));
  assert.equal((await claim()).status, 409);
  assert.equal((await (await fetch(`${base}/api/live-event`)).json()).status, "disabled");
  fs.writeFileSync(configPath, JSON.stringify(config));
  assert.equal((await claim()).status, 200);
  fs.writeFileSync(configPath, JSON.stringify({ ...config, endsAt: config.startsAt }));
  assert.equal((await claim()).status, 503);
  assert.equal((await fetch(`${base}/live-event.json`)).status, 404);
});

test("GitHub Pages can access only live event endpoints on the local server", async (t) => {
  const instance = server({ now: () => Date.parse("2026-12-25T12:00:00-05:00") });
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve())));
  const base = `http://127.0.0.1:${instance.address().port}`;
  const origin = "https://noa-mcgrath.github.io";
  for (const endpoint of ["/api/live-event", "/api/live-event/claim"]) {
    const preflight = await fetch(base + endpoint, { method: "OPTIONS", headers: {
      Origin: origin, "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type", "Access-Control-Request-Private-Network": "true"
    } });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
    assert.equal(preflight.headers.get("access-control-allow-private-network"), "true");
    const forbidden = await fetch(base + endpoint, { method: "OPTIONS", headers: { Origin: "https://example.com" } });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.headers.get("access-control-allow-origin"), null);
  }
  const details = await fetch(base + "/api/live-event", { headers: { Origin: origin } });
  assert.equal(details.headers.get("access-control-allow-origin"), origin);
  assert.equal((await details.json()).status, "active");
  const claim = await fetch(base + "/api/live-event/claim", {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: "{}"
  });
  assert.equal(claim.status, 200);
  assert.equal(claim.headers.get("access-control-allow-origin"), origin);
  const unrelated = await fetch(base + "/api/room/create", {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: "{}"
  });
  assert.equal(unrelated.headers.get("access-control-allow-origin"), null);
});

test("private rooms share presence without sharing saves", async () => {
  const instance = server();
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${instance.address().port}`;
  const state = {
    scene: "town", place: null, x: 2, y: 3, visible: true,
    avatar: { style: "boy", age: 12, skin: "warm", hair: "brown" }
  };
  async function post(action, body) {
    const response = await fetch(`${base}/api/room/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    });

    return { status: response.status, body: await response.json() };
  }
  try {
    const lightAdventure = { milestone: 0, pending: null, ready: true, battling: false, party: [{
      id: "light-test", name: "Light test", level: 8, hp: 40, maxHp: 40, types: ["Light"],
      atk: 20, def: 20, spa: 20, spd: 20, spe: 20, ability: "Keen Eye", abilities: ["Keen Eye"],
      moves: [{ name: "Light beam", type: "Light", category: "Special", power: 20 }]
    }] };
    const host = (await post("create", { state, adventure: lightAdventure })).body;
    assert.match(host.code, /^[A-F0-9]{12}$/);
    assert.equal((await post("update", { ...host, state, adventure: lightAdventure })).status, 200);
    assert.equal((await post("join", { code: "BAD", state })).status, 404);
    const guest = (await post("join", { code: host.code, state: { ...state, x: 4 } })).body;
    assert.equal((await post("join", { code: host.code, state })).status, 409);
    const result = await post("update", { ...host, state });
    assert.equal(result.body.friend.x, 4);
    assert.equal(result.body.friend.scene, "town");
    assert.equal((await post("update", { ...host, token: guest.token + "x", state })).status, 404);
    assert.equal((await post("update", { ...guest, state: { ...state, x: 99 } })).status, 400);
    assert.equal((await post("leave", guest)).status, 200);
    assert.equal((await post("update", { ...host, state })).body.friend, null);
    assert.equal((await post("leave", host)).status, 200);
    assert.equal((await post("join", { code: host.code, state })).status, 404);
    assert.equal((await fetch(`${base}/`)).status, 200);
    const animations = await fetch(`${base}/move-animations.js`);
    assert.equal(animations.status, 200);
    assert.match(animations.headers.get("content-type"), /javascript/);
    assert.equal((await fetch(`${base}/fernlight-3d.js`)).status, 200);
    assert.equal((await fetch(`${base}/prototype-3d.js`)).status, 200);
    assert.equal((await fetch(`${base}/node_modules/three/build/three.min.js`)).status, 200);
    assert.equal((await fetch(`${base}/node_modules/three/package.json`)).status, 404);
    assert.equal((await fetch(`${base}/.git/config`)).status, 404);
  } finally {
    await new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve()));
  }
});

test("two clients share presence and require both victories to advance", async () => {
  const instance = server();
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${instance.address().port}`;
  const source = fs.readFileSync(path.join(__dirname, "..", "multiplayer.js"), "utf8");
  function client() {
    const elements = new Map();
    function element(id) {
      if (!elements.has(id)) elements.set(id, {
        value: "", hidden: false, open: false, textContent: "", style: {}, listeners: {},
        addEventListener(type, handler) { this.listeners[type] = handler; },
        showModal() { this.open = true; },
        close() { this.open = false; },
        setAttribute() {},
        querySelector() { return this.friend || null; },
        append(child) { this.friend = child; child.remove = () => { this.friend = null; }; }
      });
      return elements.get(id);
    }
    let tick;
    const world = { scene: "town", place: null, x: 2, y: 3,
      avatar: { style: "boy", age: 12, skin: "warm", hair: "brown" } };
    const progress = { campaign: { world, nextEventIndex: 0, starterCreatureId: "rime-drake", sharedJourney: null } };
    const context = {
      document: { getElementById: element, createElement: () => ({ style: {}, dataset: {}, setAttribute() {} }) },
      $: element, progress, state: { active: false }, campaignEvents: [{}, {}], regionAreas: [], activeSaveSlot: 1,
      moveAnimations: { clear() {}, play() {}, duration: 900 },
      worldView: () => world,
      fernlightWorld: vm.runInNewContext(
        fs.readFileSync(path.join(__dirname, "..", "fernlight-world.js"), "utf8") + ";fernlightWorld"),
      renderSelection() {}, saveProgress: () => true,
      settleSharedJourney(end = false) {
        const journey = progress.campaign.sharedJourney;
        if (journey.wonEvent !== null) progress.campaign.nextEventIndex++;
        if (end) progress.campaign.sharedJourney = null;
        else journey.wonEvent = null;
        return true;
      },
      location: { protocol: "http:" }, window: { confirm: () => true }, console, AbortSignal,
      fetch: (url, options) => fetch(base + url, options),
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      setInterval: (callback) => { tick = callback; }
    };
    vm.runInNewContext(source, context);
    return { element, world, progress, tick: () => tick() };
  }
  try {
    const host = client(), guest = client();
    guest.world.avatar = { style: "girl", age: 20, skin: "deep", hair: "silver" };
    await host.element("online-create").listeners.click();
    guest.element("online-code").value = host.element("online-code").value;
    await guest.element("online-join").listeners.click();
    await host.tick();
    await guest.tick();
    assert.ok(host.element("world-map").friend);
    assert.ok(guest.element("world-map").friend);
    assert.match(host.element("world-map").friend.innerHTML, /stop-color="#583b30"/);
    assert.match(guest.element("world-map").friend.innerHTML, /stop-color="#c9ced1"/);
    guest.world.x = 5;
    await guest.tick();
    await host.tick();
    assert.equal(host.element("world-map").friend.style.left, "60%");
    assert.equal(host.element("world-map").friend.style.zIndex, "3");

    await host.element("online-sync").listeners.click();
    assert.equal(host.element("online-consent").open, true);
    await host.element("online-consent-accept").listeners.click();
    await guest.tick();
    assert.equal(guest.element("online-consent").open, true);
    assert.equal(host.progress.campaign.sharedJourney.phase, "inviting");
    await guest.element("online-consent-accept").listeners.click();
    await host.tick();
    assert.equal(host.progress.campaign.sharedJourney.phase, "active");
    assert.equal(guest.progress.campaign.sharedJourney.phase, "active");

    host.progress.campaign.sharedJourney.wonEvent = 0;
    await host.tick();
    await guest.tick();
    assert.equal(host.progress.campaign.nextEventIndex, 0);
    assert.equal(guest.progress.campaign.nextEventIndex, 0);
    assert.match(guest.element("online-message").textContent, /friend won/i);
    guest.progress.campaign.sharedJourney.wonEvent = 0;
    await guest.tick();
    await host.tick();
    assert.equal(host.progress.campaign.nextEventIndex, 1);
    assert.equal(guest.progress.campaign.nextEventIndex, 1);
    assert.equal(host.progress.campaign.sharedJourney.wonEvent, null);
    await guest.element("online-leave").listeners.click();
    await host.tick();
    assert.equal(host.element("world-map").friend, null);
    assert.match(host.element("online-message").textContent, /ended/i);
  } finally {
    await new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve()));
  }
});

test("shared journeys require matching progress and explicit consent; victory reports are idempotent", async () => {
  const instance = server();
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${instance.address().port}`;
  const state = { scene: "town", place: null, x: 2, y: 3, visible: true,
    avatar: { style: "boy", age: 12, skin: "warm", hair: "brown" } };
  const adventure = (milestone, pending = null) => ({ milestone, pending, ready: true, battling: false });
  async function post(action, body) {
    const response = await fetch(`${base}/api/room/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    const host = (await post("create", { state, adventure: adventure(0) })).body;
    const guest = (await post("join", { code: host.code, state, adventure: adventure(1) })).body;
    const call = (player, journeyId, milestone, pending = null) =>
      ({ ...player, state, adventure: adventure(milestone, pending), journeyId });
    const id = "journey-first-123";
    assert.equal((await post("sync/invite", call(host, id, 0))).status, 409);
    await post("update", call(guest, id, 0));
    assert.equal((await post("sync/invite", call(host, id, 0))).status, 200);
    assert.equal((await post("sync/accept", call(host, id, 0))).status, 409);
    assert.equal((await post("sync/decline", call(guest, id, 0))).status, 200);
    assert.equal((await post("update", call(host, id, 0))).body.outcome, "declined");
    assert.equal((await post("sync/invite", call(host, id, 0))).status, 409);

    const staleId = "journey-stale-123";
    assert.equal((await post("sync/invite", call(host, staleId, 0))).status, 200);
    await post("update", call(guest, staleId, 1));
    assert.equal((await post("update", call(host, staleId, 0))).body.outcome, "expired");
    await post("update", call(guest, staleId, 0));

    const nextId = "journey-second-456";
    assert.equal((await post("sync/invite", call(host, nextId, 0))).status, 200);
    assert.equal((await post("sync/accept", call(guest, nextId, 0))).status, 200);
    assert.equal((await post("update", call(host, nextId, 0, 0))).body.shared.milestone, 0);
    assert.equal((await post("update", call(host, nextId, 0, 0))).body.shared.milestone, 0);
    assert.equal((await post("update", call(guest, "wrong-id", 0, 0))).body.shared.milestone, 0);
    assert.equal((await post("update", call(guest, nextId, 0, 0))).body.shared.milestone, 1);
    assert.equal((await post("update", call(guest, nextId, 0, 0))).body.shared.milestone, 1);
    await post("leave", host);
    assert.equal((await post("update", call(guest, nextId, 1))).body.outcome, "ended");
  } finally {
    await new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve()));
  }
});

test("synced friends can battle as rivals without advancing their shared story", async () => {
  const instance = server();
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${instance.address().port}`;
  const state = { scene: "town", place: null, x: 2, y: 3, visible: true,
    avatar: { style: "boy", age: 12, skin: "warm", hair: "brown" } };
  const mon = (id, name, hp, atk, power, ability = "Keen Eye", types = ["Normal"], moves = null) => ({
    id, name, level: 8, hp, maxHp: hp, types, atk, def: 30, spa: atk, spd: 30, spe: 40,
    ability, abilities: [ability],
    moves: moves || [{ name: "Tackle", type: "Normal", category: "Physical", power }]
  });
  const hostAdventure = { milestone: 0, pending: null, ready: true, battling: false,
    party: [mon("frostlet", "Frostlet", 100, 100, 100)] };
  const guestAdventure = { milestone: 0, pending: null, ready: true, battling: false,
    party: [mon("sporkin", "Sporkin", 50, 1, 1)] };
  async function post(action, body) {
    const response = await fetch(`${base}/api/room/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    const host = (await post("create", { state, adventure: hostAdventure })).body;
    const guest = (await post("join", { code: host.code, state, adventure: guestAdventure })).body;
    const hostPayload = { ...host, state, adventure: hostAdventure };
    const guestPayload = { ...guest, state, adventure: guestAdventure };
    await post("update", hostPayload);
    await post("update", guestPayload);

    const journeyId = "rival-journey-123";
    assert.equal((await post("sync/invite", { ...hostPayload, journeyId })).status, 200);
    assert.equal((await post("sync/accept", { ...guestPayload, journeyId })).status, 200);
    const challenge = await post("rival/challenge", { ...hostPayload, journeyId });
    assert.equal(challenge.status, 200);
    assert.equal(challenge.body.rival.phase, "inviting");
    const rivalId = challenge.body.rival.id;
    const accepted = await post("rival/accept", { ...guestPayload, journeyId, rivalId });
    assert.equal(accepted.body.rival.phase, "active");

    const hostMove = await post("rival/move", { ...hostPayload, journeyId, rivalId, moveIndex: 0 });
    assert.equal(hostMove.body.rival.yourSubmitted, true);
    assert.equal(hostMove.body.rival.phase, "active");
    const guestMove = await post("rival/move", { ...guestPayload, journeyId, rivalId, moveIndex: 0 });
    assert.equal(guestMove.body.rival.phase, "complete");
    assert.equal(guestMove.body.rival.winner, "friend");

    const unchangedStory = await post("update", hostPayload);
    assert.equal(unchangedStory.body.shared.milestone, 0);
    assert.equal(unchangedStory.body.rival.phase, "complete");
    assert.equal((await post("rival/end", { ...hostPayload, journeyId, rivalId })).body.rival, null);

    hostAdventure.party = [mon("frostlet", "Frostlet", 100, 40, 20, "Keen Eye", ["Normal"], [
      { name: "Tackle", type: "Normal", category: "Physical", power: 12 },
      { name: "Confuse Ray", type: "Ghost", category: "Status", power: 0 }
    ])];
    guestAdventure.party = [mon("sporkin", "Sporkin", 50, 20, 12, "Levitate", ["Normal"], [
      { name: "Harden", type: "Normal", category: "Status", power: 0 }
    ])];
    await post("update", hostPayload);
    await post("update", guestPayload);
    const statusInvite = await post("rival/challenge", { ...hostPayload, journeyId });
    const statusId = statusInvite.body.rival.id;
    await post("rival/accept", { ...guestPayload, journeyId, rivalId: statusId });
    await post("rival/move", { ...guestPayload, journeyId, rivalId: statusId, moveIndex: 0 });
    const statusResult = await post("rival/move", { ...hostPayload, journeyId, rivalId: statusId, moveIndex: 1 });
    assert.equal(statusResult.body.rival.friendTeam[0].confused, 2);
    assert.ok(statusResult.body.rival.log.some((entry) => /became confused/.test(entry)));
    assert.ok(statusResult.body.rival.lastMoves.some((move) =>
      move.side === "you" && move.id === "frostlet" && move.name === "Frostlet"));
    assert.deepEqual(statusResult.body.rival.lastMoves.find((entry) => entry.side === "you").move,
      { name: "Confuse Ray", type: "Ghost", category: "Status" });
    const guestRound = await post("update", guestPayload);
    assert.ok(guestRound.body.rival.lastMoves.some((move) =>
      move.side === "friend" && move.id === "frostlet" && move.name === "Frostlet"));

    await post("rival/end", { ...hostPayload, journeyId, rivalId: statusId });
    hostAdventure.party = [mon("frostlet", "Frostlet", 100, 40, 20, "Keen Eye", ["Normal"], [
      { name: "Earthquake", type: "Ground", category: "Physical", power: 20 }
    ])];
    guestAdventure.party = [mon("sporkin", "Sporkin", 50, 20, 12, "Levitate", ["Normal"], [
      { name: "Harden", type: "Normal", category: "Status", power: 0 }
    ])];
    await post("update", hostPayload);
    await post("update", guestPayload);
    const abilityInvite = await post("rival/challenge", { ...hostPayload, journeyId });
    const abilityId = abilityInvite.body.rival.id;
    await post("rival/accept", { ...guestPayload, journeyId, rivalId: abilityId });
    await post("rival/move", { ...guestPayload, journeyId, rivalId: abilityId, moveIndex: 0 });
    const abilityResult = await post("rival/move", { ...hostPayload, journeyId, rivalId: abilityId, moveIndex: 0 });
    assert.equal(abilityResult.body.rival.friendTeam[0].hp, 50);
    assert.ok(abilityResult.body.rival.log.some((entry) => /blocked Earthquake with Levitate/.test(entry)));
  } finally {
    await new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve()));
  }
});
