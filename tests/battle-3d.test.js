const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

const root = path.join(__dirname, "..");

test("battle 3D stage mounts once and rebuilds for a different terrain", () => {
  const renders = [];
  const texturePaths = [];
  let nextFrame;
  class Renderer {
    constructor() {
      this.domElement = { remove() { this.removed = true; } };
      this.outputColorSpace = null;
      this.shadowMap = {};
    }
    setPixelRatio() {}
    setSize(width, height) { this.size = [width, height]; }
    render(scene) { renders.push({ scene, renderer: this }); }
    dispose() { this.disposed = true; }
  }
  class TextureLoader {
    load(url, onLoad) {
      texturePaths.push(url);
      const texture = new THREE.Texture();
      texture.image = { width: 16, height: 16 };
      onLoad(texture);
      return texture;
    }
  }
  class Element {
    constructor() {
      this.clientWidth = 900;
      this.clientHeight = 510;
      this.children = [];
    }
    replaceChildren(child) { this.children = child ? [child] : []; }
  }
  const view = new Element();
  const canvasContext = {
    fillRect() {},
    drawImage() {},
    getImageData(_x, _y, width, height) {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let index = 0; index < width * height; index++) data[index * 4 + 3] = 255;
      return { data };
    }
  };
  const context = vm.createContext({
    THREE: { ...THREE, WebGLRenderer: Renderer, TextureLoader },
    document: {
      createElement: () => {
        const canvas = new Element();
        canvas.getContext = () => canvasContext;
        return canvas;
      }
    },
    window: {
      devicePixelRatio: 2,
      addEventListener() {},
      requestAnimationFrame(callback) { nextFrame = callback; return 1; },
      cancelAnimationFrame() {}
    }
  });
  vm.runInContext(fs.readFileSync(path.join(root, "trainer-3d.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(root, "mon-3d.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(root, "environment-3d.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(root, "battle-3d.js"), "utf8"), context);
  const battle3d = vm.runInContext("battle3d", context);
  const models = { player: { name: "Dunlet" }, enemy: { name: "Frostlet" } };
  assert.equal(battle3d.draw(view, { art: "forest", types: ["Grass"] }, models), true);
  const firstScene = renders.at(-1).scene;
  assert.ok(firstScene.children.length >= 30);
  const grass = firstScene.children.filter((object) => object.name === "battle-meadow-grass");
  assert.ok(grass.reduce((sum, mesh) => sum + mesh.count, 0) > 1000, "grass fills the landscape");
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3();
  for (const mesh of grass) for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    position.setFromMatrixPosition(matrix);
    assert.ok(Math.hypot(position.x + 2.7, position.z + 1.25) >= 1.25);
    assert.ok(Math.hypot(position.x - 2.7, position.z - 1.25) >= 1.25);
  }
  assert.ok(firstScene.children.some((object) => object.userData.modelReady),
    "both battle Mon load as volume meshes");
  assert.deepEqual(texturePaths, [], "the sculpted Dunlet does not load a flat artwork texture");
  assert.ok(firstScene.getObjectByName("hooked-beak"), "Dunlet keeps its owl features in battle");
  const frostlet = firstScene.getObjectByName("mon-model:frostlet");
  battle3d.attack("enemy");
  for (let i = 0; i < 15; i++) nextFrame();
  assert.ok(frostlet.getObjectByName("body").position.z > .1, "the attacking model lunges");
  for (let i = 0; i < 30; i++) nextFrame();
  assert.ok(Math.abs(frostlet.getObjectByName("body").position.z) < 1e-10,
    "the attack returns to idle");
  battle3d.setWeather("rain");
  const rain = firstScene.getObjectByName("environment-weather:rain");
  assert.ok(rain?.count > 0, "battle weather changes add precipitation without replacing combatants");
  const beforeRain = Array.from(rain.instanceMatrix.array);
  nextFrame();
  assert.notDeepEqual(Array.from(rain.instanceMatrix.array), beforeRain);
  battle3d.setWeather(null);
  assert.equal(firstScene.getObjectByName("environment-weather:rain"), undefined);
  assert.equal(firstScene.getObjectByName("mon-model:frostlet"), frostlet);
  battle3d.draw(view, { art: "forest", types: ["Grass"] }, models);
  assert.equal(renders.at(-1).scene, firstScene);
  battle3d.draw(view, { art: "caldera", types: ["Fire"] }, models);
  assert.notEqual(renders.at(-1).scene, firstScene);
  const calderaGrass = renders.at(-1).scene.children.filter((object) => object.name === "battle-meadow-grass");
  assert.ok(calderaGrass.every((mesh) => [0x554d49, 0xa5755d].includes(mesh.material.color.getHex())),
    "grass colors follow the battle biome");
});

test("battle 3D is optional and the page loads the enhancement after Three.js", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /vendor\/three\/three\.min\.js/);
  assert.match(html, /<script src="mon-3d\.js"><\/script>/);
  assert.match(html, /<script src="battle-3d\.js"><\/script>/);
  assert.match(html, /id="battle-3d-view"/);
  assert.match(html, /battle3d\.draw\(\$\("battle-3d-view"\)/);
  assert.match(fs.readFileSync(path.join(root, "mon-3d.js"), "utf8"), /TextureLoader/);
  assert.match(fs.readFileSync(path.join(root, "mon-3d.js"), "utf8"), /art\/\$\{filename\}\.png/);
});
