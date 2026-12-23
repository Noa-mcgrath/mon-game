const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

const source = fs.readFileSync(path.join(__dirname, "..", "prototype-3d.js"), "utf8");

function prototype({ webgl = true, library = true, modelLibrary = true, trainer = true, avatar,
  campaign = { world: avatar ? { avatar } : null } } = {}) {
  class Element {
    constructor() { this.listeners = {}; this.children = []; this.hidden = false; }
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
    dispatch(type, options = {}) {
      for (const handler of this.listeners[type] || []) handler({ preventDefault() {}, ...options });
    }
    append(child) { this.children.push(child); child.parent = this; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this); }
    focus() { this.focused = true; }
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatch("close"); }
    setPointerCapture() {}
  }
  const elements = Object.fromEntries(["prototype-dialog", "prototype-view", "prototype-message",
    "prototype-status", "home-prototype", "prototype-close"].map((id) => [id, new Element()]));
  elements["prototype-view"].clientWidth = 1000;
  elements["prototype-view"].clientHeight = 600;
  const buttons = ["up", "left", "down", "right"].map((direction) => {
    const button = new Element();
    button.dataset = { prototypeDirection: direction };
    return button;
  });
  elements["prototype-dialog"].querySelectorAll = () => buttons;
  const callbacks = new Map(), errors = [], renders = [], renderers = [], releases = [];
  let nextFrame = 0;
  const win = new Element();
  win.devicePixelRatio = 2;
  win.requestAnimationFrame = (callback) => { callbacks.set(++nextFrame, callback); return nextFrame; };
  win.cancelAnimationFrame = (id) => callbacks.delete(id);
  class Renderer {
    constructor() {
      if (!webgl) throw new Error("WebGL unavailable");
      this.domElement = new Element();
      this.shadowMap = {};
      renderers.push(this);
    }
    setPixelRatio() {}
    setSize() {}
    render(scene) { renders.push(scene); }
    dispose() { this.disposed = true; }
  }
  const context = vm.createContext({
    THREE: library ? { ...THREE, WebGLRenderer: Renderer } : undefined,
    document: { getElementById: (id) => elements[id],
      createElement: () => ({ getContext: () => ({ fillRect() {} }) }) },
    window: win, console: { error: (...args) => errors.push(args) },
    companionHeights: new Map([
      ["Frostlet", 1.1], ["Dunlet", .6], ["Sprigpup", .7], ["Rimebuck", 1.2]
    ]),
    mon3d: modelLibrary ? {
      create(form) {
        const model = new THREE.Group();
        model.userData.form = form.name;
        model.userData.modelReady = true;
        return model;
      },
      setDisplayHeight(model, height) { model.userData.displayHeight = height; },
      release(model) {
        if (!model) return;
        releases.push(model);
        model.removeFromParent();
        model.clear();
      }
    } : undefined,
    progress: { campaign }
  });
  if (trainer) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "trainer-3d.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "environment-3d.js"), "utf8"), context);
  vm.runInContext(source, context);
  function tick(time) {
    const [id, callback] = callbacks.entries().next().value;
    callbacks.delete(id);
    callback(time);
  }
  return { elements, buttons, callbacks, errors, renders, renderers, releases, win, tick };
}

test("3D prototype moves a trainer with a random Mon team, supports controls, and cleans up on exit", () => {
  const p = prototype();
  const dialog = p.elements["prototype-dialog"];
  p.elements["home-prototype"].dispatch("click");
  assert.equal(dialog.open, true);
  assert.equal(p.elements["prototype-view"].children.length, 1);
  const scene = p.renders.at(-1);
  const trainer = scene.getObjectByName("prototype-trainer");
  const team = scene.children.filter((child) => child.name.startsWith("prototype-mon-"));
  assert.ok(trainer);
  assert.equal(team.length, 3);
  assert.equal(new Set(team.map((mon) => mon.userData.form)).size, team.length,
    "the random team contains distinct Mons");
  assert.ok(team.every((mon) => mon.userData.displayHeight > 0),
    "each Mon uses its configured companion height");
  const startingPositions = team.map((mon) => mon.position.clone());
  assert.equal(p.elements["prototype-status"].textContent, "0 / 3 light shards");
  assert.equal(scene.getObjectByName("prototype-shard-1").position.x, -7);
  assert.equal(scene.getObjectByName("prototype-shard-2").position.x, 7);
  assert.equal(scene.getObjectByName("prototype-shard-3").position.x, 6);
  assert.ok(scene.getObjectByName("prototype-distant-ridge"), "the clearing has a distant backdrop");
  const grass = scene.children.filter((child) => child.name === "prototype-grass");
  assert.ok(grass.reduce((count, mesh) => count + mesh.count, 0) > 1000);
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3();
  for (const mesh of grass) for (let index = 0; index < mesh.count; index++) {
    mesh.getMatrixAt(index, matrix);
    position.setFromMatrixPosition(matrix);
    assert.ok(Math.abs(position.x - Math.sin(position.z * .2) * .5) >= 2.09,
      "grass leaves the winding trail clear");
  }
  p.tick(0);
  dialog.dispatch("keydown", { key: "d" });
  for (let i = 1; i <= 30; i++) p.tick(i * 50);
  dialog.dispatch("keyup", { key: "d" });
  assert.ok(trainer.position.x > 4);
  assert.ok(team.some((mon, index) => mon.position.distanceTo(startingPositions[index]) > 0),
    "the team follows the trainer");
  const before = trainer.position.x;
  p.buttons[3].dispatch("pointerdown", { button: 0, pointerId: 1 });
  p.tick(1550);
  p.buttons[3].dispatch("pointercancel", { pointerId: 1 });
  assert.ok(trainer.position.x > before);
  const stopped = trainer.position.x;
  p.tick(1600);
  assert.equal(trainer.position.x, stopped);
  p.buttons[0].dispatch("click", { detail: 0 });
  assert.ok(trainer.position.z < 0, "keyboard activation of a movement button works");
  p.elements["prototype-close"].dispatch("click");
  assert.equal(dialog.open, false);
  assert.equal(p.callbacks.size, 0);
  assert.equal(p.elements["prototype-view"].children.length, 0);
  assert.equal(p.releases.length, 3, "the whole random team is released");
  assert.equal(p.renderers[0].disposed, true);
  assert.equal(p.elements["home-prototype"].focused, true);
  p.elements["home-prototype"].dispatch("click");
  assert.equal(p.renders.at(-1).getObjectByName("prototype-trainer").position.x, 0);
  const reopenedTrainer = p.renders.at(-1).getObjectByName("prototype-trainer");
  dialog.dispatch("keydown", { key: "a" });
  for (let i = 31; i <= 60; i++) p.tick(i * 50);
  dialog.dispatch("keyup", { key: "a" });
  assert.ok(reopenedTrainer.position.x > -3.5, "trees block the player from leaving the clearing");
  p.elements["prototype-close"].dispatch("click");
});

test("3D prototype reports unavailable WebGL and remains closable", () => {
  const p = prototype({ webgl: false });
  p.elements["home-prototype"].dispatch("click");
  assert.equal(p.elements["prototype-dialog"].open, true);
  assert.equal(p.elements["prototype-message"].hidden, false);
  assert.match(p.elements["prototype-message"].textContent, /WebGL/);
  assert.equal(p.errors.length, 1);
  p.elements["prototype-close"].dispatch("click");
  assert.equal(p.callbacks.size, 0);
});

test("3D prototype explains when its library cannot load", () => {
  const p = prototype({ library: false, modelLibrary: false });
  p.elements["home-prototype"].dispatch("click");
  assert.equal(p.elements["prototype-message"].hidden, false);
  assert.match(p.elements["prototype-message"].textContent, /library could not load/i);
  p.elements["prototype-close"].dispatch("click");
});

test("3D prototype reports missing dependencies without blaming WebGL", () => {
  const p = prototype({ trainer: false });
  p.elements["home-prototype"].dispatch("click");
  assert.match(p.elements["prototype-message"].textContent, /trainer3d is not defined/i);
  assert.doesNotMatch(p.elements["prototype-message"].textContent, /WebGL/);
  p.elements["prototype-close"].dispatch("click");
});

test("3D prototype starts before a campaign has been initialized", () => {
  const p = prototype({ campaign: null });
  p.elements["home-prototype"].dispatch("click");
  assert.equal(p.elements["prototype-message"].hidden, true);
  assert.ok(p.renders.at(-1).getObjectByName("prototype-trainer"));
  p.elements["prototype-close"].dispatch("click");
});

test("the prototype uses the selected trainer model and shadowed high-resolution rendering", () => {
  const p = prototype({ avatar: { style: "girl", skin: "deep", hair: "blond" } });
  p.elements["home-prototype"].dispatch("click");
  const trainer = p.renders.at(-1).getObjectByName("prototype-trainer");
  assert.ok(trainer.getObjectByName("ponytail"));
  assert.ok(trainer.getObjectByName("shoulder-bag"));
  assert.equal(p.renderers[0].shadowMap.enabled, true);
  assert.equal(p.renderers[0].toneMapping, THREE.ACESFilmicToneMapping);
  const leg = trainer.getObjectByName("left-leg");
  p.tick(0);
  p.elements["prototype-dialog"].dispatch("keydown", { key: "d" });
  p.tick(50);
  assert.notEqual(leg.rotation.x, 0);
  p.elements["prototype-dialog"].dispatch("keyup", { key: "d" });
  p.tick(100);
  assert.equal(leg.rotation.x, 0, "the trainer returns to a standing pose");
  p.elements["prototype-close"].dispatch("click");
});

test("the published 3D library matches the pinned dependency", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /src="vendor\/three\/three\.min\.js"/);
  assert.deepEqual(fs.readFileSync(path.join(root, "vendor/three/three.min.js")),
    fs.readFileSync(path.join(root, "node_modules/three/build/three.min.js")));
  assert.match(fs.readFileSync(path.join(root, "vendor/three/LICENSE"), "utf8"), /MIT License/);
});
