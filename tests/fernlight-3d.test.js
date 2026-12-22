const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

const root = path.join(__dirname, "..");
const context = vm.createContext({ THREE });
vm.runInContext(fs.readFileSync(path.join(root, "fernlight-world.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "mon-3d.js"), "utf8"), context);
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
    const camera2d = world2d.cameraFor(world, areas, "overhead");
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
      this.shadowMap = {};
      this.capabilities = { getMaxAnisotropy: () => 4 };
    }
    setPixelRatio(ratio) { this.pixelRatio = ratio; }
    setSize(width, height) { this.size = [width, height]; }
    render(scene) { renders.push({ scene, renderer: this }); }
  }
  const ctx = { fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, moveTo() {}, lineTo() {},
    quadraticCurveTo() {}, closePath() {}, fillText() {} };
  const sandbox = vm.createContext({
    THREE: { ...THREE, WebGLRenderer: Renderer },
    document: { createElement: () => ({ getContext: () => ctx }) },
    window: { devicePixelRatio: 2 }
  });

  vm.runInContext(fs.readFileSync(path.join(root, "fernlight-world.js"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, "mon-3d.js"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, "trainer-3d.js"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, "fernlight-3d.js"), "utf8"), sandbox);
  vm.runInContext(`{
    const area = { id: "route", offset: 20, art: "water", kind: "wild", landmarks: [],
      grassPatches: [{x:8,y:1}, {x:9,y:1}] };
    fernlight3d.draw({ scene: "region", place: area.id, x: 6, y: 5 }, area, [area]);
  }`, sandbox);
  assert.equal(renders[0].renderer.pixelRatio, 2);
  assert.deepEqual(renders[0].renderer.size, [1160, 720]);
  const instances = renders[0].scene.children.filter((child) => child.isInstancedMesh);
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
      assert.ok(scale.y >= .31, "grass blades remain visible above the ground");
    }
  }
  assert.ok(instances.some(mesh => `#${mesh.material.color.getHexString()}` === grass.ground && mesh.count === 2),
    "each grass tile has its own dark, contrasting ground cover");
  const trunks = instances.find((mesh) => mesh.material.color.getHex() === 0x755339);
  assert.ok(trunks && trunks.count > 0, "trees remain elsewhere in the scene");
  for (let index = 0; index < trunks.count; index++) {
    trunks.getMatrixAt(index, matrix);
    matrix.decompose(position, rotation, scale);
    const localX = Math.floor(position.x) % 20, y = Math.floor(position.z);
    assert.ok(!world2d.nearOutdoorExit(localX, y), `tree covers exit approach at ${localX},${y}`);
  }
});

test("3D trainers keep their customization, animate with the camera, and reuse models between redraws", () => {
  const renders = [];
  class Renderer {
    constructor() {
      this.domElement = {};
      this.shadowMap = {};
      this.capabilities = { getMaxAnisotropy: () => 4 };
    }
    setPixelRatio() {}
    setSize() {}
    render(scene, camera) { renders.push({ scene, camera }); }
  }
  const ctx = { fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, moveTo() {}, lineTo() {},
    quadraticCurveTo() {}, closePath() {}, fillText() {}, drawImage() {},
    getImageData(_x, _y, width, height) {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let index = 0; index < width * height; index++) {
        data[index * 4] = 135;
        data[index * 4 + 1] = 155;
        data[index * 4 + 2] = 180;
        data[index * 4 + 3] = 255;
      }
      return { data };
    } };
  class TextureLoader {
    load(_url, onLoad) {
      const texture = new THREE.Texture();
      texture.image = { width: 24, height: 24 };
      onLoad(texture);
      return texture;
    }
  }
  const sandbox = vm.createContext({
    THREE: { ...THREE, WebGLRenderer: Renderer, TextureLoader },
    document: { createElement: () => ({ getContext: () => ctx }) },
    window: { devicePixelRatio: 2 }
  });
  for (const file of ["fernlight-world.js", "mon-3d.js", "trainer-3d.js", "fernlight-3d.js"])
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
  const api = vm.runInContext("fernlight3d", sandbox);
  const avatar = { style: "girl", age: 13, skin: "deep", hair: "blond" };
  const world = { scene: "region", place: "route", x: 6, y: 5 };
  const area = { id: "route", offset: 100, art: "forest", kind: "wild", landmarks: [] };
  const actors = { avatar, facing: "left", partner: { name: "Dunlet" }, people: [
    { name: "Rookie", x: 8, y: 5, avatar, role: "trainer" }
  ] };
  api.draw(world, area, [area], undefined, actors);
  const first = renders.at(-1), player = first.scene.getObjectByName("world-player");
  assert.ok(player.getObjectByName("ponytail"));
  assert.ok(player.getObjectByName("shoulder-bag"));
  assert.ok(first.scene.getObjectByName("world-npc:Rookie:8:5"));
  const partner = first.scene.getObjectByName("world-partner:Dunlet");
  assert.ok(partner?.userData.modelReady, "the world partner is a 3D Mon model");
  const colors = new Set();
  player.traverse((child) => { if (child.isMesh) colors.add(child.material.color.getHex()); });
  assert.ok(colors.has(0x603b31) && colors.has(0xd8b15f), "saved skin and hair colors reach the model");
  const leg = player.getObjectByName("left-leg");
  api.updateActors({ ...world, x: 6.25 }, [area], { walking: true, facing: "right" });
  assert.equal(player.position.x, 106.75);
  assert.equal(player.rotation.y, Math.PI / 2);
  assert.notEqual(leg.rotation.x, 0);
  const sun = first.scene.children.find((child) => child.isDirectionalLight);
  assert.equal(sun.target.position.x, player.position.x, "shadows follow far-away areas, not the world origin");
  assert.equal(sun.shadow.mapSize.x, 2048);
  api.updateActors(world, [area], { walking: false, facing: "up", onWater: true });
  assert.equal(leg.rotation.x, 0);
  assert.equal(player.position.y, .25);
  api.draw(world, area, [area], undefined, actors);
  assert.equal(renders.at(-1).scene.getObjectByName("world-player"), player, "tile changes reuse model resources");
  api.setVisitor({ x: 7, y: 5, avatar: { ...avatar, style: "boy" } }, world, [area]);
  const friend = renders.at(-1).scene.getObjectByName("world-friend");
  assert.equal(friend.position.x, 107.5);
  assert.equal(friend.getObjectByName("ponytail"), undefined);
  api.setVisitor(null, world, [area]);
  assert.equal(renders.at(-1).scene.getObjectByName("world-friend"), undefined, "disconnected friends disappear");
});
