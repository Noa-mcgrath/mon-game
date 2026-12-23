const fernlight3d = (() => {
  const palettes = {
    forest: { ground: 0x658474, path: 0xb9aa86, water: 0x346775, trees: 0x4c654d, rock: 0x70786f, sky: 0x99b2b6 },
    water: { ground: 0x617b66, path: 0xb3a47e, water: 0x347384, trees: 0x455f4b, rock: 0x70827e, sky: 0x91b3c0 },
    frost: { ground: 0xa2b4ad, path: 0xc3c7b9, water: 0x5b8f9b, trees: 0x436a68, rock: 0x7d9196, sky: 0xaac0ca },
    cliffs: { ground: 0xa98c5d, path: 0xcab081, water: 0x4c7b82, trees: 0x777e58, rock: 0x86745b, sky: 0xd0b698 },
    bellvine: { ground: 0x6f9162, path: 0xb2a183, water: 0x3f7680, trees: 0x4e704b, rock: 0x747b6a, sky: 0xaabdc0 },
    storm: { ground: 0x526c58, path: 0x978c77, water: 0x3c6975, trees: 0x425f4b, rock: 0x626e6b, sky: 0x7c9099 },
    mire: { ground: 0x536d5b, path: 0x8e816e, water: 0x476c6a, trees: 0x456754, rock: 0x6a766d, sky: 0x9b979a },
    caldera: { ground: 0x5e514b, path: 0xb08863, water: 0x4b8585, trees: 0x5b6d4a, rock: 0x665a54, sky: 0xc18a6c }
  };
  let renderer = null;
  let sunlight = null;
  const geometries = new Map(), materials = new Map(), labels = new Map(), badgeMaterials = new Map();
  const trainers = new Map();
  let activeWorld = null;
  let visitorModel = null;
  let animationPending = false;

  function available() {
    if (typeof THREE === "undefined") return false;
    if (renderer) return true;
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  }

  function geometry(kind) {
    if (["blade", "branch", "foliage", "roof"].includes(kind)) return environment3d.geometry(kind);
    if (!geometries.has(kind)) {
      geometries.set(kind, kind === "box" ? new THREE.BoxGeometry(1, 1, 1)
        : kind === "cone" ? new THREE.ConeGeometry(.5, 1, 8)
          : kind === "pyramid" ? new THREE.ConeGeometry(.5, 1, 4)
            : kind === "shadow" ? new THREE.CircleGeometry(.5, 24).rotateX(-Math.PI / 2)
              : new THREE.SphereGeometry(.5, 32, 24));
    }
    return geometries.get(kind);
  }

  function material(color, surface = null, opacity = 1) {
    const key = `${color}:${surface}:${opacity}`;
    if (!materials.has(key)) {
      const value = surface === "shadow" || surface === "sunbeam"
        ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .18, depthWrite: false })
        : environment3d.material(color, surface, renderer);
      if (opacity < 1) {
        value.transparent = true;
        value.opacity = opacity;
        value.depthWrite = false;
      }
      materials.set(key, value);
    }
    return materials.get(key);
  }

  function label(text, x, y, z, scene, kind = null) {
    const key = `${kind}:${text}`;
    if (!labels.has(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 96;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = { lab: "#264c61", shop: "#355647", nursery: "#724957", gym: "#51466a" }[kind] || "#183327dc";
      ctx.beginPath();
      ctx.moveTo(22, 8);
      ctx.lineTo(490, 8);
      ctx.quadraticCurveTo(508, 8, 508, 26);
      ctx.lineTo(508, 70);
      ctx.quadraticCurveTo(508, 88, 490, 88);
      ctx.lineTo(22, 88);
      ctx.quadraticCurveTo(4, 88, 4, 70);
      ctx.lineTo(4, 26);
      ctx.quadraticCurveTo(4, 8, 22, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff8da";
      ctx.font = "bold 38px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (kind) {
        const words = text.toUpperCase().split(" ");
        const split = Math.ceil(words.length / 2);
        ctx.font = "bold 28px sans-serif";
        ctx.fillText(words.slice(0, split).join(" "), 256, 30, 470);
        ctx.fillText(words.slice(split).join(" "), 256, 66, 470);
      } else ctx.fillText(text.toUpperCase(), 256, 48, 480);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      labels.set(key, kind
        ? new THREE.MeshBasicMaterial({ map: texture, transparent: true })
        : new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
    }
    if (kind) {
      if (!geometries.has("sign")) geometries.set("sign", new THREE.PlaneGeometry(1, 1));
      const sign = new THREE.Mesh(geometries.get("sign"), labels.get(key));
      sign.name = "building-sign";
      sign.userData.title = text;
      sign.position.set(x, y, z);
      sign.scale.set(1.65, .42, 1);
      scene.add(sign);
      return;
    }
    const sprite = new THREE.Sprite(labels.get(key));
    sprite.position.set(x, y, z);
    sprite.scale.set(2.1, .4, 1);
    sprite.renderOrder = 2;
    scene.add(sprite);
    return sprite;
  }

  function monModel(form, x, z, scene, height) {
    const model = mon3d.create(form);
    if (!model) return null;
    model.name = `world-partner:${form.name}`;
    model.position.set(x, 0, z);
    if (height == null) model.scale.setScalar(.92);
    else mon3d.setDisplayHeight(model, height);
    model.userData.artwork = true;
    scene.add(model);
    return model;
  }

  function cameraFor(world, areas, padding = { x: 80, y: 60 }) {
    const width = 1000 + 2 * padding.x, height = 600 + 2 * padding.y;
    const interior = fernlightWorld.isInterior(world.scene);
    const offset = interior ? 0 : areas.find((area) => area.id === world.place)?.offset || 0;
    const centerX = interior ? 5 : world.x + offset + .5;
    const centerZ = world.scene === "gym" ? 5 : interior ? 3 : world.y + .5;
    const unit = 64;
    const camera = new THREE.OrthographicCamera(-width / unit / 2, width / unit / 2,
      height / unit / 2, -height / unit / 2, .1, 200);
    const targetZ = centerZ - 30 / 51.2;
    camera.position.set(centerX, 24, targetZ + 18);
    camera.lookAt(centerX, 0, targetZ);
    camera.updateMatrixWorld();
    return camera;
  }

  function buildInterior(kind, room, shape, effects, theme = null) {
    const box = (color, x, y, z, sx, sy, sz, surface = null) =>
      shape("box", color, x, y, z, sx, sy, sz, 0, surface);
    if (kind === "gym") {
      room.userData.gymTheme = theme.name;
      box(theme.floor, 5, -.06, 5, 10, .12, 10);
      box(theme.wall, 5, 1.35, .1, 10, 2.7, .2, "wall");
      box(theme.wall, .1, 1.35, 5, .2, 2.7, 10, "wall");
      box(theme.wall, 9.9, .28, 5, .2, .56, 10, "wall");
      box(theme.accent, 5, .012, 5, 7.6, .025, 7.4);
      box(theme.floor, 5, .03, 5, 7.42, .025, 7.22);
      if (!badgeMaterials.has(theme.badgeId)) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 256;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not create the Gym badge emblem canvas.");
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.userData.url = `art/${theme.badgeId}-badge.svg`;
        const image = document.createElement("img");
        image.addEventListener("load", () => {
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          texture.needsUpdate = true;
          if (activeWorld && renderer.domElement.isConnected) renderer.render(activeWorld.scene, activeWorld.camera);
        }, { once: true });
        image.addEventListener("error", (error) =>
          console.error(`Could not load the ${theme.name} Gym badge emblem.`, error), { once: true });
        image.src = texture.userData.url;
        badgeMaterials.set(theme.badgeId, new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
      }
      if (!geometries.has("gym-emblem")) geometries.set("gym-emblem", new THREE.PlaneGeometry(1, 1));
      const emblem = new THREE.Mesh(geometries.get("gym-emblem"), badgeMaterials.get(theme.badgeId));
      emblem.name = "gym-badge-emblem";
      emblem.userData.badgeId = theme.badgeId;
      emblem.rotation.x = -Math.PI / 2;
      emblem.position.set(5, .055, 5);
      emblem.scale.set(2.6, 2.6, 1);
      room.add(emblem);
      for (const x of [2.4, 7.6]) {
        box(theme.accent, x, 1.75, .24, 1.1, 1.5, .12);
        box(theme.feature, x, 1.75, .32, .88, 1.25, .05);
      }
      for (const x of [.5, 9.5]) {
        const channel = theme.motif === "flames" ? 0xf36c2e : theme.motif === "bubbles" ? 0x94d65b
          : theme.motif === "waves" ? 0x338ca1 : theme.motif === "crystals" ? 0xd7f4f4
            : theme.motif === "pillars" ? 0x665446 : theme.feature;
        box(channel, x, .065, 5, .8, .035, 8.8, theme.motif === "waves" ? "water" : null);
      }
      for (const x of [1.1, 8.9]) {
        if (theme.motif === "flames") {
          shape("foliage", 0x4d3834, x, .55, .55, 1.3, 1.1, 1, x);
          for (let i = 0; i < 3; i++)
            shape("cone", i === 1 ? theme.accent : theme.feature, x + (i - 1) * .3,
              1.35, .55, .42, 1.2 + i * .15, .4);
        } else if (theme.motif === "crystals") {
          shape("sphere", 0xe9f8f6, x, .22, .55, 1.4, .45, .9);
          for (let i = 0; i < 3; i++)
            shape("pyramid", i === 1 ? 0xf0ffff : theme.feature, x + (i - 1) * .3,
              .8, .55, .45, 1.4 + (i === 1 ? .5 : 0), .45, Math.PI / 4);
        } else if (theme.motif === "pillars") {
          for (let i = 0; i < 3; i++)
            shape("foliage", i === 1 ? theme.accent : theme.feature, x + (i - 1) * .3,
              .5 + i * .2, .55, .7, 1 + i * .2, .8, i);
        } else if (theme.motif === "bubbles") {
          box(0x474250, x, .45, .55, 1.2, .9, .8);
          box(theme.accent, x, .92, .55, 1.05, .06, .65);
          for (let i = 0; i < 4; i++)
            shape("sphere", i % 2 ? theme.feature : theme.accent, x + (i - 1.5) * .22,
              1.2 + i * .22, .55, .3, .3, .3);
        } else if (theme.motif === "waves") {
          box(0x32798c, x, .15, .55, 1.3, .3, .9, "water");
          for (let i = 0; i < 3; i++)
            shape("sphere", i === 2 ? theme.accent : theme.feature, x + (i - 1) * .3,
              .45 + i * .24, .55, .6, .5, .7);
        } else if (theme.motif === "leaves") {
          box(0x65533b, x, .3, .55, 1.3, .6, .9);
          for (let i = 0; i < 3; i++) {
            shape("foliage", theme.feature, x + (i - 1) * .3, .95, .55, .75, .9, .7, i);
            shape("sphere", theme.accent, x + (i - 1) * .3, 1.4, .55, .32, .32, .32);
          }
        } else if (theme.motif === "bolts") {
          box(0x738aab, x, .6, .55, .7, 1.2, .7);
          for (let i = 0; i < 3; i++)
            shape("box", theme.accent, x + (i - 1) * .2, 1.6 + i * .15, .55,
              .15, 1, .15, 0, null, 1, i === 1 ? -.45 : .45);
        } else if (theme.motif === "bells") {
          box(0x7a664e, x, 1.05, .55, .15, 2.1, .15);
          shape("cone", theme.accent, x, 1.35, .55, .85, 1, .85);
          shape("sphere", theme.feature, x, .85, .55, .2, .2, .2);
        }
      }
      for (const x of [.5, 9.5]) for (const z of [1.2, 3, 4.7, 6.4, 8.1]) {
        box(theme.accent, x, .12, z, .65, .24, .65);
        if (theme.motif === "leaves") {
          box(0x65533b, x, .33, z, .65, .25, .65);
          for (let i = 0; i < 3; i++) {
            const dx = (i - 1) * .17;
            box(0x467748, x + dx, .68, z, .045, .55, .045);
            shape("foliage", theme.feature, x + dx, .72, z, .35, .28, .3, i);
            shape("sphere", i === 1 ? 0xf3d36a : 0xf4e7c1, x + dx, 1 + (i % 2) * .15, z, .22, .22, .22);
          }
        } else if (theme.motif === "waves") {
          box(0x32798c, x, .31, z, .65, .17, .65, "water");
          for (let i = 0; i < 3; i++)
            shape("sphere", i === 2 ? 0xd7f7f3 : theme.feature, x + (i - 1) * .15,
              .48 + i * .16, z, .34 - i * .04, .26, .4);
        } else if (theme.motif === "crystals") {
          for (let i = 0; i < 3; i++)
            shape("pyramid", i === 1 ? theme.accent : theme.feature, x + (i - 1) * .18,
              .65 + (i === 1 ? .17 : 0), z, .32, i === 1 ? 1.2 : .8, .32, Math.PI / 4);
        } else if (theme.motif === "pillars") {
          for (let i = 0; i < 3; i++)
            shape("foliage", i === 1 ? theme.accent : theme.feature, x + (i - 1) * .16,
              .43 + (i === 1 ? .18 : 0), z, .42, .65, .48, i);
        } else if (theme.motif === "bells") {
          box(0x7a664e, x, 1.13, z, .07, 1.75, .07);
          shape("cone", theme.accent, x, .85, z, .58, .7, .58);
          shape("sphere", 0xf8e8b3, x, .47, z, .16, .16, .16);
          shape("foliage", theme.feature, x + .22, .42, z, .35, .38, .32);
        } else if (theme.motif === "bolts") {
          box(0x738aab, x, .47, z, .38, .48, .38);
          shape("box", theme.accent, x + .06, .95, z, .13, .8, .13, 0, null, 1, -.45);
          shape("box", theme.accent, x - .08, .68, z, .13, .55, .13, 0, null, 1, .55);
          shape("sphere", 0xfff4b2, x, 1.35, z, .18, .18, .18);
        } else if (theme.motif === "flames") {
          box(0x493333, x, .32, z, .58, .2, .58);
          shape("cone", 0xc6482c, x, .75, z, .6, .9, .6);
          shape("cone", theme.feature, x + .08, .83, z, .4, .95, .4);
          shape("cone", theme.accent, x, .66, z, .24, .5, .24);
        } else if (theme.motif === "bubbles") {
          box(0x474250, x, .4, z, .56, .38, .56);
          box(theme.accent, x, .61, z, .46, .06, .46);
          for (let i = 0; i < 3; i++)
            shape("sphere", i === 1 ? theme.accent : theme.feature, x + (i - 1) * .17,
              .8 + i * .22, z, .2 + i * .04, .2 + i * .04, .2 + i * .04);
        }
      }
      const title = label(`${theme.name} Arena`, 5, 2.35, .4, room);
      title.name = "gym-arena-title";
      const exit = label("EXIT", 4.5, .12, 9.5, room);
      exit.name = "interior-exit";
      exit.scale.set(.85, .25, 1);
      return;
    }
    const home = ["house", "neighbor-house"].includes(kind);
    const accent = home ? 0xb77a70 : kind === "nursery" ? 0xbf8594 : kind === "gym" ? 0x7c7398 : 0x6a9690;
    for (let x = 0; x < 10; x++) for (let z = 0; z < 6; z++)
      box(kind === "lab" ? 0xc3cbbd : 0xb7956e, x + .5, -.06, z + .5, 1, .12, 1, kind === "lab" ? "path" : "wood");
    box(0xe4d8bd, 5, 1.35, .1, 10, 2.7, .2, "wall");
    box(0xc3b99f, .1, 1.35, 3, .2, 2.7, 6, "wall");
    box(0xbdb6a0, 9.9, .28, 3, .2, .56, 6, "wall");
    box(0x73624c, 5, .15, .24, 9.8, .2, .12, "wood");
    box(0x73624c, .24, .15, 3, .12, .2, 5.8, "wood");
    box(0x796c56, 2, .16, 5.88, 4, .32, .2, "wood");
    box(0x796c56, 7.5, .16, 5.88, 5, .32, .2, "wood");
    box(0x9d8a69, 4.5, .01, 5.5, .94, .025, 1);
    box(0xe0cfa6, 4.5, .018, 3.8, 3.6, .025, 1.7);
    box(accent, 4.5, .035, 3.8, 3.35, .018, 1.48);
    for (const x of [2.4, 7.6]) {
      box(0x79634b, x, 1.85, .24, 1.35, 1.25, .12, "wood");
      box(0xa6c9d2, x, 1.85, .32, 1.18, 1.08, .04, "screen");
      box(0xf1e8cd, x, 1.85, .36, .055, 1.12, .025);
      box(0xf1e8cd, x, 1.85, .36, 1.2, .055, .025);
      for (const side of [-1, 1]) box(accent, x + side * .76, 1.8, .4, .24, 1.4, .15);
      box(0xf4dfa0, x + .25, .02, 2.7, .95, .015, 2.3, "sunbeam");
    }
    function plant(x, z) {
      shape("branch", 0xb67e5c, x, .22, z, .4, .44, .4);
      for (let i = 0; i < 5; i++)
        shape("foliage", i % 2 ? 0x69855d : 0x4e7054,
          x + Math.sin(i * 2.4) * .14, .55 + i % 2 * .18, z + Math.cos(i * 2.4) * .12,
          .32, .4, .25, i);
    }
    function shelf(x, z, medical = false) {
      box(0x79624b, x, .95, z, 1.4, 1.9, .4, "wood");
      for (let row = 0; row < 3; row++) {
        box(0xc9ac7e, x, .3 + row * .54, z + .23, 1.36, .06, .48, "wood");
        for (let item = 0; item < 6; item++)
          box(medical ? 0xe6e1d1 : [0x6c9792, 0xc3a369, 0xac7278][item % 3],
            x - .5 + item * .2, .53 + row * .54, z + .25, .12, .33 + item % 2 * .06, .2);
      }
    }
    function bed(x, z) {
      box(0x80674d, x, .23, z, 1.4, .46, 1.65, "wood");
      box(0xe6dcc8, x, .5, z, 1.32, .18, 1.58);
      box(accent, x, .61, z + .22, 1.34, .12, 1.12);
      box(0xf2e9d8, x, .64, z - .57, .95, .18, .38);
      box(0x8c7151, x, .65, z - .85, 1.45, 1.1, .12, "wood");
    }
    function terminal(x, z) {
      box(0x776b56, x, .4, z, 1.25, .8, .7, "wood");
      box(0x344c50, x, 1.05, z - .13, .68, .47, .12);
      const screen = new THREE.Mesh(geometry("box"), material(0x99dbca, "screen"));
      screen.name = "interior-terminal-screen";
      screen.position.set(x, 1.05, z - .05);
      screen.scale.set(.57, .35, .025);
      room.add(screen);
      effects.push(screen);
      box(0x587377, x, .83, z + .15, .6, .035, .2);
    }
    plant(1.3, 1.3);
    plant(9.4, 4.5);
    if (home) {
      bed(2.1, 1.7);
      shelf(8.5, 1.3);
      if (kind === "house") terminal(5.5, 1.7);
      else {
        box(0x917456, 5.5, .43, 1.6, 1.5, .86, .8, "wood");
        plant(5.5, 1.6);
      }
    } else {
      box(0x8b755a, 5.5, .42, 1.55, 2.7, .84, .75, "wood");
      box(accent, 5.5, .88, 1.55, 2.78, .09, .82);
      if (kind === "nursery") {
        bed(2.1, 1.7);
        bed(8.9, 1.9);
        terminal(7.5, 1.2);
        box(0xf4ead8, 5.5, 1.9, .29, .75, .75, .06);
        box(0xae697d, 5.5, 1.9, .34, .14, .54, .03);
        box(0xae697d, 5.5, 1.9, .34, .54, .14, .03);
      } else {
        shelf(2.1, 1.2, kind === "lab");
        shelf(8.5, 1.2, kind === "lab");
        if (kind === "lab") terminal(7.5, 2.2);
        if (kind === "gym") {
          box(0x8a827e, 1.5, .45, 2.5, .7, .9, .7);
          shape("pyramid", 0xd5b66c, 1.5, 1.16, 2.5, .42, .65, .42, Math.PI / 4);
        }
      }
    }
    const exit = label("EXIT", 4.5, .12, 5.5, room);
    exit.name = "interior-exit";
    exit.scale.set(.85, .25, 1);
  }

  function draw(world, place, areas, padding = { x: 80, y: 60 }, actors = {}) {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true });
      trainer3d.configureRenderer(renderer);
    }
    const previous = activeWorld;
    const reusePartner = previous?.worldScene === world.scene && previous?.worldPlace === world.place &&
      previous?.partnerName === actors.partner?.name && previous?.partner;
    if (activeWorld) {
      activeWorld.meshes.forEach((mesh) => mesh.dispose());
      activeWorld.atmosphere?.dispose();
      if (!reusePartner) mon3d.release(activeWorld.partner);
    }
    const width = 1000 + 2 * padding.x, height = 600 + 2 * padding.y;
    renderer.setSize(width, height, false);
    const palette = palettes[place?.art] || palettes.forest;
    const interior = fernlightWorld.isInterior(world.scene);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(interior ? 0x273b3b : palette.sky);
    if (!interior) scene.fog = new THREE.Fog(palette.sky, 35, 74);
    const atmosphere = interior ? null : environment3d.atmosphere(scene, { art: place?.art, sky: palette.sky, span: 24 });
    scene.add(new THREE.HemisphereLight(0xe4f2ee, 0x414a43, 1.2));
    const sun = sunlight || (sunlight = new THREE.DirectionalLight(0xffe6cf, 1.65));
    sun.intensity = interior ? 1.25 : place?.art === "storm" ? .9 : 1.65;
    sun.position.set(-8, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -18;
    sun.shadow.camera.near = .5;
    sun.shadow.camera.far = 55;
    sun.shadow.bias = -.00025;
    sun.shadow.normalBias = .025;
    scene.add(sun, sun.target);

    const offset = interior ? 0 : areas.find((area) => area.id === world.place)?.offset || 0;
    const centerX = world.x + offset + .5, centerZ = world.y + .5;
    const camera = cameraFor(world, areas, padding);
    let partner = null;
    if (actors.partner) {
      const partnerX = offset + (actors.partnerPosition?.x ?? world.x) + .5;
      const partnerZ = (actors.partnerPosition?.y ?? world.y) + .5;
      if (reusePartner) {
        partner = reusePartner;
        scene.add(partner);
      } else {
        partner = monModel(actors.partner, partnerX, partnerZ, scene, actors.partnerHeight);
      }
    }
    const usedTrainers = new Set(), patrollingTrainers = [];
    function addTrainer(id, avatar, role, x, z, facing = "down", appearance = null) {
      const signature = JSON.stringify([avatar, role, appearance]);
      const reused = trainers.get(id)?.signature === signature;
      if (trainers.get(id)?.signature !== signature) {
        trainers.get(id)?.model.dispose();
        trainers.set(id, { signature, model: trainer3d.create(avatar, role, appearance) });
      }
      const model = trainers.get(id).model;
      model.group.name = id;
      model.group.scale.setScalar(fernlightWorld.avatarScaleFor(world.scene));
      if (role !== "gym-trainer" || !reused) model.group.position.set(x, 0, z);
      model.pose(0, false, facing);
      scene.add(model.group);
      usedTrainers.add(id);
      if (role === "gym-trainer") patrollingTrainers.push({ model, x, z });
      return model;
    }
    const player = actors.avatar
      ? addTrainer("world-player", actors.avatar, "player", centerX, centerZ, actors.facing)
      : null;
    for (const person of actors.people || []) {
      addTrainer(`world-npc:${person.name}${person.role === "gym-trainer" ? "" : `:${person.x}:${person.y}`}`, person.avatar || actors.avatar,
        person.role || "trainer", offset + person.x + .5, person.y + .5, "down", person.appearance);
    }
    for (const [id, entry] of trainers) {
      if (!usedTrainers.has(id)) {
        entry.model.dispose();
        trainers.delete(id);
      }
    }

    const batches = new Map(), buildings = [], effects = [];
    let shapeParent = scene;
    function shape(kind, color, x, y, z, sx, sy, sz, rotation = 0, surface = null, tint = 1, tilt = 0) {
      const key = `${kind}:${color}:${surface}:${shapeParent.uuid}`;
      if (!batches.has(key)) batches.set(key, { kind, color, surface, parent: shapeParent, matrices: [], tints: [] });
      const matrix = new THREE.Matrix4();
      const orientation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation);
      if (tilt) orientation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt));
      matrix.compose(new THREE.Vector3(x, y, z), orientation,
        new THREE.Vector3(sx, sy, sz));
      batches.get(key).matrices.push(matrix);
      batches.get(key).tints.push(tint);
    }
    const box = (color, x, y, z, sx, sy, sz) => shape("box", color, x, y, z, sx, sy, sz);
    const shadow = (x, z, sx, sz) => shape("shadow", 0x183a2b, x + .1, .014, z + .12,
      sx, 1, sz, 0, "shadow");
    const tree = (x, z, colors, seed, snow = false) => {
      shadow(x, z, 1.3, .9);
      environment3d.tree(shape, x, z, colors.trees, seed, 1, snow, colors === palettes.bellvine);
    };
    const rock = (x, z, color, scale = 1) => {
      shadow(x, z, .85 * scale, .6 * scale);
      shape("foliage", color, x, .22 * scale, z, .75 * scale, .5 * scale, .68 * scale);
    };
    const building = (x, z, kind, name) => {
      const tall = kind === "gym";
      const group = new THREE.Group();
      group.name = `building:${kind}:${x}:${z}`;
      group.userData.title = name;
      scene.add(group);
      shapeParent = group;
      const wall = kind === "lab" ? 0xe6d9bb : kind === "shop" ? 0xd3e0c8
        : kind === "nursery" ? 0xf3f4ed : kind === "gym" ? 0xc5cbd1 : 0xe7d2a9;
      const roof = kind === "lab" ? 0x53879b : kind === "gym" ? 0x755873
        : kind === "nursery" ? 0x9c6373 : kind === "shop" ? 0x518e79
          : Math.floor(x) % 2 ? 0xa85c49 : 0x6f8d7c;
      const height = tall ? 2.65 : 2.25, size = tall ? 2.15 : 1.8;
      const depth = 1.25, roofHeight = tall ? 1 : .85;
      shadow(x, z - .5, size * 1.3, 1.6);
      box(0x777e70, x, .09, z - depth / 2, size + .08, .18, depth);
      shape("box", wall, x, height / 2, z - depth / 2, size, height, depth, 0, "wall");
      if (kind === "gym") {
        shape("sphere", roof, x, height + .05, z - depth / 2, size + .22, 1.05, depth + .22);
        box(0x9caab5, x, height + .04, z - depth / 2, size + .18, .16, depth + .16);
      } else if (kind === "shop" || kind === "nursery") {
        box(roof, x, height + .05, z - depth / 2, size + .16, .18, depth + .18);
        box(kind === "nursery" ? 0xcbdfe0 : 0xe6d7b2, x, height + .2, z - depth / 2,
          size + .03, .12, depth + .03);
      } else {
        shape("roof", roof, x, height + roofHeight / 2 - .04, z - depth / 2,
          size + .14, roofHeight, depth + .2, 0, "roof");
        box(0x5d5148, x, height + roofHeight - .02, z - depth / 2, .075, .065, depth + .24);
      }
      for (const dx of [-size / 2, size / 2]) {
        box(0x75634e, x + dx, height / 2, z, .065, height, .075);
        box(0x68594d, x + dx, height - .04, z - depth / 2, .065, .08, depth + .2);
      }
      for (const dz of [-depth - .1, .1])
        box(0x68594d, x, height - .04, z + dz, size + .14, .085, .065);
      box(0x9a9384, x, .055, z + .14, .7, .11, .26);
      box(0xb9b09b, x, .025, z + .29, .8, .05, .16);
      box(0xf5dfb6, x, height - .04, z + .005, size + .04, .1, .06);
      box(0xf3ead1, x, .74, z + .025, .67, 1.48, .07);
      box(0x704b36, x, .7, z + .07, .55, 1.4, .04);
      box(0xe4c580, x + .18, .65, z + .1, .045, .045, .025);
      if (kind === "shop") {
        box(0xf0d89d, x, 1.65, z + .09, 1.65, .14, .3);
        for (let i = 0; i < 7; i++)
          box(0x658578, x - .72 + i * .24, 1.66, z + .1, .12, .15, .31);
        box(0x77acaf, x - .59, 1.06, z + .085, .38, .82, .04);
        box(0x77acaf, x + .59, 1.06, z + .085, .38, .82, .04);
      } else if (kind === "nursery") {
        box(0xf7f8f2, x, height + .35, z + .14, .48, .48, .06);
        box(0xc8515c, x, height + .35, z + .18, .1, .34, .03);
        box(0xc8515c, x, height + .35, z + .18, .34, .1, .03);
        box(0x98cbd2, x, .7, z + .095, .48, 1.25, .02);
      } else if (kind === "lab") {
        for (const dx of [-.42, .42]) {
          box(0xf7efd9, x + dx, .78, z + .12, .11, 1.56, .13);
          box(0xd0bfa1, x + dx, 1.58, z + .12, .2, .1, .17);
        }
        shape("sphere", 0xf6f0dc, x, height + .22, z + .17, .34, .34, .08);
        box(0x496c7b, x, height + .22, z + .22, .025, .24, .025);
        box(0x496c7b, x + .045, height + .22, z + .22, .11, .025, .025);
      } else if (kind === "gym") {
        shape("pyramid", 0xd6b76c, x, height + .25, z + .2, .38, .48, .12, Math.PI / 4);
        for (const dx of [-.9, -.68, .68, .9])
          box(0xe2e4df, x + dx, 1.14, z + .08, .09, 2.05, .11);
        box(0x4d6176, x, 1.7, z + .11, 1.4, .18, .18);
      }
      for (const dx of [-.61, .61]) {
        box(0xf3ead1, x + dx, 1.15, z + .01, .36, .58, .05);
        box(0x8dbdc7, x + dx, 1.15, z + .04, .29, .5, .03);
        box(0xf3ead1, x + dx, 1.15, z + .06, .025, .5, .02);
        box(0xf3ead1, x + dx, 1.15, z + .06, .3, .025, .02);
        box(0xa08c6b, x + dx, .84, z + .06, .42, .05, .13);
        for (const side of [-1, 1])
          box(0x657869, x + dx + side * .2, 1.15, z + .04, .055, .56, .04);
      }
      if (kind === "home") {
        shape("box", 0x8c6b5b, x - .45, height + .6, z - .8, .2, .6, .2, 0, "wall");
        box(0x655f57, x - .45, height + .92, z - .8, .25, .055, .25);
      }
      if (kind !== "home") label(name, x, 1.95, z + .12, group, kind);
      buildings.push({ group, x, z, height: height + roofHeight, width: size });
      shapeParent = scene;
    };
    const mailbox = (entry, areaOffset) => {
      const group = new THREE.Group();
      group.name = `mailbox:${entry.x}:${entry.y}`;
      group.userData.owner = entry.owner;
      scene.add(group);
      shapeParent = group;
      const x = areaOffset + entry.mailbox.x + .1, z = entry.mailbox.y + .9;
      box(0xa52b35, x + .21, .91, z - .15, .035, .42, .035);
      box(0xe5444b, x + .27, 1.08, z - .15, .16, .09, .04);
      box(0xffb779, x + .27, 1.08, z - .125, .1, .018, .012);
      box(0x80674c, x, .32, z, .07, .64, .07);
      box(0x507c7e, x, .7, z, .35, .23, .28);
      shape("sphere", 0x658b8c, x, .81, z, .35, .19, .28);
      box(0x18373b, x, .73, z + .145, .24, .025, .015);
      box(0xe8d8ae, x, .66, z + .15, .13, .065, .015);
      shapeParent = scene;
    };
    const bridge = (x, z) => {
      box(0x9c7049, x + .5, .08, z + 1, .95, .15, 2);
      for (let i = 0; i < 10; i++) {
        box(i % 2 ? 0xbe9667 : 0xae8054, x + .5, .16, z + .1 + i * .2, .91, .025, .18);
      }
      for (const dx of [-.42, .42]) for (const dz of [-.8, .8])
        box(0x644733, x + .5 + dx, .27, z + 1 + dz, .1, .5, .1);
      for (const dx of [-.42, .42])
        box(0x806044, x + .5 + dx, .43, z + 1, .08, .08, 1.7);
    };

    if (interior) {
      const room = new THREE.Group();
      room.name = `interior:${world.scene}`;
      scene.add(room);
      shapeParent = room;
      buildInterior(world.scene, room, shape, effects,
        world.scene === "gym" ? fernlightWorld.gymTheme(world, areas) : null);
      shapeParent = scene;
    } else box(palette.ground, centerX, -.3, centerZ, 90, .15, 90);
    const home = { id: null, name: "Fernlight Town", kind: "town", art: "forest", offset: 0, landmarks: [] };
    for (const area of interior ? [] : [home, ...areas].filter((entry) => Math.abs(entry.offset - offset) <= 20)) {
      const colors = palettes[area.art] || palettes.forest;
      const localScene = area.id ? "region" : "town";
      const areaBuildings = fernlightWorld.buildingsAt(localScene, area);
      for (let x = 0; x < 20; x++) for (let z = 0; z < 12; z++) {
        const px = area.offset + x + .5, pz = z + .5;
        const tile = fernlightWorld.outdoorTile(localScene, area, x, z);
        const color = colors[tile === "path" ? "path" : tile === "water" ? "water" : "ground"];
        const tint = .97 + ((x * 19 + z * 13 + x * z * 7) % 7) * .005;
        const surface = tile === "path" ? area.kind === "town" ? "path" : "dirt" : tile;
        shape("box", color, px, -.05, pz, 1.005, .1, 1.005, 0, surface, tint);
        if (tile === "water" && (x + z) % 2 === 0) {
          box(0x9bd5d3, px - .18, .012, pz + .12, .28, .015, .025);
          box(0x9bd5d3, px + .15, .012, pz - .17, .18, .015, .025);
        }
        if (tile === "water") {
          for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nx = x + dx, nz = z + dz;
            if (nx < 0 || nx >= 20 || nz < 0 || nz >= 12 ||
                fernlightWorld.outdoorTile(localScene, area, nx, nz) !== "ground") continue;
            box(0x66b9b5, px + dx * .46, .009, pz + dz * .46,
              dx ? .08 : 1, .012, dz ? .08 : 1);
          }
        }
        if (tile === "ground" && ["forest", "bellvine", "water", "storm", "mire"].includes(area.art) &&
            !fernlightWorld.isBlocked(localScene, x, z, area.kind === "town", area)) {
          for (let i = 0; i < 7; i++)
            shape("blade", colors.trees, px + Math.sin(i * 2.4) * .24, .08,
              pz + Math.cos(i * 2.4) * .24, .06, .15 + i % 3 * .035, .06, i * 2.4, "grass");
        }
        if (tile === "path") {
          for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            if (fernlightWorld.outdoorTile(localScene, area, x + dx, z + dz) !== "ground") continue;
            shape("box", 0xa59c85, px + dx * .46, .009, pz + dz * .46,
              dx ? .07 : .96, .025, dz ? .07 : .96, 0, "dirt");
          }
          if ((x * 7 + z * 3) % 4 === 0)
            shape("foliage", 0xb8b09a, px + .25, .025, pz - .27, .12, .05, .09, x + z);
        }
        if (tile === "ground" && ["forest", "bellvine"].includes(area.art) && (x * 7 + z * 3) % 9 === 0 &&
            !fernlightWorld.isBlocked(localScene, x, z, area.kind === "town", area)) {
          const flower = (x + z) % 2 ? 0xf2b8cc : 0xf3db85;
          box(0x557c3f, px, .1, pz, .025, .2, .025);
          shape("sphere", flower, px, .23, pz, .13, .1, .13);
        }
        const town = area.kind === "town";
        const occupied = town && areaBuildings.some((entry) => entry.x === x && entry.y - 1 === z);
        if (fernlightWorld.isBlocked(localScene, x, z, town, area) && !occupied && tile !== "path" &&
            !fernlightWorld.nearOutdoorExit(x, z)) {
          if (tile === "water") {
            if (x > 0 && x < 19 && z > 0 && z < 11) rock(px, pz, colors.rock, .7);
          } else if (["forest", "bellvine", "water", "frost"].includes(area.art)) {
            if ((x + z) % 2 === 0 || z === 0) tree(px, pz, colors, x * 3 + z, area.art === "frost");
          } else if ((x + z) % 2 === 0) {
            rock(px, pz, colors.rock);
            if (area.art === "caldera" && (x * 3 + z) % 4 === 0) {
              box(0xdd6331, px, .025, pz, .8, .03, .14);
              shape("cone", 0xf05a23, px, .55, pz, .36, .9, .36);
              shape("cone", 0xffc448, px, .37, pz, .19, .58, .19);
            }
          }
        }
      }
      if (area.art === "water" && area.kind !== "town") {
        bridge(area.offset + 3, 4);
        bridge(area.offset + 10, 4);
        const x = area.offset + .4;
        box(colors.rock, x, .8, 5.5, .7, 1.6, 1.4);
        shape("sphere", colors.rock, x + .2, .75, 4.85, .75, 1.5, .65);
        shape("sphere", colors.rock, x + .2, .85, 6.15, .75, 1.7, .65);
        box(0x91d9e3, x + .38, .77, 5.5, .08, 1.48, .8);
        for (const z of [5.23, 5.5, 5.76])
          box(0xe5faff, x + .43, .75, z, .03, 1.38, .07);
        shape("sphere", 0xe2fbf4, x + .55, .07, 5.5, .65, .12, 1.05);
      }
      for (const entry of areaBuildings) {
        building(area.offset + entry.x + .5, entry.y + .5, entry.kind, entry.title);
        if (entry.mailbox) mailbox(entry, area.offset);
      }
      if (area.id) {
        const grass = fernlightWorld.grassColors(area.art);
        for (const patch of area.grassPatches || []) {
          const x = area.offset + patch.x + .5, z = patch.y + .5;
          box(grass.ground, x, .035, z, .98, .04, .98);
          for (let i = 0; i < 36; i++) {
            const height = .34 + (patch.x + patch.y + i) % 5 * .035;
            const px = x + (i % 6 - 2.5) * .15 + Math.sin(i * 7) * .035;
            const pz = z + (Math.floor(i / 6) - 2.5) * .15 + Math.cos(i * 5) * .035;
            shape("blade", i % 4 === 0 ? grass.tips : grass.blades, px,
              height / 2 + .05, pz, .105, height, .105, i * 2.4, "grass");
          }
        }
        for (const landmark of area.landmarks || []) {
          const x = area.offset + landmark.x + .5, z = landmark.y + .5;
          if (landmark.kind === "gym" && !areaBuildings.some((entry) => entry.kind === "gym"))
            building(x, z, "gym", `${area.name || "Town"} Gym - ${landmark.title}`);
          else if (["story", "villain"].includes(landmark.kind))
            shape("pyramid", 0xa57dcd, x, .65, z, .55, 1.3, .55, Math.PI / 4);
          if (!["wild", "gym"].includes(landmark.kind)) label(landmark.title, x, 2.2, z, scene);
        }
        for (const site of area.evolutionSites || []) {
          const x = area.offset + site.x + .5, z = site.y + .5;
          shape("pyramid", 0xa57dcd, x, .6, z, .5, 1.2, .5, Math.PI / 4);
          label(site.name, x, 1.7, z, scene);
        }
      }
      }
    const meshes = [];
    const tintColor = new THREE.Color();
    for (const { kind, color, surface, parent, matrices, tints } of batches.values()) {
      const mesh = new THREE.InstancedMesh(geometry(kind), material(color, surface), matrices.length);
      matrices.forEach((matrix, index) => {
        mesh.setMatrixAt(index, matrix);
        if (surface !== "shadow")
          mesh.setColorAt(index, tintColor.setRGB(tints[index], tints[index], tints[index]));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = !["ground", "path", "dirt", "water", "shadow", "grass"].includes(surface);
      mesh.receiveShadow = surface !== "shadow";
      mesh.userData.surface = surface;
      mesh.userData.color = color;
      parent.add(mesh);
      meshes.push(mesh);
    }
    activeWorld = { scene, camera, meshes, player, partner, sun, padding, atmosphere, interior, effects, buildings, patrollingTrainers,
      x: centerX, z: centerZ,
      worldScene: world.scene, worldPlace: world.place, partnerName: actors.partner?.name,
      partnerTarget: partner ? { x: offset + (actors.partnerPosition?.x ?? world.x) + .5,
        z: (actors.partnerPosition?.y ?? world.y) + .5 } : null,
      time: previous?.time, walkPhase: previous?.walkPhase || 0,
      walking: Boolean(actors.walking), facing: actors.facing };
    updateActors(world, areas, actors);
    if (!animationPending && window.requestAnimationFrame) {
      animationPending = true;
      window.requestAnimationFrame(animateWorld);
    }
    return renderer.domElement;
  }

  function animateWorld(time) {
    animationPending = false;
    if (!activeWorld || !renderer.domElement.isConnected ||
        !renderer.domElement.getClientRects().length) return;
    const current = activeWorld;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const elapsed = current.time === undefined ? 0 : Math.max(0, Math.min(.05, time / 1000 - current.time));
    current.time = time / 1000;
    if (current.walking && !reducedMotion) current.walkPhase += elapsed * (current.sprinting ? 16 : 10);
    current.player?.pose(current.walkPhase, !reducedMotion && current.walking, current.facing);
    for (const { model, x, z } of current.patrollingTrainers) {
      const dx = x - model.group.position.x, dz = z - model.group.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > .005) {
        const step = reducedMotion ? distance : Math.min(distance, elapsed * 6);
        model.group.position.x += dx / distance * step;
        model.group.position.z += dz / distance * step;
        model.pose(current.time * 10, !reducedMotion, Math.abs(dx) > Math.abs(dz)
          ? (dx > 0 ? "right" : "left") : (dz > 0 ? "down" : "up"));
      } else {
        model.pose(0, false);
      }
    }
    current.atmosphere?.update(current.time, current.x, current.z, reducedMotion);
    for (const effect of current.effects)
      effect.material.emissiveIntensity = reducedMotion ? .6 : .6 + Math.sin(current.time * 1.8) * .12;
    if (current.speaking && current.speechStarted === null) current.speechStarted = current.time;
    if (current.speaking && current.time - current.speechStarted >= 1.6) current.speaking = false;
    for (const { model } of trainers.values())
      model.express(current.time, model === current.player && current.speaking);
    if (visitorModel?.model.group.parent === current.scene) visitorModel.model.express(current.time);
    if (current.partner) {
      const { partner, partnerTarget } = current;
      const dx = partnerTarget.x - partner.position.x, dz = partnerTarget.z - partner.position.z;
      const distance = Math.hypot(dx, dz);
      const moving = distance > .005;
      if (moving) {
        const step = Math.min(distance, elapsed * (current.sprinting ? 4.8 : 3));
        partner.position.x += dx / distance * step;
        partner.position.z += dz / distance * step;
        if (partner.userData.frostlet) partner.rotation.y = Math.atan2(dx, dz);
      }
      mon3d.pose?.(partner, reducedMotion ? 0 : current.time, !reducedMotion && moving);
    }
    renderer.render(current.scene, current.camera);
    animationPending = true;
    window.requestAnimationFrame(animateWorld);
  }

  function updateActors(world, areas, actors = {}) {
    if (!activeWorld) return;
    const { scene, padding, player, sun } = activeWorld;
    activeWorld.walking = Boolean(actors.walking);
    activeWorld.sprinting = Boolean(actors.sprinting);
    activeWorld.facing = actors.facing;
    const offset = activeWorld.interior ? 0 : areas.find((area) => area.id === world.place)?.offset || 0;
    const x = world.x + offset + .5, z = world.y + .5;
    activeWorld.x = x;
    activeWorld.z = z;
    activeWorld.atmosphere?.update(activeWorld.time || 0, x, z,
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (player) {
      player.group.position.set(x, actors.onWater ? .25 : 0, z);
      player.pose(activeWorld.walkPhase, actors.walking, actors.facing);
    }
    if (activeWorld.partner && actors.partnerPosition)
      activeWorld.partnerTarget = { x: offset + actors.partnerPosition.x + .5, z: actors.partnerPosition.y + .5 };
    sun.position.set(x - 8, 18, z + 12);
    sun.target.position.set(x, 0, z);
    for (const building of activeWorld.buildings) {
      const faded = Math.abs(x - building.x) < building.width / 2 + .2 &&
        z < building.z && z > building.z - building.height * .75 - .5;
      building.group.traverse((mesh) => {
        if (!mesh.isInstancedMesh || mesh.userData.surface === "shadow") return;
        mesh.material = material(mesh.userData.color, mesh.userData.surface, faded ? .3 : 1);
        mesh.castShadow = !faded;
      });
    }
    activeWorld.camera = cameraFor(world, areas, padding);
    renderer.render(scene, activeWorld.camera);
  }

  function setVisitor(visitor, world, areas) {
    if (!activeWorld) return;
    if (!visitor) {
      visitorModel?.model.group.removeFromParent();
    } else {
      const signature = JSON.stringify(visitor.avatar);
      if (visitorModel?.signature !== signature) {
        visitorModel?.model.group.removeFromParent();
        visitorModel?.model.dispose();
        visitorModel = { signature, model: trainer3d.create(visitor.avatar) };
      }
      const offset = activeWorld.interior ? 0 : areas.find((area) => area.id === world.place)?.offset || 0;
      const model = visitorModel.model;
      model.group.name = "world-friend";
      model.group.scale.setScalar(fernlightWorld.avatarScaleFor(world.scene));
      model.group.position.set(offset + visitor.x + .5, 0, visitor.y + .5);
      activeWorld.scene.add(model.group);
    }
    renderer.render(activeWorld.scene, activeWorld.camera);
  }

  function greet() {
    if (!activeWorld?.player) return;
    activeWorld.speaking = true;
    activeWorld.speechStarted = null;
  }

  return { available, draw, cameraFor, updateActors, setVisitor, greet };
})();
