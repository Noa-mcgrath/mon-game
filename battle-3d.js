const battle3d = (() => {
  let renderer = null, scene = null, camera = null, frame = null, mounted = null;
  let clock = 0, sceneKey = null;
  const palettes = {
    forest: { sky: 0x879795, ground: 0x485a49, rim: 0x79876b, glow: 0xd5cf9f },
    water: { sky: 0x829ca4, ground: 0x40595a, rim: 0x709a98, glow: 0xc4e4d8 },
    frost: { sky: 0x9daeb4, ground: 0x687d7d, rim: 0xaec5c3, glow: 0xe8f2ed },
    cliffs: { sky: 0xa9957c, ground: 0x6a5e50, rim: 0xbca77e, glow: 0xe7d2a7 },
    mire: { sky: 0x777e79, ground: 0x4c5c51, rim: 0x83916b, glow: 0xc6cb9a },
    caldera: { sky: 0x896e65, ground: 0x554d49, rim: 0xa5755d, glow: 0xf0b77a },
    storm: { sky: 0x687781, ground: 0x4b5c55, rim: 0x809291, glow: 0xc5ddd1 }
  };

  const monModels = [];
  function available() {
    if (typeof THREE === "undefined") return false;
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  }

  function material(color, roughness = .82) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  }

  function box(parent, color, x, y, z, sx, sy, sz, roughness) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material(color, roughness));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addMon(form, x, z, size, rotation) {
    const model = mon3d.create(form);
    if (!model) return null;
    model.position.set(x, 0, z);
    model.scale.setScalar(size);
    model.rotation.y = rotation;
    model.userData.artwork = true;
    model.userData.baseY = model.position.y;
    model.userData.baseRotation = rotation;
    model.userData.phase = x < 0 ? 1 : 2.4;
    scene.add(model);
    monModels.push(model);
    return model;
  }

  function buildScene(palette) {
    const next = new THREE.Scene();
    next.background = new THREE.Color(palette.sky);
    next.fog = new THREE.Fog(palette.sky, 13, 24);
    next.add(new THREE.HemisphereLight(0xeef4ee, 0x303b36, 1.05));
    const sun = new THREE.DirectionalLight(0xffedd5, 2.1);
    sun.position.set(-5, 10, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = .5;
    sun.shadow.camera.far = 24;
    sun.shadow.bias = -.00025;
    next.add(sun);
    next.add(sun.target);

    const ground = box(next, palette.ground, 0, -.18, 0, 12, .24, 8, .96);
    ground.castShadow = false;
    box(next, palette.rim, 0, -.04, 2.9, 9.2, .07, .12, .88);
    box(next, palette.rim, 0, -.04, -2.9, 9.2, .07, .12, .88);
    box(next, 0x343d39, 0, -.1, 5.2, 14, .2, 1.2, .96);

    for (const side of [-1, 1]) {
      for (let index = 0; index < 4; index++) {
        const x = side * (4.2 + (index % 2) * .7);
        const z = -3.5 + index * 1.9;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 1.9, 10),
          material(0x6c503b));
        trunk.position.set(x, .77, z);
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        next.add(trunk);
        const crown = new THREE.Mesh(new THREE.ConeGeometry(.9, 2.1, 9, 3),
          material(index % 2 ? 0x4c6751 : 0x5c7258, .94));
        crown.position.set(x, 1.72, z);
        crown.castShadow = true;
        crown.receiveShadow = true;
        next.add(crown);
      }
      box(next, palette.rim, side * 3.9, .02, 2.25, 2.3, .035, .08);
      box(next, palette.rim, side * 3.9, .02, -2.25, 2.3, .035, .08);
    }

    for (let index = 0; index < 18; index++) {
      const angle = index * Math.PI * 2 / 18;
      const radius = index % 2 ? 5.1 : 5.8;
      const ember = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6),
        new THREE.MeshBasicMaterial({ color: palette.glow }));
      ember.position.set(Math.cos(angle) * radius, .55 + (index % 4) * .12,
        Math.sin(angle) * radius * .55);
      ember.userData.phase = index * .7;
      next.add(ember);
    }
    return next;
  }

  function resize() {
    if (!renderer || !camera || !mounted) return;
    const width = Math.max(1, mounted.clientWidth);
    const height = Math.max(1, mounted.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function animate() {
    if (!renderer || !scene || !camera) return;
    clock += .016;
    scene.children.forEach((object) => {
      if (object.userData.phase !== undefined) {
        if (object.userData.artwork) {
          object.position.y = object.userData.baseY + Math.sin(clock * 1.8 + object.userData.phase) * .055;
          object.rotation.y = object.userData.baseRotation + Math.sin(clock * 1.1 + object.userData.phase) * .035;
          object.rotation.z = Math.sin(clock * 1.6 + object.userData.phase) * .012;
        } else {
          object.position.y += Math.sin(clock * 1.5 + object.userData.phase) * .0012;
        }
      }
    });
    renderer.render(scene, camera);
    frame = window.requestAnimationFrame(animate);
  }

  function draw(view, terrain, models = {}) {
    if (!view || !available()) {
      view?.parentElement?.classList.remove("battle-3d-active");
      return false;
    }
    view.parentElement?.classList.add("battle-3d-active");
    if (mounted !== view) {
      if (frame !== null) window.cancelAnimationFrame(frame);
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
      mounted = view;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      trainer3d.configureRenderer(renderer);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      mounted.replaceChildren(renderer.domElement);
    }
    if (!camera) {
      camera = new THREE.PerspectiveCamera(34, 1, .1, 50);
      camera.position.set(0, 7.2, 10.5);
      camera.lookAt(0, .15, 0);
    }
    const art = terrain?.art || "forest";
    const key = `${art}:${terrain?.types?.join("/") || "neutral"}`;
    if (sceneKey !== key) {
      scene = buildScene(palettes[art] || palettes.forest);
      sceneKey = key;
    }
    const modelKey = `${mon3d.filenameFor(models.player)}:${mon3d.filenameFor(models.enemy)}`;
    if (scene.userData.modelKey !== modelKey) {
      monModels.forEach((model) => mon3d.release(model));
      monModels.length = 0;
      addMon(models.enemy, -2.7, -1.25, 1.05, .28);
      addMon(models.player, 2.7, 1.25, 1.12, -.28);
      scene.userData.modelKey = modelKey;
    }
    resize();
    renderer.render(scene, camera);
    if (frame === null) frame = window.requestAnimationFrame(animate);
    return true;
  }

  window.addEventListener("resize", resize);

  return { available, draw };
})();
