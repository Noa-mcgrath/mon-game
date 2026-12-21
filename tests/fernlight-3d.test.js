const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

const root = path.join(__dirname, "..");
const context = vm.createContext({ THREE });
vm.runInContext(fs.readFileSync(path.join(root, "fernlight-world.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "fernlight-3d.js"), "utf8"), context);
const world2d = vm.runInContext("fernlightWorld", context);
const world3d = vm.runInContext("fernlight3d", context);

test("3D ground projection stays aligned with player and landmark positions while the camera moves", () => {
  const areas = [{ id: "route", offset: 40 }];
  for (const world of [
    { scene: "town", place: null, x: 4, y: 3 },
    { scene: "region", place: "route", x: 8.3, y: 5.7 }
  ]) {
    const camera3d = world3d.cameraFor(world, areas);
    const camera2d = world2d.cameraFor(world, areas);
    for (const [x, y] of [[world.x, world.y], [3, 2], [12, 8]]) {
      const point = new THREE.Vector3(camera2d.offset + x + .5, 0, y + .5).project(camera3d);
      const rendered = { x: (point.x + 1) * 580 - 80, y: (1 - point.y) * 360 - 60 };
      const avatar = world2d.avatarPosition(x, y, camera2d);
      assert.ok(Math.abs(rendered.x - (avatar.left + 5) * 10) < 1e-8);
      assert.ok(Math.abs(rendered.y - (avatar.top + 100 / 12) * 6) < 1e-8);
    }
  }
});

test("terrain instances remain visible and tall grass has dense highlighted blades over contrasting ground", () => {
  const renders = [];
  class Renderer {
    constructor() {
      this.domElement = {};
      this.capabilities = { getMaxAnisotropy: () => 4 };
    }
    setPixelRatio() {}
    setSize() {}
    render(scene) { renders.push(scene); }
  }
  const ctx = { fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, moveTo() {}, lineTo() {},
    quadraticCurveTo() {}, closePath() {}, fillText() {} };
  const sandbox = vm.createContext({
    THREE: { ...THREE, WebGLRenderer: Renderer },
    document: { createElement: () => ({ getContext: () => ctx }) },
    window: { devicePixelRatio: 2 }
  });
  vm.runInContext(fs.readFileSync(path.join(root, "fernlight-world.js"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, "fernlight-3d.js"), "utf8"), sandbox);
  vm.runInContext(`{
    const area = { id: "route", offset: 20, art: "water", kind: "wild", landmarks: [],
      grassPatches: [{x:8,y:1}, {x:9,y:1}] };
    fernlight3d.draw({ scene: "region", place: area.id, x: 6, y: 5 }, area, [area]);
  }`, sandbox);
  const instances = renders[0].children.filter((child) => child.isInstancedMesh);
  const terrain = instances.filter((child) => child.instanceColor);
  assert.ok(terrain.length >= 3, "ground, path and water are rendered");
  for (const mesh of terrain) {
    assert.ok(Array.from(mesh.instanceColor.array).every((channel) => channel > .9),
      "no tile is left black by an uninitialized instance color");
  }
  const grass = world2d.grassColors("water");
  const blades = instances.filter(mesh => [grass.blades, grass.tips].includes(`#${mesh.material.color.getHexString()}`));
  assert.equal(blades.reduce((sum, mesh) => sum + mesh.count, 0), 24, "each grass tile has 12 blades");
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
  for (const mesh of blades) {
    for (let index = 0; index < mesh.count; index++) {
      mesh.getMatrixAt(index, matrix);
      matrix.decompose(position, rotation, scale);
      assert.ok(scale.y >= .54, "grass blades are at least half a tile high");
    }
  }
  assert.ok(instances.some(mesh => `#${mesh.material.color.getHexString()}` === grass.ground && mesh.count === 2),
    "each grass tile has its own dark, contrasting ground cover");
});
