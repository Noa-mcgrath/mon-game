const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

const source = fs.readFileSync(path.join(__dirname, "..", "mon-3d.js"), "utf8");

test("Mon artwork becomes reusable, outlined 3D meshes for every form on demand", () => {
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
  const forms = ["Frostlet", "Gloamantis", "Orraculon"];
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
    assert.ok(maxDepth - minDepth > .02, `${name} artwork is shaped into a relief surface`);
    assert.ok(relief.material.map.image.width < 24, `${name} artwork is cropped to its silhouette`);
    models.release(model);
    assert.equal(model.children.length, 0);
  }
  assert.deepEqual(paths, forms.map((name) => `art/${name.toLowerCase()}.png`));
});
