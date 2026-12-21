const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const rivalCombat = require("./rival-combat.js");

const root = __dirname;
const rooms = new Map();
const timeout = 60_000;
const sharedTimeout = 24 * 60 * 60_000;
const onlineTimeout = 15_000;
const monTypes = new Set(["Normal", "Fire", "Water", "Electric", "Grass", "Ice", "Fighting", "Poison", "Light",
  "Ground", "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy"]);

function endShared(room) {
  if (room.shared) {
    room.outcomes.set(room.shared.id, "ended");
    room.shared = null;
  }
}

function prune() {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const previousCount = room.players.length;
    room.players = room.players.filter((player) => now - player.seen < (room.shared ? sharedTimeout : timeout));
    if (room.players.length !== previousCount) {
      endShared(room);
      room.rival = null;
      if (room.invite) {
        room.outcomes.set(room.invite.id, "expired");
        room.invite = null;
      }
    }
    if (!room.players.length) rooms.delete(code);
  }
}

function adventureState(value) {
  if (!value || !Number.isSafeInteger(value.milestone) || value.milestone < 0 ||
      value.milestone > 1000 || typeof value.ready !== "boolean" ||
      typeof value.battling !== "boolean" ||
      !(value.pending === null || (Number.isSafeInteger(value.pending) && value.pending >= 0))) return null;
  if (value.party !== undefined && (!Array.isArray(value.party) || value.party.length > 6 ||
      value.party.some((mon) => !mon || typeof mon.id !== "string" || !/^[a-z0-9-]{1,60}$/.test(mon.id) ||
        typeof mon.name !== "string" || mon.name.length > 50 ||
        !Number.isInteger(mon.level) || mon.level < 1 || mon.level > 80 ||
        !Number.isInteger(mon.hp) || !Number.isInteger(mon.maxHp) || mon.maxHp < 1 ||
        mon.hp < 0 || mon.hp > mon.maxHp || mon.maxHp > 1000 ||
        !Array.isArray(mon.types) || mon.types.length < 1 || mon.types.length > 2 ||
        mon.types.some((type) => !monTypes.has(type)) ||
        !["atk", "def", "spa", "spd", "spe"].every((stat) => Number.isInteger(mon[stat]) && mon[stat] > 0 && mon[stat] <= 1000) ||
        !(mon.ability === null || (typeof mon.ability === "string" && mon.ability.length <= 40)) ||
        !Array.isArray(mon.abilities) || mon.abilities.length > 4 ||
        mon.abilities.some((ability) => typeof ability !== "string" || ability.length > 40) ||
        (mon.ability !== null && !mon.abilities.includes(mon.ability)) ||
        !Array.isArray(mon.moves) || mon.moves.length < 1 || mon.moves.length > 4 ||
        mon.moves.some((move) => !move || typeof move.name !== "string" || move.name.length > 50 ||
          !monTypes.has(move.type) || !["Physical", "Special", "Status"].includes(move.category) ||
          !Number.isInteger(move.power) || move.power < 0 || move.power > 100 ||
          (move.category === "Status") !== (move.power === 0))))) return null;
  return { milestone: value.milestone, ready: value.ready, battling: value.battling, pending: value.pending,
    party: value.party || [] };
}

function roomStatus(room, player, journeyId) {
  const peer = room.players.find((entry) => entry !== player);
  const rival = room.rival;
  const ownIndex = rival ? rival.players.indexOf(player.token) : -1;
  const visibleTeam = (team) => team.map((mon) => ({
    id: mon.id, name: mon.name, level: mon.level, hp: mon.hp, maxHp: mon.maxHp,
    types: [...mon.types], ability: mon.ability, moves: mon.moves.map((move) => ({ ...move })),
    status: mon.status, confused: mon.confused, disabled: mon.disabled?.name || null,
    trapped: Boolean(mon.trap), lockedMove: mon.outrageTurns ? "Outrage" : null, seeded: mon.leechSeed !== null, boosts: { ...mon.boosts },
    flashFire: mon.flashFire
  }));
  return {
    friend: peer && Date.now() - peer.seen < onlineTimeout ? peer.state : null,
    invite: room.invite ? {
      id: room.invite.id, milestone: room.invite.milestone, fromSelf: room.invite.by === player.token
    } : null,
    shared: room.shared ? {
      id: room.shared.id, milestone: room.shared.milestone,
      youWon: room.shared.winners.has(player.token),
      friendWon: Boolean(peer && room.shared.winners.has(peer.token))
    } : null,
    rival: rival ? {
      id: rival.id, phase: rival.phase, fromSelf: rival.players[0] === player.token,
      turn: rival.turn, winner: rival.winner === null ? null : rival.winner === player.token ? "you" : "friend",
      yourSubmitted: rival.submissions.has(player.token),
      friendSubmitted: Boolean(peer && rival.submissions.has(peer.token)),
      yourTeam: ownIndex >= 0 ? visibleTeam(rival.teams[ownIndex]) : [],
      friendTeam: ownIndex >= 0 ? visibleTeam(rival.teams[1 - ownIndex]) : [],
      yourActive: ownIndex >= 0 ? rival.active[ownIndex] : 0,
      friendActive: ownIndex >= 0 ? rival.active[1 - ownIndex] : 0,
      lastMoves: rival.lastMoves.map((move) => ({
        side: move.side === ownIndex ? "you" : "friend", id: move.id, name: move.name,
        move: move.move, missed: move.missed
      })),
      log: [...rival.log], weather: rival.weather
    } : null,
    outcome: typeof journeyId === "string" ? room.outcomes.get(journeyId) || null : null
  };
}

function resolveRivalRound(room) {
  rivalCombat.resolveRound(room.rival);
}

function playerState(value) {
  if (!value || !["house", "town", "region"].includes(value.scene) ||
      !Number.isInteger(value.x) || value.x < 0 || value.x > 9 ||
      !Number.isInteger(value.y) || value.y < 0 || value.y > 5 ||
      (value.scene === "region" && (typeof value.place !== "string" || !/^[a-z0-9-]{1,60}$/.test(value.place)))) {
    return null;
  }
  const avatar = value.avatar;
  if (!avatar || !["boy", "girl"].includes(avatar.style) ||
      !["light", "warm", "tan", "brown", "deep"].includes(avatar.skin) ||
      !["brown", "black", "blond", "auburn", "silver"].includes(avatar.hair) ||
      !Number.isInteger(avatar.age) || avatar.age < 1 || avatar.age > 120) return null;
  return { visible: value.visible === true, scene: value.scene, place: value.scene === "region" ? value.place : null,
    x: value.x, y: value.y, avatar: { style: avatar.style, skin: avatar.skin, hair: avatar.hair, age: avatar.age } };
}

function respond(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function handleApi(req, res, body) {
  prune();
  if (req.url === "/api/room/create" || req.url === "/api/room/join") {
    const state = playerState(body.state);
    if (!state) return respond(res, 400, { error: "Create a character before joining a room." });
    let code = typeof body.code === "string" ? body.code.toUpperCase() : "";
    let room;
    if (req.url.endsWith("/create")) {
      do { code = randomBytes(6).toString("hex").toUpperCase(); } while (rooms.has(code));
      room = { players: [], invite: null, shared: null, rival: null, outcomes: new Map() };
      rooms.set(code, room);
    } else {
      room = rooms.get(code);
      if (!room) return respond(res, 404, { error: "Room not found or expired." });
      if (room.players.length >= 2) return respond(res, 409, { error: "This room is full." });
    }
    const player = { token: randomBytes(24).toString("hex"), state, adventure: adventureState(body.adventure), seen: Date.now() };
    room.players.push(player);
    return respond(res, 200, { code, token: player.token });
  }
  const room = rooms.get(body.code);
  const player = room?.players.find((entry) => entry.token === body.token);
  if (!player) return respond(res, 404, { error: "Room session expired. Join again." });
  if (req.url === "/api/room/leave") {
    endShared(room);
    room.rival = null;
    if (room.invite) {
      room.outcomes.set(room.invite.id, "cancelled");
      room.invite = null;
    }
    room.players = room.players.filter((entry) => entry !== player);
    if (!room.players.length) rooms.delete(body.code);
    return respond(res, 200, { ok: true });
  }
  if (req.url.startsWith("/api/room/rival/")) {
    const state = playerState(body.state);
    const adventure = body.adventure == null ? null : adventureState(body.adventure);
    if (!state || !adventure) return respond(res, 400, { error: "Invalid rival battle state." });
    player.state = state;
    player.adventure = adventure;
    player.seen = Date.now();
    const peer = room.players.find((entry) => entry !== player);
    const action = req.url.slice("/api/room/rival/".length);
    if (!room.shared || body.journeyId !== room.shared.id) {
      return respond(res, 409, { error: "Rival battles are available after both friends sync their journeys." });
    }
    if (action === "challenge") {
      if (!peer || Date.now() - peer.seen >= onlineTimeout || !adventure.ready || !peer.adventure?.ready ||
          adventure.battling || peer.adventure.battling || adventure.milestone !== peer.adventure.milestone ||
          !adventure.party.length || !peer.adventure.party?.length) {
        return respond(res, 409, { error: "Both friends need a ready party and must be out of battle at the same story milestone." });
      }
      if (room.rival) return respond(res, 409, { error: "A rival battle or invitation is already active." });
      room.rival = {
        ...rivalCombat.createDuel([player.token, peer.token], [adventure.party, peer.adventure.party]),
        id: randomBytes(12).toString("hex"), phase: "inviting"
      };
    } else if (action === "accept" || action === "decline") {
      if (!room.rival || room.rival.id !== body.rivalId || room.rival.phase !== "inviting" ||
          room.rival.players[1] !== player.token) return respond(res, 409, { error: "This rival invitation is no longer available." });
      if (action === "decline") room.rival = null;
      else if (!adventure.ready || adventure.battling || !adventure.party.length ||
          !peer?.adventure?.ready || peer.adventure.battling ||
          adventure.milestone !== peer.adventure.milestone) {
        return respond(res, 409, { error: "Both friends need a ready party and must be out of battle at the same story milestone." });
      } else {
        const existing = room.rival;
        room.rival = {
          ...rivalCombat.createDuel(existing.players, [existing.teams[0], adventure.party]),
          id: existing.id, phase: "active"
        };
      }
    } else if (action === "move") {
      const duel = room.rival;
      const ownIndex = duel?.players.indexOf(player.token) ?? -1;
      const mon = ownIndex >= 0 ? duel.teams[ownIndex][duel.active[ownIndex]] : null;
      const switching = Number.isInteger(body.switchIndex);
      const switchTo = switching ? duel?.teams[ownIndex]?.[body.switchIndex] : null;
      const struggle = body.moveIndex === -1 && mon?.moves.every((move) => mon.disabled?.name === move.name);
      if (!duel || duel.id !== body.rivalId || duel.phase !== "active" || !mon ||
          (switching
            ? !switchTo || switchTo.hp <= 0 || body.switchIndex === duel.active[ownIndex] || mon.trap || mon.outrageTurns
            : !Number.isInteger(body.moveIndex) || (!mon.moves[body.moveIndex] && !struggle) ||
              mon.disabled?.name === mon.moves[body.moveIndex]?.name ||
              (mon.outrageTurns && mon.moves[body.moveIndex]?.name !== "Outrage")) ||
          duel.submissions.has(player.token)) {
        return respond(res, 409, { error: "That rival move is not available." });
      }
      duel.submissions.set(player.token, switching
        ? { kind: "switch", index: body.switchIndex }
        : { kind: "move", index: body.moveIndex });
      if (duel.submissions.size === 2) resolveRivalRound(room);
    } else if (action === "end") {
      if (!room.rival || room.rival.id !== body.rivalId) return respond(res, 409, { error: "Rival battle not found." });
      room.rival = null;
    } else {
      return respond(res, 404, { error: "Unknown rival battle action." });
    }
    return respond(res, 200, roomStatus(room, player, room.shared.id));
  }
  if (req.url === "/api/room/update" || req.url.startsWith("/api/room/sync/")) {
    const state = playerState(body.state);
    if (!state) return respond(res, 400, { error: "Invalid player position." });
    const adventure = body.adventure == null ? null : adventureState(body.adventure);
    if (body.adventure != null && !adventure) return respond(res, 400, { error: "Invalid adventure state." });
    player.state = state;
    player.adventure = adventure;
    player.seen = Date.now();
    const peer = room.players.find((entry) => entry !== player);
    const journeyId = body.journeyId;
    if (req.url === "/api/room/update") {
      if (room.invite && adventure && adventure.milestone !== room.invite.milestone) {
        room.outcomes.set(room.invite.id, "expired");
        room.invite = null;
      }
      if (room.shared && journeyId === room.shared.id && adventure?.pending === room.shared.milestone &&
          adventure.milestone === room.shared.milestone) {
        room.shared.winners.add(player.token);
        if (room.players.length === 2 && room.shared.winners.size === 2) {
          room.shared.milestone++;
          room.shared.winners.clear();
        }
      }
      return respond(res, 200, roomStatus(room, player, journeyId));
    }
    if (typeof journeyId !== "string" || !/^[a-z0-9-]{8,80}$/.test(journeyId)) {
      return respond(res, 400, { error: "Invalid journey invitation." });
    }
    const action = req.url.slice("/api/room/sync/".length);
    if (action === "cancel") {
      if (room.shared?.id === journeyId) return respond(res, 409, { error: "This journey has already started." });
      if (room.invite?.id === journeyId) room.invite = null;
      room.outcomes.set(journeyId, "cancelled");
    } else if (action === "decline") {
      if (!room.invite || room.invite.id !== journeyId || room.invite.by === player.token) {
        return respond(res, 409, { error: "This invitation is no longer available." });
      }
      room.invite = null;
      room.outcomes.set(journeyId, "declined");
    } else if (action === "end") {
      if (room.shared?.id === journeyId) endShared(room);
      else if (!room.outcomes.has(journeyId)) return respond(res, 409, { error: "Shared journey not found." });
    } else if (action === "invite" || action === "accept") {
      if (!peer || Date.now() - peer.seen >= onlineTimeout) return respond(res, 409, { error: "Both friends must be connected." });
      if (!adventure?.ready || adventure.battling || !peer.adventure?.ready || peer.adventure.battling ||
          adventure.milestone !== peer.adventure.milestone) {
        return respond(res, 409, { error: "Both players must have a starter, be out of battle, and be at the same story milestone." });
      }
      if (action === "invite") {
        if (room.shared || room.invite || room.outcomes.has(journeyId)) {
          return respond(res, 409, { error: "A journey or invitation is already active." });
        }
        room.invite = { id: journeyId, by: player.token, milestone: adventure.milestone };
      } else {
        if (!room.invite || room.invite.id !== journeyId || room.invite.by === player.token ||
            room.invite.milestone !== adventure.milestone) {
          return respond(res, 409, { error: "This invitation is no longer valid for your current milestone." });
        }
        room.shared = { id: journeyId, milestone: adventure.milestone, winners: new Set() };
        room.invite = null;
      }
    } else {
      return respond(res, 404, { error: "Unknown journey action." });
    }
    return respond(res, 200, roomStatus(room, player, journeyId));
  }
  respond(res, 404, { error: "Unknown room action." });
}

function server({ liveEventConfigPath = path.join(root, "live-event.json"), now = Date.now } = {}) {
  function liveEventResponse(res, claiming = false) {
    let event;
    try {
      const config = JSON.parse(fs.readFileSync(liveEventConfigPath, "utf8"));
      const start = Date.parse(config.startsAt);
      const end = Date.parse(config.endsAt);
      if (typeof config.id !== "string" || !/^[a-z0-9-]{1,60}$/.test(config.id) ||
          typeof config.title !== "string" || !config.title.trim() || config.title.length > 100 ||
          typeof config.enabled !== "boolean" || !Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
        throw new Error("Invalid live event configuration.");
      }
      const time = now();
      event = {
        id: config.id, title: config.title, startsAt: config.startsAt, endsAt: config.endsAt,
        status: !config.enabled ? "disabled" : time < start ? "upcoming" : time >= end ? "ended" : "active",
        rewards: [{ id: "luminieve", level: 50 }, { id: "twinkindle", level: 50 }]
      };
    } catch (error) {
      console.error("Could not load live event configuration.", error);
      return respond(res, 503, { error: "Live events are unavailable. The server owner must check the event configuration." });
    }
    if (claiming && event.status !== "active") {
      return respond(res, 409, { error: "This event is not live. It may have ended or been disabled by the host." });
    }
    respond(res, 200, event);
  }

  return http.createServer((req, res) => {
    if (req.url.startsWith("/api/")) {
      if (req.url === "/api/live-event" || req.url === "/api/live-event/claim") {
        res.setHeader("Vary", "Origin");
        if (req.headers.origin === "https://noa-mcgrath.github.io") {
          res.setHeader("Access-Control-Allow-Origin", "https://noa-mcgrath.github.io");
          if (req.headers["access-control-request-private-network"] === "true") {
            res.setHeader("Access-Control-Allow-Private-Network", "true");
          }
          if (req.method === "OPTIONS") {
            res.writeHead(204, {
              "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
              "Access-Control-Allow-Headers": "Content-Type",
              "Cache-Control": "no-store"
            }).end();
            return;
          }
        } else if (req.method === "OPTIONS") {
          return respond(res, 403, { error: "Origin is not allowed." });
        }
      }
      if (req.url === "/api/live-event" && req.method === "GET") return liveEventResponse(res);
      if (req.method !== "POST" || req.headers["content-type"] !== "application/json") {
        return respond(res, 400, { error: "Expected a JSON POST request." });
      }
      let raw = "";
      req.setEncoding("utf8");
      req.on("data", (chunk) => {
        raw += chunk;
        if (raw.length > 4096) req.destroy();
      });
      req.on("end", () => {
        let body;
        try { body = JSON.parse(raw); } catch { return respond(res, 400, { error: "Invalid JSON." }); }
        if (!body || typeof body !== "object" || Array.isArray(body)) return respond(res, 400, { error: "Invalid request." });
        if (req.url === "/api/live-event/claim") return liveEventResponse(res, true);
        handleApi(req, res, body);
      });
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
    catch { res.writeHead(400).end(); return; }
    if (pathname === "/") pathname = "/index.html";
    const allowed = /^\/(?:index\.html|new-mons\.js|move-animations\.js|battle-effects\.js|fernlight-world\.js|fernlight-3d\.js|prototype-3d\.js|multiplayer\.js|node_modules\/three\/build\/three\.min\.js|art\/[a-zA-Z0-9_./-]+\.(?:png|svg))$/;
    const filename = path.resolve(root, `.${pathname}`);
    if (!allowed.test(pathname) || !filename.startsWith(root + path.sep) || pathname.split("/").includes("..")) {
      res.writeHead(404).end();
      return;
    }
    fs.readFile(filename, (error, data) => {
      if (error) { res.writeHead(error.code === "ENOENT" ? 404 : 500).end(); return; }
      const type = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".png": "image/png", ".svg": "image/svg+xml" }[path.extname(filename)];
      res.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
      res.end(req.method === "HEAD" ? undefined : data);
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || "127.0.0.1";
  server().listen(port, host, () => console.log(`Mon-Game listening on http://${host}:${port}`));
}

module.exports = { server };
