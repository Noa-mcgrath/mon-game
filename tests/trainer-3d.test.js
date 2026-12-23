const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

const context = vm.createContext({ THREE, window: {} });
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "trainer-3d.js"), "utf8"), context);
const trainer3d = vm.runInContext("trainer3d", context);

test("explorer styles keep their customization and distinct hair with the new outfit", () => {
  for (const style of ["boy", "girl"]) {
    const model = trainer3d.create({ style, skin: "deep", hair: "blond" });
    const colors = new Set();
    model.group.traverse((part) => {
      if (part.isMesh) colors.add(part.material.color.getHex());
    });
    assert.ok(colors.has(0x603b31) && colors.has(0xd8b15f));
    assert.equal(Boolean(model.group.getObjectByName("explorer-mantle")), style === "girl");
    assert.equal(Boolean(model.group.getObjectByName("jacket")), style === "boy");
    assert.ok(model.group.getObjectByName("field-tunic"));
    assert.ok(model.group.getObjectByName("leaf-clip"));
    assert.equal(Boolean(model.group.getObjectByName("ponytail")), style === "girl");
    model.pose(Math.PI / 2, true, "right");
    assert.equal(model.group.rotation.y, Math.PI / 2);
    assert.notEqual(model.group.getObjectByName("left-leg").rotation.x, 0);
    model.pose(0, false);
    assert.equal(model.group.getObjectByName("left-leg").rotation.x, 0);
    model.dispose();
  }
});

test("professor keeps a distinct coat and both hair styles", () => {
  for (const style of ["boy", "girl"]) {
    const model = trainer3d.create({ style }, "professor");
    assert.ok(model.group.getObjectByName("field-tunic"));
    assert.equal(model.group.getObjectByName("explorer-mantle"), undefined);
    assert.equal(model.group.getObjectByName("leaf-clip"), undefined);
    assert.equal(Boolean(model.group.getObjectByName("ponytail")), style === "girl");
    model.dispose();
  }
});

test("professor portraits render the shared model in frame for both styles", () => {
  const rendered = [];
  class Renderer {
    constructor() { this.shadowMap = {}; this.domElement = {}; }
    setPixelRatio() {}
    setSize() {}
    render(scene, camera) {
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      const model = scene.getObjectByName("professor-model");
      const bounds = new THREE.Box3().setFromObject(model);
      const top = bounds.max.clone().project(camera);
      const bottom = bounds.min.clone().project(camera);
      rendered.push({ ponytail: Boolean(model.getObjectByName("ponytail")), top, bottom });
    }
  }
  const sandbox = vm.createContext({ THREE: { ...THREE, WebGLRenderer: Renderer }, window: {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "trainer-3d.js"), "utf8"), sandbox);
  const portrait3d = vm.runInContext("trainer3d", sandbox);
  const copies = [];
  const canvas = { getContext: () => ({ drawImage: (...args) => copies.push(args) }) };
  for (const style of ["girl", "boy"]) portrait3d.renderPortrait(canvas, { style }, "professor");
  assert.deepEqual(rendered.map((entry) => entry.ponytail), [true, false]);
  for (const { top, bottom } of rendered) {
    assert.ok(top.x < 1 && top.y < 1 && bottom.x > -1 && bottom.y > -1);
  }
  assert.equal(copies.length, 2);
  assert.equal(canvas.width, 360);
  assert.equal(canvas.height, 480);
});

test("nursery attendants have a consistent nurse uniform independent of the player", () => {
  for (const avatar of [{ style: "boy", skin: "deep", hair: "blond" }, { style: "girl", skin: "tan", hair: "black" }]) {
    const model = trainer3d.create(avatar, "nurse");
    const cap = model.group.getObjectByName("nurse-cap");
    const cross = model.group.getObjectByName("nurse-cross");
    assert.ok(cap && cross && model.group.getObjectByName("nurse-skirt"));
    assert.equal(cap.material.color.getHex(), 0xf4f6f7);
    assert.equal(cross.children[0].material.color.getHex(), 0xc93b40);
    assert.equal(model.group.getObjectByName("hair-cap").material.color.getHex(), 0x765748);
    assert.ok(model.group.getObjectByName("ponytail"));
    assert.ok(model.group.getObjectByName("swept-fringe"));
    assert.equal(model.group.getObjectByName("shoulder-bag"), undefined);
    assert.equal(model.group.getObjectByName("explorer-mantle"), undefined);
    let skirts = 0;
    model.group.traverse((part) => { if (part.name === "nurse-skirt") skirts++; });
    assert.equal(skirts, 1);
    model.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 2.805, 1), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(model.group, true)[0]?.object.parent, cross);
    model.dispose();
  }
});

test("girl explorer has a pink skirt and hair bow without changing other outfits", () => {
  const girl = trainer3d.create({ style: "girl" });
  const boy = trainer3d.create({ style: "boy" });
  const professor = trainer3d.create({ style: "girl" }, "professor");
  const skirt = girl.group.getObjectByName("explorer-skirt");
  assert.ok(skirt);
  assert.equal(skirt.material.color.getHex(), 0xc36f91);
  assert.ok(girl.group.getObjectByName("hair-bow"));
  for (const model of [boy, professor]) {
    assert.equal(model.group.getObjectByName("explorer-skirt"), undefined);
    assert.equal(model.group.getObjectByName("hair-bow"), undefined);
  }
  girl.pose(Math.PI / 2, true);
  assert.notEqual(girl.group.getObjectByName("right-leg").rotation.x, 0);
  for (const model of [girl, boy, professor]) model.dispose();
});

test("boy explorer wears blue jeans, a shirt, and a detailed blue jacket", () => {
  for (const role of ["player", "trainer"]) {
    const boy = trainer3d.create({ style: "boy" }, role);
    const jeans = boy.group.getObjectByName("blue-jeans");
    const shirt = boy.group.getObjectByName("field-tunic");
    const jacket = boy.group.getObjectByName("jacket");
    const haircut = boy.group.getObjectByName("short-boy-haircut");
    assert.ok(jeans);
    assert.ok(shirt);
    assert.ok(jacket);
    assert.ok(haircut);
    assert.equal(jeans.material.color.getHex(), 0x315b8e);
    assert.equal(shirt.material.color.getHex(), 0xb9d8e8);
    assert.equal(jacket.getObjectByName("jacket-left-panel").material.color.getHex(), 0x315e8b);
    assert.equal(boy.group.getObjectByName("explorer-skirt"), undefined);
    assert.equal(boy.group.getObjectByName("explorer-mantle"), undefined);
    boy.dispose();
  }
});

test("girl explorer's smile remains visible on each skin tone", () => {
  for (const skin of ["light", "warm", "tan", "brown", "deep"]) {
    const model = trainer3d.create({ style: "girl", skin });
    const head = model.group.getObjectByName("trainer-head");
    const smile = head.getObjectByName("smile");
    assert.ok(head.getObjectByName("swept-fringe"));
    model.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 2.43 - .188, 1),
      new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(model.group, true)
      .find(({ object }) => object.visible && object.parent.visible)?.object, smile);
    model.dispose();
  }
});

test("trainers blink, speak, and have separate fingers on both hands", () => {
  for (const [style, role] of [["girl", "player"], ["boy", "player"], ["girl", "professor"]]) {
    const model = trainer3d.create({ style }, role);
    for (const side of ["left", "right"]) {
      const hand = model.group.getObjectByName(`${side}-hand`);
      assert.ok(hand.getObjectByName("thumb"));
      for (let finger = 1; finger <= 4; finger++) assert.ok(hand.getObjectByName(`finger-${finger}`));
    }
    const eye = model.group.getObjectByName("left-eye");
    const eyelid = model.group.getObjectByName("left-eyelid");
    const mouth = model.group.getObjectByName("open-mouth");
    const smile = model.group.getObjectByName("smile");
    model.express(3);
    assert.equal(eye.visible, false);
    assert.equal(eyelid.visible, true);
    model.express(3.5);
    assert.equal(eye.visible, true);
    assert.equal(eyelid.visible, false);
    model.express(.1, true);
    assert.equal(mouth.visible, true);
    assert.equal(smile.visible, false);
    model.express(.4, true);
    assert.equal(mouth.visible, false);
    assert.equal(smile.visible, true);
    model.dispose();
  }
});

test("reduced motion keeps the face still", () => {
  context.window.matchMedia = () => ({ matches: true });
  try {
    const model = trainer3d.create({ style: "girl" });
    model.express(3, true);
    assert.equal(model.group.getObjectByName("left-eye").visible, true);
    assert.equal(model.group.getObjectByName("left-eyelid").visible, false);
    assert.equal(model.group.getObjectByName("open-mouth").visible, false);
    model.dispose();
  } finally {
    delete context.window.matchMedia;
  }
});

test("avatar materials distinguish hair, skin and fabric and release their textures", () => {
  const model = trainer3d.create({ style: "girl", skin: "tan", hair: "auburn" });
  const face = model.group.getObjectByName("face");
  const hair = model.group.getObjectByName("hair-cap");
  const tunic = model.group.getObjectByName("field-tunic");
  const skirt = model.group.getObjectByName("explorer-skirt").geometry.attributes.position;
  const hemRadii = [];
  for (let i = 0; i < skirt.count; i++) {
    if (Math.abs(skirt.getY(i) + .16) < .001) {
      const radius = Math.hypot(skirt.getX(i), skirt.getZ(i));
      if (radius > .3) hemRadii.push(radius);
    }
  }
  assert.ok(Math.max(...hemRadii) - Math.min(...hemRadii) > .02, "the skirt has shaped pleats");
  assert.ok(model.group.getObjectByName("braid"));
  assert.ok(hair.material.bumpMap);
  assert.ok(tunic.material.bumpMap);
  assert.notEqual(hair.material.bumpMap, tunic.material.bumpMap);
  assert.equal(face.material.bumpMap, null);
  assert.ok(hair.material.roughness < tunic.material.roughness);
  let disposed = 0;
  for (const texture of [hair.material.bumpMap, tunic.material.bumpMap])
    texture.addEventListener("dispose", () => disposed++);
  model.dispose();
  assert.equal(disposed, 2);
});

test("explorer tunics wrap around the body and facial features stay visible", () => {
  for (const style of ["girl", "boy"]) {
    const model = trainer3d.create({ style, skin: "deep", hair: "blond" });
    const tunic = model.group.getObjectByName("field-tunic");
    tunic.geometry.computeBoundingBox();
    assert.ok(tunic.geometry.boundingBox.min.z < -.25 && tunic.geometry.boundingBox.max.z > .25,
      "the tunic has a curved front and back");
    model.group.updateMatrixWorld(true);
    for (const [side, x] of [["left", -.115], ["right", .115]]) {
      const eye = model.group.getObjectByName(`${side}-eye`);
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 2.43, 1), new THREE.Vector3(0, 0, -1));
      const visibleHit = ray.intersectObject(model.group, true)
        .find(({ object }) => object.visible && object.parent.visible);
      assert.equal(visibleHit?.object.parent, eye, `${side} eye is not hidden by the face`);
    }
    let disposed = false;
    tunic.geometry.addEventListener("dispose", () => { disposed = true; });
    model.dispose();
    assert.ok(disposed);
  }
});

test("player faces have tapered eye contours and swept hair without covering their eyes", () => {
  for (const style of ["boy", "girl"]) {
    const model = trainer3d.create({ style, skin: "warm", hair: "brown" });
    const fringe = model.group.getObjectByName("swept-hair-shape");
    assert.ok(fringe);
    assert.equal(fringe.material.color.getHex(), 0x583b30);
    model.group.updateMatrixWorld(true);
    for (const [side, x] of [["left", -.115], ["right", .115]]) {
      const eye = model.group.getObjectByName(`${side}-eye`);
      assert.equal(eye.children[0].geometry.type, "ShapeGeometry");
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 2.43, 1), new THREE.Vector3(0, 0, -1));
      const hit = ray.intersectObject(model.group, true)
        .find(({ object }) => object.visible && object.parent.visible);
      assert.equal(hit?.object.parent, eye);
    }
    let disposed = false;
    fringe.geometry.addEventListener("dispose", () => { disposed = true; });
    model.dispose();
    assert.ok(disposed);
  }
});

test("the trainer finish pairs expressive eyes and glossy hair with textured clothing", () => {
  const model = trainer3d.create({ style: "girl", skin: "tan", hair: "auburn" });
  const eye = model.group.getObjectByName("left-eye");
  const hair = model.group.getObjectByName("hair-cap").material;
  const tunic = model.group.getObjectByName("field-tunic").material;
  assert.ok(eye.scale.x > 1 && eye.scale.y > 1);
  assert.ok(hair.roughness < tunic.roughness);
  assert.ok(hair.bumpMap);
  assert.ok(tunic.bumpMap);
  model.dispose();
});
