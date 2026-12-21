const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { server } = require("../multiplayer-server.js");

const root = path.join(__dirname, "..");
const worldSource = fs.readFileSync(path.join(root, "fernlight-world.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const gameSource = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

class Element {
  constructor(tagName = "div") {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.listeners = {};
    this.dataset = {};
    this.style = { setProperty() {} };
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.textContent = "";
    this.value = "";
    this.hidden = false;
  }
  append(...children) {
    for (const child of children) {
      child.parent = this;
      this.children.push(child);
    }
  }
  prepend(child) { child.parent = this; this.children.unshift(child); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  set innerHTML(value) { this._innerHTML = value; this.children = []; }
  get innerHTML() { return this._innerHTML || ""; }
  setAttribute(name, value) { this[name] = value; }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  dispatch(type, extra = {}) {
    for (const callback of this.listeners[type] || []) {
      callback({ target: this, preventDefault() {}, ...extra });
    }
  }
  querySelector(selector) {
    if (selector === ".world-avatar") return this.children.find((child) => child.className === "world-avatar");
    if (selector === ".friend-avatar") return this.children.find((child) => child.className?.includes("friend-avatar"));
    return new Element();
  }
  querySelectorAll() { return []; }
  contains(element) { return element === this || this.children.some((child) => child.contains(element)); }
  focus() {}
  setCustomValidity(message) { this.validationMessage = message; }
  reportValidity() {}
  replaceWith() {}
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this); }
  showModal() { this.open = true; }
  close() { this.open = false; }
}

function game(saved, multiplayerBase = null) {
  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  for (const [id, value] of Object.entries({
    "character-style": "boy", "character-age": "12", "character-skin": "light", "character-hair": "brown"
  })) get(id).value = value;
  const directions = ["up", "left", "down", "right"].map((direction) => {
    const button = new Element("button");
    button.dataset.direction = direction;
    return button;
  });
  const document = {
    getElementById: get,
    createElement: (tag) => new Element(tag),
    createTextNode: (text) => Object.assign(new Element(), { textContent: text }),
    querySelectorAll: (selector) => selector === "[data-direction]" ? directions : [],
    addEventListener() {}
  };
  let stored = saved ? JSON.stringify(saved) : null;
  let tick;
  let saveFails = false;
  const errors = [];
  const context = vm.createContext({
    document, console: { ...console, error: (...args) => errors.push(args) }, Image: class extends Element {},
    localStorage: { getItem: () => stored, setItem: (key, value) => {
      if (saveFails) throw new Error("Storage unavailable");
      stored = value;
    } },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    location: { protocol: "http:" }, AbortSignal,
    fetch: (url, options) => fetch(multiplayerBase + url, options),
    window: { setTimeout, confirm: () => true },
    setTimeout, setInterval: (callback) => { tick = callback; }
  });
  for (const source of [
    fs.readFileSync(path.join(root, "new-mons.js"), "utf8"),
    fs.readFileSync(path.join(root, "battle-effects.js"), "utf8"),
    worldSource, gameSource
  ]) vm.runInContext(source, context);
  if (multiplayerBase) vm.runInContext(fs.readFileSync(path.join(root, "multiplayer.js"), "utf8"), context);
  return {
    get, directions,
    run: (source) => vm.runInContext(source, context),
    saved: () => JSON.parse(stored),
    tick: () => tick(), failSave: (value) => { saveFails = value; }, errors
  };
}

test("the introduction leads through customization, home, lab and Route 1", () => {
  const g = game();
  g.get("begin-adventure").dispatch("click");
  assert.match(g.get("dialogue-text").textContent, /Asterwild.*Chipling/);
  assert.equal(g.get("intro-mon").children[1].textContent, "Chipling");
  for (let i = 0; i < 7; i++) g.get("continue-to-starters").dispatch("click");
  assert.equal(g.get("character-setup").hidden, false);
  assert.equal(g.get("screen-fade").hidden, false);
  g.get("screen-fade").dispatch("animationend");

  g.get("character-style").value = "girl";
  g.get("character-age").value = "17";
  g.get("character-skin").value = "deep";
  g.get("character-hair").value = "silver";
  g.get("character-form").dispatch("submit");
  assert.equal(g.get("world-screen").hidden, false);
  assert.equal(g.get("screen-fade").hidden, false);
  assert.deepEqual(g.saved().campaign.world.avatar, { style: "girl", age: 17, skin: "deep", hair: "silver" });
  assert.match(g.get("world-message").textContent, /wake up at home/i);

  g.directions[2].dispatch("click");
  g.directions[2].dispatch("click");
  g.get("world-interact").dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  g.directions[2].dispatch("click");
  for (let i = 0; i < 7; i++) g.directions[3].dispatch("click");
  g.get("world-interact").dispatch("click");
  assert.match(g.get("world-message").textContent, /choose a starter/i);
  assert.equal(g.saved().campaign.world.journeyStarted, false);
  for (let i = 0; i < 4; i++) g.directions[1].dispatch("click");
  g.directions[0].dispatch("click");
  g.get("world-interact").dispatch("click");
  assert.equal(g.get("onboarding-starters").hidden, false);
  g.get("starter-options").children[0].dispatch("click");
  g.get("confirm-starter").dispatch("click");
  assert.ok(g.saved().campaign.starterCreatureId);
  assert.equal(g.get("world-screen").hidden, false);

  g.directions[2].dispatch("click");
  for (let i = 0; i < 4; i++) g.directions[3].dispatch("click");
  g.get("world-interact").dispatch("click");
  assert.equal(g.saved().campaign.townId, null);
  assert.equal(g.saved().campaign.world.journeyStarted, true);
  assert.equal(g.get("game-content").hidden, false);
});

test("editing a saved character retains appearance and location after reload", () => {
  const avatar = { style: "girl", age: 21, skin: "tan", hair: "auburn" };
  const g = game({ campaign: {
    started: true, introComplete: true, starterCreatureId: "rime-drake",
    world: { phase: "setup", avatar, scene: "town", x: 5, y: 2, journeyStarted: true }
  } });
  assert.equal(g.get("character-style").value, avatar.style);
  assert.equal(Number(g.get("character-age").value), avatar.age);
  assert.equal(g.get("character-skin").value, avatar.skin);
  assert.equal(g.get("character-hair").value, avatar.hair);
  g.get("character-form").dispatch("submit");
  assert.equal(g.saved().campaign.world.scene, "town");
  assert.equal(g.saved().campaign.world.x, 5);
  assert.match(g.get("world-message").textContent, /updated/i);
});

test("invalid ages do not start the journey", () => {
  const g = game({ campaign: {
    started: true, introComplete: true,
    world: { phase: "setup", scene: "house", x: 4, y: 3 }
  } });
  g.get("character-age").value = "0";
  g.get("character-form").dispatch("submit");
  assert.equal(g.run("progress.campaign.world.phase"), "setup");
  assert.match(g.get("character-age").validationMessage, /age/i);
});

test("Monstores in Fernlight and gym towns sell orbs, persist balances, and reject failed saves", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  assert.equal(g.run("progress.coins"), 300);
  assert.equal(g.run("progress.orbs"), 3);
  g.run('progress.campaign.world.x = 1; progress.campaign.world.y = 5; interactInWorld()');
  assert.equal(g.get("monstore").hidden, false);
  g.get("buy-orb").dispatch("click");
  assert.equal(g.saved().coins, 200);
  assert.equal(g.saved().orbs, 4);
  g.failSave(true);
  g.get("buy-orb").dispatch("click");
  assert.equal(g.run("progress.coins"), 200);
  assert.equal(g.run("progress.orbs"), 4);
  assert.match(g.get("world-message").textContent, /could not save/i);
  g.failSave(false);
  g.run('travelToFernlight(); progress.campaign.world.x = 1; progress.campaign.world.y = 5; interactInWorld()');
  assert.equal(g.get("monstore").hidden, false);
  g.get("buy-orb").dispatch("click");
  g.get("buy-orb").dispatch("click");
  g.get("buy-orb").dispatch("click");
  assert.equal(g.saved().coins, 0);
  assert.equal(g.saved().orbs, 6);
});

test("every gym town has a reachable store and old positions inside new buildings are relocated", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1",
    world: { phase: "explore", scene: "region", place: "gym-town-1", x: 1, y: 4, journeyStarted: true } });
  assert.equal(g.run("progress.campaign.world.x"), 2);
  assert.equal(g.run("progress.campaign.world.y"), 3);
  assert.equal(g.run(`(() => {
    for (const place of regionPlaces.filter((entry) => entry.kind === "town")) {
      travelToPlace(place);
      progress.campaign.world.x = 1;
      progress.campaign.world.y = 5;
      interactInWorld();
      if ($("monstore").hidden) return false;
    }
    return true;
  })()`), true);
});

function adventureAt(place, nextEventIndex, extra = {}) {
  return game({
    creatures: { "rime-drake": { level: 80, xp: 0 } },
    campaign: {
      started: true, introComplete: true, starterCreatureId: "rime-drake",
      unlockedCreatureIds: ["rime-drake"], partyIds: ["rime-drake"],
      townId: null, nextEventIndex,
      world: { phase: "explore", avatar: { style: "boy", age: 12, skin: "warm", hair: "brown" },
        scene: "region", place, x: 5, y: 3, journeyStarted: true },
      ...extra
    }
  });
}

test("a successful orb catch is saved and advances a wild story encounter", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('Math.random = () => 0; interactInWorld()');
  assert.equal(g.get("use-orb").disabled, false);
  g.get("use-orb").dispatch("click");
  assert.equal(g.run("state.active"), false);
  assert.equal(g.saved().orbs, 2);
  assert.equal(g.saved().coins, 380);
  assert.equal(g.saved().campaign.nextEventIndex, 1);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.match(g.get("battle-message").textContent, /caught/i);
});

test("a successful catch with unavailable storage leaves the previous save intact and reports the failure", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('Math.random = () => 0; interactInWorld()');
  g.failSave(true);
  g.get("use-orb").dispatch("click");
  assert.equal(g.saved().orbs, 3);
  assert.ok(!g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.match(g.get("battle-message").textContent, /could not be saved/i);
  g.failSave(false);
  assert.equal(g.run("saveProgress()"), true);
  assert.equal(g.saved().orbs, 2);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
});

test("an unsuccessful orb is consumed, but a failed save does not consume one", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('Math.random = () => .99; interactInWorld()');
  g.failSave(true);
  g.get("use-orb").dispatch("click");
  assert.equal(g.run("progress.orbs"), 3);
  assert.equal(g.run("state.active"), true);
  assert.match(g.get("battle-message").textContent, /could not save/i);
  g.failSave(false);
  g.get("use-orb").dispatch("click");
  assert.equal(g.saved().orbs, 2);
  assert.equal(g.run("state.active"), true);
  assert.ok(!g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.match(g.get("battle-log").children[0].textContent, /broke free/i);
});

test("defeating a non-story wild Mon does not automatically recruit it", () => {
  const g = adventureAt("route-2-wild", 3);
  g.run('Math.random = () => .99; interactInWorld()');
  const enemy = g.run("state.enemy.id");
  assert.ok(!g.run("progress.campaign.unlockedCreatureIds").includes(enemy));
  g.run("finishMatch(true)");
  assert.ok(!g.saved().campaign.unlockedCreatureIds.includes(enemy));
  assert.equal(g.saved().campaign.nextEventIndex, 4);
});

test("route encounters gate the path, advance on victory, and permit revisits", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('progress.campaign.world.x = 9; interactInWorld()');
  assert.match(g.get("world-message").textContent, /complete this challenge/i);
  g.run('progress.campaign.world.x = 5; interactInWorld()');
  assert.equal(g.run("state.active"), true);
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.nextEventIndex, 1);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
  g.run('progress.campaign.world.x = 9; interactInWorld()');
  assert.equal(g.saved().campaign.world.place, "route-1-trainer");
  g.run('progress.campaign.world.x = 0; interactInWorld()');
  g.run('progress.campaign.world.x = 5; interactInWorld(); finishMatch(true)');
  assert.equal(g.saved().campaign.nextEventIndex, 1);
});

test("a shared wild capture saves the Mon while waiting for the partner", () => {
  const sharedJourney = { code: "ABCDEF123456", token: "a".repeat(48), id: "journey-test-123",
    phase: "active", wonEvent: null };
  const g = adventureAt("route-1-wild", 0, { sharedJourney });
  g.run('window.multiplayer = { draw() {}, storyBlockReason() { return ""; } }; Math.random = () => 0; interactInWorld()');
  g.get("use-orb").dispatch("click");
  assert.equal(g.saved().campaign.nextEventIndex, 0);
  assert.equal(g.saved().campaign.sharedJourney.wonEvent, 0);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.equal(g.saved().orbs, 2);
  assert.equal(g.run("settleSharedJourney()"), true);
  assert.equal(g.saved().campaign.nextEventIndex, 1);
  assert.equal(g.saved().campaign.unlockedCreatureIds.filter((id) => id === "dunewing").length, 1);
});

test("shared victories stay pending across reload and apply rewards once", () => {
  const sharedJourney = { code: "ABCDEF123456", token: "a".repeat(48), id: "journey-test-123",
    phase: "active", wonEvent: null };
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1", sharedJourney });
  g.run(`window.multiplayer = { draw() {}, storyBlockReason() {
    return progress.campaign.sharedJourney.wonEvent === null ? "" : "Waiting for your friend.";
  } }`);
  g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); finishMatch(true)');
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  assert.equal(g.saved().campaign.badges, 0);
  assert.equal(g.saved().campaign.sharedJourney.wonEvent, 2);
  assert.equal(g.saved().wins, 1);
  g.run("interactInWorld()");
  assert.equal(g.run("state.active"), false);
  assert.match(g.get("world-message").textContent, /waiting/i);

  const restored = game(g.saved());
  restored.run("interactInWorld()");
  assert.equal(restored.run("state.active"), false);
  assert.match(restored.get("world-message").textContent, /shared journey/i);
  assert.equal(restored.run("settleSharedJourney()"), true);
  assert.equal(restored.saved().campaign.nextEventIndex, 3);
  assert.equal(restored.saved().campaign.badges, 1);
  assert.equal(restored.saved().campaign.sharedJourney.wonEvent, null);
  assert.equal(restored.run("settleSharedJourney()"), true);
  assert.equal(restored.saved().campaign.badges, 1);
  assert.equal(restored.saved().wins, 1);
});

test("ending a shared journey preserves an earned victory for solo play", () => {
  const sharedJourney = { code: "ABCDEF123456", token: "a".repeat(48), id: "journey-test-123",
    phase: "active", wonEvent: 2 };
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1", sharedJourney });
  assert.equal(g.run("settleSharedJourney(true)"), true);
  assert.equal(g.saved().campaign.sharedJourney, null);
  assert.equal(g.saved().campaign.nextEventIndex, 3);
  assert.equal(g.saved().campaign.badges, 1);
});

test("a failed shared-progress save does not consume the pending victory", () => {
  const sharedJourney = { code: "ABCDEF123456", token: "a".repeat(48), id: "journey-test-123",
    phase: "active", wonEvent: 2 };
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1", sharedJourney });
  g.failSave(true);
  assert.equal(g.run("settleSharedJourney()"), false);
  assert.equal(g.run("progress.campaign.nextEventIndex"), 2);
  assert.equal(g.run("progress.campaign.badges"), 0);
  assert.equal(g.run("progress.campaign.sharedJourney.wonEvent"), 2);
  assert.ok(g.errors.length);
  g.failSave(false);
  assert.equal(g.run("settleSharedJourney()"), true);
  assert.equal(g.saved().campaign.nextEventIndex, 3);
  assert.equal(g.saved().campaign.badges, 1);
});

test("two full games sync a challenge without sharing their parties", async () => {
  const instance = server();
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${instance.address().port}`;
  const firstSave = adventureAt("route-1-wild", 0).saved();
  const secondSave = JSON.parse(JSON.stringify(firstSave));
  secondSave.campaign.starterCreatureId = "venom-court";
  secondSave.campaign.partyIds = ["venom-court"];
  secondSave.campaign.unlockedCreatureIds = ["venom-court"];
  secondSave.creatures = { "venom-court": { level: 80, xp: 0 } };
  const first = game(firstSave, base);
  const second = game(secondSave, base);
  try {
    await first.get("online-create").listeners.click[0]();
    second.get("online-code").value = first.get("online-code").value;
    await second.get("online-join").listeners.click[0]();
    await first.tick();
    await second.tick();
    first.get("online-sync").listeners.click[0]();
    assert.equal(first.get("online-consent").open, true);
    await first.get("online-consent-accept").listeners.click[0]();
    first.run('setGameMode("quick"); startMatch()');
    assert.equal(first.run("state.active"), false);
    first.run('setGameMode("adventure")');
    await second.tick();
    assert.equal(second.get("online-consent").open, true);
    await second.get("online-consent-accept").listeners.click[0]();
    await first.tick();
    first.run("interactInWorld()");
    first.failSave(true);
    first.run("finishMatch(true)");
    assert.match(first.get("battle-message").textContent, /could not be saved/i);
    await first.tick();
    await second.tick();
    assert.equal(first.saved().campaign.sharedJourney.wonEvent, null);
    assert.doesNotMatch(second.get("online-message").textContent, /friend won/i);
    first.failSave(false);
    await first.tick();
    await second.tick();
    assert.equal(first.saved().campaign.nextEventIndex, 0);
    assert.equal(second.saved().campaign.nextEventIndex, 0);
    assert.equal(first.saved().campaign.sharedJourney.wonEvent, 0);
    const restored = game(first.saved(), base);
    for (let attempt = 0; attempt < 100 && !restored.get("online-message").textContent.includes("Waiting for your friend"); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    assert.match(restored.get("online-message").textContent, /waiting for your friend/i);
    second.run("interactInWorld(); finishMatch(true)");
    await second.tick();
    await restored.tick();
    assert.equal(restored.saved().campaign.nextEventIndex, 1);
    assert.equal(second.saved().campaign.nextEventIndex, 1);
    assert.deepEqual(restored.saved().campaign.partyIds, ["rime-drake"]);
    assert.deepEqual(second.saved().campaign.partyIds, ["venom-court"]);
    assert.equal(restored.saved().wins, 1);
    assert.equal(second.saved().wins, 1);
    restored.run('travelToPlace(regionPlaces[1]); progress.campaign.world.x = 5; renderSelection(); interactInWorld(); finishMatch(true)');
    await restored.tick();
    assert.equal(restored.saved().campaign.sharedJourney.wonEvent, 1);
    await second.get("online-leave").listeners.click[0]();
    await restored.tick();
    assert.match(restored.get("online-message").textContent, /ended/i);
    assert.equal(restored.saved().campaign.nextEventIndex, 1);
    await restored.get("online-end-sync").listeners.click[0]();
    assert.equal(restored.saved().campaign.sharedJourney, null);
    assert.equal(restored.saved().campaign.nextEventIndex, 2);
    assert.equal(second.saved().campaign.nextEventIndex, 1);
  } finally {
    await new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve()));
  }
});

test("town gym, nursery and defeat preserve walkable location and progress", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  g.run('progress.campaign.world.x = 9; interactInWorld()');
  assert.match(g.get("world-message").textContent, /challenge the gym/i);
  g.run('progress.creatures["rime-drake"].hp = 1; progress.campaign.world.x = 3; progress.campaign.world.y = 2; interactInWorld()');
  assert.ok(g.saved().creatures["rime-drake"].hp > 1);
  g.run('progress.campaign.world.x = 6; interactInWorld(); finishMatch(false)');
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  assert.equal(g.saved().campaign.townId, "gym-town-1");
  g.run("interactInWorld(); finishMatch(true)");
  assert.equal(g.saved().campaign.nextEventIndex, 3);
  assert.equal(g.saved().campaign.badges, 1);
  assert.equal(g.saved().campaign.world.place, "gym-town-1");
  g.run('progress.campaign.world.x = 9; progress.campaign.world.y = 3; interactInWorld()');
  assert.equal(g.saved().campaign.world.place, "route-2-wild");
});

test("all campaign locations connect in order through the League and Heartroot", () => {
  const g = adventureAt("route-1-wild", 0);
  const count = g.run("regionPlaces.length");
  for (let i = 0; i < count; i++) {
    assert.equal(g.run("currentRegionPlace().eventIndex"), i);
    g.run('progress.campaign.world.x = currentRegionPlace().kind === "town" ? 6 : 5; progress.campaign.world.y = currentRegionPlace().kind === "town" ? 2 : 3; interactInWorld(); finishMatch(true)');
    assert.equal(g.run("progress.campaign.nextEventIndex"), i + 1);
    if (i < count - 1) g.run('progress.campaign.world.x = 9; progress.campaign.world.y = 3; interactInWorld()');
  }
  assert.equal(g.saved().campaign.world.place, "gloam-finale");
  assert.equal(g.saved().campaign.complete, true);
  g.run('progress.campaign.world.x = 0; interactInWorld()');
  assert.equal(g.saved().campaign.world.place, "champion");
});

test("legacy mid-campaign saves migrate to the corresponding walkable location", () => {
  const g = adventureAt("route-1-wild", 3, {
    townId: null,
    world: { phase: "explore", scene: "town", x: 2, y: 2, journeyStarted: true }
  });
  assert.equal(g.run("progress.campaign.world.place"), "route-2-wild");
  assert.equal(g.get("world-screen").hidden, false);
  const restored = adventureAt("gloam-clue-1", 6);
  assert.equal(restored.run("progress.campaign.world.place"), "gloam-clue-1");
  const interruptedGym = adventureAt("gym-town-1", 2);
  assert.equal(interruptedGym.run("progress.campaign.townId"), "gym-town-1");
});

test("region exits, encounters, and town facilities are reachable on foot", () => {
  const g = game();
  const reachable = g.run(`(() => {
    const queue = [{x: 1, y: 3}], seen = new Set(["1,3"]);
    for (const point of queue) {
      for (const direction of ["up", "down", "left", "right"]) {
        const next = fernlightWorld.nextPosition("region", point.x, point.y, direction, true);
        if (next && !seen.has(next.x + "," + next.y)) {
          seen.add(next.x + "," + next.y);
          queue.push(next);
        }
      }
    }
    return ["0,3", "9,3", "5,3", "3,2", "6,2", "1,5", "3,5", "6,5", "8,5"].every((tile) => seen.has(tile));
  })()`);
  assert.equal(reachable, true);
});

test("region art carries Asterwild's elemental and Heartroot story motifs", () => {
  const g = game();
  const woodland = g.run('fernlightWorld.regionSvg({id:"route-1-wild", kind:"wild", art:"forest"})');
  const storm = g.run('fernlightWorld.regionSvg({id:"storm-crossing", kind:"story", art:"storm"})');
  const sanctuary = g.run('fernlightWorld.regionSvg({id:"gloam-finale", kind:"villain", art:"bellvine"})');
  for (const area of ["forest", "water", "frost", "cliffs", "bellvine", "storm", "mire", "caldera"]) {
    const artwork = g.run(`fernlightWorld.regionSvg({id:"test-area", kind:"wild", art:"${area}"})`);
    assert.ok(fs.existsSync(path.join(root, "art", "areas", `${area}.png`)));
    assert.ok(artwork.includes(`<image href="art/areas/${area}.png"`));
  }

  assert.match(woodland, /ASTERWILD/);
  assert.match(woodland, /FERNLIGHT WOODLAND/);
  assert.match(storm, /THUNDERBLOOM RIDGE/);
  assert.match(storm, /stroke="#b89ad6"/);
  assert.match(sanctuary, /HEARTROOT/);
  assert.match(sanctuary, /GLOAM ACCORD/);
});

test("world bounds, reachable destinations and legacy saves are valid", () => {
  const g = game();
  assert.equal(g.run('fernlightWorld.nextPosition("house", 4, 3, "left").x'), 3);
  assert.equal(g.run('fernlightWorld.nextPosition("house", 2, 3, "up")'), null);
  assert.equal(g.run('fernlightWorld.actionAt("town", 5, 2)'), "laboratory");
  assert.equal(g.run('fernlightWorld.actionAt("town", 7, 2)'), "nursery");
  assert.equal(g.run('fernlightWorld.actionAt("town", 9, 3)'), "route");
  assert.equal(g.run('fernlightWorld.normalizeWorld(null, true).avatar.style'), "boy");
  assert.equal(g.run('fernlightWorld.normalizeAvatar({style:"girl", age:121, skin:"tan", hair:"brown"})'), null);
});
