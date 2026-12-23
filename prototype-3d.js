(() => {
  const dialog = document.getElementById("prototype-dialog");
  const view = document.getElementById("prototype-view");
  const message = document.getElementById("prototype-message");
  const status = document.getElementById("prototype-status");
  const openButton = document.getElementById("home-prototype");
  const closeButton = document.getElementById("prototype-close");
  const keys = new Set();
  const pointers = new Map();
  const directions = {
    arrowup: "up", w: "up", arrowdown: "down", s: "down",
    arrowleft: "left", a: "left", arrowright: "right", d: "right",
    shift: "sprint"
  };
  let demo = null;
  let frame = null;
  let previousTime = null;

  function makeDemo() {
    if (typeof THREE === "undefined") throw new Error("Three.js is not available.");
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    const resources = new Set();
    const monModels = [];
    try {
      trainer3d.configureRenderer(renderer);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xa6b8b9);
      scene.fog = new THREE.Fog(0xa6b8b9, 30, 55);
      const atmosphere = environment3d.atmosphere(scene, { sky: 0x8eabbc, span: 25 });
      resources.add(atmosphere);
      scene.add(new THREE.HemisphereLight(0xe4efed, 0x3d4b42, 1.2));
      const sun = new THREE.DirectionalLight(0xffecd4, 1.65);
      resources.add(sun.shadow);
      sun.position.set(-5, 12, 8);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: .5, far: 40 });
      sun.shadow.bias = -.0003;
      sun.shadow.normalBias = .025;
      scene.add(sun, sun.target);
      const camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
      const sphere = new THREE.SphereGeometry(1, 32, 24);
      const cone = new THREE.ConeGeometry(1, 1, 24);
      const circle = new THREE.CircleGeometry(1, 128);
      [sphere, cone, circle].forEach((geometry) => resources.add(geometry));
      const materials = new Map();
      function material(color, surface) {
        const key = `${color}:${surface}`;
        if (!materials.has(key)) {
          const value = environment3d.material(color, surface, renderer);
          materials.set(key, value);
          resources.add(value);
        }
        return materials.get(key);
      }
      function part(parent, geometry, color, x, y, z, sx, sy, sz) {
        const mesh = new THREE.Mesh(geometry, material(color));
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
      }
      function flat(parent, color, x, y, z, sx, sz) {
        const mesh = part(parent, circle, color, x, y, z, sx, sz, 1);
        mesh.rotation.x = -Math.PI / 2;
        mesh.castShadow = false;
        return mesh;
      }
      const meadow = flat(scene, 0x718a60, 0, -.04, 0, 35, 35);
      meadow.material = material(0x718a60, "ground").clone();
      meadow.material.map = meadow.material.map.clone();
      meadow.material.map.repeat.set(50, 50);
      meadow.material.bumpMap = meadow.material.map;
      resources.add(meadow.material);
      resources.add(meadow.material.map);
      const path = new THREE.Shape();
      const pathHalfWidth = 1.9;
      for (let y = -18; y <= 18; y += .25) {
        const x = Math.sin(-y * .2) * .5 - pathHalfWidth;
        if (y === -18) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      for (let y = 18; y >= -18; y -= .25)
        path.lineTo(Math.sin(-y * .2) * .5 + pathHalfWidth, y);
      path.closePath();
      const pathGeometry = new THREE.ShapeGeometry(path);
      pathGeometry.rotateX(-Math.PI / 2);
      resources.add(pathGeometry);
      const trail = part(scene, pathGeometry, 0x9d927d, 0, -.025, 0, 1, 1, 1);
      trail.material = material(0xb3a38a, "dirt");
      trail.castShadow = false;
      const ridgeGeometry = new THREE.IcosahedronGeometry(1, 3);
      resources.add(ridgeGeometry);
      for (const [x, z, sx, sy, sz] of [
        [-19, -29, 13, 8, 8], [-2, -33, 14, 11, 9], [17, -30, 12, 9, 8]
      ]) {
        const ridge = part(scene, ridgeGeometry, 0x818b80, x, -.8, z, sx, sy, sz);
        ridge.name = "prototype-distant-ridge";
        ridge.castShadow = false;
      }
      const scenery = new Map();
      function scatter(seed) {
        const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
        return value - Math.floor(value);
      }
      function shape(kind, color, x, y, z, sx, sy, sz, rotation = 0, surface = null, tint = 1, tilt = 0) {
        const key = `${kind}:${color}:${surface}:${tint}`;
        if (!scenery.has(key)) {
          const value = environment3d.material(color, surface, renderer);
          value.color.multiplyScalar(tint);
          resources.add(value);
          scenery.set(key, { kind, material: value, matrices: [], surface });
        }
        scenery.get(key).matrices.push(new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotation, tilt)),
          new THREE.Vector3(sx, sy, sz)));
      }
      for (let i = 0; i < 36; i++) {
        const angle = i * Math.PI * 2 / 36;
        if (angle > .45 && angle < 1.75) continue;
        const radius = 11 + (i % 3) * .9;
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        environment3d.tree(shape, x, z, i % 2 ? 0x45634b : 0x3c5943, i, 1.7 + i % 4 * .12);
      }
      for (let i = 0; i < 6000; i++) {
        const x = scatter(i * 5 + 1) * 20 - 10, z = scatter(i * 5 + 2) * 20 - 10;
        if (Math.abs(x - Math.sin(z * .2) * .5) < pathHalfWidth + .2 || Math.hypot(x, z) > 10.5) continue;
        const height = .12 + scatter(i * 5 + 3) * .24;
        shape("blade", i % 4 ? 0x65894e : 0x9aaa5c, x, height / 2 - .04, z,
          .06 + scatter(i * 5 + 4) * .04, height, .08, scatter(i * 5 + 5) * Math.PI * 2, "grass");
      }
      for (let i = 0; i < 150; i++) {
        const x = scatter(i * 4 + 30001) * 20 - 10, z = scatter(i * 4 + 30002) * 20 - 10;
        if (Math.abs(x - Math.sin(z * .2) * .5) < pathHalfWidth + .3 || Math.hypot(x, z) > 10) continue;
        if (i % 3 === 0) {
          shape("foliage", 0x8e9684, x, .025, z, .18 + scatter(i) * .2, .1, .14, i);
          continue;
        }
        shape("branch", 0x668552, x, .08, z, .025, .24, .025);
        shape("foliage", 0xe9c978, x, .2, z, .055, .035, .055);
        for (let petal = 0; petal < 5; petal++) {
          const angle = petal * Math.PI * 2 / 5;
          shape("foliage", i % 2 ? 0xe9e5cb : 0xe4c6bf,
            x + Math.cos(angle) * .055, .19, z + Math.sin(angle) * .055,
            .075, .025, .045, -angle);
        }
      }

      const obstacles = [
        { x: -3.5, z: 0, radius: 1.45 },
        { x: 4.5, z: -3.5, radius: 1.45 },
        { x: -5.5, z: 4.2, radius: 1.35 }
      ];
      for (const obstacle of obstacles) {
        environment3d.tree(shape, obstacle.x, obstacle.z, 0x45634b, obstacle.x * 17, 1.35);
      }
      for (const { kind, material: value, matrices, surface } of scenery.values()) {
        const mesh = new THREE.InstancedMesh(environment3d.geometry(kind), value, matrices.length);
        if (surface === "grass") mesh.name = "prototype-grass";
        matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.receiveShadow = true;
        mesh.castShadow = surface !== "grass";
        resources.add(mesh);
        scene.add(mesh);
      }

      const shardPositions = [
        { x: -7, z: -6 },
        { x: 7, z: 5 },
        { x: 6, z: -7 }
      ];
      const shards = shardPositions.map((position, index) => {
        const shard = new THREE.Group();
        shard.name = `prototype-shard-${index + 1}`;
        shard.position.set(position.x, .55, position.z);
        shard.userData.phase = index * 2.1;
        scene.add(shard);
        const crystal = part(shard, cone, 0xcdf4e9, 0, .45, 0, .18, .9, .18);
        crystal.rotation.z = index % 2 ? .18 : -.18;
        part(shard, sphere, 0xf8ffe9, 0, .05, 0, .24, .1, .24);
        return shard;
      });
      let collected = 0;
      if (status) status.textContent = "0 / 3 light shards";

      const trainer = trainer3d.create(typeof progress === "undefined"
        ? {} : progress?.campaign?.world?.avatar || {});
      resources.add(trainer);
      const player = trainer.group;
      player.name = "prototype-trainer";
      scene.add(player);

      const roster = [...companionHeights.entries()]
        .filter(([name, height]) => typeof name === "string" && name.trim() &&
          Number.isFinite(height) && height > 0);
      if (!roster.length) throw new Error("No Mons with valid display sizes are available for the 3D prototype.");
      for (let index = roster.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [roster[index], roster[swap]] = [roster[swap], roster[index]];
      }
      const selectedRoster = roster.slice(0, 3);
      const tallestMon = Math.max(...selectedRoster.map(([, height]) => height));
      const spread = Math.max(2.4, Math.min(6, tallestMon * .9));
      const formation = [[-spread, -.8], [0, -(spread * .35 + 1)], [spread, -.8]];
      const team = selectedRoster.map(([name, height], index) => {
        const model = mon3d.create({ name });
        if (!model) throw new Error(`Could not create a 3D model for ${name}.`);
        monModels.push(model);
        model.name = `prototype-mon-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
        model.position.set(formation[index][0], 0, formation[index][1]);
        mon3d.setDisplayHeight(model, height);
        scene.add(model);
        return { model, offset: formation[index], height };
      });
      const cameraScale = THREE.MathUtils.clamp(tallestMon / 3, .65, 2.2);
      const cameraTargetHeight = Math.max(1.3, tallestMon * .48);

      const target = new THREE.Vector3();
      const desiredCamera = new THREE.Vector3();
      let phase = 0, monTime = 0;
      let facing = "down";
      function blocked(x, z) {
        if (Math.abs(x) > 9 || Math.abs(z) > 9) return true;
        return obstacles.some((obstacle) =>
          Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + .5);
      }
      function move(dx, dz, elapsed) {
        const length = Math.hypot(dx, dz);
        if (length) {
          const speed = elapsed * (keys.has("shift") ? 4.5 : 3);
          const nextX = THREE.MathUtils.clamp(player.position.x + dx / length * speed, -9, 9);
          const nextZ = THREE.MathUtils.clamp(player.position.z + dz / length * speed, -9, 9);
          if (!blocked(nextX, player.position.z)) player.position.x = nextX;
          if (!blocked(player.position.x, nextZ)) player.position.z = nextZ;
          facing = Math.abs(dx) > Math.abs(dz) ? dx > 0 ? "right" : "left" : dz > 0 ? "down" : "up";
        }
        phase += elapsed * (length ? 10 : 1.4);
        monTime += elapsed;
        trainer.pose(phase, length > 0, facing);
        trainer.express(monTime);
        if (length) player.rotation.y = Math.atan2(dx, dz);
        const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        atmosphere.update(monTime, player.position.x, player.position.z, reducedMotion);
        const cos = Math.cos(player.rotation.y), sin = Math.sin(player.rotation.y);
        team.forEach(({ model, offset }, index) => {
          const targetX = player.position.x + offset[0] * cos + offset[1] * sin;
          const targetZ = player.position.z - offset[0] * sin + offset[1] * cos;
          const dx = targetX - model.position.x, dz = targetZ - model.position.z;
          const distance = Math.hypot(dx, dz);
          if (distance > .15) {
            const amount = Math.min(1, elapsed * 2.5);
            model.rotation.y = Math.atan2(dx, dz);
            model.position.x += dx * amount;
            model.position.z += dz * amount;
          }
          mon3d.pose?.(model, reducedMotion ? 0 : monTime + index * .7,
            !reducedMotion && distance > .6);
        });
        shards.forEach((shard) => {
          if (!shard.visible) return;
          const bob = Math.sin(phase * 1.8 + shard.userData.phase);
          shard.position.y = .55 + bob * .12;
          shard.rotation.y += elapsed * 1.8;
          if (Math.hypot(player.position.x - shard.position.x,
              player.position.z - shard.position.z) < .82) {
            shard.visible = false;
            collected++;
            if (status) status.textContent = collected === 3
              ? "3 / 3 complete!"
              : `${collected} / 3 light shards`;
          }
        });
        target.set(player.position.x, cameraTargetHeight, player.position.z - .8);
        desiredCamera.set(player.position.x + 4.5 * cameraScale, 6 * cameraScale,
          player.position.z + 10 * cameraScale);
        if (elapsed === 0) camera.position.copy(desiredCamera);
        else camera.position.lerp(desiredCamera, Math.min(1, elapsed * 5));
        camera.lookAt(target);
      }
      function resize() {
        const width = Math.max(1, view.clientWidth), height = Math.max(1, view.clientHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      move(0, 0, 0);
      resize();
      view.append(renderer.domElement);
      renderer.render(scene, camera);
      return {
        move, resize,
        render() { renderer.render(scene, camera); },
        dispose() {
          monModels.forEach(mon3d.release);
          resources.forEach((resource) => resource.dispose());
          renderer.dispose();
          renderer.domElement.remove();
        }
      };
    } catch (error) {
      monModels.forEach(mon3d.release);
      resources.forEach((resource) => resource.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      throw error;
    }
  }

  function movement() {
    const held = new Set([...keys].map((key) => directions[key]));
    for (const direction of pointers.values()) held.add(direction);
    return {
      x: Number(held.has("right")) - Number(held.has("left")),
      z: Number(held.has("down")) - Number(held.has("up"))
    };
  }
  function animate(time) {
    if (!demo) return;
    const elapsed = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, .05);
    previousTime = time;
    const { x, z } = movement();
    demo.move(x, z, elapsed);
    demo.render();
    frame = window.requestAnimationFrame(animate);
  }
  function clearMovement() {
    keys.clear();
    pointers.clear();
  }
  openButton.addEventListener("click", () => {
    dialog.showModal();
    message.hidden = true;
    try {
      demo = makeDemo();
      previousTime = null;
      frame = window.requestAnimationFrame(animate);
    } catch (error) {
      console.error("Could not start the 3D prototype:", error);
      const detail = typeof error?.message === "string" ? ` ${error.message}` : "";
      message.textContent = typeof THREE === "undefined"
        ? "The 3D library could not load. Refresh the page and check your connection."
        : /webgl/i.test(String(error?.message))
          ? "The 3D prototype could not start. Use a WebGL-enabled browser."
          : `The 3D prototype could not start.${detail || " Check the browser console for details."}`;
      message.hidden = false;
    }
    closeButton.focus();
  });
  function stopDemo() {
    clearMovement();
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    previousTime = null;
    if (demo) demo.dispose();
    demo = null;
  }
  function closeDemo() {
    stopDemo();
    dialog.close();
    openButton.focus();
  }
  closeButton.addEventListener("click", closeDemo);
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDemo();
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      stopDemo();
      openButton.focus();
    }
  });
  window.addEventListener("resize", () => { if (demo) demo.resize(); });
  window.addEventListener("blur", clearMovement);
  dialog.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (!demo || !directions[key] || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    keys.add(key);
  });
  dialog.addEventListener("keyup", (event) => { keys.delete(event.key.toLowerCase()); });
  for (const button of dialog.querySelectorAll("[data-prototype-direction]")) {
    button.addEventListener("pointerdown", (event) => {
      if (!demo || event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, button.dataset.prototypeDirection);
    });
    const release = (event) => { pointers.delete(event.pointerId); };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("click", (event) => {
      if (!demo || event.detail) return;
      const direction = button.dataset.prototypeDirection;
      demo.move(Number(direction === "right") - Number(direction === "left"),
        Number(direction === "down") - Number(direction === "up"), .12);
      demo.render();
    });
  }
})();
