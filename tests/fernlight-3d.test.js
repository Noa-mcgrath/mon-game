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
vm.runInContext(fs.readFileSync(path.join(root, "environment-3d.js"), "utf8"), context);
vm.runInContext(fs.readFileSync(path.join(root, "fernlight-3d.js"), "utf8"), context);
const world2d = vm.runInContext("fernlightWorld", context);
const world3d = vm.runInContext("fernlight3d", context);

test("3D ground projection stays aligned with player and landmark positions while the camera moves", () => {
  const areas = [{ id: "route", offset: 40 }];
  for (const world of [
    { scene: "town", place: null, x: 4, y: 3 },
    { scene: "region", place: "route", x: 8.3, y: 5.7 },
    { scene: "house", place: "route", x: 4.25, y: 4.1 },
    { scene: "lab", place: "route", x: 5, y: 2 },
    { scene: "gym", place: "route", x: 4, y: 8 }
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
  vm.runInContext(fs.readFileSync(path.join(root, "environment-3d.js"), "utf8"), sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, "fernlight-3d.js"), "utf8"), sandbox);
  vm.runInContext(`{
    const area = { id: "route", offset: 20, art: "water", kind: "wild", landmarks: [],
      grassPatches: [{x:8,y:1}, {x:9,y:1}] };
    fernlight3d.draw({ scene: "region", place: area.id, x: 6, y: 5 }, area, [area]);
  }`, sandbox);
  assert.equal(renders[0].renderer.pixelRatio, 2);
  assert.deepEqual(renders[0].renderer.size, [1160, 720]);
  const instances = [];
  renders[0].scene.traverse((child) => { if (child.isInstancedMesh) instances.push(child); });
  assert.ok(instances.some((mesh) => mesh.material.map && mesh.material.bumpMap &&
    mesh.geometry === vm.runInContext('environment3d.geometry("roof")', sandbox)),
    "nearby town buildings have textured gabled roofs");
  const terrain = instances.filter((child) => child.instanceColor);
  assert.ok(terrain.length >= 3, "ground, path and water are rendered");
  for (const mesh of terrain) {
    assert.ok(Array.from(mesh.instanceColor.array).every((channel) => channel > .9),
      "no tile is left black by an uninitialized instance color");
  }
  const grass = world2d.grassColors("water");
  const blades = instances.filter(mesh => [grass.blades, grass.tips].includes(`#${mesh.material.color.getHexString()}`));
  assert.equal(blades.reduce((sum, mesh) => sum + mesh.count, 0), 72, "each grass tile has 36 wind-swept blades");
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

function renderingHarness() {
  const renders = [];
  const frames = [];
  const settings = { reducedMotion: false };
  class Renderer {
    constructor() {
      this.domElement = { isConnected: true, getClientRects: () => [1] };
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
      texture.userData.url = _url;
      texture.image = { width: 24, height: 24 };
      onLoad(texture);
      return texture;
    }
  }
  const sandbox = vm.createContext({
    THREE: { ...THREE, WebGLRenderer: Renderer, TextureLoader },
    document: { createElement: (tag) => tag === "img" ? {
      listeners: {},
      addEventListener(type, callback) { this.listeners[type] = callback; },
      set src(value) { this.url = value; this.listeners.load(); }
    } : ({ getContext: () => ctx }) },
    window: { devicePixelRatio: 2, requestAnimationFrame: (callback) => frames.push(callback),
      matchMedia: () => ({ matches: settings.reducedMotion }) }
  });
  for (const file of ["fernlight-world.js", "mon-3d.js", "trainer-3d.js", "environment-3d.js", "fernlight-3d.js"])
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
  const api = vm.runInContext("fernlight3d", sandbox);
  return { api, renders, frames, settings };
}

test("nursery attendants render their nurse model instead of the player's outfit", () => {
  const { api, renders } = renderingHarness();
  const world = { scene: "nursery", place: null, x: 4, y: 3 };
  const people = world2d.peopleAt(world, []);
  api.draw(world, null, [], undefined, {
    avatar: { style: "boy", skin: "deep", hair: "blond" }, people
  });
  const nurse = renders.at(-1).scene.getObjectByName("world-npc:Nursery attendant:5:2");
  assert.ok(nurse.getObjectByName("nurse-cap"));
  assert.ok(nurse.getObjectByName("nurse-cross"));
  assert.ok(nurse.getObjectByName("nurse-skirt"));
  assert.equal(nurse.getObjectByName("blue-jeans"), undefined);
});

test("3D trainers keep their customization, animate with the camera, and reuse models between redraws", () => {
  const { api, renders, frames } = renderingHarness();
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
  frames.shift()(3000);
  assert.equal(player.getObjectByName("left-eyelid").visible, true, "idle players blink");
  assert.equal(first.scene.getObjectByName("world-npc:Rookie:8:5")
    .getObjectByName("left-eyelid").visible, true, "NPCs blink too");
  api.greet();
  frames.shift()(3200);
  assert.equal(player.getObjectByName("open-mouth").visible, true, "the player speaks when greeting");
  frames.shift()(5000);
  assert.equal(player.getObjectByName("open-mouth").visible, false, "the greeting ends");
  const partner = first.scene.getObjectByName("world-partner:Dunlet");
  assert.ok(partner?.userData.modelReady, "the world partner is a 3D Mon model");
  const colors = new Set();
  player.traverse((child) => { if (child.isMesh) colors.add(child.material.color.getHex()); });
  assert.ok(colors.has(0x603b31) && colors.has(0xd8b15f), "saved skin and hair colors reach the model");
  const leg = player.getObjectByName("left-leg");
  api.updateActors({ ...world, x: 6.25 }, [area], { walking: true, facing: "right" });
  frames.shift()(5050);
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
  api.draw(world, area, [area], undefined, { ...actors, partner: { name: "Frostlet" }, partnerHeight: .44 });
  const frostlet = renders.at(-1).scene.getObjectByName("world-partner:Frostlet");
  const trainerHeight = new THREE.Box3().setFromObject(player).getSize(new THREE.Vector3()).y;
  const frostletHeight = new THREE.Box3().setFromObject(frostlet).getSize(new THREE.Vector3()).y;
  assert.ok(Math.abs(frostletHeight - .44) < .001);
  assert.ok(frostletHeight / trainerHeight > .3 && frostletHeight / trainerHeight < .45,
    "Frostlet is dog-sized beside the trainer");
  api.updateActors(world, [area], { walking: true, facing: "right", partnerPosition: { x: 7, y: 5 } });
  frames.shift()(5100);
  assert.equal(frostlet.rotation.y, Math.PI / 2);
  assert.notEqual(frostlet.getObjectByName("left-front-leg").rotation.x, 0,
    "the partner walks while the player is moving");
  api.updateActors(world, [area], { walking: false, facing: "right" });
  for (let time = 5150; time <= 5450; time += 50) frames.shift()(time);
  assert.ok(Math.abs(frostlet.getObjectByName("left-front-leg").rotation.x) < 1e-10);
  assert.notEqual(frostlet.getObjectByName("head").rotation.x, 0, "the partner idles when stopped");
});

test("buildings dwarf every avatar, doors fit them, homes have mailboxes and services have unique signs", () => {
  const { api, renders } = renderingHarness();
  const world = { scene: "town", place: null, x: 5, y: 3 };
  const avatar = { ...world2d.defaultAvatar };
  api.draw(world, null, [], undefined, { avatar, people: [
    { name: "Professor", x: 5, y: 2, avatar: { ...avatar, style: "girl" }, role: "professor" },
    { name: "Neighbor", x: 3, y: 5, avatar: { ...avatar, style: "girl" }, role: "trainer" }
  ] });
  api.setVisitor({ x: 7, y: 3, avatar }, world, []);
  const scene = renders.at(-1).scene;
  const size = (object) => new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  const avatars = scene.children.filter((object) => object.name.startsWith("world-"));
  const home = scene.getObjectByName("building:home:1.5:5.5");
  const roof = home.children.find((mesh) => mesh.userData.surface === "roof");
  const door = home.children.find((mesh) => mesh.userData.color === 0x704b36);
  for (const actor of avatars) {
    const actorSize = size(actor);
    assert.ok(size(home).y > actorSize.y * 2.7, `${actor.name} is smaller than the house`);
    assert.ok(size(roof).x > actorSize.x * 4, "the house is several people wide");
    assert.ok(size(door).y > actorSize.y * 1.15 && size(door).x > actorSize.x,
      "the entrance has headroom and shoulder clearance");
  }
  const signs = [];
  for (const building of scene.children.filter((object) => object.name.startsWith("building:"))) {
    if (building.name.startsWith("building:home:")) {
      assert.equal(building.getObjectByName("building-sign"), undefined, "homes have no overhead nameplate");
    } else signs.push(building.getObjectByName("building-sign").userData.title);
  }
  assert.equal(new Set(signs).size, 3);
  assert.ok(signs.some((title) => title.includes("Nursery")));
  const mailboxes = scene.children.filter((object) => object.name.startsWith("mailbox:"));
  assert.deepEqual(mailboxes.map((box) => box.userData.owner),
    ["Your family", "Willow family", "Reed family", "Ashford family"]);
  for (const building of world2d.buildingsAt("town").filter((entry) => entry.mailbox)) {
    const mailbox = scene.getObjectByName(`mailbox:${building.x}:${building.y}`);
    const mailboxBounds = new THREE.Box3().setFromObject(mailbox);
    const redFlag = mailbox.children.find((mesh) => mesh.userData.color === 0xe5444b);
    const mailboxBody = mailbox.children.find((mesh) => mesh.userData.color === 0x507c7e);
    assert.ok(redFlag, "the mailbox has a red flag");
    assert.ok(mailboxBody, "the mailbox has a body");
    const flagPosition = new THREE.Vector3(), bodyPosition = new THREE.Vector3();
    const flagMatrix = new THREE.Matrix4(), bodyMatrix = new THREE.Matrix4();
    redFlag.getMatrixAt(0, flagMatrix);
    mailboxBody.getMatrixAt(0, bodyMatrix);
    flagMatrix.decompose(flagPosition, new THREE.Quaternion(), new THREE.Vector3());
    bodyMatrix.decompose(bodyPosition, new THREE.Quaternion(), new THREE.Vector3());
    assert.ok(flagPosition.z < bodyPosition.z, "the red mailbox flag sits behind the body");
    for (const actor of avatars) {
      const actorBounds = new THREE.Box3().setFromObject(actor).translate(new THREE.Vector3(
        building.mailbox.x + .5 - actor.position.x, 0,
        building.mailbox.y + .5 - actor.position.z));
      assert.equal(mailboxBounds.intersectsBox(actorBounds), false,
        `${actor.name} can read a mailbox without standing inside it`);
    }
  }
  const foregroundHome = scene.getObjectByName("building:home:6.5:5.5");
  assert.ok(foregroundHome.children.some((mesh) => mesh.isInstancedMesh && mesh.material.opacity === .3),
    "larger foreground houses fade instead of hiding the player");
  api.updateActors({ ...world, x: 15, y: 9 }, []);
  assert.ok(foregroundHome.children.filter((mesh) => mesh.isInstancedMesh &&
    mesh.userData.surface !== "shadow").every((mesh) => mesh.material.opacity === 1));
});

test("town facilities have separated footprints and distinct academy, hospital, store and arena exteriors", () => {
  const { api, renders } = renderingHarness();
  const area = { id: "test-town", name: "Test", kind: "town", art: "forest", offset: 20,
    landmarks: [{ x: 6, y: 2, kind: "gym", title: "Test Leader" }] };
  api.draw({ scene: "town", x: 7, y: 3 }, null, [area]);
  const scene = renders.at(-1).scene;
  const find = (kind, x) => scene.getObjectByName(`building:${kind}:${x + .5}:2.5`);
  const facilities = [find("lab", 5), find("nursery", 9), find("shop", 13),
    find("nursery", 23), find("gym", 26), find("shop", 30)];
  assert.ok(facilities.every(Boolean));
  const bounds = (building) => {
    const box = new THREE.Box3();
    for (const child of building.children)
      if (child.isInstancedMesh && child.userData.surface !== "shadow") box.expandByObject(child);
    return box;
  };
  for (const row of [facilities.slice(0, 3), facilities.slice(3)]) {
    for (let i = 1; i < row.length; i++)
      assert.ok(bounds(row[i]).min.x - bounds(row[i - 1]).max.x >= .5, "buildings have visible space between them");
  }
  const [lab, nursery, shop, , gym] = facilities;
  assert.ok(lab.children.some((mesh) => mesh.userData.surface === "roof"));
  assert.ok(nursery.children.some((mesh) => mesh.userData.color === 0xc8515c));
  assert.ok(shop.children.some((mesh) => mesh.userData.color === 0x658578));
  assert.ok(gym.children.some((mesh) => mesh.geometry?.type === "SphereGeometry" && mesh.userData.color === 0x755873));
});

test("all furnished 3D interiors keep entrances aligned and animate without outdoor weather", () => {
  const { api, renders, frames, settings } = renderingHarness();
  const avatar = { ...world2d.defaultAvatar };
  const areas = [{ id: "town", offset: 100 }];
  for (const kind of ["house", "neighbor-house", "lab", "nursery", "shop", "gym"]) {
    const world = { scene: kind, place: "town", x: 4, y: 4 };
    api.draw(world, null, areas, undefined, { avatar });
    const { scene, camera } = renders.at(-1);
    const room = scene.getObjectByName(`interior:${kind}`);
    assert.ok(room && (kind === "gym" ? room.getObjectByName("gym-arena-title") : room.children.length >= 8),
      `${kind} is furnished in 3D`);
    assert.ok(room.getObjectByName("interior-exit"));
    assert.equal(scene.getObjectByName("environment-sky"), undefined);
    assert.equal(scene.children.some((object) => object.name.startsWith("environment-weather:")), false);
    assert.equal(scene.getObjectByName("world-player").position.x, 4.5,
      "an outdoor return place does not offset indoor characters");
    api.updateActors({ ...world, x: 5 }, areas, { walking: true, facing: "right" });
    frames.shift()(0);
    frames.shift()(50);
    assert.deepEqual(renders.at(-1).camera.position.toArray(), camera.position.toArray(),
      "the room camera remains fixed while walking");
    assert.notEqual(scene.getObjectByName("world-player").getObjectByName("left-leg").rotation.x, 0);
    if (kind === "house") {
      const screen = room.getObjectByName("interior-terminal-screen");
      frames.shift()(0);
      const initial = screen.material.emissiveIntensity;
      frames.shift()(800);
      assert.notEqual(screen.material.emissiveIntensity, initial, "the home terminal has a subtle animated glow");
      settings.reducedMotion = true;
      frames.shift()(1200);
      assert.equal(screen.material.emissiveIntensity, .6, "reduced motion freezes the glow");
      settings.reducedMotion = false;
    }
  }
});

test("each Gym builds a distinct elemental arena in 3D", () => {
  const { api, renders } = renderingHarness();
  const badges = ["fields", "tide", "frost", "stone", "bell", "storm", "caldera", "toxin"];
  const areas = badges.map((badgeId, index) => ({ id: `gym-town-${index + 1}`,
    landmarks: [{ kind: "gym", badgeId }] }));
  const themes = [];
  for (const area of areas) {
    const world = { scene: "gym", x: 4, y: 4, returnPosition: { place: area.id } };
    api.draw(world, null, areas);
    const room = renders.at(-1).scene.getObjectByName("interior:gym");
    themes.push(room.userData.gymTheme);
    const emblem = room.getObjectByName("gym-badge-emblem");
    const badge = area.landmarks[0].badgeId;
    assert.equal(emblem.userData.badgeId, badge);
    assert.equal(emblem.material.map.userData.url, `art/${badge}-badge.svg`);
    assert.equal(emblem.rotation.x, -Math.PI / 2);
    assert.ok(room.getObjectByName("gym-arena-title"));
    assert.ok(room.getObjectByName("interior-exit"));
    assert.equal(room.getObjectByName("interior-exit").position.z, 9.5);
    assert.ok(room.children.some((child) => child.isInstancedMesh), `${area.id} has arena geometry`);
  }
  assert.equal(new Set(themes).size, 8);
});

test("Gym leaders render their elemental hair and outfits instead of the player's", () => {
  const { api, renders } = renderingHarness();
  for (const [badgeId, theme] of Object.entries(world2d.gymThemes)) {
    const area = { id: badgeId, landmarks: [{ kind: "gym", badgeId, title: theme.name }] };
    const world = { scene: "gym", x: 4, y: 8, returnPosition: { place: badgeId } };
    const person = world2d.peopleAt(world, [area])[0];
    api.draw(world, null, [area], undefined, { avatar: world2d.defaultAvatar, people: [person] });
    const leader = renders.at(-1).scene.getObjectByName(`world-npc:${theme.name}:5:2`);
    assert.ok(leader.getObjectByName("leader-elemental-outfit"));
    assert.ok(leader.getObjectByName(`leader-hair-${theme.leader.haircut}`));
    assert.equal(leader.getObjectByName("hair-cap").material.color.getHex(),
      new THREE.Color(theme.leader.hair).getHex());
    assert.ok(world2d.overworldAvatarSvg(world2d.defaultAvatar, person.role, "down", person.appearance)
      .includes(theme.leader.jacket));
  }
});

test("Gym trainers wear their leader's colors and keep their model while patrolling", () => {
  const { api, renders } = renderingHarness();
  const avatar = { ...world2d.defaultAvatar, hair: "brown" };
  for (const [badgeId, theme] of Object.entries(world2d.gymThemes)) {
    const area = { id: badgeId, landmarks: [{ kind: "gym", badgeId, title: theme.name }] };
    const world = { scene: "gym", x: 4, y: 8, returnPosition: { place: badgeId } };
    const person = { x: 2, y: 7, name: "Gym Trainer", role: "gym-trainer", avatar, appearance: theme.leader };
    api.draw(world, null, [area], undefined, { avatar, people: [person] });
    const trainer = renders.at(-1).scene.getObjectByName("world-npc:Gym Trainer");
    assert.equal(trainer.getObjectByName("field-tunic").material.color.getHex(),
      new THREE.Color(theme.leader.jacket).getHex());
    assert.equal(trainer.getObjectByName("leader-elemental-outfit").material.color.getHex(),
      new THREE.Color(theme.leader.accent).getHex());
    assert.equal(trainer.getObjectByName("hair-cap").material.color.getHex(), 0x583b30);
    const svg = world2d.overworldAvatarSvg(avatar, person.role, "down", person.appearance);
    assert.ok(svg.includes(theme.leader.jacket) && svg.includes(theme.leader.accent));
    person.x = 3;
    api.draw(world, null, [area], undefined, { avatar, people: [person] });
    assert.equal(renders.at(-1).scene.getObjectByName("world-npc:Gym Trainer"), trainer);
  }
});

test("Gym patrol models animate toward their next tile", () => {
  const { api, renders, frames } = renderingHarness();
  const area = { id: "gym", landmarks: [{ kind: "gym", badgeId: "tide" }] };
  const world = { scene: "gym", x: 4, y: 8, returnPosition: { place: "gym" } };
  const person = { x: 2, y: 7, name: "Gym Trainer", role: "gym-trainer",
    avatar: world2d.defaultAvatar, appearance: world2d.gymThemes.tide.leader };
  const actors = { avatar: world2d.defaultAvatar, people: [person] };
  api.draw(world, null, [area], undefined, actors);
  const trainer = renders.at(-1).scene.getObjectByName("world-npc:Gym Trainer");
  frames.shift()(1000);
  person.x = 3;
  api.draw(world, null, [area], undefined, actors);
  frames.shift()(1050);
  assert.ok(trainer.position.x > 2.5 && trainer.position.x < 3.5);
  frames.shift()(1100);
  frames.shift()(1150);
  frames.shift()(1200);
  assert.ok(Math.abs(trainer.position.x - 3.5) < .001);
});

test("walking advances with time through turns and redraws while companions follow smoothly", () => {
  const { api, renders, frames, settings } = renderingHarness();
  const world = { scene: "town", place: null, x: 10, y: 7 };
  const actors = { avatar: world2d.defaultAvatar, facing: "right", walking: true,
    partner: { name: "Frostlet" }, partnerHeight: .44, partnerPosition: { x: 9, y: 7 } };
  api.draw(world, null, [], undefined, actors);
  const player = renders.at(-1).scene.getObjectByName("world-player");
  const companion = renders.at(-1).scene.getObjectByName("world-partner:Frostlet");
  frames.shift()(0);
  api.updateActors({ ...world, x: 10.1 }, [], { walking: true, facing: "right", partnerPosition: { x: 10, y: 7 } });
  frames.shift()(50);
  const firstStride = player.getObjectByName("left-leg").rotation.x;
  assert.ok(firstStride > 0);
  assert.ok(companion.position.x > 9.5 && companion.position.x < 10.5, "the follower does not teleport a tile");
  assert.notEqual(companion.getObjectByName("left-front-leg").rotation.x, 0);
  const position = companion.position.clone();
  api.draw({ ...world, x: 11 }, null, [], undefined, { ...actors, partnerPosition: { x: 10, y: 7 } });
  assert.equal(renders.at(-1).scene.getObjectByName("world-partner:Frostlet"), companion);
  assert.deepEqual(companion.position.toArray(), position.toArray(), "tile redraws preserve the follower's motion");
  assert.equal(player.getObjectByName("left-leg").rotation.x, firstStride, "tile redraws preserve the stride");
  api.updateActors({ ...world, x: 10.9, y: 7.1 }, [], { walking: true, facing: "left" });
  frames.shift()(100);
  assert.ok(player.getObjectByName("left-leg").rotation.x > firstStride, "turning does not reverse or reset the gait");
  assert.equal(player.rotation.y, -Math.PI / 2);
  api.updateActors(world, [], { walking: false, facing: "down" });
  assert.equal(player.getObjectByName("left-leg").rotation.x, 0);
  for (let time = 150; time <= 450; time += 50) frames.shift()(time);
  assert.equal(companion.position.x, 10.5, "the follower finishes catching up after the player stops");
  assert.ok(Math.abs(companion.getObjectByName("left-front-leg").rotation.x) < 1e-10);
  settings.reducedMotion = true;
  api.updateActors(world, [], { walking: true, facing: "up", partnerPosition: { x: 11, y: 7 } });
  frames.shift()(500);
  assert.equal(player.getObjectByName("left-leg").rotation.x, 0);
  assert.ok(Math.abs(companion.getObjectByName("left-front-leg").rotation.x) < 1e-10);
});

test("indoor people fit the furniture and keep companions and visiting friends in proportion", () => {
  const { api, renders } = renderingHarness();
  const world = { scene: "house", place: null, x: 4, y: 4 };
  const avatar = world2d.defaultAvatar;
  api.draw(world, null, [], undefined, { avatar, partner: { name: "Frostlet" },
    partnerHeight: 1.1 * world2d.avatarScaleFor("house"),
    people: [{ name: "Neighbor", x: 6, y: 3, avatar }] });
  api.setVisitor({ x: 5, y: 3, avatar }, world, []);
  const scene = renders.at(-1).scene;
  const bounds = (object) => new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  const height = bounds(scene.getObjectByName("world-player")).y;
  assert.ok(height > 1.55 && height < 1.75, "a person is nearly as tall as the bed is long");
  const room = scene.getObjectByName("interior:house");
  const wall = room.children.find((mesh) => mesh.userData.color === 0xe4d8bd);
  assert.ok(bounds(wall).y / height > 1.4 && bounds(wall).y / height < 1.9,
    "the ceiling provides headroom without dwarfing the player");
  for (const name of ["world-npc:Neighbor:6:3", "world-friend"])
    assert.ok(Math.abs(bounds(scene.getObjectByName(name)).y - height) < .001);
  const companionHeight = bounds(scene.getObjectByName("world-partner:Frostlet")).y;
  assert.ok(companionHeight / height > .35 && companionHeight / height < .45,
    "indoor scaling preserves a dog-sized companion's relative height");
});
