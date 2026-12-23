const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const THREE = require("three");

function environment() {
  const context = vm.createContext({ THREE,
    document: { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "environment-3d.js"), "utf8"), context);
  return vm.runInContext("environment3d", context);
}

test("biome weather moves around the camera, respects reduced motion and disposes its resources", () => {
  const api = environment();
  for (const art of ["storm", "frost", "cliffs", "mire", "caldera"]) {
    const scene = new THREE.Scene();
    const atmosphere = api.atmosphere(scene, { art, span: 24 });
    const particles = scene.children.find((child) => child.isInstancedMesh);
    assert.ok(particles.count >= 50, `${art} has a visible weather layer`);
    atmosphere.update(0, 105, 5);
    const initial = Array.from(particles.instanceMatrix.array);
    atmosphere.update(2, 105, 5);
    assert.notDeepEqual(Array.from(particles.instanceMatrix.array), initial, `${art} weather animates`);
    const matrix = new THREE.Matrix4(), position = new THREE.Vector3();
    for (let i = 0; i < particles.count; i++) {
      particles.getMatrixAt(i, matrix);
      position.setFromMatrixPosition(matrix);
      assert.ok(Math.abs(position.x - 105) <= 12 && Math.abs(position.z - 5) <= 12,
        "weather follows distant routes rather than staying at the origin");
      assert.ok(position.y >= 0 && position.y <= 7.2);
    }
    atmosphere.update(2, 105, 5, true);
    assert.deepEqual(Array.from(particles.instanceMatrix.array), initial);
    atmosphere.update(8, 105, 5, true);
    assert.deepEqual(Array.from(particles.instanceMatrix.array), initial, "reduced motion stays still");
    let disposed = 0;
    for (const mesh of scene.children) {
      mesh.geometry.addEventListener("dispose", () => disposed++);
      mesh.material.addEventListener("dispose", () => disposed++);
    }
    atmosphere.dispose();
    assert.equal(disposed, 4);
    assert.equal(scene.children.length, 0);
  }
});

test("grass wind advances with atmosphere time and freezes for reduced motion", () => {
  const api = environment(), scene = new THREE.Scene();
  const grass = api.material(0x658474, "grass", {});
  const blade = api.geometry("blade");
  const colors = blade.getAttribute("color"), positions = blade.getAttribute("position");
  assert.equal(grass.vertexColors, true);
  assert.equal(colors.count, positions.count);
  assert.ok(colors.getY(0) < colors.getY(colors.count - 1), "blade bases are darker than their tips");
  const shader = { uniforms: {}, vertexShader: "#include <begin_vertex>" };
  grass.onBeforeCompile(shader);
  assert.equal(grass.side, THREE.DoubleSide, "blades remain visible from both camera directions");
  const atmosphere = api.atmosphere(scene);
  atmosphere.update(3);
  assert.equal(shader.uniforms.environmentTime.value, 3);
  atmosphere.update(9, 0, 0, true);
  assert.equal(shader.uniforms.environmentTime.value, 0);
  atmosphere.dispose();
  grass.dispose();
});
