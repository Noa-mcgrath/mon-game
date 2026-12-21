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
  getContext(type) {
    if (type !== "2d") return null;
    if (!this.context) {
      this.context = {
        fillCount: 0, labels: [], labelPositions: [], polygons: [], rectangles: [], points: [], strokes: [], transforms: [],
        setTransform(...values) { this.transforms.push(values); }, clearRect() {},
        fillRect(...values) { this.rectangles.push({ color: this.fillStyle, values }); },
        beginPath() { this.points = []; },
        moveTo(x, y) { this.points.push([x, y]); }, lineTo(x, y) { this.points.push([x, y]); }, closePath() {},
        fill() {
          this.fillCount++;
          if (this.points.length >= 3) this.polygons.push({ color: this.fillStyle, points: this.points });
        }, stroke() {
          this.strokes.push({ color: this.strokeStyle, width: this.lineWidth,
            points: this.points.map((point) => [...point]) });
        }, arc() {}, ellipse() {},
        createLinearGradient() { return { addColorStop() {} }; },
        fillText(text, x, y) { this.labels.push(text); this.labelPositions.push({ text, x, y }); }
      };
    }
    return this.context;
  }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  dispatch(type, extra = {}) {
    for (const callback of this.listeners[type] || []) {
      callback({ target: this, preventDefault() {}, ...extra });
    }
  }
  querySelector(selector) {
    if (selector === ".world-avatar") return this.children.find((child) => child.className === "world-avatar");
    if (selector === ".world-partner") return this.children.find((child) => child.className === "world-partner") || null;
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
  assert.equal(g.get("world-map").querySelector(".world-partner"), null);
  assert.equal(g.get("screen-fade").hidden, false);
  assert.deepEqual(g.saved().campaign.world.avatar, { style: "girl", age: 17, skin: "deep", hair: "silver" });
  assert.match(g.get("world-message").textContent, /wake up at home/i);

  g.directions[2].dispatch("click");
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  g.get("world-interact").dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "house");
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  g.directions[2].dispatch("click");
  for (let i = 0; i < 17; i++) g.directions[3].dispatch("click");
  g.get("world-interact").dispatch("click");
  assert.match(g.get("world-message").textContent, /choose a starter/i);
  assert.equal(g.saved().campaign.world.journeyStarted, false);
  for (let i = 0; i < 14; i++) g.directions[1].dispatch("click");
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "lab");
  assert.match(g.get("world-title").textContent, /Professor Narsturk's Lab/);
  g.directions[0].dispatch("click");
  g.directions[0].dispatch("click");
  g.directions[3].dispatch("click");
  g.get("world-interact").dispatch("click");
  assert.equal(g.get("onboarding-starters").hidden, false);
  g.get("starter-options").children[0].dispatch("click");
  g.get("confirm-starter").dispatch("click");
  assert.ok(g.saved().campaign.starterCreatureId);
  assert.equal(g.get("world-screen").hidden, false);
  assert.ok(g.get("world-map").querySelector(".world-partner"));

  g.directions[1].dispatch("click");
  for (let i = 0; i < 3; i++) g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  g.directions[2].dispatch("click");
  for (let i = 0; i < 14; i++) g.directions[3].dispatch("click");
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

test("neighbor homes and Professor Narsturk's lab can be entered, revisited, and exited", () => {
  const g = game({ creatures: { "rime-drake": { level: 1, xp: 0 } }, campaign: {
    started: true, introComplete: true, starterCreatureId: "rime-drake",
    unlockedCreatureIds: ["rime-drake"], partyIds: ["rime-drake"], townId: "fernlight",
    world: { phase: "explore", scene: "town", x: 3, y: 5, journeyStarted: true }
  } });
  g.get("world-interact").dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "neighbor-house");
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  assert.equal(g.saved().campaign.world.x, 3);
  assert.equal(g.saved().campaign.world.y, 5);

  g.run("progress.campaign.world.x = 5; progress.campaign.world.y = 2");
  g.get("world-interact").dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "lab");
  g.directions[0].dispatch("click");
  g.directions[0].dispatch("click");
  g.directions[3].dispatch("click");
  g.get("world-interact").dispatch("click");
  assert.match(g.get("world-message").textContent, /Professor Narsturk: Chipling/);

  const reloaded = game(g.saved());
  assert.equal(reloaded.saved().campaign.world.scene, "lab");
  reloaded.directions[1].dispatch("click");
  for (let i = 0; i < 3; i++) reloaded.directions[2].dispatch("click");
  assert.equal(reloaded.saved().campaign.world.scene, "town");
  assert.equal(reloaded.saved().campaign.world.x, 5);
  assert.equal(reloaded.saved().campaign.world.y, 2);

  const regionalHouse = adventureAt("gym-town-1", 2, { townId: "gym-town-1",
    world: { phase: "explore", scene: "region", place: "gym-town-1", x: 3, y: 5, journeyStarted: true } });
  regionalHouse.get("world-interact").dispatch("click");
  assert.equal(regionalHouse.saved().campaign.world.scene, "neighbor-house");
  const regionalReload = game(regionalHouse.saved());
  assert.equal(regionalReload.saved().campaign.world.returnPosition.scene, "region");
  assert.equal(regionalReload.saved().campaign.world.returnPosition.place, "gym-town-1");
  regionalReload.directions[2].dispatch("click");
  assert.equal(regionalReload.saved().campaign.world.scene, "region");
  assert.equal(regionalReload.saved().campaign.world.place, "gym-town-1");
  assert.equal(regionalReload.saved().campaign.world.x, 3);
  assert.equal(regionalReload.saved().campaign.world.y, 5);
});

test("walking into home, lab and neighbor doors enters and exits without a loop", () => {
  const g = adventureAt("gym-town-1", 2);
  g.run('travelToFernlight(); progress.campaign.world.x = 2; progress.campaign.world.y = 3; renderSelection()');
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "house");
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  assert.equal(g.saved().campaign.world.x, 2);
  assert.equal(g.saved().campaign.world.y, 2);
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");

  g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 3');
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "lab");
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  assert.equal(g.saved().campaign.world.x, 5);

  g.run('progress.campaign.world.x = 3; progress.campaign.world.y = 6');
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "neighbor-house");
  const reloaded = game(g.saved());
  reloaded.directions[2].dispatch("click");
  assert.equal(reloaded.saved().campaign.world.scene, "town");
  assert.equal(reloaded.saved().campaign.world.x, 3);
  assert.equal(reloaded.saved().campaign.world.y, 5);
});

test("a save on an interior doorway can leave by walking into the door", () => {
  const g = adventureAt("gym-town-1", 2);
  g.run('travelToFernlight(); progress.campaign.world.x = 2; progress.campaign.world.y = 3');
  g.directions[0].dispatch("click");
  g.run('progress.campaign.world.y = 5; saveProgress()');
  const reloaded = game(g.saved());
  assert.equal(reloaded.saved().campaign.world.scene, "house");
  reloaded.directions[2].dispatch("click");
  assert.equal(reloaded.saved().campaign.world.scene, "town");
  assert.equal(reloaded.saved().campaign.world.x, 2);
});

test("every building exit handles walking into the door and saved doorway collisions", () => {
  const exits = [
    ["house", "town", null, 2, 2],
    ["neighbor-house", "town", null, 3, 5],
    ["lab", "town", null, 5, 2],
    ["nursery", "town", null, 7, 2],
    ["nursery", "region", "gym-town-1", 3, 2],
    ["shop", "town", null, 1, 5],
    ["shop", "region", "gym-town-1", 1, 5],
    ["gym", "region", "gym-town-1", 6, 2]
  ];
  for (const [scene, originScene, place, x, y] of exits) {
    for (const doorwayY of [4, 5]) {
      const g = adventureAt("gym-town-1", 2, {
        townId: place || "fernlight",
        world: { version: 2, phase: "explore", scene, x: 4, y: doorwayY, journeyStarted: true,
          returnPosition: { scene: originScene, place, x, y } }
      });
      if (doorwayY === 5) {
        g.directions[1].dispatch("click");
        assert.equal(g.run("progress.campaign.world.scene"), scene);
      }
      g.directions[2].dispatch("click");
      assert.equal(g.saved().campaign.world.scene, originScene, `${scene} from y=${doorwayY}`);
      assert.equal(g.saved().campaign.world.place, place);
      assert.equal(g.saved().campaign.world.x, x);
      assert.equal(g.saved().campaign.world.y, y);
      g.directions[2].dispatch("click");
      assert.equal(g.run("progress.campaign.world.scene"), originScene);
    }
  }
});

test("the lab marks its exit and its directions lead from every valid position to the door", () => {
  const g = adventureAt("gym-town-1", 2);
  g.run('travelToFernlight(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  const canvas = g.get("world-map").children[0];
  assert.ok(canvas.context.labels.includes("EXIT"));
  assert.ok(canvas.context.polygons.some((polygon) => polygon.color === "#477d62"));
  assert.match(g.get("world-objective").textContent, /press down/i);

  assert.equal(g.run(`(() => {
    const world = progress.campaign.world;
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 10; x++) {
        if (fernlightWorld.isBlocked("lab", x, y)) continue;
        world.scene = "lab"; world.x = x; world.y = y;
        world.returnPosition = { scene: "town", place: null, x: 5, y: 2 };
        renderWorld();
        while (world.x !== 4) {
          const direction = world.x < 4 ? "right" : "left";
          if (!$("world-objective").textContent.toLowerCase().includes(direction)) return false;
          const before = world.x;
          moveInWorld(direction);
          if (world.x === before) return false;
        }
        while (world.scene === "lab") {
          if (!$("world-objective").textContent.includes("Down")) return false;
          const before = world.y;
          moveInWorld("down");
          if (world.scene === "lab" && world.y === before) return false;
        }
        if (world.scene !== "town" || world.x !== 5 || world.y !== 2) return false;
      }
    }
    return true;
  })()`), true);
});

test("walking into store, nursery and gym doors enters usable interiors", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  g.run('progress.campaign.world.x = 1; progress.campaign.world.y = 6');
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "shop");
  g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.equal(g.get("monstore").hidden, false);
  g.get("close-monstore").dispatch("click");
  g.run('progress.campaign.world.x = 4; progress.campaign.world.y = 4');
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "region");

  g.run('progress.creatures["rime-drake"].hp = 1; progress.campaign.world.x = 3; progress.campaign.world.y = 3');
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "nursery");
  g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.ok(g.saved().creatures["rime-drake"].hp > 1);
  assert.match(g.get("world-message").textContent, /restored/i);

  g.run('progress.campaign.world.x = 4; progress.campaign.world.y = 4');
  g.directions[2].dispatch("click");
  g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 3');
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "gym");
  g.directions[0].dispatch("click");
  g.directions[3].dispatch("click");
  assert.equal(g.run("state.active"), true);
  assert.equal(g.run("state.currentEvent.type"), "gym");

  const wild = adventureAt("route-1-wild", 0);
  wild.run('progress.campaign.world.x = 4; progress.campaign.world.y = 3');
  wild.directions[3].dispatch("click");
  assert.equal(wild.run("state.active"), false);
  wild.get("world-interact").dispatch("click");
  assert.equal(wild.run("state.active"), true);
});

test("a locked gym explains why the leader cannot be challenged", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  g.run('progress.campaign.nextEventIndex = 0; progress.campaign.world.x = 6; progress.campaign.world.y = 3');
  g.directions[0].dispatch("click");
  assert.equal(g.run("state.active"), false);
  g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.match(g.get("world-message").textContent, /not yet available/i);
});

test("trainers challenge players in range and line of sight, but not through obstacles", () => {
  const g = adventureAt("route-1-wild", 1);
  g.run('progress.campaign.world.x = 7; progress.campaign.world.y = 6');
  g.directions[3].dispatch("click");
  assert.equal(g.run("state.active"), false);
  g.directions[2].dispatch("click");
  assert.equal(g.run("state.active"), true);
  assert.equal(g.run("state.currentEvent.id"), "route-1-trainer");

  const blocked = adventureAt("route-1-wild", 1);
  blocked.run(`{
    const trainer = currentRegionPlace().landmarks.find((entry) => entry.kind === "trainer");
    trainer.x = 12; trainer.y = 5;
    progress.campaign.world.x = 11; progress.campaign.world.y = 3;
  }`);
  blocked.directions[3].dispatch("click");
  assert.equal(blocked.run("state.active"), false);
});

test("trainer rematches unlock after the finale and remain on cooldown for 24 hours after each win", () => {
  const g = adventureAt("route-1-wild", 1);
  g.run('Date.now = () => 2000000000000; progress.campaign.world.x = 8; progress.campaign.world.y = 6');
  g.directions[2].dispatch("click");
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.trainerVictories["route-1-trainer"], 2000000000000);
  g.run('Date.now = () => 2000086400000; progress.campaign.world.x = 8; progress.campaign.world.y = 6');
  g.directions[2].dispatch("click");
  assert.equal(g.run("state.active"), false);

  g.run('progress.campaign.complete = true; progress.campaign.nextEventIndex = campaignEvents.length; saveProgress()');
  const reloaded = game(g.saved());
  reloaded.run('Date.now = () => 2000086399999; progress.campaign.world.x = 8; progress.campaign.world.y = 6');
  reloaded.directions[2].dispatch("click");
  assert.equal(reloaded.run("state.active"), false);
  reloaded.run('Date.now = () => 2000086400000; progress.campaign.world.x = 8; progress.campaign.world.y = 6');
  reloaded.directions[2].dispatch("click");
  assert.equal(reloaded.run("state.currentEvent.replay"), true);
  reloaded.run("finishMatch(true)");
  assert.equal(reloaded.saved().campaign.nextEventIndex, reloaded.run("campaignEvents.length"));
  assert.equal(reloaded.saved().campaign.trainerVictories["route-1-trainer"], 2000086400000);
  reloaded.run('progress.campaign.world.x = 8; progress.campaign.world.y = 6');
  reloaded.directions[2].dispatch("click");
  assert.equal(reloaded.run("state.active"), false);
});

test("fast travel to a trainer starts the encounter, and Gym Leader rematches award no extra badge", () => {
  const route = adventureAt("route-1-wild", 1);
  route.get("world-menu").dispatch("click");
  const trainerStop = route.get("campaign-map").children.find((stop) => stop.children[1]?.textContent === "Rookie Noel");
  trainerStop.dispatch("click");
  assert.equal(route.run("state.currentEvent.id"), "route-1-trainer");

  const gym = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  gym.run(`Date.now = () => 2000086400000;
    progress.campaign.complete = true;
    progress.campaign.nextEventIndex = campaignEvents.length;
    progress.campaign.badges = 8;
    progress.campaign.trainerVictories["gym-1"] = 2000000000000;
    progress.campaign.world.x = 6; progress.campaign.world.y = 3`);
  gym.directions[0].dispatch("click");
  gym.directions[0].dispatch("click");
  gym.directions[3].dispatch("click");
  assert.equal(gym.run("state.currentEvent.replay"), true);
  gym.run("finishMatch(true)");
  assert.equal(gym.saved().campaign.badges, 8);
  assert.equal(gym.saved().campaign.trainerVictories["gym-1"], 2000086400000);
});

test("new building interiors and return doors survive a reload", () => {
  for (const [x, scene] of [[1, "shop"], [3, "nursery"], [6, "gym"]]) {
    const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
    g.run(`progress.campaign.world.x = ${x}; progress.campaign.world.y = ${x === 1 ? 6 : 3}`);
    g.directions[0].dispatch("click");
    assert.equal(g.saved().campaign.world.scene, scene);
    const reloaded = game(g.saved());
    assert.equal(reloaded.run("progress.campaign.world.scene"), scene);
    reloaded.directions[2].dispatch("click");
    assert.equal(reloaded.saved().campaign.world.scene, "region");
    assert.equal(reloaded.saved().campaign.world.place, "gym-town-1");
    assert.equal(reloaded.saved().campaign.world.x, x);
  }
});

test("automatic door and route movement does not greet a nearby multiplayer friend", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  g.run(`window.multiplayer = { draw() {}, interactWithFriend() { return true; } };
    progress.campaign.world.x = 3; progress.campaign.world.y = 6`);
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "neighbor-house");
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "region");
  g.get("world-interact").dispatch("click");
  assert.match(g.get("world-message").textContent, /greet your friend/i);
  g.run('progress.campaign.world.x = 1; progress.campaign.world.y = 3');
  g.directions[1].dispatch("click");
  assert.notEqual(g.saved().campaign.world.place, "gym-town-1");
});

test("Monstores in Fernlight and gym towns sell orbs, persist balances, and reject failed saves", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  assert.equal(g.run("progress.coins"), 300);
  assert.equal(g.run("progress.orbs"), 3);
  g.run('progress.campaign.world.x = 1; progress.campaign.world.y = 5; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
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
  g.run('travelToFernlight(); progress.campaign.world.x = 1; progress.campaign.world.y = 5; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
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
      progress.campaign.world.x = 5;
      progress.campaign.world.y = 2;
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

test("the world menu and resume preserve the adventure and show battle results", () => {
  const g = adventureAt("route-1-wild", 0);
  const originalWorld = JSON.stringify(g.run("progress.campaign.world"));
  g.get("world-menu").dispatch("click");
  assert.equal(g.get("world-screen").hidden, true);
  assert.equal(g.get("resume-adventure").hidden, false);
  assert.equal(g.get("game-content").hidden, false);
  assert.equal(g.get("game-content").inert, false);
  assert.equal(JSON.stringify(g.run("progress.campaign.world")), originalWorld);
  g.run("renderSelection()");
  assert.equal(g.get("world-screen").hidden, true);
  g.get("resume-adventure").dispatch("click");
  assert.equal(g.get("world-screen").hidden, false);
  assert.equal(g.get("game-content").inert, true);
  assert.equal(g.get("resume-adventure").hidden, true);
  assert.equal(JSON.stringify(g.run("progress.campaign.world")), originalWorld);

  g.run("interactInWorld(); finishMatch(true)");
  assert.equal(g.get("world-screen").hidden, true);
  assert.equal(g.get("resume-adventure").hidden, false);
  assert.match(g.get("battle-message").textContent, /victory/i);
  g.get("return-to-map").dispatch("click");
  assert.equal(g.get("world-screen").hidden, false);
  assert.equal(g.saved().campaign.nextEventIndex, 1);
});

test("the world menu works before choosing a starter without unlocking the campaign dashboard", () => {
  const g = game({ campaign: {
    started: true, introComplete: true,
    world: { phase: "explore", scene: "house", x: 4, y: 3,
      avatar: { style: "boy", age: 12, skin: "warm", hair: "brown" } }
  } });
  g.get("world-menu").dispatch("click");
  assert.equal(g.get("world-screen").hidden, true);
  assert.equal(g.get("game-content").hidden, true);
  assert.equal(g.get("resume-adventure").hidden, false);
  g.get("resume-adventure").dispatch("click");
  assert.equal(g.get("world-screen").hidden, false);
});

test("the player and NPCs use distinct illustrated character designs", () => {
  const g = adventureAt("route-1-wild", 0);
  const map = g.get("world-map");
  const avatar = () => map.children.find((child) => child.className === "world-avatar");
  const person = (name) => map.children.find((child) => child.className === "world-avatar world-npc" && child["aria-label"] === name);
  const trainer = person("Rookie Noel");
  assert.ok(trainer);
  assert.notEqual(trainer.innerHTML, avatar().innerHTML);
  assert.match(avatar().innerHTML, /viewBox="0 0 120 190"/);
  assert.match(avatar().innerHTML, /linearGradient/);
  const position = g.run(`(() => {
    const npc = fernlightWorld.peopleAt(progress.campaign.world, regionAreas).find((entry) => entry.name === "Rookie Noel");
    return fernlightWorld.avatarPosition(npc.x, npc.y, fernlightWorld.cameraFor(progress.campaign.world, regionAreas));
  })()`);
  assert.equal(trainer.style.left, `${position.left}%`);
  assert.equal(trainer.style.top, `${position.top}%`);
  assert.equal(g.run(`regionAreas.every((area) => {
    const world = { scene: "region", place: area.id, x: 5, y: 3 };
    const people = fernlightWorld.peopleAt(world, regionAreas);
    return area.landmarks.filter((entry) => ["trainer", "elite", "champion"].includes(entry.kind))
      .every((entry) => people.some((person) => person.name === entry.title && person.x === entry.x && person.y === entry.y));
  })`), true);

  g.run(`progress.campaign.world.avatar = { style: "girl", age: 20, skin: "deep", hair: "silver" };
    progress.campaign.world.scene = "lab"; progress.campaign.world.place = null; renderWorld()`);
  assert.notEqual(person("Professor Narsturk").innerHTML, avatar().innerHTML);
  assert.notEqual(person("Professor Narsturk").innerHTML, trainer.innerHTML);
  assert.equal(person("Rookie Noel"), undefined);
  assert.match(avatar().innerHTML, /stop-color="#c9ced1"/);
});

test("the introduction uses Professor Narsturk's default character design", () => {
  const g = game();
  g.get("begin-adventure").dispatch("click");
  assert.equal(g.get("professor-sprite").innerHTML,
    g.run('fernlightWorld.avatarSvg(fernlightWorld.defaultAvatar, "professor")'));
});

test("illustrated avatars preserve appearance choices and use distinct gradients", () => {
  const g = game();
  const boy = g.run('fernlightWorld.avatarSvg({ style: "boy", age: 12, skin: "light", hair: "black" })');
  const girl = g.run('fernlightWorld.avatarSvg({ style: "girl", age: 17, skin: "deep", hair: "silver" })');
  assert.match(boy, /stop-color="#f5d2b7"/);
  assert.match(boy, /stop-color="#24242b"/);
  assert.match(girl, /stop-color="#603b31"/);
  assert.match(girl, /stop-color="#c9ced1"/);
  assert.match(boy, /id="avatar-player-boy-light-black-skin"/);
  assert.match(girl, /id="avatar-player-girl-deep-silver-skin"/);
  assert.notEqual(boy, girl);
});

test("the lead Mon follows successful steps and stays put when movement is blocked", () => {
  const g = adventureAt("route-1-wild", 0);
  const follower = () => g.get("world-map").querySelector(".world-partner");
  const assertFollowerAt = (x, y) => {
    const position = g.run(`fernlightWorld.avatarPosition(${x}, ${y}, fernlightWorld.cameraFor(progress.campaign.world, regionAreas))`);
    assert.equal(follower().style.left, `${position.left}%`);
    assert.equal(follower().style.top, `${position.top}%`);
  };
  assert.equal(g.run("partnerPosition.x"), 5);
  assert.equal(g.run("partnerPosition.y"), 4);
  assert.equal(follower().children[0].alt, "Aurorawyrm");
  assertFollowerAt(5, 4);

  g.directions[3].dispatch("click");
  assertFollowerAt(5, 3);
  g.directions[0].dispatch("click");
  assertFollowerAt(6, 3);
  g.directions[0].dispatch("click");
  assertFollowerAt(6, 3);

  g.run("renderWorld()");
  assertFollowerAt(6, 3);
});

test("partner changes, empty parties, and location changes update the follower", () => {
  const g = adventureAt("route-1-wild", 0);
  const follower = () => g.get("world-map").querySelector(".world-partner");
  const assertFollowerProjected = () => {
    const position = g.run("fernlightWorld.avatarPosition(partnerPosition.x, partnerPosition.y, fernlightWorld.cameraFor(progress.campaign.world, regionAreas))");
    assert.equal(follower().style.left, `${position.left}%`);
    assert.equal(follower().style.top, `${position.top}%`);
  };
  g.run(`progress.campaign.unlockedCreatureIds.push("dunewing");
    state.team.push(creatures.find((creature) => creature.id === "dunewing"));
    renderSelection()`);
  g.get("roster-list").children[g.run('creatures.findIndex((creature) => creature.id === "rime-drake")')].dispatch("click");
  assert.equal(follower().children[0].alt, "Dunlet");
  assert.equal(g.saved().campaign.partyIds[0], "dunewing");

  g.run("travelToFernlight(); renderWorld()");
  assertFollowerProjected();
  g.run("interactInWorld()");
  assert.equal(g.run("progress.campaign.world.scene"), "house");
  assertFollowerProjected();

  g.run("state.team = []; renderSelection()");
  assert.equal(follower(), null);
});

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

test("one route holds separate gated encounters, allows exploration, and permits revisits", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('progress.campaign.world.x = 19; interactInWorld()');
  assert.match(g.get("world-message").textContent, /complete this area's challenges/i);
  g.run('progress.campaign.world.x = 11; progress.campaign.world.y = 7; interactInWorld()');
  assert.match(g.get("world-message").textContent, /not yet available/i);
  assert.equal(g.run("state.active"), false);
  g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 3; interactInWorld()');
  assert.equal(g.run("state.active"), true);
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.nextEventIndex, 1);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
  g.get("resume-adventure").dispatch("click");
  g.run('progress.campaign.world.x = 19; interactInWorld()');
  assert.match(g.get("world-message").textContent, /Rookie Noel/);
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
  g.run('progress.campaign.world.x = 5; interactInWorld(); finishMatch(true)');
  assert.equal(g.saved().campaign.nextEventIndex, 1);
  g.get("resume-adventure").dispatch("click");
  g.run('progress.campaign.world.x = 11; progress.campaign.world.y = 7; interactInWorld(); finishMatch(true)');
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  g.get("resume-adventure").dispatch("click");
  g.run('progress.campaign.world.x = 18; progress.campaign.world.y = 3; moveInWorld("right")');
  assert.equal(g.saved().campaign.world.place, "gym-town-1");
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
  g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld(); finishMatch(true)');
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  assert.equal(g.saved().campaign.badges, 0);
  assert.equal(g.saved().campaign.sharedJourney.wonEvent, 2);
  assert.equal(g.saved().wins, 1);
  g.get("resume-adventure").dispatch("click");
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
    first.run('progress.campaign.world.x = 14; progress.campaign.world.y = 8; renderWorld()');
    second.run('progress.campaign.world.x = 9; progress.campaign.world.y = 7; renderWorld()');
    await first.tick();
    await second.tick();
    await first.tick();
    const friend = second.get("world-map").querySelector(".friend-avatar");
    assert.ok(friend, "friends remain visible across outdoor protocol chunks");
    const projected = second.run("fernlightWorld.avatarPosition(14, 8, fernlightWorld.cameraFor(progress.campaign.world, regionAreas))");
    assert.equal(friend.style.left, `${projected.left}%`);
    assert.equal(friend.style.top, `${projected.top}%`);
    first.run('progress.campaign.world.x = 5; progress.campaign.world.y = 3; renderWorld()');
    second.run('progress.campaign.world.x = 5; progress.campaign.world.y = 4; renderWorld()');
    await second.tick();
    await first.tick();
    first.get("world-menu").dispatch("click");
    assert.equal(first.run("window.multiplayer.friendInLineOfSight()"), true);
    await first.tick();
    await second.tick();
    assert.ok(second.get("world-map").querySelector(".friend-avatar"));
    first.get("resume-adventure").dispatch("click");
    first.run('progress.campaign.world.x = 5; progress.campaign.world.y = 3; renderWorld()');
    second.run('progress.campaign.world.x = 5; progress.campaign.world.y = 9; renderWorld()');
    first.get("online-sync").listeners.click[0]();
    assert.equal(first.get("online-consent").open, true);
    await first.get("online-consent-accept").listeners.click[0]();
    first.run('setGameMode("quick"); startMatch()');
    assert.equal(first.run("state.active"), false);
    first.run('setGameMode("adventure")');
    await second.tick();
    assert.equal(second.get("online-consent").open, true);
    await second.get("online-consent-accept").listeners.click[0]();
    second.run('progress.campaign.world.scene = "town"; progress.campaign.world.place = null; progress.campaign.world.x = 5; progress.campaign.world.y = 3; renderWorld()');
    await second.tick();
    await first.tick();
    assert.equal(first.run("window.multiplayer.friendInLineOfSight()"), false);
    first.run("startMatch()");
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
    restored.run('progress.campaign.world.x = 8; progress.campaign.world.y = 4; renderWorld()');
    second.run('progress.campaign.world.x = 5; progress.campaign.world.y = 3; renderWorld()');
    await restored.tick();
    await second.tick();
    second.run("startMatch(); finishMatch(true)");
    await second.tick();
    await restored.tick();
    assert.equal(restored.saved().campaign.nextEventIndex, 1);
    assert.equal(second.saved().campaign.nextEventIndex, 1);
    assert.deepEqual(restored.saved().campaign.partyIds, ["rime-drake"]);
    assert.deepEqual(second.saved().campaign.partyIds, ["venom-court"]);
    assert.equal(restored.saved().wins, 1);
    assert.equal(second.saved().wins, 1);
    restored.run('travelToPlace(regionPlaces[1]); progress.campaign.world.x = 11; progress.campaign.world.y = 7; renderSelection(); startMatch(); finishMatch(true)');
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
  g.run('progress.campaign.world.x = 19; interactInWorld()');
  assert.match(g.get("world-message").textContent, /Brackenport Gym/i);
  g.run('progress.creatures["rime-drake"].hp = 1; progress.campaign.world.x = 3; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.ok(g.saved().creatures["rime-drake"].hp > 1);
  g.run('progress.campaign.world.x = 4; progress.campaign.world.y = 4; moveInWorld("down"); progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld(); finishMatch(false)');
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  assert.equal(g.saved().campaign.townId, "gym-town-1");
  g.get("resume-adventure").dispatch("click");
  g.run("interactInWorld(); finishMatch(true)");
  assert.equal(g.saved().campaign.nextEventIndex, 3);
  assert.equal(g.saved().campaign.badges, 1);
  assert.equal(g.saved().campaign.world.scene, "gym");
  g.get("resume-adventure").dispatch("click");
  g.run('progress.campaign.world.x = 4; progress.campaign.world.y = 4; moveInWorld("down")');
  assert.equal(g.saved().campaign.world.place, "gym-town-1");
  g.run('progress.campaign.world.x = 18; progress.campaign.world.y = 3; moveInWorld("right")');
  assert.equal(g.saved().campaign.world.place, "route-2-wild");
});

test("all campaign locations connect in order through the League and Heartroot", () => {
  const g = adventureAt("route-1-wild", 0);
  const count = g.run("campaignEvents.length");
  for (let i = 0; i < count; i++) {
    assert.equal(g.run(`currentRegionPlace().eventIndices.includes(${i})`), true);
    g.run(`{
      const landmark = currentRegionPlace().landmarks.find((entry) => entry.eventIndex === ${i});
      progress.campaign.world.x = landmark.x; progress.campaign.world.y = landmark.y;
      interactInWorld();
      if (landmark.kind === "gym") {
        progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld();
      }
      finishMatch(true);
      resumeAdventure();
      if (landmark.kind === "gym") {
        progress.campaign.world.x = 4; progress.campaign.world.y = 4; moveInWorld("down");
      }
    }`);
    assert.equal(g.run("progress.campaign.nextEventIndex"), i + 1);
    if (i < count - 1 && g.run("currentRegionPlace().eventIndices.at(-1)") === i) {
      g.run('progress.campaign.world.x = 18; progress.campaign.world.y = 3; moveInWorld("right")');
    }
  }
  assert.equal(g.saved().campaign.world.place, "gloam-finale");
  assert.equal(g.saved().campaign.complete, true);
  g.run('progress.campaign.world.x = 1; progress.campaign.world.y = 3; moveInWorld("left")');
  assert.equal(g.saved().campaign.world.place, "elite-1");
});

test("legacy mid-campaign saves migrate to the corresponding walkable location", () => {
  const g = adventureAt("route-1-wild", 3, {
    townId: null,
    world: { phase: "explore", scene: "town", x: 2, y: 2, journeyStarted: true }
  });
  assert.equal(g.run("progress.campaign.world.place"), "route-2-wild");
  assert.equal(g.get("world-screen").hidden, false);
  const restored = adventureAt("gloam-clue-1", 6);
  assert.equal(restored.run("progress.campaign.world.place"), "gym-town-2");
  assert.equal(restored.run("progress.campaign.world.x"), 11);
  assert.equal(restored.run("progress.campaign.world.y"), 7);
  const interruptedGym = adventureAt("gym-town-1", 2);
  assert.equal(interruptedGym.run("progress.campaign.townId"), "gym-town-1");
});

test("all old event IDs migrate to shared-area landmarks without changing milestones or rewards", () => {
  const g = game();
  const result = g.run(`campaignEvents.every((event, eventIndex) => {
    const area = regionPlaces[eventIndex];
    const saved = {
      started: true, introComplete: true, starterCreatureId: "rime-drake",
      unlockedCreatureIds: ["rime-drake", "dunewing"], partyIds: ["dunewing", "rime-drake"],
      nextEventIndex: eventIndex, badges: 4, clues: 2, townId: null,
      world: { phase: "explore", scene: "region",
        place: event.type === "gym" ? area.id : event.id, x: event.type === "gym" ? 6 : 5,
        y: event.type === "gym" ? 2 : 3, journeyStarted: true }
    };
    const restored = normalizeCampaign(saved);
    const landmark = area.landmarks.find((entry) => entry.eventIndex === eventIndex);
    return restored.world.place === area.id && restored.world.x === landmark.x &&
      restored.world.y === landmark.y && restored.nextEventIndex === eventIndex &&
      restored.badges === 4 && restored.clues === 2 &&
      restored.partyIds.join() === saved.partyIds.join();
  })`);
  assert.equal(result, true);
});

test("expanded-area positions and interior return points survive reload unchanged", () => {
  const g = adventureAt("route-1-trainer", 1);
  assert.equal(g.run("progress.campaign.world.place"), "route-1-wild");
  assert.equal(g.run("progress.campaign.world.x"), 11);
  assert.equal(g.run("progress.campaign.world.y"), 7);
  g.run('progress.campaign.world.x = 15; progress.campaign.world.y = 9; saveProgress()');
  const restored = game(g.saved());
  assert.equal(restored.run("progress.campaign.world.x"), 15);
  assert.equal(restored.run("progress.campaign.world.y"), 9);
  assert.equal(restored.saved().campaign.world.version, 2);
  const interior = adventureAt("gym-town-2", 6, {
    world: { version: 2, phase: "explore", scene: "neighbor-house", x: 4, y: 4, journeyStarted: true,
      returnPosition: { scene: "region", place: "gym-town-2", x: 15, y: 9 } }
  });
  interior.directions[2].dispatch("click");
  assert.equal(interior.saved().campaign.world.place, "gym-town-2");
  assert.equal(interior.saved().campaign.world.x, 15);
  assert.equal(interior.saved().campaign.world.y, 9);
});

test("expanded movement pans terrain and landmarks while keeping the player camera-centered", () => {
  const g = adventureAt("route-1-wild", 0);
  const before = g.run("fernlightWorld.cameraFor(progress.campaign.world, regionAreas)");
  const avatarBefore = { ...g.get("world-map").querySelector(".world-avatar").style };
  const transformsBefore = g.get("world-map").children[0].getContext("2d").transforms;
  for (let i = 0; i < 9; i++) g.directions[3].dispatch("click");
  for (let i = 0; i < 4; i++) g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.x, 14);
  assert.equal(g.saved().campaign.world.y, 7);
  assert.equal(g.run("state.active"), false, "exploring does not automatically start encounters");
  const after = g.run("fernlightWorld.cameraFor(progress.campaign.world, regionAreas)");
  assert.notEqual(after.x, before.x);
  assert.notEqual(after.y, before.y);
  assert.equal(g.get("world-map").querySelector(".world-avatar").style.left, avatarBefore.left);
  assert.equal(g.get("world-map").querySelector(".world-avatar").style.top, avatarBefore.top);
  const canvas = g.get("world-map").children[0].getContext("2d");
  assert.notDeepEqual(canvas.transforms, transformsBefore);
  assert.ok(canvas.labels.includes("Rookie Noel"), "route trainer and wild landmark share the renderer");
  assert.ok(canvas.labels.includes("GYM"), "the neighboring town is rendered in connected world space");
  g.run('progress.campaign.world.x = 12; progress.campaign.world.y = 5; renderWorld(); moveInWorld("up")');
  assert.equal(g.run("progress.campaign.world.y"), 5, "scenery obstacles still block movement");
});

test("walking back through area edges returns to Fernlight and retains its starter gate", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('progress.campaign.world.x = 1; progress.campaign.world.y = 3; moveInWorld("left")');
  assert.equal(g.saved().campaign.world.scene, "town");
  assert.equal(g.saved().campaign.world.x, 18);
  g.directions[3].dispatch("click");
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
  assert.equal(g.saved().campaign.nextEventIndex, 0);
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
    return ["0,3", "19,3", "5,3", "3,2", "6,2", "1,5", "3,5", "6,5", "8,5"].every((tile) => seen.has(tile)) &&
      regionAreas.every((area) => area.landmarks.every((point) => seen.has(point.x + "," + point.y)));
  })()`);
  assert.equal(reachable, true);
});

test("town buildings have character-sized doors and fade when they hide the player", () => {
  const g = game();
  const result = g.run(`(() => {
    const render = (x, y) => {
      const canvas = document.createElement("canvas");
      const foreground = document.createElement("canvas");
      fernlightWorld.drawOverworld(canvas, "town", null, { scene: "town", x, y }, [], foreground);
      return {
        main: canvas.getContext("2d").polygons,
        foreground: foreground.getContext("2d").polygons
      };
    };
    const near = render(7, 3), clear = render(15, 9);
    const doors = [...near.main, ...near.foreground].filter((polygon) => polygon.color === "#624a3d");
    const gymCanvas = document.createElement("canvas");
    const town = { id: "test-town", offset: 20, kind: "town", art: "forest",
      landmarks: [{ x: 6, y: 2, kind: "gym", title: "Test Leader" }] };
    fernlightWorld.drawOverworld(gymCanvas, "region", town,
      { scene: "region", place: town.id, x: 15, y: 9 }, [town]);
    const gym = gymCanvas.getContext("2d");
    const gymDoors = gym.polygons.filter((polygon) => polygon.color === "#624a3d");
    return {
      doors: doors.map(({ points }) => ({ width: points[1][0] - points[0][0],
        height: points[3][1] - points[0][1] })),
      nearForeground: near.foreground.length,
      clearForeground: clear.foreground.length,
      gymDoorHeight: Math.max(...gymDoors.map(({ points }) => points[3][1] - points[0][1])),
      gymLabel: gym.labelPositions.find((entry) => entry.text === "GYM").y,
      leaderLabel: gym.labelPositions.find((entry) => entry.text === "Test Leader").y
    };
  })()`);
  assert.equal(result.doors.length, 7);
  assert.ok(result.doors.every((door) => door.width >= 28 && door.height >= 70));
  assert.ok(result.nearForeground > 0);
  assert.equal(result.clearForeground, 0);
  assert.ok(result.gymDoorHeight >= 90);
  assert.ok(result.leaderLabel < result.gymLabel - 15);
});

test("isometric overworld dioramas render each biome and keep story landmarks on projected tiles", () => {
  const g = game();
  for (const art of ["forest", "water", "frost", "cliffs", "bellvine", "storm", "mire", "caldera"]) {
    const result = g.run(`(() => {
      const canvas = document.createElement("canvas");
      fernlightWorld.drawOverworld(canvas, "region", {id:"test-area", kind:"wild", art:"${art}", name:"${art}"});
      return {width:canvas.width, height:canvas.height, fillCount:canvas.getContext("2d").fillCount};
    })()`);
    assert.equal(result.width, 1000);
    assert.equal(result.height, 600);
    assert.ok(result.fillCount > 80);
  }

  const sanctuary = g.run(`(() => {
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "region", {
      id:"gloam-finale", kind:"villain", art:"bellvine", name:"Heartroot Sanctuary"
    });
    return canvas.getContext("2d").labels;
  })()`);
  assert.ok(Array.from(sanctuary).some((label) => label.includes("ASTERWILD")));
  assert.ok(Array.from(sanctuary).includes("HEARTROOT"));
  assert.ok(Array.from(sanctuary).includes("GLOAM ACCORD"));
  const position = g.run("fernlightWorld.avatarPosition(5, 3)");
  assert.equal(position.left, 45);
  assert.ok(Math.abs(position.top - 41.1666666667) < 0.001);

  const presentation = g.run(`(() => {
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "region", {
      id:"route-1-wild", kind:"wild", art:"forest", name:"Fernlight Woodland"
    });
    const context = canvas.getContext("2d");
    return {labels:context.labels, frameColors:context.polygons.map((polygon) => polygon.color)};
  })()`);
  assert.ok(Array.from(presentation.labels).includes("ASTERWILD"));
  assert.ok(Array.from(presentation.labels).includes("FERNLIGHT WOODLAND"));
  assert.ok(Array.from(presentation.frameColors).includes("#1c302a"));
  assert.ok(Array.from(presentation.frameColors).includes("#304537"));
});

test("elemental routes share a panorama while their local surfaces remain distinct", () => {
  const g = game();
  const render = (art, scene = "region") => JSON.parse(g.run(`(() => {
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, ${JSON.stringify(scene)},
      {id:"test-area", kind:"wild", art:${JSON.stringify(art)}, name:"Test"});
    return JSON.stringify(canvas.getContext("2d").polygons);
  })()`));
  const arts = ["forest", "water", "frost", "cliffs", "bellvine", "storm", "mire", "caldera"];
  const scenes = Object.fromEntries(arts.map((art) => [art, render(art)]));
  const contains = (polygons, color) => polygons.some((polygon) => polygon.color === color);

  // The golden dune and the storm bank are visible beyond every local board.
  for (const art of arts) {
    assert.ok(contains(scenes[art], "#f0c77b"), `${art} has distant dunes`);
    assert.ok(contains(scenes[art], "#aab9bd"), `${art} has a distant cloud bank`);
  }
  assert.ok(contains(scenes.caldera, "#ffd16c"), "lava glows through volcanic ground");
  assert.ok(contains(scenes.frost, "#e7f2eb"), "snow caps the local evergreens");
  assert.ok(contains(scenes.cliffs, "#f3d48b"), "golden sand facets cross the cliffs");
  assert.ok(contains(scenes.water, "#b9f1e8"), "coastal surf reaches beyond the board");
  assert.ok(contains(scenes.storm, "#ffe59b"), "lightning breaks through the storm");
  assert.ok(contains(scenes.mire, "#c5b5c680"), "mist hangs over the marsh");
  assert.ok(scenes.bellvine.filter((polygon) => polygon.color === "#f39ab0").length > 5,
    "flowers spread across the meadow rather than forming one isolated prop");
  const bridgeColors = g.run(`(() => {
    const area = {id:"glasswater", name:"Glasswater", kind:"wild", art:"water", offset:20, landmarks:[]};
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "region", area,
      {scene:"region", place:area.id, x:10, y:5}, [area]);
    return canvas.getContext("2d").polygons.map((polygon) => polygon.color);
  })()`);
  assert.ok(Array.from(bridgeColors).includes("#a7774d"), "a bridge deck spans the coastal shallows");
  assert.ok(Array.from(bridgeColors).includes("#c79a5e"), "the bridge has raised supports");
  assert.deepEqual(render("caldera"), scenes.caldera, "scenery is stable between redraws");
  assert.equal(contains(render("caldera", "house"), "#ffd16c"), false, "interiors stay indoors");
});

test("overworld ground and landmarks use illustrated texture and outline details", () => {
  const g = game();
  const details = JSON.parse(g.run(`(() => {
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "town");
    const context = canvas.getContext("2d");
    return JSON.stringify({polygons: context.polygons, strokes: context.strokes});
  })()`));
  assert.ok(details.polygons.some((polygon) => polygon.color === "#d5e8a088"),
    "grass tiles have fine leaf-like accents");
  assert.ok(details.polygons.some((polygon) => polygon.color === "#fff1d088"),
    "paths have scattered stone flecks");
  assert.ok(details.strokes.some((stroke) => stroke.color === "#29402fbb"),
    "trees have defined inked silhouettes");
  assert.ok(details.strokes.some((stroke) => stroke.color === "#705a48"),
    "buildings have defined material edges");
});

test("wild Mon spawn points get grass patches in every biome", () => {
  const g = game();
  for (const art of ["forest", "water", "frost", "cliffs", "bellvine", "storm", "mire", "caldera"]) {
    const patches = g.run(`(() => {
      const canvas = document.createElement("canvas");
      fernlightWorld.drawOverworld(canvas, "region",
        {id:"spawn-route", kind:"wild", art:${JSON.stringify(art)}, name:"Spawn Route"});
      return canvas.getContext("2d").strokes.filter((stroke) => stroke.color === "#193a2b99").length;
    })()`);
    assert.equal(patches, 1, `${art} wild areas have a grass patch`);
  }

  const connectedPatches = g.run(`(() => {
    const area = {id:"spawn-route", name:"Spawn Route", kind:"wild", art:"forest", offset:20,
      landmarks:[{x:5,y:3,kind:"wild",title:"Meadow Mon"},{x:11,y:7,kind:"wild",title:"Forest Mon"}]};
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "region", area,
      {scene:"region", place:area.id, x:5, y:3}, [area]);
    return canvas.getContext("2d").strokes.filter((stroke) => stroke.color === "#193a2b99").length;
  })()`);
  assert.equal(connectedPatches, 2, "each wild encounter landmark has its own grass patch");
});

test("each building interior renders furnished walls and scene-specific decorations", () => {
  const g = game();
  const scenes = ["house", "neighbor-house", "lab", "nursery", "shop", "gym"];
  const interiors = scenes.map((scene) => JSON.parse(g.run(`(() => {
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, ${JSON.stringify(scene)});
    const context = canvas.getContext("2d");
    return JSON.stringify({polygons: context.polygons, rectangles: context.rectangles.length, labels: context.labels});
  })()`)));
  for (const [index, interior] of interiors.entries()) {
    assert.ok(interior.rectangles >= 10, `${scenes[index]} has furnished details`);
    assert.ok(interior.labels.includes("EXIT"), `${scenes[index]} retains its exit marker`);
  }
  assert.equal(new Set(interiors.map((interior) => JSON.stringify(interior.polygons))).size, scenes.length);
});

test("world bounds, reachable destinations and legacy saves are valid", () => {
  const g = game();
  assert.equal(g.run('fernlightWorld.nextPosition("house", 4, 3, "left").x'), 3);
  assert.equal(g.run('fernlightWorld.nextPosition("house", 2, 3, "up")'), null);
  assert.equal(g.run('fernlightWorld.actionAt("town", 5, 2)'), "enter-lab");
  assert.equal(g.run('fernlightWorld.actionAt("town", 7, 2)'), "nursery");
  assert.equal(g.run('fernlightWorld.actionAt("town", 19, 3)'), "route");
  assert.equal(g.run('fernlightWorld.actionAt("lab", 5, 2)'), "professor");
  assert.equal(g.run('fernlightWorld.actionAt("neighbor-house", 4, 5)'), "leave-neighbor-house");
  assert.equal(g.run('fernlightWorld.normalizeWorld({scene:"lab", x:5, y:2, returnPosition:{x:5, y:2}}, true).returnPosition.x'), 5);
  assert.equal(g.run('fernlightWorld.normalizeWorld(null, true).avatar.style'), "boy");
  assert.equal(g.run('fernlightWorld.normalizeAvatar({style:"girl", age:121, skin:"tan", hair:"brown"})'), null);
});

test("line of sight requires alignment and an unobstructed path", () => {
  const g = game();
  assert.equal(g.run('fernlightWorld.hasLineOfSight("town", 3, 2, 6, 2, true)'), true);
  assert.equal(g.run('fernlightWorld.hasLineOfSight("town", 3, 1, 6, 1, true)'), false);
  assert.equal(g.run('fernlightWorld.hasLineOfSight("region", 11, 4, 13, 4)'), false);
  assert.equal(g.run('fernlightWorld.hasLineOfSight("town", 3, 2, 6, 3, true)'), true);
  assert.equal(g.run('fernlightWorld.hasLineOfSight("town", 3, 2, 6, 1, true)'), false);
  assert.equal(g.run('fernlightWorld.hasLineOfSight("town", 3, 2, 3, 2, true)'), false);
});
