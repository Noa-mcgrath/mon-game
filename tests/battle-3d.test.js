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
      requestAnimationFrame(callback) { return 1; },
      cancelAnimationFrame() {}
    }
  });
  vm.runInContext(fs.readFileSync(path.join(root, "trainer-3d.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(root, "mon-3d.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(root, "battle-3d.js"), "utf8"), context);
  const battle3d = vm.runInContext("battle3d", context);
  const models = { player: { name: "Dunlet" }, enemy: { name: "Frostlet" } };
  assert.equal(battle3d.draw(view, { art: "forest", types: ["Grass"] }, models), true);
  const firstScene = renders.at(-1).scene;
  assert.ok(firstScene.children.length >= 30);
  assert.ok(firstScene.children.some((object) => object.userData.modelReady),
    "both battle Mon load as volume meshes");
  assert.deepEqual(texturePaths, ["art/frostlet.png", "art/dunlet.png"]);
  battle3d.draw(view, { art: "forest", types: ["Grass"] }, models);
  assert.equal(renders.at(-1).scene, firstScene);
  battle3d.draw(view, { art: "caldera", types: ["Fire"] }, models);
  assert.notEqual(renders.at(-1).scene, firstScene);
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
