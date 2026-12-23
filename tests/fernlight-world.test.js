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
    this.style = { setProperty(name, value) { this[name] = String(value); } };
    this.classList = {
      contains: (name) => (this.className || "").split(/\s+/).includes(name),
      add: (name) => {
        if (!this.classList.contains(name)) this.className = `${this.className || ""} ${name}`.trim();
      },
      remove: (name) => { this.className = (this.className || "").split(/\s+/).filter((entry) => entry !== name).join(" "); },
      toggle: (name, force = !this.classList.contains(name)) => {
        if (force) this.classList.add(name);
        else this.classList.remove(name);
        return force;
      }
    };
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
  get parentElement() { return this.parent || null; }
  set innerHTML(value) { this._innerHTML = value; this.children = []; }
  get innerHTML() { return this._innerHTML || ""; }
  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { return this.children.at(-1); }
  setAttribute(name, value) { this[name] = value; }
  getContext(type) {
    if (type !== "2d") return null;
    if (!this.context) {
      this.context = {
        fillCount: 0, labels: [], labelPositions: [], polygons: [], ellipses: [], rectangles: [], points: [], strokes: [], transforms: [], images: [],
        setTransform(...values) { this.transforms.push(values); }, clearRect() {},
        save() {}, restore() {}, transform() {}, drawImage(image) { this.images.push(image.src); },
        fillRect(...values) { this.rectangles.push({ color: this.fillStyle, values }); },
        beginPath() { this.points = []; this.currentEllipse = null; },
        moveTo(x, y) { this.points.push([x, y]); }, lineTo(x, y) { this.points.push([x, y]); }, closePath() {},
        fill() {
          this.fillCount++;
          if (this.points.length >= 3) this.polygons.push({ color: this.fillStyle, points: this.points });
          if (this.currentEllipse) this.ellipses.push({ color: this.fillStyle, values: this.currentEllipse });
        }, stroke() {
          this.strokes.push({ color: this.strokeStyle, width: this.lineWidth,
            points: this.points.map((point) => [...point]) });
        }, arc() {}, ellipse(...values) { this.currentEllipse = values; },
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
    if (selector === ".world-avatar") return this.children.find((child) => child.classList.contains("world-avatar"));
    if (selector === ".world-partner") return this.children.find((child) => child.classList.contains("world-partner")) || null;
    if (selector === ".friend-avatar") return this.children.find((child) => child.className?.includes("friend-avatar"));
    if (selector === ".move-selectors") {
      return this.children.find((child) => child.className === "move-selectors") ||
        this.children.map((child) => child.querySelector(selector)).find(Boolean) || null;
    }
    return new Element();
  }
  querySelectorAll(selector) {
    if (selector === "select") return this.children.filter((child) => child.tagName === "SELECT");
    if (selector === "canvas.world-pan") return this.children.filter((child) => child.tagName === "CANVAS" && child.classList.contains("world-pan"));
    if (selector === ".world-avatar, .world-partner") return this.children.filter((child) =>
      child.classList.contains("world-avatar") || child.classList.contains("world-partner"));
    return [];
  }
  contains(element) { return element === this || this.children.some((child) => child.contains(element)); }
  focus() {}
  setCustomValidity(message) { this.validationMessage = message; }
  reportValidity() {}
  replaceWith(element) {
    if (!this.parent) return;
    const index = this.parent.children.indexOf(this);
    if (index >= 0) {
      this.parent.children[index] = element;
      element.parent = this.parent;
      this.parent = null;
    }
  }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this); }
  showModal() { this.open = true; }
  close() { this.open = false; }
}

function game(saved, multiplayerBase = null, storage = null, { enterGame = true, portraitCalls = null } = {}) {
  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  for (const [id, value] of Object.entries({
    "character-style": "boy", "character-age": "13", "character-skin": "light", "character-hair": "brown",
    "professor-preference": "woman"
  })) get(id).value = value;
  const directions = ["up", "left", "down", "right"].map((direction) => {
    const button = new Element("button");
    button.dataset.direction = direction;
    return button;
  });
  const documentListeners = {};
  const document = {
    getElementById: get,
    createElement: (tag) => new Element(tag),
    createTextNode: (text) => Object.assign(new Element(), { textContent: text }),
    querySelectorAll: (selector) => selector === "[data-direction]" ? directions : [],
    addEventListener(type, callback) { (documentListeners[type] ||= []).push(callback); }
  };
  const data = storage || { local: new Map(), session: new Map() };
  if (saved) data.local.set("wildbound-rpg-save-v1", JSON.stringify(saved));
  let tick;
  let saveFails = false;
  let reloaded = false;
  let confirmed = true;
  const errors = [];
  const context = vm.createContext({
    document, console: { ...console, error: (...args) => errors.push(args) }, Image: class extends Element {},
    moveAnimations: { play() { return Promise.resolve(); }, clear() {}, duration: 900 },
    localStorage: { getItem: (key) => data.local.get(key) ?? null, setItem: (key, value) => {
      if (saveFails) throw new Error("Storage unavailable");
      data.local.set(key, value);
    }, removeItem: (key) => {
      if (saveFails) throw new Error("Storage unavailable");
      data.local.delete(key);
    } },
    sessionStorage: { getItem: (key) => data.session.get(key) ?? null,
      setItem: (key, value) => data.session.set(key, value), removeItem: (key) => data.session.delete(key) },
    location: { protocol: "http:", reload: () => { reloaded = true; } }, AbortSignal,
    fetch: (url, options) => fetch(multiplayerBase + url, options),
    window: { setTimeout, clearTimeout, addEventListener() {}, confirm: () => confirmed },
    setTimeout, setInterval: (callback) => { tick = callback; }
  });
  if (portraitCalls) {
    context.fernlight3d = { available: () => true };
    context.trainer3d = { renderPortrait: (canvas, avatar, role) => portraitCalls.push({ canvas, avatar, role }) };
  }
  for (const source of [
    fs.readFileSync(path.join(root, "new-mons.js"), "utf8"),
    fs.readFileSync(path.join(root, "battle-effects.js"), "utf8"),
    worldSource, gameSource
  ]) vm.runInContext(source, context);
  if (enterGame) vm.runInContext("homeOpen = false; renderSelection()", context);
  if (multiplayerBase) vm.runInContext(fs.readFileSync(path.join(root, "multiplayer.js"), "utf8"), context);
  return {
    get, directions,
    dispatchDocument: (type, event) => (documentListeners[type] || []).forEach((callback) => callback(event)),
    run: (source) => vm.runInContext(source, context),
    saved: () => JSON.parse(data.local.get(vm.runInContext("saveKey(activeSaveSlot)", context)) || "null"),
    storage: data, reloaded: () => reloaded, confirm: (value) => { confirmed = value; },
    tick: () => tick(), failSave: (value) => { saveFails = value; }, errors
  };
}

test("type chart reference shows the battle matchups from every game entry point", () => {
  const g = game(null, null, null, { enterGame: false });
  for (const id of ["type-chart-home", "type-chart-nav", "type-chart-world", "type-chart-battle"]) {
    g.get(id).dispatch("click");
    assert.equal(g.get("type-chart-dialog").open, true, id);
    g.get("close-type-chart").dispatch("click");
    assert.equal(g.get("type-chart-dialog").open, false, id);
  }
  const table = g.get("type-chart-content").children[0];
  const headers = table.children[0].children[0].children;
  const rows = table.children[1].children;
  assert.equal(headers.length, 20);
  assert.equal(rows.length, 19);
  const fireRow = rows.find((row) => row.children[0].textContent === "Fire");
  const grassColumn = [...headers].findIndex((header) => header.textContent === "Grass");
  assert.equal(fireRow.children[grassColumn].textContent, "2x");
  const lightRow = rows.find((row) => row.children[0].textContent === "Light");
  const darkColumn = [...headers].findIndex((header) => header.textContent === "Dark");
  assert.equal(lightRow.children[darkColumn].textContent, "2x");
  const svgChart = fs.readFileSync(path.join(root, "art/type-chart.svg"), "utf8");
  assert.equal((svgChart.match(/<g aria-label=/g) || []).length, 19 ** 2);
  assert.match(svgChart, /Light against Dark: 2x/);
});

test("Asteriadex browses all forms without changing the save and filters by name or type", () => {
  const g = game(null, null, null, { enterGame: false });
  const before = JSON.stringify(g.run("progress"));
  g.get("home-dex").dispatch("click");
  assert.equal(g.get("dex-dialog").open, true);
  assert.equal(g.get("dex-select").children.length, g.run("creatures.reduce((n, creature) => n + quickStages(creature).length, 0)"));
  assert.match(g.get("dex-count").textContent, /^1 of \d+ forms$/);
  g.get("dex-next").dispatch("click");
  assert.match(g.get("dex-count").textContent, /^2 of /);
  g.get("dex-search").value = "mourndrift";
  g.get("dex-search").dispatch("input");
  assert.equal(g.get("dex-select").children.length, 1);
  assert.match(g.get("dex-entry").children.map((child) => child.textContent).join(" "), /Dusk Stone at night/);
  g.get("dex-search").value = "light";
  g.get("dex-search").dispatch("input");
  assert.ok(g.get("dex-select").children.length > 1);
  assert.equal(g.run('dexMatches.every(({ form }) => form.types.includes("Light"))'), true);
  g.get("dex-search").value = "no-such-mon";
  g.get("dex-search").dispatch("input");
  assert.equal(g.get("dex-next").disabled, true);
  assert.match(g.get("dex-count").textContent, /No Mon/);
  g.get("dex-close").dispatch("click");
  assert.equal(g.get("dex-dialog").open, false);
  assert.equal(JSON.stringify(g.run("progress")), before);
});

test("Asteriadex reports real routes, evolution methods, moves, and dual-type matchups", () => {
  const g = game(null, null, null, { enterGame: false });
  assert.deepEqual(Array.from(g.run('dexLocations(creatures.find((c) => c.id === "river-sovereign"))')), ["Route 2 · Glasswater Causeway"]);
  assert.deepEqual(Array.from(g.run('dexLocations(creatures.find((c) => c.id === "terrasteel-line"))')), []);
  assert.match(g.run('dexEvolutions(creatures.find((c) => c.id === "tidewish"))'), /level 32 or higher with maximum friendship/);
  assert.match(g.run('dexEvolutions(creatures.find((c) => c.id === "suncrest-line"))'), /Suncrest Shard/);
  assert.match(g.run('dexEvolutions(creatures.find((c) => c.id === "suncrest-line"))'), /Solisk → Aurorake → Heliodrake/);
  assert.match(g.run('dexEvolutions(creatures.find((c) => c.id === "chimlet-line"))'), /Hushime → Requielle: level 32.*maximum friendship \(255\)/);
  g.get("home-dex").dispatch("click");
  g.get("dex-search").value = "Heliodrake";
  g.get("dex-search").dispatch("input");
  const entry = g.get("dex-entry");
  const paragraphs = entry.children.filter((child) => child.tagName === "P").map((child) => child.textContent);
  assert.ok(paragraphs.some((text) => text.includes("4× Ice")));
  const moves = entry.children.find((child) => child.tagName === "UL").children.map((child) => child.textContent);
  assert.ok(moves.some((text) => text.includes("Evolution · Suncrest Roar")));
  assert.ok(moves.some((text) => text.includes("Lv. 4 · Gleam Spark")));
  assert.ok(moves.some((text) => text.includes("Quick Battle extra · Protect")));
});

test("Luminieve is available in the Asteriadex and Quick Battle without inventing a wild encounter", () => {
  const g = game(null, null, null, { enterGame: false });
  assert.equal(g.run('dexLocations(creatures.find((c) => c.id === "luminieve")).length'), 0);
  assert.equal(g.run('quickMoveRows(creatures.find((c) => c.id === "luminieve"), creatures.find((c) => c.id === "luminieve").stages[0]).some((row) => row[1] === "Protect")'), true);
  g.get("home-dex").dispatch("click");
  g.get("dex-search").value = "Luminieve";
  g.get("dex-search").dispatch("input");
  const entry = g.get("dex-entry");
  const text = entry.children.map((child) => child.textContent).join(" ");
  assert.match(text, /Mythical Snowwish/);
  assert.match(text, /not yet playable/);
  assert.match(text, /Level 50 gift through Home > Live Events/);
  assert.match(text, /capped at level 80/);
  assert.ok(entry.children.some((child) => child.href === "art/luminieve.png"));
  const moves = entry.children.find((child) => child.tagName === "UL").children.map((child) => child.textContent);
  assert.ok(moves.some((text) => text.includes("Lv. 56 · Snowstar Promise")));
  assert.ok(moves.some((text) => text.includes("Quick Battle extra · Protect")));
});

test("Twinkindle's mythical entry and complete Quick Battle move pool are available without an invented encounter", () => {
  const g = game(null, null, null, { enterGame: false });
  assert.equal(g.run('dexLocations(creatures.find((c) => c.id === "twinkindle")).length'), 0);
  assert.equal(g.run('quickMoveRows(creatures.find((c) => c.id === "twinkindle"), creatures.find((c) => c.id === "twinkindle").stages[0]).some((row) => row[1] === "Volt Switch")'), true);
  g.get("home-dex").dispatch("click");
  g.get("dex-search").value = "Twinkindle";
  g.get("dex-search").dispatch("input");
  const entry = g.get("dex-entry");
  const text = entry.children.map((child) => child.textContent).join(" ");
  assert.match(text, /Mythical Heartstring/);
  assert.match(text, /not yet playable/);
  assert.match(text, /Level 50 gift through Home > Live Events/);
  assert.ok(entry.children.some((child) => child.href === "art/twinkindle.png"));
  const moves = entry.children.find((child) => child.tagName === "UL").children.map((child) => child.textContent);
  assert.ok(moves.some((text) => text.includes("Lv. 56 · Heartstring Spark")));
  assert.ok(moves.some((text) => text.includes("Quick Battle extra · Volt Switch")));
});

test("the Celestial Wardens expose their full lore and move pools in the dex and saved Quick Battle teams", () => {
  const g = game(null, null, null, { enterGame: false });
  g.get("home-dex").dispatch("click");
  for (const [id, name, signature, ability, poolMove] of [
    ["vaeloryx", "Vaeloryx", "Astral Requiem", "Starveil", "Dragon Tail"],
    ["aegisolar", "Aegisolar", "Zenith Rampart", "Horizon Bastion", "Body Press"],
    ["solivelle", "Solivelle", "Bloomfire", "Rekindling Grace", "Morning Sun"]
  ]) {
    g.get("dex-search").value = name;
    g.get("dex-search").dispatch("input");
    assert.equal(g.get("dex-select").children.length, 1);
    const entry = g.get("dex-entry");
    const text = entry.children.map((child) => child.textContent).join(" ");
    assert.match(text, /Legendary/);
    assert.match(text, /Total 680/);
    assert.match(text, /The Night the Sky Broke/);
    assert.match(text, /not yet playable/);
    assert.ok(text.includes(ability));
    assert.ok(entry.children.some((child) => child.href === `art/${id}.png`));
    const rows = entry.children.find((child) => child.tagName === "UL").children.map((child) => child.textContent);
    assert.ok(rows.some((text) => text.includes(signature)));
    assert.ok(rows.some((text) => text.includes(poolMove)));
    assert.equal(g.run(`dexLocations(creatures.find(c => c.id === "${id}")).length`), 0);
    assert.equal(g.run(`creatures.find(c => c.id === "${id}").stages.length`), 1);
    assert.equal(g.run(`creatureStats(creatures.find(c => c.id === "${id}"), 100, false, true).moves.some(move => move.name === "${signature}")`), true);
    g.run(`progress.quickTeam.push({ id: "${id}", form: "${name}", ability: "${ability}", moves: ["${signature}", "${poolMove}"] }); saveProgress()`);
  }
  const restored = game(null, null, g.storage, { enterGame: false });
  assert.equal(restored.run("progress.quickTeam.length"), 3);
  for (const id of ["vaeloryx", "aegisolar", "solivelle"]) {
    assert.equal(restored.run(`quickMoveRows(creatures.find(c => c.id === "${id}"), creatures.find(c => c.id === "${id}").stages[0]).length`), 12);
    assert.equal(restored.run(`quickBuild(creatures.find(c => c.id === "${id}")).moves.includes(creatures.find(c => c.id === "${id}").signatureMove)`), true);
  }
});

test("Light type matchups affect regular battle damage in both directions", () => {
  const g = game(null, null, null, { enterGame: false });
  const effectiveness = (type, defenders) => g.run(
    `calculateDamage(creatures[0], 1, creatures[1], 1, ${JSON.stringify({
      name: "Test move", type, category: "Special", power: 20
    })}, null, ${JSON.stringify(defenders)}).effectiveness`
  );
  assert.equal(effectiveness("Light", ["Dark"]), 2);
  assert.equal(effectiveness("Light", ["Ghost"]), 2);
  assert.equal(effectiveness("Light", ["Fighting"]), 2);
  assert.equal(effectiveness("Light", ["Steel"]), 0.5);
  assert.equal(effectiveness("Light", ["Ice"]), 0.5);
  assert.equal(effectiveness("Steel", ["Light"]), 2);
  assert.equal(effectiveness("Ice", ["Light"]), 2);
  assert.equal(effectiveness("Light", ["Steel", "Dark"]), 1);
  assert.equal(effectiveness("Light", ["Ghost", "Dark"]), 4);
  assert.equal(effectiveness("Light", ["Steel", "Ice"]), .25);
  assert.equal(effectiveness("Ice", ["Light", "Dragon"]), 4);
  assert.equal(effectiveness("Steel", ["Light", "Steel"]), 1);
});

test("home separates play options, safely starts journeys, and keeps friends on their own screen", () => {
  const g = game(null, null, null, { enterGame: false });
  assert.equal(g.get("home-screen").hidden, false);
  for (const id of ["game-content", "online-room", "world-screen", "adventure-onboarding", "page-navigation"]) {
    assert.equal(g.get(id).hidden, true, id);
  }
  assert.equal(g.get("home-continue").disabled, true);
  g.failSave(true);
  g.get("home-start").dispatch("click");
  assert.equal(g.get("home-screen").hidden, false);
  assert.equal(g.run("progress.campaign.started"), false);
  assert.match(g.get("home-save-note").textContent, /Saving failed/);
  g.failSave(false);
  g.get("home-start").dispatch("click");
  assert.equal(g.get("home-screen").hidden, true);
  assert.equal(g.get("onboarding-professor").hidden, false);
  assert.equal(g.saved().campaign.started, true);
  g.get("back-home").dispatch("click");
  assert.equal(g.get("home-continue").disabled, false);
  const saved = JSON.stringify(g.saved());
  g.get("home-start").dispatch("click");
  assert.equal(g.get("save-dialog").open, true);
  assert.match(g.get("save-dialog-message").textContent, /empty slot/);
  assert.equal(JSON.stringify(g.saved()), saved);
  g.get("close-save-dialog").dispatch("click");
  g.get("home-friends").dispatch("click");
  assert.equal(g.get("home-screen").hidden, true);
  assert.equal(g.get("online-room").hidden, false);
  assert.equal(g.get("game-content").hidden, true);
  assert.equal(g.get("adventure-onboarding").hidden, true);
  g.get("back-home").dispatch("click");
  g.get("home-continue").dispatch("click");
  assert.equal(g.get("onboarding-professor").hidden, false);
  const reloaded = game(null, null, g.storage, { enterGame: false });
  assert.equal(reloaded.get("home-screen").hidden, false);
  assert.equal(reloaded.get("home-continue").disabled, false);
});

test("Team Building searches evolution names and filters types without changing Adventure", () => {
  const g = game({ campaign: { started: true, introComplete: true, starterCreatureId: "rime-drake" } },
    null, null, { enterGame: false });
  const campaign = JSON.stringify(g.run("progress.campaign"));
  g.get("home-team").dispatch("click");
  assert.equal(g.get("home-screen").hidden, true);
  assert.equal(g.get("game-content").hidden, false);
  assert.equal(g.get("catalogue-tools").hidden, false);
  assert.equal(g.get("online-room").hidden, true);
  g.get("mon-search").value = "  AuRoRaWyRm  ";
  g.get("mon-search").dispatch("input");
  assert.equal(g.get("roster-list").children.length, 1);
  assert.match(g.get("roster-list").children[0].children[1].children[3].textContent, /Frostlet.*Aurorawyrm/);
  g.get("roster-list").children[0].dispatch("click");
  assert.equal(g.saved().quickTeam[0].id, "rime-drake");
  assert.match(g.get("team-composition").textContent, /Ice \(1\)/);
  g.get("mon-type").value = "Fire";
  g.get("mon-type").dispatch("change");
  assert.equal(g.get("roster-list").children.length, 0);
  assert.equal(g.get("catalogue-empty").hidden, false);
  g.get("mon-search").value = "";
  g.get("mon-search").dispatch("input");
  assert.ok(g.get("roster-list").children.length > 0);
  assert.equal(g.get("catalogue-empty").hidden, true);
  assert.equal(JSON.stringify(g.run("progress.campaign")), campaign);
  g.get("back-home").dispatch("click");
  g.get("home-quick").dispatch("click");
  assert.equal(g.run("state.active"), true);
  assert.equal(g.get("shell").classList.contains("arena-open"), true);
  g.get("arena-back").dispatch("click");
  assert.equal(g.get("game-content").hidden, false);
  assert.equal(g.saved().quickTeam[0].id, "rime-drake");
});

test("Quick Battle with no saved team opens Team Building instead of an empty arena", () => {
  const g = game(null, null, null, { enterGame: false });
  g.get("home-quick").dispatch("click");
  assert.equal(g.get("game-content").hidden, false);
  assert.equal(g.get("game-content").classList.contains("quick-builder"), true);
  assert.equal(g.run("state.active"), false);
  assert.equal(g.get("start-button").disabled, true);
});

test("every Mon form and branching evolution has artwork and only requests an existing sprite sheet", () => {
  const g = game();
  g.run(`
    window.sheetRequests = [];
    Image = class extends Image {
      constructor() { super(); window.sheetRequests.push(this); }
    };
  `);
  const cases = g.run(`creatures.flatMap(quickStages).map((form) => {
    const previousRequests = window.sheetRequests.length;
    const host = document.createElement("div");
    host.append(creatureArtwork(form));
    return { name: form.name, host,
      sheet: window.sheetRequests.length > previousRequests ? window.sheetRequests.at(-1) : null };
  })`);
  const usedSheets = new Set();
  for (const { name, host, sheet } of cases) {
    const image = host.firstElementChild;
    const imagePath = path.join(root, image.src);
    assert.ok(fs.existsSync(imagePath), `${name} artwork is missing`);
    const png = fs.readFileSync(imagePath);
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `${name} artwork is not a PNG`);
    assert.ok(png.readUInt32BE(16) > 0 && png.readUInt32BE(20) > 0, `${name} artwork is empty`);
    const expectedSheet = `art/sprites/${path.basename(image.src)}`;
    if (sheet) {
      assert.equal(sheet.src, expectedSheet);
      assert.ok(fs.existsSync(path.join(root, sheet.src)), `${name} requests a missing sprite sheet`);
      usedSheets.add(path.basename(sheet.src));
      sheet.dispatch("load");
      assert.equal(host.firstElementChild.className, "creature-sprite");
      assert.equal(host.firstElementChild["aria-label"], name);
      assert.equal(host.firstElementChild.style.backgroundImage, `url("${sheet.src}")`);
    } else {
      assert.equal(fs.existsSync(path.join(root, expectedSheet)), false, `${name} has an unused sprite sheet`);
      assert.equal(image.className, "creature-image");
    }
  }
  assert.deepEqual([...usedSheets].sort(),
    fs.readdirSync(path.join(root, "art", "sprites")).filter((file) => file.endsWith(".png")).sort());
  assert.equal(g.errors.length, 0);
});

test("all Mon artwork can idle and animate attacks, including fallbacks and late-loading sprite sheets", () => {
  const spriteRules = html.match(/\.creature-sprite \{([^}]*)\}/)[1];
  assert.match(spriteRules, /background-position:\s*0 0/);
  assert.match(spriteRules, /animation:\s*mon-idle\s+2s ease-in-out infinite/);
  assert.doesNotMatch(spriteRules, /steps\(/);
  assert.match(html, /\.creature-sprite\.attacking \{ animation: mon-attack \.6s ease-in-out; \}/);
  assert.match(html, /@media \(prefers-reduced-motion: no-preference\) \{\s*\.quick-builder :is\(\.roster-emoji, \.slot-emoji\) > :is\(\.creature-image, \.creature-sprite, \.creature-fallback\) \{\s*animation: menu-mon-idle 2\.8s ease-in-out infinite;/);
  const g = game();
  assert.equal(g.run(`creatures.flatMap(quickStages).every((form) =>
    creatureArtwork(form).classList.contains("creature-image"))`), true);
  g.run(`
    window.animationCallbacks = [];
    window.cancelledAnimations = [];
    window.setTimeout = (callback) => { window.animationCallbacks.push(callback); return window.animationCallbacks.length; };
    window.clearTimeout = (id) => window.cancelledAnimations.push(id);
    window.savedImage = Image;
    Image = class extends window.savedImage {
      constructor() { super(); window.lastSheet = this; }
    };
  `);
  const art = g.get("player-art");
  const image = g.run('creatureArtwork(creatures.find((mon) => mon.id === "rime-drake").stages[0])');
  art.replaceChildren(image);
  assert.equal(image.style["--mon-size"], "0.62");
  g.run('animateAttack("player")');
  assert.equal(image.classList.contains("attacking"), true);
  image.dispatch("error");
  const fallback = art.firstElementChild;
  assert.equal(fallback.classList.contains("creature-fallback"), true);
  assert.equal(fallback.classList.contains("attacking"), true);
  assert.equal(fallback.style["--mon-size"], image.style["--mon-size"]);
  g.run("window.lastSheet.dispatch('load')");
  const sprite = art.firstElementChild;
  assert.equal(sprite.classList.contains("creature-sprite"), true);
  assert.equal(sprite.classList.contains("attacking"), true);
  assert.equal(sprite.style["--mon-size"], image.style["--mon-size"]);
  g.run('animateAttack("player")');
  assert.equal(g.run("window.cancelledAnimations.includes(3)"), true);
  g.run("window.animationCallbacks.at(-1)()");
  assert.equal(sprite.classList.contains("attacking"), false);
});

test("evolution artwork grows by stage with sizes suited to each line and branch", () => {
  const g = game();
  assert.equal(g.run(`creatures.every((mon) => {
    const sizes = mon.stages.map((form) => Number(creatureArtwork(form).style["--mon-size"]));
    return sizes.every((size, index) => index === 0 || size > sizes[index - 1]) &&
      Object.values(mon.branches || {}).every((form) =>
        Number(creatureArtwork(form).style["--mon-size"]) > sizes.at(-1));
  })`), true);
  assert.ok(g.run('creatureSizes.get("Borealrus") > creatureSizes.get("Nudilune")'));
  assert.ok(g.run('creatureSizes.get("Bloomarsh") > creatureSizes.get("Mourndrift")'));
  assert.equal(g.run('creatureArtwork({ name: "Unknown", emoji: "?" }).style["--mon-size"]'), "1");
  g.run('gameMode = "adventure"; setCreature("player", creatures[0], 100, 1, 100); setCreature("enemy", creatures[0], 100, 36, 100)');
  assert.equal(g.get("player-art").firstElementChild.style["--mon-size"], "0.62");
  assert.equal(g.get("enemy-art").firstElementChild.style["--mon-size"], "1.08");
  g.run(`showEvolutions([{ from: creatures[0].stages[0], to: creatures[0].stages[1] }])`);
  assert.equal(g.get("evolution-before").firstElementChild.style["--mon-size"], "0.62");
  assert.equal(g.get("evolution-after").firstElementChild.style["--mon-size"], "0.83");
});

test("overworld companion sizes cover every form and follow distinctive descriptions", () => {
  const g = game();
  assert.equal(g.run(`creatures.flatMap(quickStages).every((form) =>
    Number.isFinite(companionHeights.get(form.name)) && companionHeights.get(form.name) > 0)`), true);
  assert.ok(g.run('companionHeights.get("Frostlet") < companionHeights.get("Glacidrake")'));
  assert.ok(g.run('companionHeights.get("Wickit") < companionHeights.get("Frostlet")'));
  assert.ok(g.run('companionHeights.get("Luminieve") < companionHeights.get("Frostlet")'));
  assert.ok(g.run('companionHeights.get("Terramast") > companionHeights.get("Stratusk")'));
  assert.ok(g.run('companionHeights.get("Aegisolar") > companionHeights.get("Frostlet") * 4'));
});

test("rival battle artwork animates the Mon that acted without restarting on identical polls", () => {
  const g = game();
  const multiplayerSource = fs.readFileSync(path.join(root, "multiplayer.js"), "utf8")
    .replace("  async function rivalRequest", "  window.testRenderRival = renderRival;\n  async function rivalRequest");
  g.run(multiplayerSource);
  g.run(`
    window.rivalTimers = [];
    window.rivalPlayback = [];
    moveAnimations.play = (container, source, target, move, options) => {
      window.rivalPlayback.push({ container, source, target, move, options });
      return Promise.resolve();
    };
    window.setTimeout = (callback) => { window.rivalTimers.push(callback); return window.rivalTimers.length; };
    window.clearTimeout = () => {};
    window.duel = {
      id: "duel", phase: "active", turn: 1, yourSubmitted: false, log: [],
      yourActive: 0, friendActive: 0, lastMoves: [],
      yourTeam: [{ id: "drifting-garden", name: "Sprigpup", level: 10, hp: 100, maxHp: 100, types: ["Water"], moves: [] }],
      friendTeam: [{ id: "rime-drake", name: "Frostlet", level: 10, hp: 100, maxHp: 100, types: ["Ice"], moves: [] }]
    };
    window.testRenderRival(window.duel);
  `);
  const teams = g.get("online-rival-teams");
  assert.equal(teams.children[0].children[1].children[0].src, "art/sprigpup.png");
  assert.equal(teams.children[1].children[1].children[0].src, "art/frostlet.png");
  assert.equal(teams.children[1].children[1].children[0].style["--mon-size"], "0.62");
  g.run(`window.duel.turn = 2; window.duel.lastMoves = [{
      side: "you", id: "drifting-garden", name: "Sprigpup",
      move: { name: "Water Pulse", type: "Water", category: "Special" }, missed: true
    }];
    window.testRenderRival(window.duel)`);
  const playerArt = teams.children[0].children[1].children[0];
  assert.equal(playerArt.classList.contains("attacking"), true);
  assert.equal(teams.children[1].children[1].children[0].classList.contains("attacking"), false);
  assert.equal(g.run("window.rivalPlayback[0].source"), playerArt);
  assert.equal(g.run("window.rivalPlayback[0].target"), teams.children[1].children[1].children[0]);
  assert.equal(g.run("window.rivalPlayback[0].move.name"), "Water Pulse");
  assert.equal(g.run("window.rivalPlayback[0].options.missed"), true);
  g.run("window.testRenderRival(window.duel)");
  assert.equal(teams.children[0].children[1].children[0], playerArt);
  assert.equal(g.run("window.rivalPlayback.length"), 1);
  g.run(`window.duel.turn = 3; window.duel.lastMoves = [];
    window.testRenderRival(window.duel)`);
  assert.equal(teams.children[0].children[1].children[0].classList.contains("attacking"), false);
  g.run(`
    window.duel.yourTeam.push({ id: "rime-drake", name: "Frostlet", level: 10, hp: 100, maxHp: 100, types: ["Ice"], moves: [] });
    window.duel.yourActive = 1;
    window.duel.turn = 4;
    window.duel.lastMoves = [{ side: "you", id: "drifting-garden", name: "Sprigpup" }];
    window.testRenderRival(window.duel);
  `);
  assert.equal(teams.children[0].children[1].children[0].src, "art/sprigpup.png");
  g.run("window.rivalTimers.at(-1)()");
  assert.equal(teams.children[0].children[1].children[0].src, "art/frostlet.png");
});

test("Quick Battle builds stages, abilities and legal moves independently of Adventure and saves per slot", () => {
  const g = game({
    creatures: { "drifting-garden": { level: 18, xp: 3, friendship: 20, hp: 17, branch: "leaf", ability: "Torrent", moves: ["Water Pulse"] } },
    campaign: { started: true, introComplete: true, starterCreatureId: "rime-drake",
      unlockedCreatureIds: ["drifting-garden"], partyIds: ["drifting-garden"] }
  });
  const before = JSON.parse(g.run("JSON.stringify({ creatures: progress.creatures, campaign: progress.campaign })"));
  g.run('setGameMode("quick")');
  assert.equal(g.run("state.team.length"), 0);
  assert.equal(g.get("import-adventure-team").disabled, true);
  g.get("import-adventure-team").dispatch("click");
  assert.equal(g.run("state.team.length"), 0);
  assert.ok(g.get("roster-list").children.every((card) => !card.disabled));

  const index = g.run('creatures.findIndex((mon) => mon.id === "drifting-garden")');
  g.get("roster-list").children[index].dispatch("click");
  const controls = () => g.get("team-list").children[0].children[1].children;
  const stage = controls()[2].children[0];
  assert.deepEqual(stage.children.map((option) => option.value), ["Sprigpup", "Reedrafter", "Bloomarsh", "Mourndrift"]);
  stage.value = "Mourndrift";
  stage.dispatch("change");
  const ability = controls()[3].children[0];
  assert.deepEqual(ability.children.map((option) => option.value), ["Water Absorb", "Cursed Body", "Infiltrator"]);
  ability.value = "Infiltrator";
  ability.dispatch("change");
  const move = controls()[5].children[1];
  const choices = move.children.map((option) => option.value);
  assert.ok(choices.includes("Mourning Current"));
  assert.ok(choices.includes("Hydro Pump"));
  assert.ok(!choices.includes("Lilywake"));
  move.value = "Mourning Current";
  move.dispatch("change");
  assert.equal(g.run('quickBuild(creatures.find((mon) => mon.id === "drifting-garden")).ability'), "Infiltrator");
  assert.ok(g.saved().quickTeam[0].moves.includes("Mourning Current"));
  assert.deepEqual(JSON.parse(g.run("JSON.stringify({ creatures: progress.creatures, campaign: progress.campaign })")), before);

  const reloaded = game(null, null, g.storage);
  reloaded.run('setGameMode("quick")');
  assert.equal(reloaded.run("state.team[0].id"), "drifting-garden");
  assert.equal(reloaded.run("formAtLevel(state.team[0]).name"), "Mourndrift");
  assert.equal(reloaded.run("creatureStats(state.team[0]).ability"), "Infiltrator");
  assert.ok(reloaded.run('creatureStats(state.team[0]).moves.some((move) => move.name === "Mourning Current")'));
  assert.equal(reloaded.run("window.rivalPartySnapshot()[0].name"), "Bloomarsh");
  assert.equal(reloaded.run("window.rivalPartySnapshot()[0].level"), 18);
  const stageAfterReload = reloaded.get("team-list").children[0].children[1].children[2].children[0];
  stageAfterReload.value = "Bloomarsh";
  stageAfterReload.dispatch("change");
  assert.equal(reloaded.run("creatureStats(state.team[0]).ability"), "Torrent");
  assert.ok(reloaded.run('learnedMoves(state.team[0], 100).some((move) => move.name === "Lilywake")'));
  assert.ok(!reloaded.run('creatureStats(state.team[0]).moves.some((move) => move.name === "Mourning Current")'));
  reloaded.run('setGameMode("adventure")');
  assert.equal(reloaded.run("formAtLevel(state.team[0]).name"), "Bloomarsh");
  assert.equal(reloaded.run("creatureProgress(state.team[0]).hp"), 17);
  reloaded.run('setGameMode("quick")');
  assert.equal(reloaded.run("formAtLevel(state.team[0]).name"), "Bloomarsh");

  g.storage.session.set("mon-game-active-save-slot", "2");
  assert.equal(game(null, null, g.storage).run("progress.quickTeam.length"), 0);
});

test("Quick Battle enters the arena only with a team and returns to the saved builder", () => {
  const g = game();
  g.run('setGameMode("quick"); startMatch()');
  assert.equal(g.get("game-content").classList.contains("quick-builder"), true);
  assert.equal(g.get("shell").classList.contains("arena-open"), false);
  assert.equal(g.run("state.active"), false);
  g.get("roster-list").children[0].dispatch("click");
  const team = JSON.stringify(g.saved().quickTeam);
  g.get("start-button").dispatch("click");
  assert.equal(g.get("shell").classList.contains("arena-open"), true);
  assert.equal(g.get("game-content").classList.contains("quick-builder"), false);
  assert.equal(g.get("arena-actions").hidden, false);
  assert.equal(g.get("arena-rematch").hidden, true);
  g.confirm(false);
  g.get("arena-back").dispatch("click");
  assert.equal(g.run("state.active"), true);
  assert.equal(g.get("shell").classList.contains("arena-open"), true);
  g.get("forfeit-button").dispatch("click");
  assert.equal(g.run("state.active"), false);
  assert.equal(g.get("arena-rematch").hidden, false);
  g.get("arena-rematch").dispatch("click");
  assert.equal(g.run("state.active"), true);
  assert.equal(g.get("arena-rematch").hidden, true);
  g.confirm(true);
  g.get("arena-back").dispatch("click");
  assert.equal(g.run("state.active"), false);
  assert.equal(g.get("shell").classList.contains("arena-open"), false);
  assert.equal(g.get("game-content").classList.contains("quick-builder"), true);
  assert.equal(JSON.stringify(g.saved().quickTeam), team);
  g.run('setGameMode("adventure")');
  assert.equal(g.get("game-content").classList.contains("quick-builder"), false);
});

test("Quick Battle applies chosen level, form, ability and moves in combat and when switching", async () => {
  const g = game();
  g.run('setGameMode("quick")');
  for (const id of ["drifting-garden", "rime-drake"]) {
    g.get("roster-list").children[g.run(`creatures.findIndex((mon) => mon.id === "${id}")`)].dispatch("click");
  }
  let info = g.get("team-list").children[1].children[1];
  info.children[2].children[0].value = "Aurorawyrm";
  info.children[2].children[0].dispatch("change");
  info = g.get("team-list").children[1].children[1];
  info.children[3].children[0].value = "Snow Warning";
  info.children[3].children[0].dispatch("change");
  let first = g.get("team-list").children[0].children[1];
  first.children[2].children[0].value = "Mourndrift";
  first.children[2].children[0].dispatch("change");
  first = g.get("team-list").children[0].children[1];
  first.children[5].children[1].value = "Mourning Current";
  first.children[5].children[1].dispatch("change");
  const before = JSON.parse(g.run("JSON.stringify(progress.creatures)"));
  g.run("Math.random = () => 0; startMatch()");
  assert.equal(g.get("player-name").textContent, "Mourndrift");
  assert.equal(g.get("player-level").textContent, "Level 100");
  assert.equal(g.run("state.enemyLevel"), 100);
  g.run("playerMove(0)");
  await new Promise((resolve) => setTimeout(resolve, 750));
  assert.ok(g.get("battle-log").children.some((entry) => entry.textContent.includes("Mourning Current")),
    g.get("battle-log").children.map((entry) => entry.textContent).join(" | "));
  g.get("battle-switches").children[0].dispatch("click");
  assert.equal(g.get("player-name").textContent, "Aurorawyrm");
  assert.equal(g.get("player-level").textContent, "Level 100");
  assert.match(g.get("battle-conditions").textContent, /snow/i);
  g.run("resetBattle()");
  assert.deepEqual(JSON.parse(g.run("JSON.stringify(progress.creatures)")), before);
});

test("Adventure party copying unlocks after the finale and never alters Adventure progress", () => {
  const g = game({
    creatures: { tidewish: { level: 40, xp: 5, hp: 23, friendship: 255, friendshipEvolved: true,
      ability: "Hydration", moves: ["Wishfoam", "Water Gun"] } },
    campaign: { started: true, introComplete: true, starterCreatureId: "rime-drake",
      unlockedCreatureIds: ["tidewish"], partyIds: ["tidewish"] }
  });
  g.run('setGameMode("quick")');
  g.get("import-adventure-team").dispatch("click");
  assert.equal(g.run("progress.quickTeam.length"), 0);
  g.run("progress.campaign.complete = true; renderSelection()");
  assert.equal(g.get("import-adventure-team").disabled, false);
  const before = JSON.parse(g.run("JSON.stringify({ creatures: progress.creatures, campaign: progress.campaign })"));
  g.get("import-adventure-team").dispatch("click");
  assert.equal(g.run("formAtLevel(state.team[0]).name"), "Nudilune");
  assert.equal(g.run("currentLevel(state.team[0])"), 100);
  assert.equal(g.run("creatureStats(state.team[0]).ability"), "Hydration");
  assert.ok(g.run('creatureStats(state.team[0]).moves.some((move) => move.name === "Wishfoam")'));
  g.confirm(false);
  g.get("import-adventure-team").dispatch("click");
  assert.deepEqual(JSON.parse(g.run("JSON.stringify({ creatures: progress.creatures, campaign: progress.campaign })")), before);
  g.failSave(true);
  g.get("roster-list").children[g.run('creatures.findIndex((mon) => mon.id === "wind-courier")')].dispatch("click");
  assert.match(g.get("quick-team-status").textContent, /could not save/i);
  assert.match(g.get("save-state").textContent, /save failed/i);
  assert.equal(g.saved().quickTeam.length, 1);
});

test("the introduction leads through customization, home, lab, Viola's challenge and Route 1", () => {
  const g = game();
  g.get("begin-adventure").dispatch("click");
  assert.match(g.get("dialogue-text").textContent, /Asterwild.*Chipling/);
  assert.match(g.get("dialogue-text").textContent, /Asteriamons/);
  assert.equal(g.get("intro-mon").children[1].textContent, "Chipling");
  assert.equal(g.get("character-age").value, "13");
  for (let i = 0; i < g.run("introDialogue.length"); i++) g.get("continue-to-starters").dispatch("click");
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
  g.directions[3].dispatch("click");
  for (let i = 0; i < 3; i++) g.directions[0].dispatch("click");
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
  assert.match(g.get("world-message").textContent, /Viola enters the lab.*Thank you, Professor.*wonder what that was about/is);
  assert.ok(g.saved().campaign.starterCreatureId);
  assert.equal(g.saved().campaign.starterRivalWon, false);
  assert.equal(g.saved().creatures[g.saved().campaign.starterCreatureId].obtained.method, "Starter");
  assert.match(g.saved().creatures[g.saved().campaign.starterCreatureId].obtained.place, /Lab/);
  assert.equal(g.get("world-screen").hidden, false);
  assert.ok(g.get("world-map").querySelector(".world-partner"));

  g.run('progress.campaign.world.x = 4; progress.campaign.world.y = 5; interactInWorld()');
  assert.equal(g.run("state.active"), true);
  assert.equal(g.run("state.currentEvent.id"), "opening-rival");
  assert.match(g.get("battle-message").textContent, /bump into Viola.*no time to refuse/i);
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.starterRivalWon, true);
  g.get("resume-adventure").dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  g.directions[2].dispatch("click");
  for (let i = 0; i < 14; i++) g.directions[3].dispatch("click");
  assert.equal(g.saved().campaign.townId, null);
  assert.equal(g.saved().campaign.world.journeyStarted, true);
  assert.equal(g.get("game-content").hidden, false);
});

test("Viola's counter is effective for every starter, and defeat resets the opening challenge", () => {
  const g = game({
    creatures: { "rime-drake": { level: 1, xp: 0 } },
    campaign: {
      started: true, introComplete: true, starterCreatureId: "rime-drake", starterRivalWon: false,
      unlockedCreatureIds: ["rime-drake"], partyIds: ["rime-drake"], townId: "fernlight",
      world: { phase: "explore", scene: "town", x: 9, y: 3, journeyStarted: false }
    }
  });
  const counters = JSON.parse(g.run(`JSON.stringify(starterCreatureIds.map((id) => {
    const event = openingRivalEvent(id);
    const starter = creatures.find((creature) => creature.id === id);
    const counter = creatures.find((creature) => creature.id === event.enemyId);
    const moves = creatureStats(counter, event.level, false, false).moves;
    const hasEffectiveMove = moves.some((move) =>
      typeEffectiveness(move.type, starter.stages[0].types) > 1);
    return { id, enemyId: event.enemyId, counterType: event.counterType,
      moves: moves.map(({ name, type }) => [name, type]), hasEffectiveMove };
  }))`));
  assert.equal(counters.length, 3);
  assert.ok(counters.every((counter) => counter.hasEffectiveMove), JSON.stringify(counters));
  assert.equal(g.get("home-locations").disabled, true);

  g.run('progress.campaign.world.scene = "town"; progress.campaign.world.x = 19; progress.campaign.world.y = 3; renderWorld()');
  g.run("interactInWorld()");
  assert.equal(g.run("state.active"), false);
  assert.match(g.get("world-message").textContent, /blocks the way to Route 1/i);

  g.run(`progress.campaign.world.scene = "lab";
    progress.campaign.world.place = null;
    progress.campaign.world.x = 4;
    progress.campaign.world.y = 5;
    progress.campaign.world.returnPosition = { scene: "town", place: null, x: 5, y: 2 };
    interactInWorld()`);
  assert.equal(g.run("state.active"), true);
  assert.equal(g.run("state.currentEvent.id"), "opening-rival");
  g.run("finishMatch(false)");
  assert.equal(g.saved().campaign.starterRivalWon, false);
  assert.equal(g.saved().campaign.world.scene, "lab");
  assert.equal(g.saved().campaign.world.journeyStarted, false);
  assert.equal(g.run("creatureProgress(state.team[0]).hp === creatureStats(state.team[0]).maxHp"), true);

  g.get("resume-adventure").dispatch("click");
  g.directions[2].dispatch("click");
  assert.equal(g.run("state.currentEvent.id"), "opening-rival");
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.starterRivalWon, true);
  assert.equal(g.saved().campaign.nextEventIndex, 0);
  assert.equal(g.get("home-locations").disabled, false);
  g.get("resume-adventure").dispatch("click");
  g.run('progress.campaign.world.scene = "town"; progress.campaign.world.x = 19; progress.campaign.world.y = 3; interactInWorld()');
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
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
  g.run('travelToFernlight(); progress.campaign.world.x = 1; progress.campaign.world.y = 6; renderSelection()');
  g.directions[0].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "house");
  g.directions[2].dispatch("click");
  assert.equal(g.saved().campaign.world.scene, "town");
  assert.equal(g.saved().campaign.world.x, 1);
  assert.equal(g.saved().campaign.world.y, 5);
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
  g.run('travelToFernlight(); progress.campaign.world.x = 1; progress.campaign.world.y = 6');
  g.directions[0].dispatch("click");
  g.run('progress.campaign.world.y = 5; saveProgress()');
  const reloaded = game(g.saved());
  assert.equal(reloaded.saved().campaign.world.scene, "house");
  reloaded.directions[2].dispatch("click");
  assert.equal(reloaded.saved().campaign.world.scene, "town");
  assert.equal(reloaded.saved().campaign.world.x, 1);
});

test("every building exit handles walking into the door and saved doorway collisions", () => {
  const exits = [
    ["house", "town", null, 1, 5],
    ["neighbor-house", "town", null, 3, 5],
    ["lab", "town", null, 5, 2],
    ["nursery", "town", null, 9, 2],
    ["nursery", "region", "gym-town-1", 3, 2],
    ["shop", "town", null, 13, 2],
    ["shop", "region", "gym-town-1", 10, 2],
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
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1",
    firstGymTrainerWins: ["fields-trainer-1", "fields-trainer-2", "fields-trainer-3"] });
  g.run('progress.campaign.world.x = 10; progress.campaign.world.y = 3');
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
  for (let i = 0; i < 4; i++) g.directions[0].dispatch("click");
  g.directions[3].dispatch("click");
  assert.equal(g.run("state.active"), true);
  assert.equal(g.run("state.currentEvent.type"), "gym");

  const wild = adventureAt("route-1-wild", 0);
  wild.run('progress.campaign.world.x = 4; progress.campaign.world.y = 3');
  wild.directions[3].dispatch("click");
  assert.equal(wild.run("state.active"), false);
  walkIntoWildGrass(wild);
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
  route.get("home-locations").dispatch("click");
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
  for (let i = 0; i < 4; i++) gym.directions[0].dispatch("click");
  gym.directions[3].dispatch("click");
  assert.equal(gym.run("state.currentEvent.replay"), true);
  gym.run("finishMatch(true)");
  assert.equal(gym.saved().campaign.badges, 8);
  assert.equal(gym.saved().campaign.trainerVictories["gym-1"], 2000086400000);
});

test("new building interiors and return doors survive a reload", () => {
  for (const [x, scene] of [[10, "shop"], [3, "nursery"], [6, "gym"]]) {
    const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
    g.run(`progress.campaign.world.x = ${x}; progress.campaign.world.y = 3`);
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

test("greeting a friend animates the player only in the 3D view", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  g.run(`window.multiplayer = { interactWithFriend() { return true; } };
    globalThis.fernlight3d = { greetings: 0, greet() { this.greetings++; } }`);
  g.get("world-map").dataset.renderer = "3d";
  g.run("interactInWorld()");
  assert.equal(g.run("fernlight3d.greetings"), 1);
  g.get("world-map").dataset.renderer = "2d";
  g.run("interactInWorld()");
  assert.equal(g.run("fernlight3d.greetings"), 1);
});

test("Monstores in Fernlight and gym towns sell orbs, persist balances, and reject failed saves", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  assert.equal(g.run("progress.coins"), 300);
  assert.equal(g.run("progress.orbs"), 3);
  g.run('progress.campaign.world.x = 10; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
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
  g.run('travelToFernlight(); progress.campaign.world.x = 13; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.equal(g.get("monstore").hidden, false);
  g.get("buy-orb").dispatch("click");
  g.get("buy-orb").dispatch("click");
  g.get("buy-orb").dispatch("click");
  assert.equal(g.saved().coins, 0);
  assert.equal(g.saved().orbs, 6);
});

test("stone purchases and Reedrafter's branching evolution persist and roll back on save failure", () => {
  for (const [kind, expected, signature, excluded] of [
    ["leaf", "Bloomarsh", "Lilywake", "Mourning Current"],
    ["dusk", "Mourndrift", "Mourning Current", "Lilywake"]
  ]) {
    const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
    g.run(`progress.coins = 1000; progress.campaign.unlockedCreatureIds.push("drifting-garden");
      progress.creatures["drifting-garden"] = { level: 70, xp: 0, friendship: 0 };
      isNight = () => false;`);
    g.get("monstore").hidden = false;
    g.failSave(true);
    g.get(`buy-${kind}-stone`).dispatch("click");
    assert.equal(g.run(`progress.stones.${kind}`), 0);
    assert.equal(g.run("progress.coins"), 1000);
    g.failSave(false);
    g.get(`buy-${kind}-stone`).dispatch("click");
    assert.equal(g.saved().stones[kind], 1);
    assert.equal(g.saved().coins, 500);
    const names = () => JSON.parse(g.run(`JSON.stringify(learnedMoves(creatures.find(c => c.id === "drifting-garden"), 70).map(m => m.name))`));
    assert.ok(!names().includes("Lilywake") && !names().includes("Mourning Current"));
    if (kind === "dusk") {
      g.get("use-dusk-stone").dispatch("click");
      assert.equal(g.run(`formAtLevel(creatures.find(c => c.id === "drifting-garden")).name`), "Reedrafter");
    }
    g.run("isNight = () => true");
    g.failSave(true);
    g.get(`use-${kind}-stone`).dispatch("click");
    assert.equal(g.run(`progress.stones.${kind}`), 1);
    assert.equal(g.run(`formAtLevel(creatures.find(c => c.id === "drifting-garden")).name`), "Reedrafter");
    g.failSave(false);
    g.get(`use-${kind}-stone`).dispatch("click");
    assert.equal(g.saved().stones[kind], 0);
    assert.equal(g.saved().creatures["drifting-garden"].branch, kind);
    assert.ok(names().includes(signature) && !names().includes(excluded));
    assert.ok(g.saved().creatures["drifting-garden"].moves.includes(signature));
    const reloaded = game(g.saved());
    assert.equal(reloaded.run(`formAtLevel(creatures.find(c => c.id === "drifting-garden")).name`), expected);
  }
});

test("Frillune evolves only on a level-up at maximum friendship and remembers Wishfoam", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`state.team = [creatures.find(c => c.id === "tidewish")];
    progress.creatures.tidewish = { level: 31, xp: 0, friendship: 243 };
    state.active = true; state.enemyLevel = 1; state.currentEvent = null; finishMatch(true);`);
  assert.equal(g.run('formAtLevel(state.team[0]).name'), "Frillune");
  assert.equal(g.saved().creatures.tidewish.friendship, 255);
  g.run(`progress.creatures.tidewish.xp = xpForNextLevel(31) - 1;
    state.active = true; finishMatch(true);`);
  assert.equal(g.run('formAtLevel(state.team[0]).name'), "Nudilune");
  assert.match(g.get("evolution-description").textContent, /Frillune evolved into Nudilune/);
  assert.ok(g.saved().creatures.tidewish.moves.includes("Wishfoam"));
  const reloaded = game(g.saved());
  assert.equal(reloaded.run('formAtLevel(creatures.find(c => c.id === "tidewish")).name'), "Nudilune");
});

test("Rillisk and Dewskiff evolve at the requested levels and learn their evolution moves", () => {
  for (const [id, firstLevel, firstForm, firstMove, finalLevel, finalForm, signature] of [
    ["river-sovereign", 24, "Torrasil", "Whirlpool", 48, "Cataragon", "Sovereign Current"],
    ["current-weaver", 19, "Rillweave", "Bubble Beam", 40, "Skimmerach", "Undertow Thread"]
  ]) {
    const g = adventureAt("route-1-wild", 0);
    assert.equal(g.run(`newWildHabitats[1].some(entry => entry.id === "${id}")`), true);
    g.run(`state.team = [creatures.find(c => c.id === "${id}")];
      progress.creatures["${id}"] = { level: ${firstLevel - 1}, xp: xpForNextLevel(${firstLevel - 1}) - 1, friendship: 0 };
      state.active = true; state.enemyLevel = 1; state.currentEvent = null; finishMatch(true);`);
    assert.equal(g.run("formAtLevel(state.team[0]).name"), firstForm);
    assert.ok(g.saved().creatures[id].moves.includes(firstMove));
    g.run(`progress.creatures["${id}"].level = ${finalLevel - 1};
      progress.creatures["${id}"].xp = xpForNextLevel(${finalLevel - 1}) - 1;
      state.active = true; finishMatch(true);`);
    assert.equal(g.run("formAtLevel(state.team[0]).name"), finalForm);
    assert.ok(g.saved().creatures[id].moves.includes(signature));
    assert.equal(game(g.saved()).run(`formAtLevel(creatures.find(c => c.id === "${id}")).name`), finalForm);
  }
});

test("Light families expose stage-correct move pools and all supplied forms in Team Building", () => {
  const g = game();
  for (const id of ["suncrest-line", "wishhare-line", "flashrunner-line", "prismantler-line",
    "eclipse-panther", "glowglass-line", "vigil-lantern", "cathedral-beetle", "sunlace-line"]) {
    const result = g.run(`(() => {
      const mon = creatures.find(c => c.id === "${id}");
      return mon.stages.map((form, index) => {
        const names = quickMoveRows(mon, form).map(row => row[1]);
        return { name: form.name, signature: names.includes(mon.signatureMove),
          hasExtra: mon.extraMoves.every(row => names.includes(row[1])),
          available: mon.stageMovePools.slice(0, index + 1).flat().every(row => names.includes(row[1])) };
      });
    })()`);
    result.forEach((stage, index) => {
      assert.equal(stage.signature, index === 2, stage.name);
      assert.equal(stage.hasExtra && stage.available, true, stage.name);
    });
    assert.equal(g.run(`newWildHabitats.flat().some(entry => entry.id === "${id}")`), true, id);
    g.run(`gameMode = "adventure"; progress.creatures["${id}"] = { level: 100, xp: 0 };
      window.mon = creatures.find(c => c.id === "${id}")`);
    assert.equal(g.run("formAtLevel(window.mon).name"), result[0].name, id);
    assert.equal(g.run("learnedMoves(window.mon, 100).some(move => move.name === window.mon.signatureMove)"), false, id);
  }
});

test("Light level evolutions trigger at their thresholds and do not skip conditional final forms", () => {
  for (const [id, level, next, evolutionMove] of [
    ["suncrest-line", 22, "Aurorake", "Radiant Beam"],
    ["flashrunner-line", 18, "Voltrail", "Spark"],
    ["prismantler-line", 23, "Rimehart", "Aurora Beam"],
    ["eclipse-panther", 25, "Vesperclaw", "Night Slash"],
    ["glowglass-line", 20, "Vitroxin", "Acid Spray"],
    ["cathedral-beetle", 28, "Vitralisk", "Iron Defense"],
    ["sunlace-line", 16, "Lacelume", "Silver Wind"]
  ]) {
    const g = adventureAt("route-1-wild", 0);
    g.run(`state.team = [creatures.find(c => c.id === "${id}")];
      progress.creatures["${id}"] = { level: ${level - 1}, xp: xpForNextLevel(${level - 1}) - 1 };
      state.active = true; state.enemyLevel = 1; state.currentEvent = null; finishMatch(true);`);
    assert.equal(g.run("formAtLevel(state.team[0]).name"), next);
    assert.ok(g.saved().creatures[id].moves.includes(evolutionMove));
    const reload = game(g.saved());
    assert.equal(reload.run(`formAtLevel(creatures.find(c => c.id === "${id}"), 100, false).name`), next);
  }
});

test("friendship and equipped-move evolutions require a level-up and remember the reached stage", () => {
  for (const [id, night, middle, required, final] of [
    ["wishhare-line", false, "Velvette", "Wish", "Seraphare"],
    ["vigil-lantern", true, "Shroudle", "Dawn Mend", "Vigilume"]
  ]) {
    const g = adventureAt("route-1-wild", 0);
    g.run(`window.mon = creatures.find(c => c.id === "${id}");
      state.team = [window.mon]; progress.creatures["${id}"] = { level: 40, xp: 0, friendship: 243 };
      isNight = () => ${night}; state.active = true; state.enemyLevel = 1; state.currentEvent = null; finishMatch(true);`);
    assert.equal(g.run("creatureProgress(window.mon).evolutionStage || 0"), 0);
    if (night) {
      g.run("isNight = () => false");
      assert.equal(g.run("evolveConditional(window.mon)"), false);
      g.run("isNight = () => true");
    }
    g.run(`creatureProgress(window.mon).xp = xpForNextLevel(40) - 1; state.active = true; finishMatch(true)`);
    assert.equal(g.run("formAtLevel(window.mon).name"), middle);
    g.run(`creatureProgress(window.mon).moves = ${JSON.stringify(id === "wishhare-line"
      ? ["Tackle", "Charm", "Fairy Wind", "Gleam Spark"] : ["Astonish", "String Shot", "Gleam Spark", "Confuse Ray"])};`);
    assert.equal(g.run("evolveConditional(window.mon)"), false);
    g.run(`creatureProgress(window.mon).moves = ["${required}"];
      creatureProgress(window.mon).xp = xpForNextLevel(creatureProgress(window.mon).level) - 1;
      state.active = true; finishMatch(true);`);
    assert.equal(g.run("formAtLevel(window.mon).name"), final);
    assert.ok(g.saved().creatures[id].moves.includes(id === "wishhare-line" ? "Promise Glow" : "Vigil Flame"));
    assert.equal(game(g.saved()).run(`formAtLevel(creatures.find(c => c.id === "${id}"), 1, false).name`), final);
  }
});

test("Suncrest Shards and evolution items persist, enforce conditions and roll back failed saves", () => {
  const g = adventureAt("gym-town-1", 2);
  g.get("monstore").hidden = false;
  g.run(`progress.coins = 2000; window.mon = creatures.find(c => c.id === "suncrest-line");
    progress.campaign.unlockedCreatureIds.push(window.mon.id);
    progress.creatures[window.mon.id] = { level: 30, xp: 0, evolutionStage: 1 };
    window.hour = 7; Date = class extends Date { getHours() { return window.hour; } };`);
  g.failSave(true);
  g.run('purchaseEvolutionItem("suncrest")');
  assert.equal(g.run("progress.coins"), 2000);
  assert.equal(g.run("progress.evolutionItems.suncrest"), 0);
  g.failSave(false);
  g.run('purchaseEvolutionItem("suncrest"); useEvolutionItem(window.mon, "suncrest")');
  assert.equal(g.saved().evolutionItems.suncrest, 0);
  assert.equal(g.saved().creatures["suncrest-line"].heldItem, "suncrest");
  assert.equal(g.run("evolveConditional(window.mon)"), false);
  g.run('window.hour = 6; state.team = [window.mon]; creatureProgress(window.mon).xp = xpForNextLevel(30) - 1; state.enemyLevel = 1; state.currentEvent = null; state.active = true; finishMatch(true)');
  assert.equal(g.run("formAtLevel(window.mon).name"), "Heliodrake");
  assert.equal(g.saved().creatures["suncrest-line"].heldItem, null);
  assert.equal(g.saved().evolutionItems.suncrest, 0);

  for (const [id, kind, required, final] of [
    ["glowglass-line", "lumen", null, "Lucivern"], ["sunlace-line", "sun", "Radiant Beam", "Solacewing"]
  ]) {
    g.run(`window.mon = creatures.find(c => c.id === "${id}");
      progress.campaign.unlockedCreatureIds.push(window.mon.id);
      progress.creatures[window.mon.id] = { level: 40, xp: 0, evolutionStage: 1, moves: ${JSON.stringify(id === "sunlace-line"
        ? ["Tackle", "String Shot", "Struggle Bug", "Gleam Spark"] : ["Acid", "Growl", "Gleam Spark", "Smog"])} };
      progress.evolutionItems.${kind} = 1;`);
    if (required) {
      g.run(`useEvolutionItem(window.mon, "${kind}")`);
      assert.equal(g.run("creatureProgress(window.mon).evolutionStage"), 1);
      assert.match(g.get("world-message").textContent, /Radiant Beam/);
      g.run(`creatureProgress(window.mon).moves = ["${required}"]`);
    }
    g.failSave(true);
    g.run(`useEvolutionItem(window.mon, "${kind}")`);
    assert.equal(g.run("creatureProgress(window.mon).evolutionStage"), 1);
    assert.equal(g.run(`progress.evolutionItems.${kind}`), 1);
    g.failSave(false);
    g.run(`useEvolutionItem(window.mon, "${kind}")`);
    assert.equal(g.run("formAtLevel(window.mon).name"), final);
    assert.equal(g.saved().evolutionItems[kind], 0);
  }
});

test("illustrated evolution items preserve Sun Stones and mark new evolutions as pending", () => {
  const original = adventureAt("gym-town-1", 2);
  original.run('progress.evolutionItems.sun = 3; progress.coins = 1000; saveProgress()');
  const g = game(original.saved());
  assert.equal(g.run("progress.evolutionItems.sun"), 3);
  assert.equal(g.run('adventureItemNames.sun'), "Solstice Heart");
  assert.match(g.run('dexEvolutions(creatures.find(c => c.id === "sunlace-line"))'), /Solstice Heart/);

  g.get("monstore").hidden = false;
  g.run("renderMonstore()");
  const buy = g.get("light-evolution-items").children.find((button) => button.textContent.includes("COMET CINDER"));
  assert.match(buy.textContent, /EVOLUTION PENDING/);
  assert.equal(buy.children[0].className, "item-art");
  g.failSave(true);
  buy.dispatch("click");
  assert.equal(g.run("progress.evolutionItems.cometCinder"), 0);
  assert.equal(g.run("progress.coins"), 1000);
  g.failSave(false);
  g.run('purchaseEvolutionItem("cometCinder")');
  const reloaded = game(g.saved());
  assert.equal(reloaded.run("progress.evolutionItems.cometCinder"), 1);
  assert.equal(reloaded.run("progress.evolutionItems.sun"), 3);
  reloaded.run("renderAdventureBag()");
  const sections = reloaded.get("adventure-bag-contents").children.slice(1);
  assert.equal(sections.length, 46);
  assert.ok(sections.every((section) => section.children[0].children[0].className === "item-art"));
  const comet = sections.find((section) => section.children[0].textContent.startsWith("Comet Cinder"));
  assert.match(comet.children.at(-1).textContent, /not assigned yet/);
  assert.ok(!comet.children[1].children.some((button) => button.textContent.startsWith("Use on")));
});

test("Voltrail counts only successful companion steps and evolves after 1,500 followed by a level-up", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`window.mon = creatures.find(c => c.id === "flashrunner-line");
    progress.campaign.unlockedCreatureIds.push(window.mon.id);
    progress.creatures[window.mon.id] = { level: 25, xp: 0, evolutionStage: 1, companionSteps: 1498 };
    state.team = [window.mon]; progress.campaign.partyIds = [window.mon.id];
    Object.assign(progress.campaign.world, { scene: "house", place: null, x: 3, y: 2 }); renderWorld();`);
  g.run('moveInWorld("left")');
  assert.equal(g.run("creatureProgress(window.mon).companionSteps"), 1498);
  g.run('moveInWorld("down")');
  assert.equal(g.run("creatureProgress(window.mon).companionSteps"), 1499);
  assert.equal(g.run("evolveConditional(window.mon)"), false);
  g.run('state.team = [creatures[0], window.mon]; moveInWorld("right")');
  assert.equal(g.run("creatureProgress(window.mon).companionSteps"), 1499);
  g.run('state.team = [window.mon]; moveInWorld("left")');
  assert.equal(g.saved().creatures["flashrunner-line"].companionSteps, 1500);
  assert.equal(g.run("formAtLevel(window.mon).name"), "Voltrail");
  const reload = game(g.saved());
  reload.run(`window.mon = creatures.find(c => c.id === "flashrunner-line"); state.team = [window.mon];
    creatureProgress(window.mon).xp = xpForNextLevel(25) - 1;
    state.active = true; state.enemyLevel = 1; state.currentEvent = null; finishMatch(true);`);
  assert.equal(reload.run("formAtLevel(window.mon).name"), "Luxoltage");
});

test("location and twilight evolutions enforce their exact place, time and equipped moves", () => {
  for (const [id, place, site, required, final] of [
    ["prismantler-line", "route-3-wild", "aurora-basin", "Tackle", "Aurorhart"],
    ["cathedral-beetle", "route-4-wild", "sunforge-ruins", "Iron Defense", "Cathedrake"]
  ]) {
    const g = adventureAt(place, 30);
    g.run(`window.mon = creatures.find(c => c.id === "${id}");
      progress.creatures[window.mon.id] = { level: 40, xp: 0, evolutionStage: 1, moves: ["${required}"] };
      isNight = () => true;`);
    assert.equal(g.run("evolveConditional(window.mon)"), false);
    g.run(`Object.assign(progress.campaign.world, { x: 14, y: 8 });`);
    assert.equal(g.run(`atEvolutionSite("${site}")`), true);
    if (id === "prismantler-line") {
      g.run("isNight = () => false");
      assert.equal(g.run("evolveConditional(window.mon)"), false);
      g.run("isNight = () => true");
    }
    assert.equal(g.run("evolveConditional(window.mon)"), true);
    assert.equal(g.run("formAtLevel(window.mon).name"), final);
    assert.equal(g.run('fernlightWorld.isBlocked("region", 14, 8, false, currentRegionPlace())'), false);
    assert.equal(g.run('fernlightWorld.actionAt("region", 14, 8, currentRegionPlace())'), "evolution-site");
  }
  const g = adventureAt("route-4-wild", 30);
  g.run(`window.mon = creatures.find(c => c.id === "eclipse-panther");
    progress.creatures[window.mon.id] = { level: 40, xp: 0, evolutionStage: 1, moves: ["Night Slash", "Scratch", "Leer", "Bite"] };
    window.hour = 5; Date = class extends Date { getHours() { return window.hour; } };`);
  assert.equal(g.run("evolveConditional(window.mon)"), false);
  g.run('creatureProgress(window.mon).moves[3] = "Radiant Beam"; window.hour = 6');
  assert.equal(g.run("evolveConditional(window.mon)"), false);
  g.run("window.hour = 17");
  assert.equal(g.run("evolveConditional(window.mon)"), true);
  assert.equal(g.run("formAtLevel(window.mon).name"), "Equinoxar");
});

test("every gym town has a reachable store and old positions inside new buildings are relocated", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1",
    world: { phase: "explore", scene: "region", place: "gym-town-1", x: 1, y: 4, journeyStarted: true } });
  assert.equal(g.run("progress.campaign.world.x"), 2);
  assert.equal(g.run("progress.campaign.world.y"), 3);
  assert.equal(g.run(`(() => {
    for (const place of regionPlaces.filter((entry) => entry.kind === "town")) {
      travelToPlace(place);
      progress.campaign.world.x = 10;
      progress.campaign.world.y = 2;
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

test("gym leaders have badge-themed teams and existing badge counts display the new order", () => {
  const g = adventureAt("route-1-wild", 0);
  const gyms = JSON.parse(g.run(`JSON.stringify(chapters.map((chapter) => ({
    badge: chapter.badge, badgeId: chapter.badgeId, leader: chapter.leader,
    team: chapter.gymTeam.map((id) => ({
      id, types: formAtLevel(creatures.find((creature) => creature.id === id), chapter.gymLevel, false).types
    }))
  })))`));
  assert.deepEqual(gyms.map((gym) => gym.team.length), [2, 3, 4, 4, 5, 6, 6, 6]);
  const types = ["Grass", "Water", "Ice", "Rock", "Fairy", "Electric", "Fire", "Poison"];
  gyms.forEach((gym, index) => {
    assert.ok(gym.team.every((mon) => mon.types.includes(types[index])), gym.badge);
    assert.ok(fs.existsSync(path.join(root, `art/${gym.badgeId}-badge.svg`)), gym.badge);
  });
  assert.equal(gyms[1].badge, "Tidal Badge");
  assert.equal(gyms[6].badge, "Caldera Badge");
  assert.equal(gyms[6].leader, "Dax");
  assert.equal(gyms[7].badge, "Toxin Badge");
  assert.equal(gyms[7].leader, "Sable");
  g.run("progress.campaign.badges = 8; renderCampaignMap()");
  const displayed = g.get("gym-badge-display").children;
  assert.equal(displayed.length, 7);
  assert.deepEqual(displayed.map((badge) => badge.children[1].textContent),
    ["Tidal Badge", "Frost Badge", "Stone Badge", "Bell Badge", "Storm Badge", "Caldera Badge", "Toxin Badge"]);
  assert.equal(displayed[5].children[0].src, "art/caldera-badge.svg");
  assert.equal(displayed[6].children[0].src, "art/toxin-badge.svg");
});

async function liveEventGame(t, saved = adventureAt("route-1-wild", 0).saved()) {
  let time = Date.parse("2026-12-25T12:00:00-05:00");
  const instance = server({ now: () => time });
  await new Promise((resolve) => instance.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => instance.close((error) => error ? reject(error) : resolve())));
  const g = game(saved, `http://127.0.0.1:${instance.address().port}`);
  return { g, setTime: (value) => { time = Date.parse(value); } };
}

test("live event gifts join at level 50, save once, and do not change Quick Battle or story progress", async (t) => {
  const { g } = await liveEventGame(t);
  const story = g.run("progress.campaign.nextEventIndex");
  g.run('progress.quickTeam = [{id:"venom-court",stage:0,ability:null,moves:[]}]');
  const quickTeam = JSON.stringify(g.run("progress.quickTeam"));
  await g.get("home-live-events").listeners.click[0]();
  assert.equal(g.get("live-event-dialog").open, true);
  assert.equal(g.get("claim-live-event").disabled, false);
  await Promise.all([g.get("claim-live-event").listeners.click[0](), g.run("claimLiveEvent()")]);
  assert.match(g.get("live-event-message").textContent, /joined your party/);
  const saved = g.saved();
  assert.deepEqual(saved.campaign.partyIds, ["rime-drake", "luminieve", "twinkindle"]);
  assert.deepEqual(saved.campaign.claimedLiveEvents, ["winter-mythicals-2026"]);
  for (const id of ["luminieve", "twinkindle"]) assert.equal(saved.creatures[id].level, 50);
  for (const id of ["luminieve", "twinkindle"]) {
    assert.equal(saved.creatures[id].obtained.method, "Gift");
    assert.equal(saved.creatures[id].obtained.place, "Winter Mythical Gift");
    assert.ok(Number.isSafeInteger(saved.creatures[id].obtained.at));
  }
  assert.deepEqual(Array.from(g.run("state.team.map(c => c.id)")), saved.campaign.partyIds);
  assert.equal(g.run("progress.campaign.nextEventIndex"), story);
  assert.equal(JSON.stringify(g.run("progress.quickTeam")), quickTeam);
  const reloaded = game(saved);
  assert.deepEqual(Array.from(reloaded.run("progress.campaign.claimedLiveEvents")), ["winter-mythicals-2026"]);
  await g.run("openLiveEvent()");
  assert.match(g.get("live-event-message").textContent, /Already claimed/);
  assert.equal(g.get("claim-live-event").disabled, true);
});

test("live event full parties can cancel to free slots or select members to store atomically", async (t) => {
  const saved = adventureAt("route-1-wild", 0).saved();
  saved.campaign.partyIds = ["rime-drake", "venom-court", "midnight-watch", "tidewish", "current-weaver", "wind-courier"];
  saved.campaign.unlockedCreatureIds = [...saved.campaign.partyIds];
  const { g } = await liveEventGame(t, saved);
  await g.run("openLiveEvent()");
  assert.equal(g.get("claim-live-event").disabled, true);
  assert.match(g.get("live-event-message").textContent, /Free 2 more/);
  const original = JSON.stringify(g.run("progress"));
  g.get("live-event-party").children[0].dispatch("click");
  assert.equal(g.get("claim-live-event").disabled, true);
  assert.match(g.get("live-event-message").textContent, /Free 1 more/);
  g.get("live-event-free-slots").dispatch("click");
  assert.equal(g.get("live-event-dialog").open, false);
  assert.equal(JSON.stringify(g.run("progress")), original);
  await g.run("openLiveEvent()");
  assert.match(g.get("live-event-message").textContent, /Free 2 more/);
  g.get("live-event-party").children[0].dispatch("click");
  g.get("live-event-party").children[1].dispatch("click");
  assert.equal(g.get("claim-live-event").disabled, false);
  g.get("live-event-party").children[1].dispatch("click");
  assert.equal(g.get("claim-live-event").disabled, true);
  g.get("live-event-party").children[1].dispatch("click");
  await g.run("claimLiveEvent()");
  assert.deepEqual(g.saved().campaign.partyIds, [...saved.campaign.partyIds.slice(2), "luminieve", "twinkindle"]);
  assert.ok(saved.campaign.partyIds.every((id) => g.saved().campaign.unlockedCreatureIds.includes(id)));
});

test("live event failed saves restore gifts, receipts and selected party members, allowing retry", async (t) => {
  const { g } = await liveEventGame(t);
  await g.run("openLiveEvent()");
  g.get("live-event-party").children[0].dispatch("click");
  const before = JSON.stringify(g.run("progress"));
  const persisted = g.saved();
  g.failSave(true);
  await g.run("claimLiveEvent()");
  assert.match(g.get("live-event-message").textContent, /Could not save your gifts/);
  assert.equal(JSON.stringify(g.run("progress")), before);
  assert.deepEqual(g.saved(), persisted);
  assert.deepEqual(Array.from(g.run("state.team.map(c => c.id)")), persisted.campaign.partyIds);
  assert.equal(g.get("claim-live-event").disabled, false);
  g.failSave(false);
  await g.run("claimLiveEvent()");
  assert.deepEqual(g.saved().campaign.partyIds, ["luminieve", "twinkindle"]);
  assert.deepEqual(g.saved().campaign.claimedLiveEvents, ["winter-mythicals-2026"]);
});

test("live events require a starter and recheck the server window at claim time", async (t) => {
  const { g, setTime } = await liveEventGame(t);
  await g.run("openLiveEvent()");
  const before = JSON.stringify(g.run("progress"));
  setTime("2027-01-01T00:00:00-05:00");
  await g.run("claimLiveEvent()");
  assert.match(g.get("live-event-message").textContent, /not live/);
  assert.equal(JSON.stringify(g.run("progress")), before);
  await g.run("openLiveEvent()");
  assert.match(g.get("live-event-message").textContent, /ended/);
  const { g: fresh } = await liveEventGame(t, null);
  await fresh.run("openLiveEvent()");
  assert.match(fresh.get("live-event-message").textContent, /starter/);
  assert.equal(fresh.get("claim-live-event").disabled, true);
  const { g: offline } = await liveEventGame(t);
  offline.run('location.protocol = "file:"');
  await offline.run("openLiveEvent()");
  assert.match(offline.get("live-event-message").textContent, /require the game server/);
  assert.equal(offline.get("claim-live-event").disabled, true);
});

test("GitHub Pages checks and claims live gifts from its published configuration", async () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`location.origin = "https://noa-mcgrath.github.io";
    globalThis.requests = [];
    globalThis.eventTime = "Fri, 25 Dec 2026 12:00:00 GMT";
    fetch = async (url, options) => {
      requests.push({url, method: options.method});
      return {ok: true, headers: {get: (name) => name === "date" ? eventTime : "application/json"}, json: async () => ({
        id: "winter-mythicals-2026", title: "Winter Mythical Gift",
        startsAt: "2026-12-21T00:00:00-05:00", endsAt: "2027-01-01T00:00:00-05:00",
        enabled: true
      })};
    }`);
  await g.run("openLiveEvent()");
  await g.run("claimLiveEvent()");
  const requests = JSON.parse(JSON.stringify(g.run("requests")));
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.match(request.url, /^\/mon-game\/live-event\.json\?check=\d+$/);
    assert.equal(request.method, "GET");
  }
  assert.deepEqual(g.saved().campaign.partyIds, ["rime-drake", "luminieve", "twinkindle"]);
  const expired = adventureAt("route-1-wild", 0);
  expired.run(`location.origin = "https://noa-mcgrath.github.io";
    globalThis.eventTime = "Fri, 25 Dec 2026 12:00:00 GMT";
    globalThis.eventEnabled = true;
    fetch = async () => ({
      ok: true, headers: {get: (name) => name === "date" ? eventTime : "application/json"},
      json: async () => ({ id: "winter-mythicals-2026", title: "Winter Mythical Gift",
        startsAt: "2026-12-21T00:00:00-05:00", endsAt: "2027-01-01T00:00:00-05:00", enabled: eventEnabled })
    })`);
  await expired.run("openLiveEvent()");
  const before = JSON.stringify(expired.run("progress"));
  expired.run('eventTime = "Fri, 01 Jan 2027 05:00:00 GMT"');
  await expired.run("claimLiveEvent()");
  assert.match(expired.get("live-event-message").textContent, /ended/);
  assert.equal(JSON.stringify(expired.run("progress")), before);
  expired.run('eventTime = "Fri, 25 Dec 2026 12:00:00 GMT"; eventEnabled = false');
  await expired.run("openLiveEvent()");
  assert.match(expired.get("live-event-message").textContent, /disabled/);
  expired.run("eventEnabled = true; eventTime = null");
  await expired.run("openLiveEvent()");
  assert.match(expired.get("live-event-message").textContent, /server time is invalid/);
  assert.equal(expired.get("claim-live-event").disabled, true);
  const offline = adventureAt("route-1-wild", 0);
  offline.run('location.origin = "https://noa-mcgrath.github.io"; fetch = async () => { throw new TypeError("Failed to fetch"); }');
  await offline.run("openLiveEvent()");
  assert.match(offline.get("live-event-message").textContent, /internet connection/);
});

function walkIntoWildGrass(g) {
  g.run(`{
    const patch = currentRegionPlace().grassPatches[0];
    progress.campaign.world.x = patch.x;
    progress.campaign.world.y = patch.y + 1;
    moveInWorld("up");
  }`);
}

test("Adventure Team rearranges, heals and holds items with safe save rollback", () => {
  const g = adventureAt("route-1-wild", 0);
  const dropdown = html.match(/<details class="world-menu-dropdown"[\s\S]*?<\/details>/)[0];
  for (const id of ["world-team", "world-bag", "edit-character", "world-saves", "type-chart-world", "world-menu"]) {
    assert.ok(dropdown.includes(`id="${id}"`), `${id} is in the Adventure menu`);
  }
  g.run(`progress.campaign.partyIds.push("dunewing");
    progress.campaign.unlockedCreatureIds.push("dunewing");
    progress.creatures["rime-drake"].hp = 10;
    progress.creatures.dunewing = {level: 4, xp: 0, hp: 0};
    progress.tonics = 2; progress.orbs = 3;
    state.team = progress.campaign.partyIds.map(id => creatures.find(c => c.id === id));`);
  g.get("world-dropdown").open = true;
  g.get("world-team").dispatch("click");
  assert.equal(g.get("world-dropdown").open, false);
  assert.equal(g.get("adventure-team-dialog").open, true);
  assert.match(g.get("adventure-summary").children.map((child) => child.textContent).join(" "), /Friendship: 0 \/ 255/);
  assert.match(g.get("adventure-summary").children.map((child) => child.textContent).join(" "), /Where: Unknown · When: Unknown/);
  assert.match(g.get("adventure-summary").children.map((child) => child.textContent).join(" "), /Moves:/);
  g.failSave(true);
  g.get("adventure-party-list").children[1].children[1].dispatch("click");
  assert.deepEqual(Array.from(g.run("progress.campaign.partyIds")), ["rime-drake", "dunewing"]);
  assert.match(g.get("adventure-team-message").textContent, /Could not save/);
  g.failSave(false);
  g.get("adventure-party-list").children[1].children[1].dispatch("click");
  assert.deepEqual(g.saved().campaign.partyIds, ["dunewing", "rime-drake"]);
  assert.equal(g.run("state.team[0].id"), "dunewing");
  const action = (label) => g.get("adventure-summary").children.at(-1).children.find((button) => button.textContent.includes(label));
  g.failSave(true);
  action("Use Healing Sprout").dispatch("click");
  assert.equal(g.run('progress.creatures["rime-drake"].hp'), 10);
  assert.equal(g.run("progress.tonics"), 2);
  assert.match(g.get("adventure-team-message").textContent, /Could not save/);
  action("Give Asteria Orb").dispatch("click");
  assert.equal(g.run('progress.creatures["rime-drake"].heldItem'), undefined);
  assert.equal(g.run("progress.orbs"), 3);
  g.failSave(false);
  action("Use Healing Sprout").dispatch("click");
  assert.equal(g.saved().creatures["rime-drake"].hp, 40);
  assert.equal(g.saved().tonics, 1);
  action("Give Asteria Orb").dispatch("click");
  assert.equal(g.saved().creatures["rime-drake"].heldItem, "orb");
  assert.equal(g.saved().orbs, 2);
  action("Give Healing Sprout").dispatch("click");
  assert.equal(g.saved().creatures["rime-drake"].heldItem, "sprout");
  assert.equal(g.saved().tonics, 0);
  assert.equal(g.saved().orbs, 3);
  action("Take held item").dispatch("click");
  assert.equal(g.saved().tonics, 1);
  assert.equal(g.saved().creatures["rime-drake"].heldItem, null);
  g.get("adventure-party-list").children[0].children[0].dispatch("click");
  assert.equal(action("Use Healing Sprout").disabled, true, "fainted Mon cannot be revived");
  const reloaded = game(g.saved());
  assert.deepEqual(Array.from(reloaded.run("progress.campaign.partyIds")), ["dunewing", "rime-drake"]);
  assert.equal(reloaded.run('progress.creatures["rime-drake"].hp'), 40);
});

test("the Adventure menu summary keeps its native keyboard activation", () => {
  const g = adventureAt("route-1-wild", 0);
  const summary = new Element("summary");
  g.get("world-screen").append(g.get("world-dropdown"));
  g.get("world-dropdown").append(summary);
  g.get("world-dropdown").open = false;
  let prevented = false;
  g.dispatchDocument("keydown", { target: summary, key: " ", preventDefault() { prevented = true; } });
  assert.equal(prevented, false);
});

test("Adventure Bag shows inventory and uses Healing Sprouts and evolution items", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`progress.campaign.partyIds.push("drifting-garden");
    progress.campaign.unlockedCreatureIds.push("drifting-garden");
    progress.creatures["rime-drake"].hp = 5;
    progress.creatures["drifting-garden"] = {level:18, xp:0};
    progress.tonics = 1; progress.stones.leaf = 1;
    state.team = progress.campaign.partyIds.map(id => creatures.find(c => c.id === id));`);
  g.get("world-bag").dispatch("click");
  assert.equal(g.get("adventure-bag-dialog").open, true);
  const section = (name) => g.get("adventure-bag-contents").children.find((child) => child.children[0]?.textContent.startsWith(name));
  assert.match(section("Healing Sprout").children[0].textContent, /1/);
  section("Healing Sprout").children[1].children.find((button) => button.textContent.startsWith("Heal")).dispatch("click");
  assert.equal(g.saved().tonics, 0);
  assert.equal(g.saved().creatures["rime-drake"].hp, 35);
  section("Leaf Stone").children[1].children.find((button) => button.textContent.startsWith("Use on")).dispatch("click");
  assert.equal(g.saved().stones.leaf, 0);
  assert.equal(g.saved().creatures["drifting-garden"].branch, "leaf");
  assert.equal(g.get("adventure-bag-dialog").open, false);
  assert.equal(g.get("evolution-overlay").hidden, false);
});

test("Adventure Bag applies conditional evolution items and restores inventory on failed saves", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`progress.campaign.partyIds.push("glowglass-line");
    progress.campaign.unlockedCreatureIds.push("glowglass-line");
    progress.creatures["glowglass-line"] = {level:20, xp:0, evolutionStage:1};
    progress.evolutionItems.lumen = 1;
    state.team = progress.campaign.partyIds.map(id => creatures.find(c => c.id === id));`);
  g.get("world-bag").dispatch("click");
  const action = () => g.get("adventure-bag-contents").children
    .find((child) => child.children[0]?.textContent.startsWith("Lumen Catalyst"))
    .children[1].children.find((button) => button.textContent.startsWith("Use on"));
  g.failSave(true);
  action().dispatch("click");
  assert.equal(g.run('progress.creatures["glowglass-line"].evolutionStage'), 1);
  assert.equal(g.run("progress.evolutionItems.lumen"), 1);
  assert.match(g.get("adventure-bag-message").textContent, /Could not save/);
  g.failSave(false);
  action().dispatch("click");
  assert.equal(g.saved().creatures["glowglass-line"].evolutionStage, 2);
  assert.equal(g.saved().evolutionItems.lumen, 0);
});

test("redrawing the 3D world reuses its canvas without duplicating actors", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`globalThis.fernlight3d = {
    canvas: document.createElement("canvas"),
    available() { return true; },
    draw(world, place, areas, padding, actors) { this.actors = actors; return this.canvas; },
    updateActors() {}
  }; renderWorld();`);
  const canvas = g.get("world-map").children[0];
  g.run("renderWorld()");
  const children = g.get("world-map").children;
  assert.equal(children[0], canvas);
  assert.equal(children.filter((child) => child.classList.contains("world-foreground")).length, 1);
  assert.equal(children.filter((child) =>
    child.classList.contains("world-avatar") && !child.classList.contains("world-npc")).length, 1);
  assert.equal(g.get("world-map").querySelector(".world-avatar").innerHTML, "");
  assert.equal(g.run("fernlight3d.actors.avatar.style"), g.run("progress.campaign.world.avatar.style"));
  assert.ok(g.run("fernlight3d.actors.people.length") > 0);
});

test("the 3D camera pans outdoors, stays fixed indoors, and retains the 2.5D fallback", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`globalThis.fernlight3d = {
    canvas: document.createElement("canvas"),
    available() { return true; },
    draw() { return this.canvas; },
    updateActors(world, areas, actors) { this.world = {...world}; this.actors = actors; }
  }; renderWorld(); advanceWorldMovement(1, 0, .05);`);
  const map = g.get("world-map");
  assert.equal(map.children[0].style.left, undefined, "the 3D camera pans instead of translating the whole scene");
  assert.ok(g.run("fernlight3d.world.x > progress.campaign.world.x"));
  assert.equal(g.run("renderedWorldCamera.projection"), "overhead");
  g.run('walkingPosition = null; progress.campaign.world.scene = "house"; renderWorld()');
  assert.equal(g.run("renderedWorldCamera.projection"), "overhead");
  assert.equal(map.querySelector(".world-avatar").style.left,
    `${g.run("fernlightWorld.avatarPosition(progress.campaign.world.x, progress.campaign.world.y, renderedWorldCamera).left")}%`);
  assert.equal(map.querySelector(".world-avatar").innerHTML, "");
  const indoorCamera = JSON.stringify(g.run("renderedWorldCamera"));
  g.run("progress.campaign.world.x = 5; renderWorld()");
  assert.equal(JSON.stringify(g.run("renderedWorldCamera")), indoorCamera);
  g.run("fernlight3d.available = () => false; renderWorld()");
  assert.equal(g.run("renderedWorldCamera.projection"), undefined);
  assert.equal(map.querySelector(".world-avatar").style.left,
    `${g.run("fernlightWorld.avatarPosition(progress.campaign.world.x, progress.campaign.world.y).left")}%`);
  assert.match(map.querySelector(".world-avatar").innerHTML, /<svg/);
});

test("water travel requires a Water-type or Surf user and allows a stranded player to return", () => {
  const g = adventureAt("route-2-wild", 3);
  g.run('progress.campaign.world.x = 7; progress.campaign.world.y = 4; moveInWorld("down")');
  assert.equal(g.run("progress.campaign.world.y"), 4);
  assert.match(g.get("world-message").textContent, /Water-type.*Surf/);

  g.run(`{
    const mon = creatures.find((entry) => entry.id === "drifting-garden");
    state.team = [mon];
    progress.campaign.partyIds = [mon.id];
    progress.campaign.unlockedCreatureIds.push(mon.id);
    moveInWorld("down");
  }`);
  assert.equal(g.run("progress.campaign.world.y"), 5);
  assert.ok(g.get("world-map").children.some((child) => child.classList.contains("world-mount")));
  const reloaded = game(g.saved());
  assert.equal(reloaded.run("progress.campaign.world.y"), 5, "a water position survives reload");
  assert.ok(reloaded.get("world-map").children.some((child) => child.classList.contains("world-mount")));

  g.run('state.team = []; moveInWorld("up")');
  assert.equal(g.run("progress.campaign.world.y"), 4, "a player on water can return to shore");
  g.run(`{
    const mon = creatures.find((entry) => entry.id === "rime-drake");
    mon.moves.push([1, "Surf", "Water", 25, "Special"]);
    creatureProgress(mon).moves = ["Surf"];
    state.team = [mon];
    moveInWorld("down");
  }`);
  assert.equal(g.run("progress.campaign.world.y"), 5, "a non-Water Mon knowing Surf also enables travel");
});

test("continuous walking cannot bypass the water requirement", () => {
  const g = adventureAt("route-2-wild", 3);
  g.run(`progress.campaign.world.x = 7; progress.campaign.world.y = 4;
    for (let i = 0; i < 10; i++) advanceWorldMovement(0, 1, .05)`);
  assert.equal(g.run("progress.campaign.world.y"), 4);
  assert.match(g.get("world-message").textContent, /Water-type.*Surf/);
});

test("Adventure encounters enter the arena and return to the dashboard after battle", () => {
  for (const [index, type] of [[0, "wild"], [1, "trainer"], [2, "gym"]]) {
    const g = adventureAt("route-1-wild", index,
      { firstGymTrainerWins: ["fields-trainer-1", "fields-trainer-2", "fields-trainer-3"] });
    if (type === "gym") g.run('progress.campaign.world.scene = "gym"; progress.campaign.world.returnPosition = { scene: "region", place: "gym-town-1", x: 6, y: 2 }');
    g.run("startMatch()");
    assert.equal(g.run("state.currentEvent.type"), type);
    assert.equal(g.get("shell").classList.contains("arena-open"), true);
    assert.equal(g.get("shell").classList.contains("adventure-arena"), true);
    assert.equal(g.get("world-screen").hidden, true);
    assert.equal(g.get("game-content").hidden, false);
    assert.equal(g.get("game-content").inert, false);
    assert.equal(g.get("arena-actions").hidden, true);
    if (type === "wild") assert.equal(g.get("use-orb").disabled, false);
    g.get("forfeit-button").dispatch("click");
    assert.equal(g.run("state.active"), false);
    assert.equal(g.get("shell").classList.contains("arena-open"), false);
    assert.equal(g.get("shell").classList.contains("adventure-arena"), false);
    assert.equal(g.get("campaign-panel").hidden, true);
    assert.equal(g.get("return-to-map").hidden, false);
    g.get("return-to-map").dispatch("click");
    assert.equal(g.get("world-screen").hidden, false);
  }
});

test("Locations opens only from home and stays closed after leaving or completing a battle", () => {
  const fresh = game(null, null, null, { enterGame: false });
  assert.equal(fresh.get("home-locations").disabled, true);
  fresh.get("home-locations").dispatch("click");
  assert.equal(fresh.get("home-screen").hidden, false);

  const g = adventureAt("route-1-wild", 0);
  g.get("world-menu").dispatch("click");
  assert.equal(g.get("home-locations").disabled, false);
  g.get("journey-dashboard").dispatch("click");
  assert.equal(g.get("campaign-panel").hidden, true);
  g.get("back-home").dispatch("click");
  g.get("home-locations").dispatch("click");
  assert.equal(g.get("campaign-panel").hidden, false);
  assert.ok(g.get("campaign-map").children.length > 0);
  g.get("back-home").dispatch("click");
  g.get("journey-dashboard").dispatch("click");
  assert.equal(g.get("campaign-panel").hidden, true);
  g.get("back-home").dispatch("click");
  g.get("home-locations").dispatch("click");
  g.run("startMatch()");
  assert.equal(g.run("state.active"), true);
  g.get("forfeit-button").dispatch("click");
  assert.equal(g.get("campaign-panel").hidden, true);
  assert.equal(g.get("resume-adventure").hidden, false);
  g.get("back-home").dispatch("click");
  g.get("home-locations").dispatch("click");
  assert.equal(g.get("campaign-panel").hidden, false);
  g.get("resume-adventure").dispatch("click");
  g.get("world-menu").dispatch("click");
  g.get("journey-dashboard").dispatch("click");
  assert.equal(g.get("campaign-panel").hidden, true);
});

test("the world menu returns home and Continue preserves the adventure and battle results", () => {
  const g = adventureAt("route-1-wild", 0);
  const originalWorld = JSON.stringify(g.run("progress.campaign.world"));
  g.get("world-menu").dispatch("click");
  assert.equal(g.get("world-screen").hidden, true);
  assert.equal(g.get("home-screen").hidden, false);
  assert.equal(g.get("home-continue").disabled, false);
  assert.equal(g.get("game-content").hidden, true);
  assert.equal(g.get("game-content").inert, false);
  assert.equal(JSON.stringify(g.run("progress.campaign.world")), originalWorld);
  g.run("renderSelection()");
  assert.equal(g.get("world-screen").hidden, true);
  g.get("home-continue").dispatch("click");
  assert.equal(g.get("world-screen").hidden, false);
  assert.equal(g.get("game-content").inert, true);
  assert.equal(g.get("resume-adventure").hidden, true);
  assert.equal(JSON.stringify(g.run("progress.campaign.world")), originalWorld);

  walkIntoWildGrass(g);
  g.run("finishMatch(true)");
  assert.equal(g.get("shell").classList.contains("adventure-arena"), false);
  assert.equal(g.get("world-screen").hidden, true);
  assert.equal(g.get("resume-adventure").hidden, false);
  assert.equal(g.get("campaign-panel").hidden, true);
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
  assert.equal(g.get("home-screen").hidden, false);
  assert.equal(g.get("home-continue").disabled, false);
  g.get("home-continue").dispatch("click");
  assert.equal(g.get("world-screen").hidden, false);
});

test("the player and NPCs use distinct pixel-style overworld designs", () => {
  const g = adventureAt("route-1-wild", 0);
  const map = g.get("world-map");
  const avatar = () => map.children.find((child) => child.className === "world-avatar");
  const person = (name) => map.children.find((child) => child.className === "world-avatar world-npc" && child["aria-label"] === name);
  const trainer = person("Rookie Noel");
  assert.ok(trainer);
  assert.notEqual(trainer.innerHTML, avatar().innerHTML);
  assert.match(avatar().innerHTML, /viewBox="0 0 32 40"/);
  assert.match(avatar().innerHTML, /shape-rendering="crispEdges"/);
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
  assert.match(avatar().innerHTML, /fill="#c9ced1"/);
});

test("every nursery uses the nurse design in both 3D and fallback views", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`globalThis.fernlight3d = {
    canvas: document.createElement("canvas"),
    available() { return true; },
    draw(world, place, areas, padding, actors) { this.actors = actors; return this.canvas; },
    updateActors() {}
  };
  progress.campaign.world.scene = "nursery";
  progress.campaign.world.avatar = { style: "boy", age: 20, skin: "deep", hair: "blond" };
  renderWorld();`);
  assert.equal(g.run('fernlight3d.actors.people.find((person) => person.name === "Nursery attendant").role'), "nurse");
  g.run("fernlight3d.available = () => false; renderWorld()");
  const nurse = g.get("world-map").children.find((child) => child["aria-label"] === "Nursery attendant");
  assert.match(nurse.innerHTML, /#c93b40/);
  assert.match(nurse.innerHTML, /#765748/);
  const design = nurse.innerHTML;
  g.run(`progress.campaign.world.avatar = { style: "girl", age: 12, skin: "tan", hair: "black" };
    progress.campaign.world.returnPosition = { place: "gym-town-1" }; renderWorld();`);
  assert.equal(g.get("world-map").children.find((child) => child["aria-label"] === "Nursery attendant").innerHTML, design);
});

test("the introduction uses Professor Narsturk's default character design", () => {
  const g = game();
  g.get("begin-adventure").dispatch("click");
  assert.equal(g.get("professor-sprite").innerHTML,
    g.run('fernlightWorld.avatarSvg({...fernlightWorld.defaultAvatar, style: "girl"}, "professor")'));
});

test("intro and selection portraits use the shared 3D professor and update with the preference", () => {
  const calls = [];
  const g = game(null, null, null, { portraitCalls: calls });
  g.get("begin-adventure").dispatch("click");
  assert.equal(calls.at(-1).role, "professor");
  assert.equal(calls.at(-1).avatar.style, "girl");
  assert.equal(g.get("professor-sprite").children[0], calls.at(-1).canvas);
  const count = calls.length;
  g.run("renderDialogue()");
  assert.equal(calls.length, count);
  g.run('progress.campaign.professor = "man"; renderDialogue()');
  assert.equal(calls.at(-1).avatar.style, "boy");
  assert.equal(g.get("professor-sprite").children[0], calls.at(-1).canvas);
  g.get("professor-preference").value = "woman";
  g.run("renderCharacterPreview()");
  assert.equal(calls.at(-1).avatar.style, "girl");
  assert.equal(g.get("professor-preview").children[0], calls.at(-1).canvas);
  g.get("professor-preference").value = "man";
  g.run("renderCharacterPreview()");
  assert.equal(calls.at(-1).role, "professor");
  assert.equal(calls.at(-1).avatar.style, "boy");
});

test("the Psychic Glimlet line uses artwork and idle/battle sprite sheets", () => {
  const g = game();
  for (const [index, name] of ["glimlet", "orbitelle", "orraculon"].entries()) {
    assert.ok(fs.existsSync(path.join(root, "art", `${name}.png`)));
    assert.ok(fs.existsSync(path.join(root, "art", "sprites", `${name}.png`)));
    const artwork = g.run(`(() => {
      const originalImage = Image;
      try { return creatureArtwork(creatures.find((creature) => creature.id === "orraculon-line").stages[${index}]); }
      finally { Image = originalImage; }
    })()`);
    assert.equal(artwork.src, `art/${name}.png`);
    assert.equal(artwork.classList.contains("creature-image"), true);
  }
  assert.equal(g.run('creatureArtwork(creatures.find((creature) => creature.id === "wishing-star").stages[0]).src'),
    "art/glimmlet.png");
});

test("Hushkit and Havenna use artwork and idle/battle sprite sheets", () => {
  const g = game();
  for (const [index, name] of ["hushkit", "havenna"].entries()) {
    assert.ok(fs.existsSync(path.join(root, "art", `${name}.png`)));
    assert.ok(fs.existsSync(path.join(root, "art", "sprites", `${name}.png`)));
    const src = g.run(`(() => {
      const originalImage = Image;
      try { return creatureArtwork(creatures.find((creature) => creature.id === "havenna-line").stages[${index}]).src; }
      finally { Image = originalImage; }
    })()`);
    assert.equal(src, `art/${name}.png`);
  }
});

test("Siltuft, Stratusk, and Terramast use artwork and idle/battle sprite sheets", () => {
  const g = game();
  for (const [index, name] of ["siltuft", "stratusk", "terramast"].entries()) {
    assert.ok(fs.existsSync(path.join(root, "art", `${name}.png`)));
    assert.ok(fs.existsSync(path.join(root, "art", "sprites", `${name}.png`)));
    const src = g.run(`(() => {
      const originalImage = Image;
      try { return creatureArtwork(creatures.find((creature) => creature.id === "walking-badlands").stages[${index}]).src; }
      finally { Image = originalImage; }
    })()`);
    assert.equal(src, `art/${name}.png`);
  }
});

test("the Wispurr, Rooklet, Viplit, and Niphide lines use artwork and idle/battle sprite sheets", () => {
  const g = game();
  for (const [id, names] of [
    ["eclipse-lynx", ["wispurr", "penumbral", "eclipsynx"]],
    ["masked-raven", ["rooklet", "masquill", "corvoracle"]],
    ["mindfang-serpent", ["viplit", "mesmobra", "oracobra"]],
    ["falseleaf-line", ["niphide", "veilnymph", "gloamantis"]]
  ]) {
    for (const [index, name] of names.entries()) {
      assert.ok(fs.existsSync(path.join(root, "art", `${name}.png`)));
      assert.ok(fs.existsSync(path.join(root, "art", "sprites", `${name}.png`)));
      const src = g.run(`(() => {
        const originalImage = Image;
        try { return creatureArtwork(creatures.find((creature) => creature.id === "${id}").stages[${index}]).src; }
        finally { Image = originalImage; }
      })()`);
      assert.equal(src, `art/${name}.png`);
    }
  }
});

test("the professor preference is independent of the avatar and survives reload and editing", () => {
  const g = game({ campaign: {
    started: true, introComplete: true, world: { phase: "setup", scene: "house", x: 4, y: 3 }
  } });
  g.get("character-style").value = "boy";
  g.get("professor-preference").value = "woman";
  g.get("character-form").dispatch("input");
  assert.equal(g.get("professor-preview").innerHTML,
    g.run('fernlightWorld.avatarSvg({...fernlightWorld.defaultAvatar, style: "girl"}, "professor")'));
  g.get("character-form").dispatch("submit");
  assert.equal(g.saved().campaign.professor, "woman");
  const reloaded = game(g.saved());
  reloaded.run('progress.campaign.world.scene = "lab"; renderWorld()');
  const professor = reloaded.get("world-map").children.find((child) => child["aria-label"] === "Professor Narsturk");
  assert.equal(professor.innerHTML, reloaded.run('fernlightWorld.overworldAvatarSvg({...fernlightWorld.defaultAvatar, style: "girl"}, "professor")'));
  reloaded.get("edit-character").dispatch("click");
  assert.equal(reloaded.get("professor-preference").value, "woman");
  reloaded.get("professor-preference").value = "man";
  reloaded.get("character-form").dispatch("submit");
  assert.equal(reloaded.saved().campaign.professor, "man");
  assert.notEqual(reloaded.run("professorSprite()"), professor.innerHTML);
});

test("three save slots isolate progress and support confirmed deletion and reload", () => {
  const first = game({ wins: 7, campaign: { started: true } });
  first.get("manage-saves").dispatch("click");
  assert.equal(first.get("save-dialog").open, true);
  assert.equal(first.get("save-slots").children.length, 3);
  assert.equal(first.get("save-slots").children[0].children[0].children[0].textContent, "Save 1 · Current");
  first.get("save-slots").children[1].children[1].dispatch("click");
  assert.equal(first.reloaded(), true);

  const second = game(null, null, first.storage);
  assert.equal(second.run("progress.wins"), 0);
  second.run("progress.wins = 12; progress.campaign.professor = 'woman'; saveProgress()");
  second.get("manage-saves").dispatch("click");
  second.get("save-slots").children[2].children[1].dispatch("click");
  const third = game(null, null, first.storage);
  third.run("progress.wins = 22; saveProgress()");
  third.get("manage-saves").dispatch("click");
  third.confirm(false);
  third.get("save-slots").children[0].children[2].dispatch("click");
  assert.equal(JSON.parse(first.storage.local.get("wildbound-rpg-save-v1")).wins, 7);
  third.confirm(true);
  third.get("save-slots").children[0].children[2].dispatch("click");
  assert.equal(first.storage.local.has("wildbound-rpg-save-v1"), false);
  assert.equal(third.saved().wins, 22);
  third.get("save-slots").children[1].children[1].dispatch("click");
  const returned = game(null, null, first.storage);
  assert.equal(returned.run("progress.wins"), 12);
  assert.equal(returned.run("progress.campaign.professor"), "woman");
  returned.get("manage-saves").dispatch("click");
  returned.failSave(true);
  returned.get("save-slots").children[1].children[2].dispatch("click");
  assert.match(returned.get("save-dialog-message").textContent, /could not delete/i);
  assert.equal(returned.saved().wins, 12);
  returned.failSave(false);
  returned.get("save-slots").children[1].children[2].dispatch("click");
  assert.equal(returned.reloaded(), true);
  const fresh = game(null, null, first.storage);
  assert.equal(fresh.run("progress.wins"), 0);
  assert.equal(JSON.parse(first.storage.local.get("wildbound-rpg-save-v1-slot-3")).wins, 22);
});

test("an unreadable save is not overwritten and an active battle requires confirmation to switch", () => {
  const storage = { local: new Map([["wildbound-rpg-save-v1", "{invalid"]]), session: new Map() };
  const g = game(null, null, storage);
  assert.equal(g.get("save-load-error").hidden, false);
  assert.equal(g.run("saveProgress()"), false);
  assert.equal(storage.local.get("wildbound-rpg-save-v1"), "{invalid");
  g.get("manage-saves").dispatch("click");
  assert.equal(g.get("save-slots").children[0].children[0].children[1].textContent, "Unreadable save");
  g.run("state.active = true");
  g.confirm(false);
  g.get("save-slots").children[1].children[1].dispatch("click");
  assert.equal(g.reloaded(), false);
  g.confirm(true);
  g.get("save-slots").children[1].children[1].dispatch("click");
  assert.equal(g.reloaded(), true);
  assert.equal(storage.session.get("mon-game-active-save-slot"), "2");
  const invalidNull = game(null, null, { local: new Map([["wildbound-rpg-save-v1", "null"]]), session: new Map() });
  assert.equal(invalidNull.run("saveProgress()"), false);
  assert.equal(invalidNull.storage.local.get("wildbound-rpg-save-v1"), "null");
});

test("anime-inspired avatars preserve appearance choices and use expressive iris gradients", () => {
  const g = game();
  const boy = g.run('fernlightWorld.avatarSvg({ style: "boy", age: 12, skin: "light", hair: "black" })');
  const boySprite = g.run('fernlightWorld.overworldAvatarSvg({ style: "boy", age: 12, skin: "light", hair: "black" })');
  const girl = g.run('fernlightWorld.avatarSvg({ style: "girl", age: 17, skin: "deep", hair: "silver" })');
  assert.match(boy, /stop-color="#f5d2b7"/);
  assert.match(boy, /stop-color="#24242b"/);
  assert.match(boy, /data-haircut="short-boy"/);
  assert.match(boySprite, /data-haircut="short-boy"/);
  assert.doesNotMatch(girl, /data-haircut="short-boy"/);
  assert.match(girl, /stop-color="#603b31"/);
  assert.match(girl, /stop-color="#c9ced1"/);
  assert.match(boy, /radialGradient id="avatar-player-boy-light-black-iris"/);
  assert.match(boy, /<ellipse cx="46.5" cy="51" rx="4.6" ry="7.5"/);
  assert.match(boy, /<circle cx="45" cy="47.5" r="2"/);
  assert.match(girl, /M32 44 Q26 29 38 16/);
  assert.match(boySprite, /fill="#7d5536"/);
  assert.match(boySprite, /fill="#1e2833"/);
  assert.match(boy, /id="avatar-player-boy-light-black-skin"/);
  assert.match(girl, /id="avatar-player-girl-deep-silver-skin"/);
  assert.notEqual(boy, girl);
});

test("fallback character sprites keep their iris colors and catchlights across roles", () => {
  const g = game();
  const girl = g.run('fernlightWorld.overworldAvatarSvg({ style: "girl", age: 13, skin: "deep", hair: "silver" })');
  const trainer = g.run('fernlightWorld.overworldAvatarSvg({ style: "boy", age: 13, skin: "light", hair: "brown" }, "trainer")');
  const professor = g.run('fernlightWorld.overworldAvatarSvg({ style: "girl", age: 13, skin: "light", hair: "brown" }, "professor")');
  const leader = g.run(`fernlightWorld.overworldAvatarSvg({}, "gym-leader", "down", {
    style: "girl", skin: "#603b31", hair: "#24242b", jacket: "#315e8b",
    accent: "#8db6d8", haircut: "waves"
  })`);
  const nurse = g.run('fernlightWorld.overworldAvatarSvg({}, "nurse")');
  for (const sprite of [girl, trainer, professor, leader, nurse]) {
    assert.match(sprite, /fill="#1e2833"/);
    assert.match(sprite, /fill="#fff"/);
  }
  for (const sprite of [girl, trainer, professor, leader, nurse])
    assert.match(sprite, /#36899d/);
});

test("the 2D professor portraits match the sage coat, gray trousers and glasses", () => {
  const g = game();
  for (const style of ["boy", "girl"]) {
    const portrait = g.run(`fernlightWorld.avatarSvg({...fernlightWorld.defaultAvatar, style: "${style}"}, "professor")`);
    const sprite = g.run(`fernlightWorld.overworldAvatarSvg({...fernlightWorld.defaultAvatar, style: "${style}"}, "professor")`);
    assert.match(portrait, /stop-color="#e3e6cf"/);
    assert.match(portrait, /stop-color="#535456"/);
    assert.match(portrait, /<circle cx="46\.5" cy="51" r="7\.5"\/>/);
    assert.match(sprite, /fill="#e3e6cf"/);
    assert.match(sprite, /fill="#535456"/);
    assert.match(sprite, /fill="#536573"/);
  }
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
  assert.equal(follower().children[0].style["--mon-size"], "1.08");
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

test("walking moves continuously and diagonally without changing the saved tile until crossing it", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run("advanceWorldMovement(1, 1, .05)");
  assert.equal(g.run("progress.campaign.world.x"), 5);
  assert.equal(g.run("progress.campaign.world.y"), 3);
  assert.ok(Math.abs(g.run("worldView().x") - (5 + .15 / Math.SQRT2)) < 1e-10);
  assert.ok(Math.abs(g.run("worldView().y") - (3 + .15 / Math.SQRT2)) < 1e-10);
  assert.equal(g.run("fernlightWorld.avatarPosition(worldView().x, worldView().y, fernlightWorld.cameraFor(worldView(), regionAreas)).left"), 45);
  assert.notEqual(g.get("world-map").children[0].style.top, "-10%");
  for (let i = 0; i < 4; i++) g.run("advanceWorldMovement(1, 1, .05)");
  assert.equal(g.run("progress.campaign.world.x"), 6);
  assert.equal(g.run("progress.campaign.world.y"), 4);
  assert.equal(g.saved().campaign.world.x, 6);
  assert.equal(g.saved().campaign.world.y, 4);
});

test("Adventure exposes sprint stamina controls and disables sprint at empty stamina", () => {
  const g = adventureAt("route-1-wild", 0);
  assert.match(html, /id="world-sprint"/);
  assert.match(html, /id="world-stamina"/);
  g.run("worldSprintHeld = true; worldSprintStamina = 100");
  const before = g.run("worldSprintStamina");
  g.run("advanceWorldMovement(1, 0, .05)");
  assert.equal(before, 100);
  g.run("worldSprintStamina = 0");
  g.run("advanceWorldMovement(1, 0, .05)");
  assert.equal(g.run("worldSprintHeld"), false);
});

test("Adventure animates only actual movement and passes follower targets to the 3D renderer", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`globalThis.fernlight3d = {
    canvas: document.createElement("canvas"),
    available() { return true; },
    draw(world, place, areas, padding, actors) { this.drawn = actors; return this.canvas; },
    updateActors(world, areas, actors) { this.actors = actors; }
  }; renderWorld(); advanceWorldMovement(1, 0, .05);`);
  assert.equal(g.run("fernlight3d.actors.walking"), true, "sub-tile movement starts walking");
  assert.equal(g.run("fernlight3d.actors.partnerPosition.x"), g.run("partnerPosition.x"));
  g.run("advanceWorldMovement(0, 0, .05)");
  assert.equal(g.run("fernlight3d.actors.walking"), false, "opposing inputs do not walk in place");
  g.run(`walkingPosition = null; progress.campaign.world.x = 6; progress.campaign.world.y = 2;
    renderWorld(); heldWorldKeys.set("w", "up");
    for (let i = 0; i < 10; i++) advanceWorldMovement(0, -1, .05);`);
  assert.equal(g.run("fernlight3d.actors.walking"), false, "holding into a wall does not walk in place");
  g.run("advanceWorldMovement(0, 1, .05); stopWorldWalking()");
  assert.equal(g.run("fernlight3d.actors.walking"), false, "releasing movement restores the idle pose");
  const outsideHeight = g.run("fernlight3d.drawn.partnerHeight");
  g.run('walkingPosition = null; progress.campaign.world.scene = "house"; renderWorld()');
  assert.ok(Math.abs(g.run("fernlight3d.drawn.partnerHeight") / outsideHeight - 1.5) < 1e-10,
    "indoor companions grow in the same proportion as the trainer");
});

test("the overworld avatar faces its direction even before crossing a tile", () => {
  const g = adventureAt("route-1-wild", 0);
  const avatar = () => g.get("world-map").querySelector(".world-avatar").innerHTML;
  const front = avatar();
  g.run("advanceWorldMovement(0, -1, .05)");
  assert.notEqual(avatar(), front);
  assert.equal(avatar(), g.run('fernlightWorld.overworldAvatarSvg(progress.campaign.world.avatar, "player", "up")'));
  g.run("advanceWorldMovement(-1, 0, .05)");
  assert.match(avatar(), /translate\(32 0\) scale\(-1 1\)/);
});

test("continuous walking respects obstacles and activates door transitions", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run("progress.campaign.world.x = 6; progress.campaign.world.y = 2; renderWorld()");
  for (let i = 0; i < 10; i++) g.run("advanceWorldMovement(0, -1, .05)");
  assert.equal(g.run("progress.campaign.world.y"), 2);
  assert.ok(g.run("worldView().y") > 1.5);

  g.run("travelToFernlight(); progress.campaign.world.x = 1; progress.campaign.world.y = 6; renderWorld()");
  for (let i = 0; i < 4; i++) g.run("advanceWorldMovement(0, -1, .05)");
  assert.equal(g.run("progress.campaign.world.scene"), "house");
  assert.equal(g.saved().campaign.world.scene, "house");
  assert.equal(g.run("worldView().x"), 4);
  assert.equal(g.run("worldView().y"), 4);
});

test("solid scenery, town building backs, and interior furniture block movement", () => {
  const g = adventureAt("gloam-finale", 28);
  assert.equal(g.run(`(() => {
    const area = regionAreas.find((entry) => entry.landmarks.some((landmark) => landmark.id === "gloam-finale"));
    const tree = area.landmarks.find((landmark) => landmark.id === "gloam-finale");
    return fernlightWorld.isBlocked("region", tree.x + 2, tree.y - 1, false, area) &&
      !fernlightWorld.isBlocked("region", tree.x + 2, tree.y - 1, false,
        regionAreas.find((entry) => entry.id === "route-1-wild"));
  })()`), true);
  assert.equal(g.run('fernlightWorld.nextPosition("region", 5, 2, "up", true)'), null);
  assert.equal(g.run('fernlightWorld.nextPosition("region", 5, 2, "up", false).y'), 1);
  assert.equal(g.run('fernlightWorld.nextPosition("lab", 6, 2, "right")'), null);
  assert.equal(g.run('fernlightWorld.nextPosition("gym", 1, 2, "left")'), null);

  const restored = adventureAt("gloam-finale", 28, {
    world: { version: 2, phase: "explore", scene: "region", place: "gloam-finale",
      x: 7, y: 2, journeyStarted: true }
  });
  assert.equal(restored.run("progress.campaign.world.x"), 2);
  assert.equal(restored.run("progress.campaign.world.y"), 3);
});

test("continuous movement keeps a margin from walls and can slide past their corners", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run("progress.campaign.world.x = 6; progress.campaign.world.y = 2; renderWorld()");
  for (let i = 0; i < 10; i++) g.run("advanceWorldMovement(0, -1, .05)");
  assert.ok(Math.abs(g.run("worldView().y") - 1.66) < 1e-10);
  for (let i = 0; i < 10; i++) g.run("advanceWorldMovement(1, -1, .05)");
  assert.ok(g.run("worldView().x") > 6.9);
  assert.ok(g.run("worldView().y") >= 1.66 - 1e-10);
});

test("continuous movement still activates a saved doorway when pressing into its wall", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run("progress.campaign.world.scene = 'house'; progress.campaign.world.place = null; progress.campaign.world.x = 4; progress.campaign.world.y = 5; renderWorld()");
  for (let i = 0; i < 4; i++) g.run("advanceWorldMovement(0, 1, .05)");
  assert.equal(g.run("progress.campaign.world.scene"), "town");
  g.run("renderWorld()");
  for (let i = 0; i < 4; i++) g.run("advanceWorldMovement(0, -1, .05)");
  assert.equal(g.run("progress.campaign.world.scene"), "house");
});

test("continuous walking starts wild encounters when crossing into grass", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`{
    const patch = currentRegionPlace().grassPatches[0];
    progress.campaign.world.x = patch.x;
    progress.campaign.world.y = patch.y + 1;
    renderWorld();
  }`);
  for (let i = 0; i < 4; i++) g.run("advanceWorldMovement(0, -1, .05)");
  assert.equal(g.run("state.active"), true);
  assert.equal(g.run("state.currentEvent.id"), "route-1-wild");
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
  assert.equal(follower().children[0].style["--mon-size"], "0.58");
  assert.equal(g.saved().campaign.partyIds[0], "dunewing");

  g.run("travelToFernlight(); renderWorld()");
  assertFollowerProjected();
  g.run("progress.campaign.world.x = 1; progress.campaign.world.y = 5; renderWorld()");
  g.run("interactInWorld()");
  assert.equal(g.run("progress.campaign.world.scene"), "house");
  assertFollowerProjected();

  g.run("state.team = []; renderSelection()");
  assert.equal(follower(), null);
});

test("a successful orb catch is saved and advances a wild story encounter", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('Math.random = () => 0');
  walkIntoWildGrass(g);
  assert.equal(g.get("use-orb").disabled, false);
  g.get("use-orb").dispatch("click");
  assert.equal(g.run("state.active"), false);
  assert.equal(g.saved().orbs, 2);
  assert.equal(g.saved().coins, 380);
  assert.equal(g.saved().campaign.nextEventIndex, 1);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.ok(g.saved().campaign.partyIds.includes("dunewing"));
  assert.equal(g.saved().creatures.dunewing.obtained.method, "Caught");
  assert.equal(g.saved().creatures.dunewing.obtained.place, g.run("state.currentEvent.location"));
  assert.ok(Number.isSafeInteger(g.saved().creatures.dunewing.obtained.at));
  assert.match(g.get("battle-message").textContent, /caught/i);
  assert.match(g.get("battle-message").textContent, /joined your party/i);
});

test("full parties send captured and event Asteriamon to Asteriastorage", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`{
    const ids = creatures.filter((creature) => creature.id !== "dunewing").slice(0, 6).map((creature) => creature.id);
    progress.campaign.unlockedCreatureIds = ids.slice();
    progress.campaign.partyIds = ids.slice();
    state.team = ids.map((id) => creatures.find((creature) => creature.id === id));
    Math.random = () => 0;
  }`);
  walkIntoWildGrass(g);
  g.get("use-orb").dispatch("click");
  assert.equal(g.saved().campaign.partyIds.length, 6);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.ok(!g.saved().campaign.partyIds.includes("dunewing"));
  assert.match(g.get("battle-message").textContent, /sent to Asteriastorage/i);
  const reloaded = game(g.saved());
  assert.ok(reloaded.run('progress.campaign.unlockedCreatureIds.includes("dunewing") && !progress.campaign.partyIds.includes("dunewing")'));
  reloaded.run(`progress.campaign.world.scene = "nursery";
    progress.campaign.world.x = 7; progress.campaign.world.y = 2; renderWorld(); interactInWorld()`);
  const storedCatch = reloaded.get("asteriastorage-box").children.find((button) => button.dataset.creatureId === "dunewing");
  assert.equal(storedCatch.disabled, true);
  storedCatch.dispatch("click");
  assert.equal(reloaded.saved().campaign.partyIds.length, 6);
  reloaded.get("asteriastorage-party").children[0].dispatch("click");
  reloaded.get("asteriastorage-box").children.find((button) => button.dataset.creatureId === "dunewing").dispatch("click");
  assert.ok(reloaded.saved().campaign.partyIds.includes("dunewing"));
  assert.equal(reloaded.saved().campaign.partyIds.length, 6);

  const gifts = adventureAt("gym-town-3", 0);
  gifts.run(`{
    const ids = creatures.filter((creature) => !frostGymRewardIds.includes(creature.id)).slice(0, 5).map((creature) => creature.id);
    progress.campaign.unlockedCreatureIds = ids.slice();
    progress.campaign.partyIds = ids.slice();
    state.team = ids.map((id) => creatures.find((creature) => creature.id === id));
    progress.campaign.nextEventIndex = campaignEvents.findIndex((event) => event.id === "gym-3");
    window.giftSummary = completeCampaignEvent(campaignEvents[progress.campaign.nextEventIndex]);
    saveProgress();
  }`);
  assert.equal(gifts.saved().campaign.partyIds.length, 6);
  assert.ok(gifts.saved().campaign.partyIds.includes("midnight-watch"));
  assert.ok(gifts.saved().campaign.unlockedCreatureIds.includes("storm-phantom"));
  assert.ok(!gifts.saved().campaign.partyIds.includes("storm-phantom"));
  assert.match(gifts.run("window.giftSummary"), /joined your party.*sent to Asteriastorage/i);
});

test("Asteriastorage terminals manage and persist party transfers without losing Mon on save failure", () => {
  const g = adventureAt("route-1-wild", 0);
  assert.equal(g.run(`["house", "nursery"].every((scene) => {
    const target = scene === "house" ? 5 : 7;
    const queue = [{ x: 4, y: 4 }], seen = new Set(["4,4"]);
    for (const point of queue) {
      for (const direction of ["up", "down", "left", "right"]) {
        const next = fernlightWorld.nextPosition(scene, point.x, point.y, direction);
        if (next && !seen.has(next.x + "," + next.y)) {
          seen.add(next.x + "," + next.y);
          queue.push(next);
        }
      }
    }
    return seen.has(target + ",2") && fernlightWorld.actionAt(scene, target, 2) === "asteriastorage";
  })`), true);
  g.run(`progress.campaign.unlockedCreatureIds.push("dunewing");
    progress.creatures["dunewing"] = { level: 7, xp: 15, hp: 4 };
    progress.campaign.world.scene = "nursery";
    progress.campaign.world.x = 7; progress.campaign.world.y = 2;
    renderWorld(); interactInWorld()`);
  assert.equal(g.get("asteriastorage-dialog").open, true);
  assert.equal(g.get("asteriastorage-box").children[0].dataset.creatureId, "dunewing");
  g.get("asteriastorage-box").children[0].dispatch("click");
  assert.deepEqual(g.saved().campaign.partyIds, ["rime-drake", "dunewing"]);
  assert.equal(g.saved().creatures.dunewing.hp, 4);
  g.failSave(true);
  g.get("asteriastorage-party").children[0].dispatch("click");
  assert.deepEqual(Array.from(g.run("progress.campaign.partyIds")), ["rime-drake", "dunewing"]);
  assert.deepEqual(Array.from(g.run("state.team.map((creature) => creature.id)")), ["rime-drake", "dunewing"]);
  assert.match(g.get("asteriastorage-message").textContent, /could not save/i);
  g.failSave(false);
  g.get("asteriastorage-party").children[0].dispatch("click");
  assert.deepEqual(g.saved().campaign.partyIds, ["dunewing"]);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("rime-drake"));
  const reloaded = game(g.saved());
  reloaded.run(`progress.campaign.world.scene = "house";
    progress.campaign.world.x = 5; progress.campaign.world.y = 2; renderWorld(); interactInWorld()`);
  assert.equal(reloaded.get("asteriastorage-dialog").open, true);
  assert.equal(reloaded.get("asteriastorage-box").children[0].dataset.creatureId, "rime-drake");
  reloaded.get("asteriastorage-box").children[0].dispatch("click");
  assert.deepEqual(reloaded.saved().campaign.partyIds, ["dunewing", "rime-drake"]);
});

test("Asteriastorage displays Mon details and browses boxes without losing transfers", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`progress.campaign.unlockedCreatureIds = creatures.slice(0, 32).map((creature) => creature.id);
    progress.campaign.partyIds = [progress.campaign.unlockedCreatureIds[0]];
    progress.campaign.world.scene = "house";
    progress.campaign.world.x = 5; progress.campaign.world.y = 2; renderWorld(); interactInWorld()`);
  assert.equal(g.get("asteriastorage-box").children.length, 30);
  assert.match(g.get("asteriastorage-box-title").textContent, /Box 1 \/ 2/);
  assert.equal(g.get("asteriastorage-prev").disabled, true);
  const first = g.get("asteriastorage-box").children[0];
  first.dispatch("focus");
  assert.equal(g.get("asteriastorage-detail-name").textContent,
    g.run(`formAtLevel(creatures.find((c) => c.id === "${first.dataset.creatureId}"), creatureProgress(creatures.find((c) => c.id === "${first.dataset.creatureId}")).level, false).name`));
  assert.equal(g.get("asteriastorage-detail-art").children.length, 1);
  g.get("asteriastorage-next").dispatch("click");
  assert.match(g.get("asteriastorage-box-title").textContent, /Box 2 \/ 2/);
  assert.equal(g.get("asteriastorage-box").children.length, 1);
  assert.equal(g.get("asteriastorage-next").disabled, true);
  const lastId = g.get("asteriastorage-box").children[0].dataset.creatureId;
  g.get("asteriastorage-box").children[0].dispatch("click");
  assert.ok(g.saved().campaign.partyIds.includes(lastId));
  assert.match(g.get("asteriastorage-box-title").textContent, /Box 1 \/ 1/);
  g.get("close-asteriastorage").dispatch("click");
  g.run("interactInWorld()");
  assert.match(g.get("asteriastorage-box-title").textContent, /Box 1 \/ 1/);
});

test("a successful catch with unavailable storage leaves the previous save intact and reports the failure", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run('Math.random = () => 0');
  walkIntoWildGrass(g);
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
  g.run('Math.random = () => .99');
  walkIntoWildGrass(g);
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
  g.run('Math.random = () => .99');
  walkIntoWildGrass(g);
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
  walkIntoWildGrass(g);
  assert.equal(g.run("state.active"), true);
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.nextEventIndex, 1);
  assert.ok(g.saved().campaign.unlockedCreatureIds.includes("dunewing"));
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
  g.get("resume-adventure").dispatch("click");
  g.run('progress.campaign.world.x = 19; progress.campaign.world.y = 3; interactInWorld()');
  assert.match(g.get("world-message").textContent, /Rookie Noel/);
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
  walkIntoWildGrass(g);
  g.run("finishMatch(true)");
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
  g.run('window.multiplayer = { draw() {}, storyBlockReason() { return ""; } }; Math.random = () => 0');
  walkIntoWildGrass(g);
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
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1", sharedJourney,
    firstGymTrainerWins: ["fields-trainer-1", "fields-trainer-2", "fields-trainer-3"] });
  g.run(`window.multiplayer = { draw() {}, storyBlockReason() {
    return progress.campaign.sharedJourney.wonEvent === null ? "" : "Waiting for your friend.";
  } }`);
  g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld(); finishMatch(true)');
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  assert.equal(g.saved().campaign.badges, 0);
  assert.equal(g.saved().campaign.sharedJourney.wonEvent, 2);
  assert.equal(g.get("fields-badge").hidden, true);
  assert.equal(g.get("fields-badge-award").hidden, true);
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
  assert.equal(restored.get("fields-badge").hidden, false);
  assert.equal(restored.get("fields-badge-award").hidden, false);
  assert.equal(restored.saved().campaign.sharedJourney.wonEvent, null);
  assert.equal(restored.run("settleSharedJourney()"), true);
  assert.equal(restored.saved().campaign.badges, 1);
  assert.equal(restored.saved().wins, 1);
});

test("a failed shared reward save restores the party as well as the collection", () => {
  const sharedJourney = { code: "ABCDEF123456", token: "a".repeat(48), id: "journey-test-123",
    phase: "active", wonEvent: 0 };
  const g = adventureAt("route-1-wild", 0, { sharedJourney });
  g.run('window.multiplayer = { draw() {}, storyBlockReason() { return ""; } }');
  g.failSave(true);
  assert.equal(g.run("settleSharedJourney()"), false);
  assert.deepEqual(Array.from(g.run("progress.campaign.partyIds")), ["rime-drake"]);
  assert.deepEqual(Array.from(g.run("state.team.map((creature) => creature.id)")), ["rime-drake"]);
  assert.equal(g.run('progress.campaign.unlockedCreatureIds.includes("dunewing")'), false);
  g.failSave(false);
  assert.equal(g.run("settleSharedJourney()"), true);
  assert.deepEqual(g.saved().campaign.partyIds, ["rime-drake", "dunewing"]);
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
    first.run(`Object.assign(progress.campaign.world, {scene:"gym", x:5, y:4, gymLayout:2,
      returnPosition:{scene:"region", place:"gym-town-1", x:6, y:2}}); renderWorld()`);
    second.run(`Object.assign(progress.campaign.world, {scene:"gym", x:5, y:7, gymLayout:2,
      returnPosition:{scene:"region", place:"gym-town-1", x:6, y:2}}); renderWorld()`);
    await first.tick();
    await second.tick();
    await first.tick();
    assert.ok(second.get("world-map").querySelector(".friend-avatar"), "gym visitors remain visible across room chunks");
    assert.equal(first.run("window.multiplayer.friendInLineOfSight()"), true);
    first.run('progress.campaign.world.scene = "region"; progress.campaign.world.place = "route-1-wild"');
    second.run('progress.campaign.world.scene = "region"; progress.campaign.world.place = "route-1-wild"');
    first.run('progress.campaign.world.x = 5; progress.campaign.world.y = 3; renderWorld()');
    second.run('progress.campaign.world.x = 5; progress.campaign.world.y = 4; renderWorld()');
    await second.tick();
    await first.tick();
    first.get("world-menu").dispatch("click");
    assert.equal(first.run("window.multiplayer.friendInLineOfSight()"), true);
    await first.tick();
    await second.tick();
    assert.ok(second.get("world-map").querySelector(".friend-avatar"));
    first.get("home-continue").dispatch("click");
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
    assert.deepEqual(restored.saved().campaign.partyIds, ["rime-drake", "dunewing"]);
    assert.deepEqual(second.saved().campaign.partyIds, ["venom-court", "dunewing"]);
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

test("Maren directs the player to three persistent Gym challenges before the Fields Badge", () => {
  const route = adventureAt("route-1-wild", 0);
  walkIntoWildGrass(route);
  route.run("finishMatch(true)");
  assert.match(route.get("battle-message").textContent, /Maren approaches.*Brackenport Gym.*three Gym trainers.*Fields Badge/i);

  let g = adventureAt("gym-town-1", 2, { townId: "gym-town-1" });
  assert.equal(g.get("fields-badge").hidden, true);
  g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld()');
  assert.match(g.get("world-objective").textContent, /each Gym trainer.*interact/i);
  assert.equal(g.get("world-map").children.filter((child) =>
    child.className === "world-avatar world-npc" && /Gym Trainer/.test(child["aria-label"])).length, 3);
  g.directions[1].dispatch("click");
  g.directions[1].dispatch("click");
  g.directions[0].dispatch("click");
  assert.equal(g.run("progress.campaign.world.x"), 2);
  assert.equal(g.run("progress.campaign.world.y"), 7);
  assert.match(g.get("world-message").textContent, /Gym Trainer Alder.*interact/i);
  g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.equal(g.run("state.active"), false);
  assert.match(g.get("world-message").textContent, /three Gym trainers.*3 remaining/i);
  g.run('progress.campaign.townId = null; state.selectedEventIndex = 2; startMatch()');
  assert.equal(g.run("state.active"), false);

  g.run('progress.campaign.world.x = 3; progress.campaign.world.y = 3; interactInWorld()');
  assert.equal(g.run("state.currentEvent.opponentName"), "Gym Trainer Clover");
  g.run("finishMatch(false); resumeAdventure(); interactInWorld()");
  assert.equal(g.run("state.currentEvent.opponentName"), "Gym Trainer Clover");
  assert.deepEqual(g.saved().campaign.firstGymTrainerWins, []);
  g.run("finishMatch(true)");
  assert.deepEqual(g.saved().campaign.firstGymTrainerWins, ["fields-trainer-3"]);
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  assert.equal(g.saved().campaign.badges, 0);

  g = game(g.saved());
  g.run('progress.campaign.world.x = 3; progress.campaign.world.y = 3; interactInWorld()');
  assert.match(g.get("world-message").textContent, /already been defeated/i);
  for (const [x, y, id] of [[2, 7, "fields-trainer-1"], [7, 5, "fields-trainer-2"]]) {
    g.run(`progress.campaign.world.x = ${x}; progress.campaign.world.y = ${y}; interactInWorld()`);
    assert.equal(g.run("state.currentEvent.id"), id);
    g.run("finishMatch(true)");
    g.get("resume-adventure").dispatch("click");
  }
  assert.equal(g.saved().campaign.firstGymTrainerWins.length, 3);
  g.run('progress.campaign.world.scene = "region"; progress.campaign.world.place = "gym-town-1"; progress.campaign.townId = null; startMatch()');
  assert.equal(g.run("state.active"), false);
  assert.match(g.get("battle-message").textContent, /inside Brackenport Gym/i);
  g.run('progress.campaign.world.scene = "gym"; progress.campaign.townId = "gym-town-1"');
  g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.equal(g.run("state.currentEvent.id"), "gym-1");
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.badges, 1);
  assert.equal(g.saved().campaign.nextEventIndex, 3);
  assert.match(g.get("battle-message").textContent, /Fields Badge earned/i);
  assert.equal(g.get("fields-badge-award").hidden, false);
  assert.equal(g.get("fields-badge").hidden, false);
  const restored = game(g.saved());
  assert.equal(restored.get("fields-badge").hidden, false);
  g.run('resetBattle()');
  assert.equal(g.get("fields-badge-award").hidden, true);
});

test("Gym trainer victories do not mark a shared campaign milestone complete", () => {
  const sharedJourney = { code: "ABCDEF123456", token: "a".repeat(48), id: "journey-test-123",
    phase: "active", wonEvent: null };
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1", sharedJourney });
  g.run(`window.multiplayer = { draw() {}, storyBlockReason() { return ""; } };
    progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld();
    progress.campaign.world.x = 2; progress.campaign.world.y = 7; interactInWorld(); finishMatch(true)`);
  assert.deepEqual(g.saved().campaign.firstGymTrainerWins, ["fields-trainer-1"]);
  assert.equal(g.saved().campaign.sharedJourney.wonEvent, null);
  assert.equal(g.saved().campaign.nextEventIndex, 2);
});

test("every later Gym requires its own saved trainer victories before its leader", () => {
  const setup = game();
  const indices = JSON.parse(setup.run('JSON.stringify(towns.slice(1).map((town) => town.gymIndex))'));
  for (let index = 1; index < 8; index++) {
    const gymId = `gym-${index + 1}`, townId = `gym-town-${index + 1}`;
    let g = adventureAt(townId, indices[index], { townId });
    g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld()');
    assert.equal(g.get("world-map").children.filter((child) =>
      child.className === "world-avatar world-npc" && /Gym Trainer/.test(child["aria-label"])).length, 3);
    g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
    assert.equal(g.run("state.active"), false, gymId);
    assert.match(g.get("world-message").textContent, /3 remaining/);
    g.run("checkTrainerSight(); startMatch()");
    assert.equal(g.run("state.active"), false, `${gymId} blocks sight and direct starts`);
    const trainers = JSON.parse(g.run(`JSON.stringify(gymTrainers[${index}])`));
    for (const [number, trainer] of trainers.entries()) {
      g.run(`progress.campaign.world.x = ${trainer.x}; progress.campaign.world.y = ${trainer.y}; interactInWorld()`);
      assert.equal(g.run("state.currentEvent.id"), trainer.id);
      if (number === 0) {
        g.run("finishMatch(false); resumeAdventure(); interactInWorld()");
        assert.deepEqual(g.saved().campaign.gymTrainerWins[gymId], []);
      }
      g.run("finishMatch(true)");
      assert.equal(g.saved().campaign.nextEventIndex, indices[index]);
      assert.equal(g.saved().campaign.gymTrainerWins[gymId].length, number + 1);
      g.run("resumeAdventure()");
      if (number === 0) g = game(g.saved());
    }
    g.run('progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
    assert.equal(g.run("state.currentEvent.id"), gymId);
    g.run("finishMatch(true)");
    assert.equal(g.saved().campaign.nextEventIndex, indices[index] + 1);
  }
});

test("expanded Gyms keep trainers reachable, migrate old positions, and preserve new saves", () => {
  const g = game();
  assert.equal(g.run(`(() => {
    const size = fernlightWorld.dimensions("gym");
    if (size.width * size.height < 100) return false;
    const seen = new Set(["4,8"]), queue = [{x:4,y:8}];
    while (queue.length) {
      const point = queue.shift();
      for (const direction of ["up", "down", "left", "right"]) {
        const next = fernlightWorld.nextPosition("gym", point.x, point.y, direction);
        const key = next && next.x + "," + next.y;
        if (next && !seen.has(key)) { seen.add(key); queue.push(next); }
      }
    }
    return gymTrainers.every((trainers) => trainers.every((trainer, index) =>
      seen.has(trainer.x + "," + trainer.y) && trainers.every((other, otherIndex) =>
        index === otherIndex || Math.abs(trainer.x - other.x) + Math.abs(trainer.y - other.y) >= 4))) &&
      seen.has("5,2") && seen.has("4,9");
  })()`), true);
  assert.equal(g.run('fernlightWorld.normalizeWorld({scene:"gym", x:4, y:5}, true).y'), 9);
  assert.equal(g.run('fernlightWorld.normalizeWorld({scene:"gym", x:3, y:3, gymLayout:2}, true).y'), 3);
  assert.equal(g.run('fernlightWorld.interiorExitCollision("gym", 4, 8, "down").y'), 9);
});

test("Gym patrols use distinct reachable paths that grow longer in later Gyms", () => {
  const g = game();
  assert.equal(g.run(`(() => {
    if (JSON.stringify(firstGymTrainers.map(({x,y}) => [x,y])) !== '[[2,7],[7,5],[3,3]]') return false;
    const layouts = gymTrainers.map((trainers) => JSON.stringify(trainers.map(({x,y}) => [x,y])));
    if (new Set(layouts).size !== 8) return false;
    return gymPatrolPaths.slice(1).every((paths, index) => paths.every(([min, max, y, start]) =>
      max - min === index + 1 && start >= min && start <= max &&
      Array.from({length: max - min + 1}, (_, offset) => min + offset).every((x) =>
        fernlightWorld.nextPosition("gym", x, y, "down") &&
        !(x === 5 && y === 2) && !(x === 4 && y >= 8))));
  })()`), true);
});

test("patrolling Gym trainers spot players, pause in battles, and stop after defeat", () => {
  const setup = game();
  const gymIndex = setup.run("towns[8].gymIndex");
  const g = adventureAt("gym-town-8", gymIndex, { townId: "gym-town-8" });
  g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld()');
  g.run('progress.campaign.world.x = 2; progress.campaign.world.y = 8; gymPatrolTick()');
  assert.equal(g.run("state.currentEvent.id"), g.run("gymTrainers[7][0].id"));
  assert.equal(g.run("gymTrainersAt(7)[0].x"), 2);
  g.run("gymPatrolTick()");
  assert.equal(g.run("gymTrainersAt(7)[0].x"), 2, "patrols pause during battle");
  g.run("finishMatch(true); resumeAdventure(); gymPatrolTick()");
  assert.equal(g.run("gymTrainersAt(7)[0].x"), 2, "defeated trainers stop patrolling");
  assert.equal(g.run("state.active"), false, "defeated trainers do not challenge again");
  assert.deepEqual(g.saved().campaign.gymTrainerWins["gym-8"], [g.run("gymTrainers[7][0].id")]);

  const first = adventureAt("gym-town-1", setup.run("towns[1].gymIndex"), { townId: "gym-town-1" });
  first.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 2; progress.campaign.world.y = 6; gymPatrolTick(); checkTrainerSight()');
  assert.equal(first.run("state.active"), false);
  assert.equal(first.run("gymTrainersAt(0)[0].x"), 2);
});

test("Gym trainers follow their paths back and forth even before their challenge unlocks", () => {
  const setup = game();
  const g = adventureAt("gym-town-2", setup.run("towns[2].gymIndex"), { townId: "gym-town-2" });
  g.run('progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.nextEventIndex = 0');
  const positions = [];
  for (let step = 0; step < 5; step++) {
    positions.push(g.run("gymTrainersAt(1)[0].x"));
    g.run("gymPatrolTick()");
  }
  assert.deepEqual(positions, [1, 2, 1, 2, 1]);
  assert.equal(g.run("state.active"), false);
});

test("later Gym trainers have longer sight ranges and respect challenge availability", () => {
  const setup = game();
  for (const [index, distance, spotted] of [[1, 2, false], [4, 2, true], [7, 3, true]]) {
    const g = adventureAt(`gym-town-${index + 1}`, setup.run(`towns[${index + 1}].gymIndex`),
      { townId: `gym-town-${index + 1}` });
    g.run(`progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld();
      const trainer = gymTrainersAt(${index})[0];
      progress.campaign.world.x = trainer.x; progress.campaign.world.y = trainer.y - ${distance};
      checkTrainerSight()`);
    assert.equal(g.run("state.active"), spotted, `gym ${index + 1}`);
    if (spotted) assert.equal(g.run("state.currentEvent.id"), g.run(`gymTrainers[${index}][0].id`));
  }
  const locked = adventureAt("gym-town-8", setup.run("towns[8].gymIndex"), { townId: "gym-town-8" });
  locked.run(`progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.nextEventIndex = 0;
    progress.campaign.world.x = 1; progress.campaign.world.y = 7; checkTrainerSight()`);
  assert.equal(locked.run("state.active"), false);
});

test("Gym arenas use the leader's badge theme in the 2D fallback", () => {
  const g = game();
  g.run(`{
    const createElement = document.createElement;
    document.createElement = (tag) => {
      const element = createElement(tag);
      if (tag === "img") { element.complete = true; element.naturalWidth = 160; }
      return element;
    };
  }`);
  const result = JSON.parse(g.run(`JSON.stringify(chapters.map((chapter, index) => {
    const world = { scene: "gym", returnPosition: { place: "gym-town-" + (index + 1) } };
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "gym", null, world, regionAreas);
    const ctx = canvas.getContext("2d");
    return { theme: fernlightWorld.gymTheme(world, regionAreas), labels: ctx.labels, images: ctx.images,
      colors: [...ctx.polygons, ...ctx.ellipses].map((shape) => shape.color) };
  }))`));
  assert.equal(new Set(result.map((entry) => entry.theme.name)).size, 8);
  for (const entry of result) {
    assert.ok(entry.labels.includes(`${entry.theme.name.toUpperCase()} ARENA`));
    assert.ok(entry.colors.includes(entry.theme.feature));
    assert.ok(entry.images.includes(`art/${entry.theme.badgeId}-badge.svg`));
  }
});

test("the 2D Gym floor redraws when its badge artwork finishes loading", () => {
  const g = game();
  assert.equal(g.run(`(() => {
    const createElement = document.createElement;
    let image;
    document.createElement = (tag) => {
      const element = createElement(tag);
      if (tag === "img") image = element;
      return element;
    };
    const canvas = document.createElement("canvas");
    canvas.isConnected = true;
    const world = { scene: "gym", returnPosition: { place: "gym-town-2" } };
    fernlightWorld.drawOverworld(canvas, "gym", null, world, regionAreas);
    image.complete = true;
    image.naturalWidth = 160;
    image.dispatch("load");
    return canvas.getContext("2d").images.includes("art/tide-badge.svg");
  })()`), true);
});

test("Caldera and Toxin Gym names match their leaders without changing their towns or badges", () => {
  const g = game();
  assert.deepEqual(JSON.parse(g.run(`JSON.stringify(chapters.slice(6).map(({town, gym, leader, badgeId}) =>
    ({town, gym, leader, badgeId})))`)), [
    { town: "Mirecrest Town", gym: "Caldera Gym", leader: "Dax", badgeId: "caldera" },
    { town: "Emberwake Town", gym: "Toxin Gym", leader: "Sable", badgeId: "toxin" }
  ]);
  assert.deepEqual(JSON.parse(g.run(`JSON.stringify(regionAreas.filter((area) =>
    ["gym-town-7", "gym-town-8"].includes(area.id)).map((area) =>
      fernlightWorld.buildingsAt("region", area).find((building) => building.kind === "gym").title))`)),
  ["Caldera Gym - Mirecrest Town", "Toxin Gym - Emberwake Town"]);
});

test("town gym, nursery and defeat preserve walkable location and progress", () => {
  const g = adventureAt("gym-town-1", 2, { townId: "gym-town-1",
    firstGymTrainerWins: ["fields-trainer-1", "fields-trainer-2", "fields-trainer-3"] });
  g.run('progress.campaign.world.x = 19; interactInWorld()');
  assert.match(g.get("world-message").textContent, /Brackenport Gym/i);
  g.run('progress.creatures["rime-drake"].hp = 1; progress.campaign.world.x = 3; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld()');
  assert.ok(g.saved().creatures["rime-drake"].hp > 1);
  g.run('progress.campaign.world.x = 4; progress.campaign.world.y = 4; moveInWorld("down"); progress.campaign.world.x = 6; progress.campaign.world.y = 2; interactInWorld(); progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld(); finishMatch(false)');
  assert.equal(g.saved().campaign.nextEventIndex, 2);
  assert.equal(g.saved().campaign.townId, "gym-town-1");
  g.get("resume-adventure").dispatch("click");
  g.run("interactInWorld()");
  assert.equal(g.run("state.currentEvent.id"), "gym-1");
  assert.match(g.get("battle-message").textContent, /Maren mentions the pale grass.*Route 1/i);
  g.run("finishMatch(true)");
  assert.equal(g.saved().campaign.nextEventIndex, 3);
  assert.equal(g.saved().campaign.badges, 1);
  assert.match(g.get("battle-message").textContent, /Fields Badge earned/i);
  assert.match(g.get("battle-message").textContent, /first badge.*first lead.*disturbing the habitats/i);
  assert.equal(g.saved().campaign.world.scene, "gym");
  g.get("resume-adventure").dispatch("click");
  g.run('progress.campaign.world.x = 4; progress.campaign.world.y = 8; moveInWorld("down")');
  assert.equal(g.saved().campaign.world.place, "gym-town-1");
  g.run('progress.campaign.world.x = 18; progress.campaign.world.y = 3; moveInWorld("right")');
  assert.equal(g.saved().campaign.world.place, "route-2-wild");
});

test("all campaign locations connect in order through the League and Heartroot", () => {
  const g = adventureAt("route-1-wild", 0);
  const count = g.run("campaignEvents.length");
  for (let i = 0; i < count; i++) {
    assert.equal(g.run(`currentRegionPlace().eventIndices.includes(${i})`), true);
    const wild = g.run(`campaignEvents[${i}].type === "wild"`);
    if (wild) {
      walkIntoWildGrass(g);
      if (i === 0) {
        assert.ok(g.get("battle-log").children.some((entry) => /path falls unnaturally quiet/i.test(entry.textContent)));
      }
    }
    else g.run(`{
        const landmark = currentRegionPlace().landmarks.find((entry) => entry.eventIndex === ${i});
        progress.campaign.world.x = landmark.x; progress.campaign.world.y = landmark.y;
        interactInWorld();
        if (landmark.id === "gloam-finale") window.finalStoryOpening = $("battle-message").textContent;
        if (landmark.kind === "gym") {
          for (const trainer of gymTrainers[currentGymIndex()]) {
            progress.campaign.world.x = trainer.x; progress.campaign.world.y = trainer.y;
            interactInWorld(); finishMatch(true); resumeAdventure();
          }
          progress.campaign.world.x = 5; progress.campaign.world.y = 2; interactInWorld();
        }
        finishMatch(true);
        resumeAdventure();
        if (landmark.kind === "gym") {
          progress.campaign.world.x = 4; progress.campaign.world.y = 8; moveInWorld("down");
        }
      }`);
    if (wild) g.run("finishMatch(true); resumeAdventure()");
    assert.equal(g.run("progress.campaign.nextEventIndex"), i + 1);
    if (i < count - 1 && g.run("currentRegionPlace().eventIndices.at(-1)") === i) {
      g.run('progress.campaign.world.x = 18; progress.campaign.world.y = 3; moveInWorld("right")');
    }
  }
  assert.equal(g.saved().campaign.world.place, "gloam-finale");
  assert.equal(g.saved().campaign.complete, true);
  assert.match(g.run("window.finalStoryOpening"), /I lead the Gloam Accord/i);
  assert.match(g.get("world-message").textContent, /Heartroot is free/i);
  assert.match(g.get("campaign-next-description").textContent, /five-year ceremonial tournament/i);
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
  assert.ok(!canvas.labels.includes("GYM"), "ordinary building names stay off the map");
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

test("outdoor exits, encounters, and town facilities are reachable on foot without water travel", () => {
  const g = game();
  const results = JSON.parse(g.run(`JSON.stringify((() => {
    const home = {name: "Fernlight Town", kind: "town", art: "forest"};
    return [home, ...regionAreas].map((area, index) => {
      const scene = index === 0 ? "town" : "region";
      const start = index === 0 ? {x: 2, y: 2} : {x: 1, y: 3};
      const queue = [start], seen = new Set([start.x + "," + start.y]);
      for (const point of queue) {
        for (const direction of ["up", "down", "left", "right"]) {
          const next = fernlightWorld.nextPosition(scene, point.x, point.y, direction, area.kind === "town", area, false);
          if (next && !seen.has(next.x + "," + next.y)) {
            seen.add(next.x + "," + next.y);
            queue.push(next);
          }
        }
      }
      const facilities = index > 0 && area.kind === "town" ? ["3,2", "6,2", "10,2", "3,5", "6,5", "8,5"] : [];
      const targets = [...(index === 0 ? [] : ["0,3"]), "19,3", ...facilities,
        ...(area.landmarks || []).map((point) => point.x + "," + point.y)];
      return {name: area.name, missing: targets.filter((tile) => !seen.has(tile))};
    });
  })())`));
  for (const area of results) assert.deepEqual(area.missing, [], `${area.name}: ${area.missing.join(", ")}`);
});

test("the 2.5D fallback leaves outdoor exit approaches clear of trees", () => {
  const g = game();
  const trunks = JSON.parse(g.run(`(() => {
    const area = {id:"test-route", name:"Test", kind:"wild", art:"forest", offset:20, landmarks:[]};
    const canvas = document.createElement("canvas");
    const world = {scene:"region", place:area.id, x:1, y:3};
    fernlightWorld.drawOverworld(canvas, "region", area, world, [area]);
    return JSON.stringify(canvas.getContext("2d").polygons.filter((shape) => shape.color === "#74513b")
      .map((shape) => ({x:(shape.points[0][0] + shape.points[1][0]) / 2, y:shape.points[0][1]})));
  })()`));
  assert.ok(trunks.length > 0, "trees remain elsewhere in the scene");
  for (const [x, y] of [[300, 147], [200, 197]]) {
    assert.ok(!trunks.some((point) => point.x === x && point.y === y), `tree covers exit at ${x},${y}`);
  }
});

test("walking through Fernlight's exit reaches Route 1 after the opening challenge", () => {
  const g = adventureAt("route-1-wild", 0);
  g.run(`progress.campaign.starterRivalWon = true;
    progress.campaign.world.scene = "town"; progress.campaign.world.place = null;
    progress.campaign.world.x = 18; progress.campaign.world.y = 3; renderWorld();
    for (let step = 0; step < 5 && progress.campaign.world.scene === "town"; step++) advanceWorldMovement(1, 0, .05);`);
  assert.equal(g.run("progress.campaign.world.place"), "route-1-wild");
  assert.equal(g.run("progress.campaign.world.x"), 1);
  assert.equal(g.saved().campaign.world.place, "route-1-wild");
});

test("mailboxes identify each household without entering a house or changing saves", () => {
  const g = adventureAt("route-1-wild", 0);
  for (const scene of ["town", "region"]) {
    g.run(`progress.campaign.world.scene = "${scene}";
      progress.campaign.world.place = ${scene === "town" ? "null" : 'regionAreas.find((area) => area.kind === "town").id'};`);
    const homes = JSON.parse(g.run(`JSON.stringify(fernlightWorld.buildingsAt(
      progress.campaign.world.scene, currentRegionPlace()).filter((building) => building.mailbox))`));
    assert.equal(homes.length, scene === "town" ? 4 : 3);
    for (const home of homes) {
      assert.deepEqual([home.mailbox.x - home.x, home.mailbox.y - home.y], [1, 1],
        "every mailbox is placed at the same front corner of its home");
    }
    for (const home of homes) {
      g.run(`progress.campaign.world.x = ${home.mailbox.x};
        progress.campaign.world.y = ${home.mailbox.y}; renderWorld();`);
      const before = JSON.stringify(g.run("progress"));
      const saved = JSON.stringify(g.saved());
      assert.equal(g.run(`fernlightWorld.isBlocked("${scene}", ${home.mailbox.x}, ${home.mailbox.y},
        true, currentRegionPlace())`), false, "the mailbox can be reached on foot");
      g.run("interactInWorld(true)");
      assert.equal(Boolean(g.get("mailbox-dialog").open), false, "walking past never opens a popup");
      g.run("interactInWorld()");
      assert.equal(g.get("mailbox-dialog").open, true);
      assert.equal(g.get("mailbox-title").textContent, home.title);
      assert.match(g.get("mailbox-owner").textContent,
        new RegExp(home.owner === "Your family" ? "your family's home" : home.owner));
      assert.equal(JSON.stringify(g.run("progress")), before, "reading mail does not move or mutate the player");
      assert.equal(JSON.stringify(g.saved()), saved);
      let focused = false;
      g.get("world-map").focus = () => { focused = true; };
      g.get("close-mailbox").dispatch("click");
      assert.equal(g.get("mailbox-dialog").open, false);
      g.get("mailbox-dialog").dispatch("close");
      assert.equal(focused, true);
    }
  }
});

test("spaced town facilities have reachable entrances and preserve older interior return positions", () => {
  const g = game();
  const result = JSON.parse(g.run(`JSON.stringify((() => {
    const area = { kind: "town", name: "Test", landmarks: [{ x: 6, y: 2, kind: "gym", title: "Leader" }] };
    return ["town", "region"].map((scene) => {
      const place = scene === "town" ? null : area;
      const facilities = fernlightWorld.buildingsAt(scene, place).filter((entry) => entry.kind !== "home");
      const queue = [{ x: 2, y: 3 }], seen = new Set(["2,3"]);
      for (const point of queue) for (const direction of ["up", "down", "left", "right"]) {
        const next = fernlightWorld.nextPosition(scene, point.x, point.y, direction, true, place);
        if (next && !seen.has(next.x + "," + next.y)) {
          seen.add(next.x + "," + next.y);
          queue.push(next);
        }
      }
      return facilities.map((entry) => ({ kind: entry.kind, x: entry.x, y: entry.y,
        action: fernlightWorld.actionAt(scene, entry.x, entry.y, place),
        reachable: seen.has(entry.x + "," + entry.y) }));
    });
  })())`));
  for (const row of result) {
    assert.ok(row.every((entry) => entry.y === 2 && entry.action && entry.reachable));
    const positions = row.map((entry) => entry.x).sort((a, b) => a - b);
    assert.ok(positions.every((x, i) => i === 0 || x - positions[i - 1] >= 3));
  }
  for (const [scene, origin, x] of [
    ["nursery", { scene: "town", x: 7, y: 2 }, 9],
    ["shop", { scene: "town", x: 8, y: 2 }, 13],
    ["shop", { scene: "region", place: "gym-town-1", x: 1, y: 5 }, 10]
  ]) {
    const saved = g.run(`fernlightWorld.normalizeWorld(${JSON.stringify({ scene, x: 4, y: 4, returnPosition: origin })}, true)`);
    assert.equal(saved.returnPosition.x, x);
    assert.equal(saved.returnPosition.y, 2);
  }
});

test("the 2D town renders distinct academy, hospital, store and arena details", () => {
  const g = game();
  const result = g.run(`(() => {
    const area = { id: "test-town", name: "Test", kind: "town", art: "forest", offset: 20,
      landmarks: [{ x: 6, y: 2, kind: "gym", title: "Leader" }] };
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "town", null, { scene: "town", x: 8, y: 3 }, [area]);
    const ctx = canvas.getContext("2d");
    return {
      hospitalCross: ctx.rectangles.some((rect) => rect.color === "#c8515c"),
      storeAwning: ctx.polygons.some((polygon) => polygon.color === "#f4e3b5"),
      academyClock: ctx.strokes.some((stroke) => stroke.color === "#526e75"),
      arenaRoof: ctx.ellipses.some((ellipse) => ellipse.color === "#536e8a")
    };
  })()`);
  assert.ok(result.hospitalCross && result.storeAwning && result.academyClock && result.arenaRoof);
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
      gymLabel: gym.labelPositions.find((entry) => entry.text === "GYM")?.y,
      leaderLabel: gym.labelPositions.find((entry) => entry.text.includes("Test Leader - Town"))?.y
    };
  })()`);
  assert.equal(result.doors.length, 7);
  assert.ok(result.doors.every((door) => door.width >= 28 && door.height >= 70));
  assert.ok(result.nearForeground > 0);
  assert.equal(result.clearForeground, 0);
  assert.ok(result.gymDoorHeight >= 90);
  assert.equal(result.gymLabel, undefined);
  assert.notEqual(result.leaderLabel, undefined);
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
  assert.ok(!Array.from(presentation.labels).includes("ASTERWILD"));
  assert.ok(!Array.from(presentation.labels).includes("FERNLIGHT WOODLAND"));
  assert.ok(Array.from(presentation.frameColors).includes("#1c302a"));
  assert.ok(Array.from(presentation.frameColors).includes("#304537"));
});

test("elemental routes share a panorama while their local surfaces remain distinct", () => {
  const g = game();
  const render = (art, scene = "region") => JSON.parse(g.run(`(() => {
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, ${JSON.stringify(scene)},
      {id:"test-area", kind:"wild", art:${JSON.stringify(art)}, name:"Test"});
    const context = canvas.getContext("2d");
    return JSON.stringify({polygons: context.polygons, ellipses: context.ellipses});
  })()`));
  const arts = ["forest", "water", "frost", "cliffs", "bellvine", "storm", "mire", "caldera"];
  const scenes = Object.fromEntries(arts.map((art) => [art, render(art)]));
  const contains = (scene, color) => [...scene.polygons, ...scene.ellipses].some((shape) => shape.color === color);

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
  assert.ok(scenes.bellvine.ellipses.filter((ellipse) => ellipse.color === "#f39ab0").length > 5,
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

test("outdoor terrain hides the tile grid and trees have rounded foliage", () => {
  const g = game();
  const details = JSON.parse(g.run(`(() => {
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "town", null, {scene:"town", x:10, y:5});
    const context = canvas.getContext("2d");
    return JSON.stringify({polygons: context.polygons, ellipses: context.ellipses, strokes: context.strokes});
  })()`));
  assert.equal(details.strokes.filter((stroke) => stroke.color === "#19352d50").length, 0);
  assert.equal(details.polygons.filter((shape) =>
    shape.points.length === 4 && ["#78a867", "#5d8551"].includes(shape.color)).length, 0);
  assert.ok(details.ellipses.filter((shape) => ["#286641", "#43844d", "#689947"].includes(shape.color)).length > 6);
});

test("wild Mon spawn points get grass patches in every biome", () => {
  const g = game();
  for (const art of ["forest", "water", "frost", "cliffs", "bellvine", "storm", "mire", "caldera"]) {
    const patches = g.run(`(() => {
      const area = fernlightWorld.buildAreas([{
        id: "spawn-route", type: "wild", location: "Spawn Route", title: "Spawn Route",
        terrain: { art: ${JSON.stringify(art)} }
      }], [])[0];
      const canvas = document.createElement("canvas");
      fernlightWorld.drawOverworld(canvas, "region", area,
        {scene:"region", place:area.id, x:5, y:3}, [area]);
      return {
        count: area.grassPatches.length,
        drawn: canvas.getContext("2d").strokes.filter((stroke) => stroke.color === "#193a2b99").length
      };
    })()`);
    assert.ok(patches.count > 0, `${art} routes have grass patches`);
    assert.equal(patches.drawn, patches.count, `${art} route renders each patch`);
  }

  const connectedPatches = g.run(`(() => {
    const area = {id:"spawn-route", name:"Spawn Route", kind:"wild", art:"forest", offset:20,
      grassPatches:[{x:8,y:1},{x:14,y:2}], landmarks:[]};
    const canvas = document.createElement("canvas");
    fernlightWorld.drawOverworld(canvas, "region", area,
      {scene:"region", place:area.id, x:5, y:3}, [area]);
    return canvas.getContext("2d").strokes.filter((stroke) => stroke.color === "#193a2b99").length;
  })()`);
  assert.equal(connectedPatches, 2, "each route grass patch is rendered");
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
    if (scenes[index] === "gym") assert.ok(interior.labels.includes("FIELDS ARENA"));
    else assert.ok(interior.rectangles >= 8, `${scenes[index]} has furnished details`);
    assert.ok(interior.labels.includes("EXIT"), `${scenes[index]} retains its exit marker`);
  }
  assert.equal(new Set(interiors.map((interior) => JSON.stringify(interior.polygons))).size, scenes.length);
});

test("world bounds, reachable destinations and legacy saves are valid", () => {
  const g = game();
  assert.equal(g.run('fernlightWorld.nextPosition("house", 4, 3, "left").x'), 3);
  assert.equal(g.run('fernlightWorld.nextPosition("house", 2, 3, "up")'), null);
  assert.equal(g.run('fernlightWorld.actionAt("town", 1, 5)'), "enter-house");
  assert.equal(g.run('fernlightWorld.actionAt("town", 5, 2)'), "enter-lab");
  assert.equal(g.run('fernlightWorld.actionAt("town", 9, 2)'), "nursery");
  assert.equal(g.run('fernlightWorld.actionAt("town", 13, 2)'), "monstore");
  assert.equal(g.run('fernlightWorld.actionAt("town", 19, 3)'), "route");
  assert.equal(g.run('fernlightWorld.actionAt("lab", 5, 2)'), "professor");
  assert.equal(g.run('fernlightWorld.actionAt("neighbor-house", 4, 5)'), "leave-neighbor-house");
  assert.equal(g.run('fernlightWorld.normalizeWorld({scene:"lab", x:5, y:2, returnPosition:{x:5, y:2}}, true).returnPosition.x'), 5);
  assert.equal(g.run('fernlightWorld.normalizeWorld(null, true).avatar.style'), "boy");
  assert.equal(g.run('fernlightWorld.normalizeAvatar({style:"girl", age:121, skin:"tan", hair:"brown"})'), null);
});

test("route grass varies by biome and stepping into a patch starts its wild encounter", () => {
  const g = adventureAt("route-1-wild", 0);
  const routes = JSON.parse(g.run(`JSON.stringify(regionAreas.filter((area) => area.kind === "wild")
    .map(({ art, grassPatches }) => ({ art, grassPatches })))`));
  const counts = routes.map((route) => route.grassPatches.length);
  assert.equal(routes.length, 8);
  assert.ok(new Set(counts).size > 1);
  assert.ok(routes.every((route) => route.grassPatches.length > 0));
  assert.equal(g.run(`regionAreas.filter(area => area.kind === "wild").every(area =>
    area.grassPatches.every(({x, y}) =>
      !fernlightWorld.isTravelWater("region", area, x, y) &&
      !fernlightWorld.isBlocked("region", x, y, false, area)))`), true);
  assert.equal(g.run(`fernlightWorld.buildAreas([
    { id: "sand-route", type: "wild", location: "Sand Route", terrain: { art: "sand" } }
  ], [])[0].grassPatches.length`), 0);
  assert.equal(g.run('fernlightWorld.actionAt("region", 5, 3, currentRegionPlace())'), null);

  g.run("progress.campaign.world.x = 8; progress.campaign.world.y = 2");
  g.directions[1].dispatch("click");
  assert.equal(g.run("state.active"), false);
  assert.equal(g.run('fernlightWorld.isWildGrassTile(currentRegionPlace(), 7, 2)'), true,
    "new visual grass does not add guaranteed encounters while random encounters are inactive");
  g.directions[3].dispatch("click");
  assert.equal(g.run("state.active"), false);
  g.directions[0].dispatch("click");
  assert.equal(g.run("state.currentEvent.id"), "route-1-wild");
  assert.equal(g.run("state.active"), true);
});

test("every route has substantial connected grass clusters reachable from its entrance without blocking paths or landmarks", () => {
  const g = game();
  const results = JSON.parse(g.run(`JSON.stringify(regionAreas.filter(area => area.kind === "wild").map(area => {
    const seen = new Set(["1,3"]), queue = [{x:1, y:3}];
    for (let index = 0; index < queue.length; index++) {
      for (const direction of ["up", "down", "left", "right"]) {
        const point = queue[index];
        const next = fernlightWorld.nextPosition("region", point.x, point.y, direction, false, area, false);
        if (!next || seen.has(next.x + "," + next.y)) continue;
        seen.add(next.x + "," + next.y);
        queue.push(next);
      }
    }
    return {name:area.name, count:area.grassPatches.length,
      reachable:area.grassPatches.every(({x,y}) => seen.has(x + "," + y)),
      clustered:area.grassPatches.every(point => area.grassPatches.some(other =>
        Math.abs(point.x - other.x) + Math.abs(point.y - other.y) === 1)),
      clear:area.grassPatches.every(({x,y}) =>
        fernlightWorld.outdoorTile("region", area, x, y) === "ground" &&
        ![...area.landmarks, ...area.evolutionSites].some(point => point.x === x && point.y === y)),
      legacy:area.grassEncounterSpots.every(({x,y}) => fernlightWorld.isWildGrassTile(area,x,y))
    };
  }))`));
  assert.equal(results.length, 8);
  for (const area of results) {
    assert.ok(area.count >= 12, `${area.name} needs at least 12 visible tall-grass tiles`);
    assert.ok(area.reachable, `${area.name} has unreachable grass`);
    assert.ok(area.clustered, `${area.name} has isolated single tufts`);
    assert.ok(area.clear, `${area.name} covers a path, landmark or evolution site`);
    assert.ok(area.legacy, `${area.name} lost existing wild encounter grass`);
  }
});

test("new random grass and roaming encounters remain inactive without rates and do not touch saves", () => {
  const g = adventureAt("route-1-wild", 0);
  const before = JSON.stringify(g.run("progress"));
  const plan = g.run(`(() => {
    const random = () => { throw new Error("Disabled encounters must not roll randomness."); };
    const place = currentRegionPlace();
    const patch = place.grassPatches[0];
    if (fernlightWorld.rollGrassEncounter(place, patch.x, patch.y, undefined, random)) throw new Error("Encounter activated.");
    return fernlightWorld.planWildEncounters({place, pool:[], partyLevels:[10]}, undefined, random);
  })()`);
  assert.equal(plan.grassChance, null);
  assert.equal(plan.grassPool.length, 0);
  assert.equal(plan.roamers.length, 0);
  assert.equal(g.run("state.active"), false);
  assert.equal(JSON.stringify(g.run("progress")), before);
});

test("prepared encounter plans scale to party level, respect evolution thresholds and choose unique safe roaming positions", () => {
  const g = adventureAt("route-1-wild", 0);
  for (const [partyLevels, expectedLevel, expectedForm] of [
    [[22, 24], 23, "Rillisk"], [[23, 25], 24, "Torrasil"], [[47, 49], 48, "Cataragon"], [[99, 100], 80, "Cataragon"]
  ]) {
    const result = g.run(`(() => {
      const place = currentRegionPlace(), occupied = [{x:8,y:2}];
      const pool = [{creature:creatures.find(mon => mon.id === "river-sovereign")},
        {creature:creatures.find(mon => mon.id === "wishing-star"), minLevel:81}];
      const plan = fernlightWorld.planWildEncounters({
        place, pool, partyLevels:${JSON.stringify(partyLevels)}, occupied
      }, {grassChance:.2, roamingCount:5}, () => .5);
      return {
        level:plan.grassPool[0].level, form:plan.grassPool[0].form.name,
        ids:plan.grassPool.map(entry => entry.creature.id),
        positions:plan.roamers.map(({x,y}) => x + "," + y),
        safe:plan.roamers.every(({x,y}) =>
          !fernlightWorld.isBlocked("region",x,y,false,place) &&
          fernlightWorld.outdoorTile("region",place,x,y) === "ground" &&
          ![...place.landmarks,...place.evolutionSites].some(point => point.x === x && point.y === y) &&
          Math.abs(x-8) + Math.abs(y-2) > 1)
      };
    })()`);
    assert.equal(result.level, expectedLevel);
    assert.equal(result.form, expectedForm);
    assert.deepEqual(Array.from(result.ids), ["river-sovereign"], "minimum encounter levels exclude ineligible species");
    assert.equal(result.positions.length, 5);
    assert.equal(new Set(result.positions).size, 5);
    assert.ok(result.safe);
  }
  assert.equal(g.run('fernlightWorld.wildFormAtLevel(creatures.find(mon => mon.id === "suncrest-line"), 80).name'), "Aurorake");
  assert.equal(g.run('fernlightWorld.wildFormAtLevel(creatures.find(mon => mon.id === "tidewish"), 80).name'), "Frillune");
  assert.equal(g.run('fernlightWorld.wildFormAtLevel(creatures.find(mon => mon.id === "drifting-garden"), 80).name'), "Reedrafter");
  const positions = (random) => g.run(`fernlightWorld.planWildEncounters({
    place:currentRegionPlace(), pool:[{creature:creatures[0]}], partyLevels:[20]
  }, {grassChance:null, roamingCount:3}, () => ${random}).roamers.map(({x,y}) => x + "," + y).join("|")`);
  assert.notEqual(positions(.1), positions(.9), "different rolls scatter roaming positions differently");
});

test("prepared grass encounters roll only on grass at the configured threshold and reject invalid rules", () => {
  const g = game();
  assert.equal(g.run(`fernlightWorld.rollGrassEncounter(regionAreas[0], 8, 1, {grassChance:.2}, () => .199)`), true);
  assert.equal(g.run(`fernlightWorld.rollGrassEncounter(regionAreas[0], 8, 1, {grassChance:.2}, () => .2)`), false);
  assert.equal(g.run(`fernlightWorld.rollGrassEncounter(regionAreas[0], 5, 3, {grassChance:1}, () => 0)`), false);
  assert.throws(() => g.run('fernlightWorld.rollGrassEncounter(regionAreas[0], 8, 1, {grassChance:1.1})'), /Grass encounter chance/);
  assert.throws(() => g.run(`fernlightWorld.planWildEncounters({
    place:regionAreas[0], pool:[{creature:creatures[0]}], partyLevels:[20]
  }, {grassChance:null, roamingCount:-1})`), /Encounter rules/);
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
