(() => {
  const dialog = document.getElementById("prototype-dialog");
  const view = document.getElementById("prototype-view");
  const message = document.getElementById("prototype-message");
  const openButton = document.getElementById("home-prototype");
  const closeButton = document.getElementById("prototype-close");
  const keys = new Set();
  const pointers = new Map();
  const directions = {
    arrowup: "up", w: "up", arrowdown: "down", s: "down",
    arrowleft: "left", a: "left", arrowright: "right", d: "right"
  };
  let demo = null;
  let frame = null;
  let previousTime = null;

  function makeDemo() {
    if (typeof THREE === "undefined") throw new Error("Three.js is not available.");
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    const resources = new Set();
    try {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xb9dfe9);
      scene.fog = new THREE.Fog(0xb9dfe9, 30, 55);
      scene.add(new THREE.HemisphereLight(0xe4f6ff, 0x527448, 1.65));
      const sun = new THREE.DirectionalLight(0xffefd0, 2);
      sun.position.set(-5, 12, 8);
      scene.add(sun);
      const camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
      const sphere = new THREE.SphereGeometry(1, 32, 24);
      const cone = new THREE.ConeGeometry(1, 1, 24);
      const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24);
      const circle = new THREE.CircleGeometry(1, 48);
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
        parent.add(mesh);
        return mesh;
      }
      function flat(parent, color, x, y, z, sx, sz) {
        const mesh = part(parent, circle, color, x, y, z, sx, sz, 1);
        mesh.rotation.x = -Math.PI / 2;
        return mesh;
      }
      function limb(parent, x, y, z, color, sx, sy, sz) {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, z);
        parent.add(pivot);
        part(pivot, sphere, color, 0, -sy * .55, 0, sx, sy, sz);
        return pivot;
      }

      flat(scene, 0x80b978, 0, -.04, 0, 35, 35);
      for (let z = -14; z <= 14; z += .5) {
        flat(scene, 0xdacb9e, Math.sin(z * .2) * .5, -.025, z, 2.7, 1.5);
      }
      for (let i = 0; i < 36; i++) {
        const angle = i * Math.PI * 2 / 36;
        if (angle > .45 && angle < 1.75) continue;
        const radius = 11 + (i % 3) * .9;
        const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
        const height = 3.2 + (i % 4) * .3;
        part(scene, cylinder, 0x80563c, x, height * .32, z, .24, height * .64, .24);
        part(scene, sphere, i % 2 ? 0x4c9858 : 0x43894f, x, height, z, 1.65, 1.55, 1.65);
        part(scene, sphere, 0x6ab26a, x - .7, height - .35, z + .3, 1.05, 1.1, 1.1);
        part(scene, sphere, 0x75ba6d, x + .55, height + .35, z - .3, .9, .8, .9);
      }
      for (let i = 0; i < 100; i++) {
        const x = ((i * 73) % 190) / 10 - 9.5;
        const z = ((i * 47 + i * i * 3) % 190) / 10 - 9.5;
        if (Math.abs(x) < 3 || Math.hypot(x, z) > 10) continue;
        part(scene, cylinder, 0x568b50, x, .1, z, .025, .2, .025);
        part(scene, sphere, i % 2 ? 0xffe8a4 : 0xffc7d7, x, .22, z, .1, .08, .1);
      }

      const player = new THREE.Group();
      player.name = "prototype-trainer";
      scene.add(player);
      flat(player, 0x527b50, 0, .005, 0, .55, .35);
      const leftLeg = limb(player, -.2, .8, 0, 0x405e75, .16, .35, .18);
      const rightLeg = limb(player, .2, .8, 0, 0x405e75, .16, .35, .18);
      part(leftLeg, sphere, 0x58463e, 0, -.62, .08, .18, .12, .25);
      part(rightLeg, sphere, 0x58463e, 0, -.62, .08, .18, .12, .25);
      part(player, sphere, 0x79aebe, 0, 1.05, 0, .43, .52, .26);
      part(player, sphere, 0xe9d2a3, 0, 1.15, .235, .09, .3, .03);
      const leftArm = limb(player, -.43, 1.35, 0, 0x79aebe, .13, .32, .14);
      const rightArm = limb(player, .43, 1.35, 0, 0x79aebe, .13, .32, .14);
      part(leftArm, sphere, 0xe1b18d, 0, -.57, 0, .12, .12, .12);
      part(rightArm, sphere, 0xe1b18d, 0, -.57, 0, .12, .12, .12);
      part(player, sphere, 0xe1b18d, 0, 1.85, 0, .48, .53, .4);
      part(player, sphere, 0x593d32, 0, 2.14, -.06, .5, .29, .41);
      for (const x of [-.29, -.1, .1, .29]) {
        const fringe = part(player, sphere, 0x593d32, x, 2.12 - Math.abs(x) * .16, .3, .14, .2, .13);
        fringe.rotation.z = x * -.6;
      }
      for (const x of [-.19, .19]) {
        part(player, sphere, 0xfffaf0, x, 1.86, .365, .12, .16, .035);
        part(player, sphere, 0x377b8a, x, 1.86, .397, .068, .11, .025);
        part(player, sphere, 0x1b3544, x, 1.86, .417, .032, .065, .012);
        part(player, sphere, 0xffffff, x - .023, 1.91, .43, .022, .027, .01);
      }
      part(player, sphere, 0x9b665b, 0, 1.66, .39, .075, .018, .012);

      const frostlet = new THREE.Group();
      frostlet.name = "prototype-frostlet";
      frostlet.position.set(1.2, 0, .4);
      scene.add(frostlet);
      flat(frostlet, 0x527b50, 0, .007, 0, .65, .42);
      const frostBody = new THREE.Group();
      frostlet.add(frostBody);
      part(frostBody, sphere, 0xa2cde9, 0, .55, -.2, .52, .48, .76);
      part(frostBody, sphere, 0xf0f6f5, 0, .52, .36, .34, .34, .14);
      const tail = part(frostBody, cone, 0xa2cde9, 0, .57, -.94, .31, .9, .31);
      tail.rotation.x = -1.05;
      const feet = [];
      for (const x of [-.36, .36]) for (const z of [-.62, .3]) {
        const foot = limb(frostBody, x, .43, z, 0xa2cde9, .18, .23, .19);
        for (const dx of [-.1, 0, .1]) {
          part(foot, sphere, 0xf3f8f6, dx, -.38, .13, .052, .07, .08);
        }
        feet.push(foot);
      }
      part(frostBody, sphere, 0xa2cde9, 0, 1.09, .47, .55, .47, .45);
      part(frostBody, sphere, 0xc3e2f2, 0, .93, .86, .34, .22, .18);
      for (const x of [-.25, .25]) {
        part(frostBody, sphere, 0xffffff, x, 1.15, .838, .14, .18, .04);
        part(frostBody, sphere, 0x3577af, x, 1.15, .876, .09, .13, .03);
        part(frostBody, sphere, 0x132d58, x, 1.16, .903, .047, .08, .015);
        part(frostBody, sphere, 0xffffff, x - .03, 1.22, .919, .03, .035, .01);
        const ear = part(frostBody, cone, 0x8dbada, x * 1.9, 1.4, .36, .15, .36, .17);
        ear.rotation.z = x > 0 ? -.7 : .7;
      }
      part(frostBody, sphere, 0x43698b, 0, .87, 1.015, .12, .035, .018);
      for (let i = 0; i < 4; i++) {
        part(frostBody, cone, 0x7dc7e8, 0, 1.02 - i * .06, -.24 - i * .25, .17 - i * .02, .38 - i * .04, .18);
      }
      const crest = part(frostBody, cone, 0x93d9f4, 0, 1.72, .46, .14, .48, .12);
      crest.rotation.z = -.12;
      for (const side of [-1, 1]) {
        const crystal = part(frostBody, cone, 0x93d9f4, side * .17, 1.62, .46, .1, .35, .1);
        crystal.rotation.z = side * -.8;
      }

      const target = new THREE.Vector3();
      let phase = 0;
      function move(dx, dz, elapsed) {
        const length = Math.hypot(dx, dz);
        if (length) {
          player.position.x = THREE.MathUtils.clamp(player.position.x + dx / length * 3 * elapsed, -9, 9);
          player.position.z = THREE.MathUtils.clamp(player.position.z + dz / length * 3 * elapsed, -9, 9);
          player.rotation.y = Math.atan2(dx, dz);
          phase += elapsed * 10;
        }
        const swing = length ? Math.sin(phase) : 0;
        leftLeg.rotation.x = swing * .45;
        rightLeg.rotation.x = -swing * .45;
        leftArm.rotation.x = -swing * .35;
        rightArm.rotation.x = swing * .35;
        const distance = Math.hypot(player.position.x - frostlet.position.x, player.position.z - frostlet.position.z);
        if (distance > 1.6) {
          const amount = Math.min(1, elapsed * 2.5);
          frostlet.rotation.y = Math.atan2(player.position.x - frostlet.position.x, player.position.z - frostlet.position.z);
          frostlet.position.x += (player.position.x - frostlet.position.x) * amount;
          frostlet.position.z += (player.position.z - frostlet.position.z) * amount;
        }
        feet.forEach((foot, index) => { foot.rotation.x = distance > 1.6 ? Math.sin(phase + index * Math.PI) * .3 : 0; });
        target.set(player.position.x, 1, player.position.z);
        camera.position.set(player.position.x + 6, 8, player.position.z + 12);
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
          resources.forEach((resource) => resource.dispose());
          renderer.dispose();
          renderer.domElement.remove();
        }
      };
    } catch (error) {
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
      message.textContent = typeof THREE === "undefined"
        ? "The 3D library could not load. Refresh the page and check your connection."
        : "The 3D prototype could not start. Use a WebGL-enabled browser.";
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
