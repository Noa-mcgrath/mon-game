const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root, "move-animations.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const gameSource = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const data = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, "new-mons.js"), "utf8"), data);
vm.runInContext(gameSource.slice(0, gameSource.indexOf("    const spriteSheetLines")), data);
const rows = vm.runInContext(`creatures.flatMap(mon =>
  [...mon.moves, ...(mon.extraMoves || []), ...(mon.evolutionMoves || []), ...Object.values(mon.branchMoves || {}).flat()])`, data);
const moves = [...new Map(rows.map((row) => [row[1],
  { name: row[1], type: row[2], category: row[4] }])).values(),
  { name: "Struggle", type: "Normal", category: "Physical" }];

function renderer(reducedMotion = false) {
  const frames = new Map(), timers = new Map(), calls = [];
  let nextId = 0;
  const ctx = {};
  for (const name of ["save", "restore", "translate", "rotate", "beginPath", "moveTo", "lineTo",
    "quadraticCurveTo", "bezierCurveTo", "ellipse", "arc", "closePath", "fill", "stroke",
    "fillRect", "clearRect", "setTransform"]) ctx[name] = (...args) => calls.push({ name, args });
  const children = [];
  const rect = { left: 0, top: 0, width: 800, height: 480 };
  const container = {
    getBoundingClientRect: () => rect,
    append: (canvas) => children.push(canvas),
    animate: () => ({ cancel() {} })
  };
  const actor = (left, top) => ({ getBoundingClientRect: () => ({ left, top, width: 100, height: 100 }) });
  const context = vm.createContext({
    console, document: { createElement: () => ({
      setAttribute() {}, getContext: () => ctx,
      remove() { const index = children.indexOf(this); if (index >= 0) children.splice(index, 1); }
    }) },
    window: {
      matchMedia: () => ({ matches: reducedMotion }), devicePixelRatio: 2,
      requestAnimationFrame: (callback) => { frames.set(++nextId, callback); return nextId; },
      cancelAnimationFrame: (id) => frames.delete(id),
      setTimeout: (callback) => { timers.set(++nextId, callback); return nextId; },
      clearTimeout: (id) => timers.delete(id)
    }
  });
  vm.runInContext(source, context);
  const api = vm.runInContext("moveAnimations", context);
  return {
    api, container, from: actor(80, 260), to: actor(620, 80), children, calls, frames, timers,
    frame(time) {
      const pending = [...frames.values()]; frames.clear();
      pending.forEach((callback) => callback(time));
    }
  };
}

test("every learnable move renders through its full animation, with distinct signature choreography", async () => {
  const r = renderer();
  const signatureStyles = new Set();
  const signatureNames = new Set(vm.runInContext(`creatures.flatMap(mon => mon.signatureMove ? [mon.signatureMove] :
    [...mon.moves, ...(mon.evolutionMoves || []), ...Object.values(mon.branchMoves || {}).flat()]
      .filter(row => row.length > 5).map(row => row[1]))`, data));
  for (const selected of moves) {
    const look = r.api.profile(selected);
    if (signatureNames.has(selected.name)) {
      assert.equal(look.signature, selected.name, `${selected.name} needs a signature animation`);
      assert.ok(!signatureStyles.has(look.style), `${selected.name} duplicates another signature's choreography`);
      signatureStyles.add(look.style);
    }
    const previousCalls = r.calls.length;
    const impact = r.api.play(r.container, r.from, r.to, selected);
    for (const time of [0, 100, 250, 400, 550, 750, 950]) r.frame(time);
    await impact;
    assert.ok(r.calls.length > previousCalls, `${selected.name} did not draw`);
    for (const call of r.calls.slice(previousCalls)) {
      assert.ok(call.args.filter((value) => typeof value === "number").every(Number.isFinite),
        `${selected.name} drew invalid coordinates`);
    }
    assert.equal(r.children.length, 0, `${selected.name} left an overlay`);
    assert.equal(r.frames.size, 0, `${selected.name} left a frame callback`);
    assert.equal(r.timers.size, 0, `${selected.name} left a timeout`);
  }
  assert.equal(signatureStyles.size, signatureNames.size);
});

test("cancelling move playback and background-tab timeout both release waiting turns and overlays", async () => {
  const r = renderer();
  const pending = r.api.play(r.container, r.from, r.to, moves[0]);
  r.frame(0);
  r.api.clear(r.container);
  await pending;
  assert.equal(r.children.length, 0);
  assert.equal(r.frames.size, 0);
  assert.equal(r.timers.size, 0);
  const background = r.api.play(r.container, r.from, r.to, moves[0]);
  [...r.timers.values()][0]();
  await background;
  assert.equal(r.children.length, 0);
  assert.equal(r.frames.size, 0);
});

test("all nine Light signatures render their own complete choreography", async () => {
  const r = renderer();
  const names = vm.runInContext("lightCreatures.map(mon => mon.signatureMove)", data);
  const styles = new Set();
  for (const name of names) {
    const selected = moves.find((move) => move.name === name);
    const look = r.api.profile(selected);
    assert.equal(look.signature, name);
    assert.equal(styles.has(look.style), false, name);
    styles.add(look.style);
    const previous = r.calls.length;
    const impact = r.api.play(r.container, r.from, r.to, selected);
    for (const time of [0, 100, 250, 400, 550, 750, 950]) r.frame(time);
    await impact;
    assert.ok(r.calls.length > previous, name);
    assert.ok(r.calls.slice(previous).every((call) => call.args
      .filter((value) => typeof value === "number").every(Number.isFinite)), name);
    assert.equal(r.children.length + r.frames.size + r.timers.size, 0, name);
  }
});

test("reduced motion resolves immediately without creating effects or delaying combat", async () => {
  const r = renderer(true);
  await r.api.play(r.container, r.from, r.to, moves[0]);
  assert.equal(r.children.length, 0);
  assert.equal(r.calls.length, 0);
  assert.equal(r.frames.size, 0);
  assert.equal(r.timers.size, 0);
});
