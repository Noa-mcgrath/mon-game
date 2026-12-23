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

  function box(parent, color, x, y, z, sx, sy, sz, roughness, surface) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz),
      surface ? environment3d.material(color, surface, renderer) : material(color, roughness));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addMon(form, x, z, size, rotation, side) {
    const model = mon3d.create(form);
    if (!model) return null;
    model.position.set(x, 0, z);
    model.scale.setScalar(size);
    if (model.userData.frostlet) rotation = side === "enemy" ? 1.14 : -2;
    model.rotation.y = rotation;
    model.userData.artwork = true;
    model.userData.baseY = model.position.y;
    model.userData.baseRotation = rotation;
    model.userData.phase = x < 0 ? 1 : 2.4;
    model.userData.side = side;
    scene.add(model);
    monModels.push(model);
    return model;
  }

  function buildScene(palette, art, weather) {
    const next = new THREE.Scene();
    next.background = new THREE.Color(palette.sky);
    next.fog = new THREE.Fog(palette.sky, 13, 24);
    next.userData.atmosphere = environment3d.atmosphere(next, { art, weather, sky: palette.sky, span: 14 });
    next.userData.art = art;
    next.userData.sky = palette.sky;
    next.userData.weather = weather || null;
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

    const ground = box(next, palette.ground, 0, -.18, 0, 24, .24, 20, .96, "ground");
    ground.material.map = ground.material.map.clone();
    ground.material.map.repeat.set(16, 12);
    ground.material.bumpMap = ground.material.map;
    next.userData.groundTexture = ground.material.map;
    ground.castShadow = false;
    const sceneryMaterials = new Map(), sceneryGeometry = new Map(), batches = new Map();
    function scatter(seed) {
      const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    }
    function shape(kind, color, x, y, z, sx, sy, sz, rotation = 0, surface = null, tint = 1, tilt = 0) {
      const key = `${color}:${surface}:${tint}`;
      if (!sceneryMaterials.has(key)) {
        const value = environment3d.material(color, surface, renderer);
        value.color.multiplyScalar(tint);
        sceneryMaterials.set(key, value);
      }
      if (!sceneryGeometry.has(kind)) sceneryGeometry.set(kind,
        kind === "cone" ? new THREE.ConeGeometry(.5, 1, 12) : environment3d.geometry(kind));
      const batchKey = `${kind}:${key}`;
      if (!batches.has(batchKey)) batches.set(batchKey, { kind, key, surface, matrices: [] });
      batches.get(batchKey).matrices.push(new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotation, tilt)),
        new THREE.Vector3(sx, sy, sz)));
    }
    for (const side of [-1, 1]) {
      for (let index = 0; index < 4; index++) {
        const x = side * (4.2 + (index % 2) * .7);
        const z = -3.5 + index * 1.9;
        environment3d.tree(shape, x, z, index % 2 ? 0x4c6751 : 0x5c7258,
          index + side * 4, 1.25, art === "frost", art === "bellvine");
      }
    }
    for (let i = 0; i < 1800; i++) {
      const x = scatter(i * 5 + 1) * 14 - 7, z = scatter(i * 5 + 2) * 11 - 5.5;
      if (Math.hypot(x + 2.7, z + 1.25) < 1.25 ||
          Math.hypot(x - 2.7, z - 1.25) < 1.25) continue;
      const height = .12 + scatter(i * 5 + 3) * .2;
      shape("blade", i % 4 ? palette.ground : palette.rim, x, height / 2 - .05, z,
        .05 + scatter(i * 5 + 4) * .05, height, .08, scatter(i * 5 + 5) * Math.PI * 2, "grass");
    }
    for (const { kind, key, surface, matrices } of batches.values()) {
      const mesh = new THREE.InstancedMesh(sceneryGeometry.get(kind), sceneryMaterials.get(key), matrices.length);
      if (surface === "grass") mesh.name = "battle-meadow-grass";
      matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.userData.sharedGeometry = kind !== "cone";
      mesh.castShadow = surface !== "grass";
      mesh.receiveShadow = true;
      next.add(mesh);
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

  function disposeScene() {
    monModels.forEach((model) => mon3d.release(model));
    monModels.length = 0;
    if (!scene) return;
    scene.userData.atmosphere.dispose();
    const resources = new Set();
    scene.traverse((object) => {
      if (object.isMesh) {
        if (!object.userData.sharedGeometry) resources.add(object.geometry);
        if (object.isInstancedMesh) resources.add(object);
        resources.add(object.material);
      }
      if (object.isDirectionalLight) resources.add(object.shadow);
    });
    resources.add(scene.userData.groundTexture);
    resources.forEach((resource) => resource.dispose());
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
    scene.userData.atmosphere.update(clock, 0, 0,
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    scene.children.forEach((object) => {
      if (object.userData.phase !== undefined) {
        if (object.userData.artwork) {
          if (object.userData.frostlet &&
              window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            object.position.y = object.userData.baseY;
            object.rotation.y = object.userData.baseRotation;
            object.rotation.z = 0;
            mon3d.pose(object, 0);
            return;
          }
          object.position.y = object.userData.baseY + Math.sin(clock * 1.8 + object.userData.phase) * .055;
          object.rotation.y = object.userData.baseRotation + Math.sin(clock * 1.1 + object.userData.phase) * .035;
          object.rotation.z = Math.sin(clock * 1.6 + object.userData.phase) * .012;
          const attack = object.userData.attackStarted === undefined ? 0
            : Math.min(1, (clock - object.userData.attackStarted) / .6);
          mon3d.pose(object, clock + object.userData.phase, false, attack);
          if (attack >= 1) delete object.userData.attackStarted;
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
    const key = `${art}:${terrain?.types?.join("/") || "neutral"}:${terrain?.weather || ""}`;
    if (sceneKey !== key) {
      disposeScene();
      scene = buildScene(palettes[art] || palettes.forest, art, terrain?.weather);
      sceneKey = key;
    }
    const modelKey = `${mon3d.filenameFor(models.player)}:${mon3d.filenameFor(models.enemy)}`;
    if (scene.userData.modelKey !== modelKey) {
      monModels.forEach((model) => mon3d.release(model));
      monModels.length = 0;
      addMon(models.enemy, -2.7, -1.25, 1.05, .28, "enemy");
      addMon(models.player, 2.7, 1.25, 1.12, -.28, "player");
      scene.userData.modelKey = modelKey;
    }
    resize();
    renderer.render(scene, camera);
    if (frame === null) frame = window.requestAnimationFrame(animate);
    return true;
  }

  window.addEventListener("resize", resize);

  function attack(side) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const model = monModels.find((entry) => entry.userData.side === side);
    if (model) model.userData.attackStarted = clock;
  }

  function setWeather(weather) {
    const kind = weather || "clear";
    if (!scene || scene.userData.weather === kind) return;
    scene.userData.atmosphere.dispose();
    scene.userData.atmosphere = environment3d.atmosphere(scene, {
      art: scene.userData.art, weather: kind, sky: scene.userData.sky, span: 14
    });
    scene.userData.weather = kind;
    scene.userData.atmosphere.update(clock, 0, 0,
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    renderer.render(scene, camera);
  }

  return { available, draw, attack, setWeather };
})();
