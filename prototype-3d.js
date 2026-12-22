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
    let monModel = null;
    try {
      trainer3d.configureRenderer(renderer);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xa6b8b9);
      scene.fog = new THREE.Fog(0xa6b8b9, 30, 55);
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
      const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24);
      const circle = new THREE.CircleGeometry(1, 128);
      [sphere, cone, cylinder, circle].forEach((geometry) => resources.add(geometry));
      const materials = new Map();
      function material(color) {
        if (!materials.has(color)) {
          const value = new THREE.MeshStandardMaterial({ color, roughness: .8 });
          materials.set(color, value);
          resources.add(value);
        }
        return materials.get(color);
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
      flat(scene, 0x597362, 0, -.04, 0, 35, 35);
      const path = new THREE.Shape();
      for (let y = -18; y <= 18; y += .25) {
        const x = Math.sin(-y * .2) * .5 - 2.7;
        if (y === -18) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      for (let y = 18; y >= -18; y -= .25)
        path.lineTo(Math.sin(-y * .2) * .5 + 2.7, y);
      path.closePath();
      const pathGeometry = new THREE.ShapeGeometry(path);
      pathGeometry.rotateX(-Math.PI / 2);
      resources.add(pathGeometry);
      const trail = part(scene, pathGeometry, 0x9d927d, 0, -.025, 0, 1, 1, 1);
      trail.castShadow = false;
      for (let i = 0; i < 36; i++) {
        const angle = i * Math.PI * 2 / 36;
        if (angle > .45 && angle < 1.75) continue;
        const radius = 11 + (i % 3) * .9;
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        const height = 3.2 + (i % 4) * .3;
        part(scene, cylinder, 0x80563c, x, height * .32, z, .24, height * .64, .24);
        part(scene, cone, i % 2 ? 0x45634b : 0x3c5943, x, height * .82, z, 1.5, 2.1, 1.5);
        part(scene, cone, 0x536e50, x, height * 1.18, z, .92, 1.55, .92);
      }
      for (let i = 0; i < 100; i++) {
        const x = ((i * 73) % 190) / 10 - 9.5;
        const z = ((i * 47 + i * i * 3) % 190) / 10 - 9.5;
        if (Math.abs(x) < 3 || Math.hypot(x, z) > 10) continue;
        part(scene, cylinder, 0x568b50, x, .1, z, .025, .2, .025);
        part(scene, sphere, i % 2 ? 0xffe8a4 : 0xffc7d7, x, .22, z, .1, .08, .1);
      }

      const obstacles = [
        { x: -3.5, z: 0, radius: 1.45 },
        { x: 4.5, z: -3.5, radius: 1.45 },
        { x: -5.5, z: 4.2, radius: 1.35 }
      ];
      for (const obstacle of obstacles) {
        part(scene, cylinder, 0x80563c, obstacle.x, .55, obstacle.z, .32, 1.1, .32);
        part(scene, cone, 0x45634b, obstacle.x, 1.3, obstacle.z, 1.45, 1.9, 1.45);
        part(scene, cone, 0x5c7655, obstacle.x, 1.72, obstacle.z, .85, 1.4, .85);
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

      const frostlet = monModel = mon3d.create({ name: "Frostlet" });
      frostlet.name = "prototype-frostlet";
      frostlet.position.set(1.2, 0, .4);
      frostlet.scale.setScalar(1.08);
      scene.add(frostlet);

      const target = new THREE.Vector3();
      const desiredCamera = new THREE.Vector3();
      let phase = 0;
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
        trainer.pose(phase, length > 0, facing);
        if (length) player.rotation.y = Math.atan2(dx, dz);
        frostlet.position.y = Math.sin(phase * .8) * .018;
        frostlet.rotation.z = length ? Math.sin(phase * .5) * .018 : 0;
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
        const distance = Math.hypot(player.position.x - frostlet.position.x, player.position.z - frostlet.position.z);
        if (distance > 1.6) {
          const amount = Math.min(1, elapsed * 2.5);
          frostlet.rotation.y = Math.atan2(player.position.x - frostlet.position.x, player.position.z - frostlet.position.z);
          frostlet.position.x += (player.position.x - frostlet.position.x) * amount;
          frostlet.position.z += (player.position.z - frostlet.position.z) * amount;
        }
        target.set(player.position.x, 1.3, player.position.z);
        desiredCamera.set(player.position.x + 4.5, 6, player.position.z + 10);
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
          if (monModel) mon3d.release(monModel);
          resources.forEach((resource) => resource.dispose());
          renderer.dispose();
          renderer.domElement.remove();
        }
      };
    } catch (error) {
      if (monModel) mon3d.release(monModel);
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
