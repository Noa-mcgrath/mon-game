const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

const source = fs.readFileSync(path.join(__dirname, "..", "mon-3d.js"), "utf8");

test("other Mon artwork becomes reusable, outlined 3D meshes on demand", () => {
  const paths = [];
  class TextureLoader {
    load(url, onLoad) {
      paths.push(url);
      const texture = new THREE.Texture();
      texture.image = { width: 24, height: 24 };
      onLoad(texture);
      return texture;
    }
  }
  const canvasContext = {
    drawImage() {},
    getImageData(_x, _y, width, height) {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const inside = (x - width / 2) ** 2 / (width * width * .18) +
          (y - height / 2) ** 2 / (height * height * .2) < 1;
        data[index] = 90;
        data[index + 1] = 145;
        data[index + 2] = 185;
        data[index + 3] = inside ? 255 : 0;
      }
      return { data };
    }
  };
  const context = vm.createContext({
    THREE: { ...THREE, TextureLoader },
    document: { createElement: () => ({ getContext: () => canvasContext }) },
    console: { error() {} }
  });
  vm.runInContext(source, context);
  const models = vm.runInContext("mon3d", context);
  const forms = ["Gloamantis", "Orraculon"];
  for (const name of forms) {
    const model = models.create({ name });
    assert.ok(model.userData.modelReady, `${name} should finish as a 3D model`);
    const meshes = model.children.filter((child) => child.isMesh);
    assert.equal(meshes.length, 3, "each form has an inked shell, volume and sculpted artwork surface");
    const body = meshes.find((mesh) => Array.isArray(mesh.material));
    body.geometry.computeBoundingBox();
    assert.ok(body.geometry.boundingBox.max.z - body.geometry.boundingBox.min.z > .1,
      `${name} has real volume`);
    const relief = meshes.find((mesh) => mesh.userData.reliefSurface);
    const depths = relief.geometry.attributes.position;
    let minDepth = Infinity, maxDepth = -Infinity;
    for (let index = 0; index < depths.count; index++) {
      minDepth = Math.min(minDepth, depths.getZ(index));
      maxDepth = Math.max(maxDepth, depths.getZ(index));
    }
    assert.ok(maxDepth - minDepth > .05, `${name} artwork is shaped into a dimensional relief surface`);
    assert.ok(relief.material.map.image.width < 24, `${name} artwork is cropped to its silhouette`);
    const restY = relief.position.y;
    models.pose(model, Math.PI / 18, true);
    assert.ok(relief.position.y > restY, `${name} has a walking bounce`);
    assert.notEqual(relief.rotation.z, 0, `${name} has a walking sway`);
    models.pose(model, 0, false);
    assert.equal(relief.position.y, restY, "stopping restores the resting pose");
    assert.equal(relief.rotation.z, 0);
    models.release(model);
    assert.equal(model.children.length, 0);
  }
  assert.deepEqual(paths, forms.map((name) => `art/${name.toLowerCase()}.png`));
});

test("opaque artwork backgrounds are removed before the 3D silhouette is built", () => {
  class TextureLoader {
    load(_url, onLoad) {
      const texture = new THREE.Texture();
      texture.image = { width: 24, height: 24 };
      onLoad(texture);
      return texture;
    }
  }
  const alphaSnapshots = [];
  const canvasContext = {
    drawImage() {},
    putImageData(imageData) { alphaSnapshots.push(new Uint8ClampedArray(imageData.data)); },
    getImageData(_x, _y, width, height) {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const inside = (x - width / 2) ** 2 + (y - height / 2) ** 2 < (width * .28) ** 2;
        data[index] = inside ? 90 : 255;
        data[index + 1] = inside ? 145 : 255;
        data[index + 2] = inside ? 185 : 255;
        data[index + 3] = 255;
      }
      return { data };
    }
  };
  const context = vm.createContext({ THREE: { ...THREE, TextureLoader },
    document: { createElement: () => ({ getContext: () => canvasContext }) }, console });
  vm.runInContext(source, context);
  const models = vm.runInContext("mon3d", context);
  const model = models.create({ name: "Rimebuck" });
  const relief = model.children.find((child) => child.userData.reliefSurface);
  assert.ok(model.userData.modelReady);
  assert.ok(relief.material.map.image.width < 24, "the solid border is excluded from the silhouette");
  assert.equal(alphaSnapshots[0][3], 0, "edge-connected background becomes transparent");
  assert.equal(alphaSnapshots[0][(12 * 24 + 12) * 4 + 3], 255,
    "foreground pixels remain opaque");
  models.release(model);
});

test("Frostlet has an articulated, animated 3D model that is disposed on release", () => {
  const context = vm.createContext({ THREE });
  vm.runInContext(source, context);
  const models = vm.runInContext("mon3d", context);
  const model = models.create({ name: "Frostlet" });
  assert.ok(model.userData.modelReady);
  assert.ok(model.getObjectByName("snowflake-crown"));
  assert.ok(model.getObjectByName("tail"));
  const leg = model.getObjectByName("left-front-leg");
  models.pose(model, Math.PI / 18, true);
  assert.notEqual(leg.rotation.x, 0);
  models.pose(model, 0, false);
  assert.ok(Math.abs(leg.rotation.x) < 1e-10);
  models.pose(model, 0, false, .5);
  assert.ok(model.getObjectByName("body").position.z > 0, "attack lunges forward");
  const geometry = model.getObjectByName("torso").geometry;
  const torsoColors = geometry.getAttribute("color");
  const colors = new Set();
  for (let index = 0; index < torsoColors.count; index++)
    colors.add(`${torsoColors.getX(index).toFixed(2)},${torsoColors.getY(index).toFixed(2)},${torsoColors.getZ(index).toFixed(2)}`);
  assert.ok(colors.size > 10, "the body blends its pale chest into the blue skin");
  const tailGeometry = model.getObjectByName("tail-shape").geometry;
  const tailPositions = tailGeometry.attributes.position;
  const tailNormals = tailGeometry.attributes.normal;
  assert.ok(Array.from(tailNormals.array).every(Number.isFinite), "the curved tail has valid normals");
  assert.ok(tailPositions.getZ(tailPositions.count - 1) < tailPositions.getZ(0) - .7);
  assert.ok(tailPositions.getY(tailPositions.count - 1) > tailPositions.getY(0) + .3,
    "the tapered tail curves upward toward its tip");
  const crownGeometry = model.getObjectByName("snowflake-tip").geometry;
  crownGeometry.computeBoundingBox();
  assert.ok(crownGeometry.boundingBox.max.z > crownGeometry.boundingBox.min.z,
    "the snowflake crystals have depth");
  let disposed = false;
  let tailDisposed = false, crownDisposed = false;
  geometry.addEventListener("dispose", () => { disposed = true; });
  tailGeometry.addEventListener("dispose", () => { tailDisposed = true; });
  crownGeometry.addEventListener("dispose", () => { crownDisposed = true; });
  models.release(model);
  assert.equal(model.children.length, 0);
  assert.ok(disposed);
  assert.ok(tailDisposed && crownDisposed, "the new model geometries are released");
});

test("the other starter evolutions use individualized sculpted models instead of artwork panels", () => {
  const context = vm.createContext({ THREE });
  vm.runInContext(source, context);
  const models = vm.runInContext("mon3d", context);
  const details = {
    Glacidrake: ["back-ice-spike", "ice-claw", "neck"],
    Aurorawyrm: ["aurora-wing-feather", "tail-ice-feather", "ice-crown-spike"],
    Sporkin: ["mushroom-cap", "glowing-mushroom-spot", "short-foot"],
    Venomuse: ["mushroom-cap", "fairy-wing", "petal-skirt"],
    Toxiflora: ["royal-flower-skirt-petal", "thorn-vine", "crown-bloom"],
    Emberkit: ["leaf-ear", "flame-tail", "shoulder-leaf"],
    Foliflare: ["autumn-mane-feather", "leaf-ear", "flame-tail"],
    Kitsunefall: ["nine-tail-flame", "tail-flame-tip", "autumn-mane-feather"]
  };
  for (const [name, expectedParts] of Object.entries(details)) {
    const model = models.create({ name });
    const partNames = new Set();
    model.traverse((part) => { if (part.name) partNames.add(part.name); });
    assert.ok(model.userData.modelReady, `${name} builds synchronously`);
    assert.ok(!model.userData.mon3dInstance, `${name} does not use a flat artwork panel`);
    assert.ok(expectedParts.every((part) => partNames.has(part)),
      `${name} has its distinct sculpted features`);
    assert.ok(model.children.some((part) => part.isGroup && part.name === "body"),
      `${name} has an articulated body group`);
    models.setDisplayHeight(model, 1.5);
    assert.ok(Math.abs(new THREE.Box3().setFromObject(model)
      .getSize(new THREE.Vector3()).y - 1.5) < 1e-6,
    `${name} honors companion sizing`);
    const body = model.getObjectByName("body");
    const restY = body.position.y;
    models.pose(model, Math.PI / 18, true);
    assert.notEqual(body.position.y, restY, `${name} bobs while walking`);
    models.pose(model, 0, false);
    assert.equal(body.position.y, restY, `${name} returns to its resting height`);
    let disposed = false;
    body.children.find((part) => part.isMesh).geometry.addEventListener("dispose", () => {
      disposed = true;
    });
    models.release(model);
    assert.ok(disposed, `${name} releases its model geometry`);
    assert.equal(model.children.length, 0);
  }
});

test("the owl, ruin-guardian, and storm-spirit lines each have distinct 3D models", () => {
  const context = vm.createContext({ THREE });
  vm.runInContext(source, context);
  const models = vm.runInContext("mon3d", context);
  const details = {
    Dunlet: ["owl-body", "facial-disk", "hooked-beak", "curved-owl-talon"],
    Burrowl: ["layered-wing-feather", "owl-head", "tail-feather"],
    Terraptor: ["brow-plume", "layered-wing-feather", "feathered-bib"],
    Chipling: ["stone-torso", "moss-patch", "back-stone-shard"],
    Grotesque: ["bat-wing-stone-finger", "stone-head", "shoulder-stone"],
    Gargoyleth: ["bat-wing-stone-finger", "ruin-guardian-halo", "greave-stone"],
    Fizzwick: ["spark-orb", "electric-arc", "crown-flame"],
    Stormwick: ["storm-hood", "spectral-sleeve", "storm-halo"],
    Tempestwraith: ["storm-lantern", "storm-robe-tail", "spirit-eye"]
  };
  for (const [name, expectedParts] of Object.entries(details)) {
    const model = models.create({ name });
    const partNames = new Set();
    model.traverse((part) => { if (part.name) partNames.add(part.name); });
    assert.ok(model.userData.modelReady, `${name} builds synchronously`);
    assert.ok(!model.userData.mon3dInstance, `${name} is sculpted instead of an artwork panel`);
    assert.ok(expectedParts.every((part) => partNames.has(part)),
      `${name} has its individual model details`);
    const body = model.getObjectByName("body");
    const restY = body.position.y;
    models.pose(model, Math.PI / 18, true);
    assert.notEqual(body.position.y, restY, `${name} bobs while walking`);
    models.pose(model, 0, false);
    assert.equal(body.position.y, restY, `${name} returns to its resting height`);
    let disposed = false;
    body.children.find((part) => part.isMesh).geometry.addEventListener("dispose", () => {
      disposed = true;
    });
    models.release(model);
    assert.ok(disposed, `${name} releases its model geometry`);
    assert.equal(model.children.length, 0);
  }
});

test("Frostlet blinks and moves its mouth while its glass crown clears its eyes", () => {
  const context = vm.createContext({ THREE });
  vm.runInContext(source, context);
  const models = vm.runInContext("mon3d", context);
  const model = models.create({ name: "Frostlet" });
  const eyes = ["left-eye", "right-eye"].map((name) => model.getObjectByName(name));
  const mouth = model.getObjectByName("mouth");
  models.pose(model, 0);
  assert.ok(eyes.every((eye) => eye.scale.y === 1));
  const openMouth = mouth.scale.y;
  models.pose(model, 2.8);
  assert.ok(mouth.scale.y < openMouth / 4, "the mouth closes");
  models.pose(model, 2.8, false, .5);
  assert.ok(mouth.scale.y > .3, "the mouth opens during an attack");
  models.pose(model, 3.4);
  assert.ok(eyes.every((eye) => eye.scale.y < .1), "both eyes blink");
  models.pose(model, 3.6);
  assert.ok(eyes.every((eye) => eye.scale.y === 1), "both eyes reopen");
  assert.ok(mouth.scale.y > openMouth / 2, "the mouth reopens");

  models.pose(model, 0);
  model.updateMatrixWorld(true);
  const crown = model.getObjectByName("snowflake-crown");
  const anchor = new THREE.Box3().setFromObject(model.getObjectByName("crown-anchor"));
  assert.ok(anchor.intersectsBox(new THREE.Box3().setFromObject(model.getObjectByName("head-shape"))));
  assert.ok(crown.children.some((crystal) => anchor.intersectsBox(new THREE.Box3().setFromObject(crystal))),
    "the ice anchor connects the crown to the head");
  for (const eye of eyes) {
    const eyeBox = new THREE.Box3().setFromObject(eye);
    for (const crystal of crown.children) {
      const box = new THREE.Box3().setFromObject(crystal);
      assert.ok(box.max.x <= eyeBox.min.x || box.min.x >= eyeBox.max.x ||
        box.max.y <= eyeBox.min.y || box.min.y >= eyeBox.max.y,
      `${crystal.name} must not cover ${eye.name} from the front`);
    }
  }
  const ice = model.getObjectByName("snowflake-tip").material;
  assert.ok(ice.isMeshPhysicalMaterial && ice.transmission > 0 && ice.roughness < .3);
  let disposed = false;
  ice.addEventListener("dispose", () => { disposed = true; });
  models.release(model);
  assert.ok(disposed, "the glass material is disposed");
});

test("artwork-based companions retain their requested size after loading", () => {
  let finishLoading;
  class TextureLoader {
    load(_url, onLoad) {
      const texture = new THREE.Texture();
      texture.image = { width: 24, height: 24 };
      finishLoading = () => onLoad(texture);
      return texture;
    }
  }
  const canvasContext = {
    drawImage() {},
    getImageData(_x, _y, width, height) {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let index = 0; index < width * height; index++) data[index * 4 + 3] = 255;
      return { data };
    }
  };
  const context = vm.createContext({ THREE: { ...THREE, TextureLoader },
    document: { createElement: () => ({ getContext: () => canvasContext }) }, console });
  vm.runInContext(source, context);
  const models = vm.runInContext("mon3d", context);
  const model = models.create({ name: "Rimebuck" });
  const height = () => new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
  models.setDisplayHeight(model, .6);
  assert.ok(Math.abs(height() - .6) < 1e-6);
  finishLoading();
  assert.ok(model.userData.modelReady);
  assert.ok(Math.abs(height() - .6) < 1e-6, "the completed relief keeps the same height");
  models.release(model);
});
