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
  const geometries = new Map(), materials = new Map(), labels = new Map(), textures = new Map();
  const trainers = new Map();
  let activeWorld = null;
  let visitorModel = null;

  function available() {
    if (typeof THREE === "undefined") return false;
    if (renderer) return true;
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  }

  function geometry(kind) {
    if (!geometries.has(kind)) {
      geometries.set(kind, kind === "box" ? new THREE.BoxGeometry(1, 1, 1)
        : kind === "cone" ? new THREE.ConeGeometry(.5, 1, 8)
          : kind === "pyramid" ? new THREE.ConeGeometry(.5, 1, 4)
            : kind === "shadow" ? new THREE.CircleGeometry(.5, 24).rotateX(-Math.PI / 2)
              : new THREE.SphereGeometry(.5, 32, 24));
    }
    return geometries.get(kind);
  }

  function surfaceTexture(kind) {
    if (textures.has(kind)) return textures.get(kind);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f4f4f4";
    ctx.fillRect(0, 0, 128, 128);
    if (kind === "path") {
      ctx.fillStyle = "#dedede";
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const x = col * 32 + (row % 2 ? 16 : 0);
          const y = row * 32;
          ctx.fillRect(x, y, 28, 27);
          if (x + 28 > 128) ctx.fillRect(x - 128, y, 28, 27);
        }
      }
    }
    for (let i = 0; i < 220; i++) {
      const x = (i * 47 + i * i * 7) % 128;
      const y = (i * 71 + i * i * 3) % 128;
      const shade = 224 + (i * 19) % 29;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      if (kind === "ground") {
        ctx.fillRect(x, y, 1 + i % 2, 1 + (i * 3) % 2);
      } else {
        ctx.beginPath();
        ctx.ellipse(x, y, 1 + i % 3, 1 + (i * 3) % 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    textures.set(kind, texture);
    return texture;
  }

  function material(color, surface = null) {
    const key = `${color}:${surface}`;
    if (!materials.has(key)) {
      materials.set(key, surface === "shadow"
        ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .18, depthWrite: false })
        : new THREE.MeshStandardMaterial({ color, roughness: surface === "water" ? .32 : .9,
          metalness: surface === "water" ? .08 : 0,
          map: surface === "ground" || surface === "path" ? surfaceTexture(surface) : null }));
    }
    return materials.get(key);
  }

  function label(text, x, y, z, scene) {
    if (!labels.has(text)) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 96;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#183327dc";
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
      ctx.fillText(text.toUpperCase(), 256, 48, 480);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      labels.set(text, new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
    }
    const sprite = new THREE.Sprite(labels.get(text));
    sprite.position.set(x, y, z);
    sprite.scale.set(2.1, .4, 1);
    sprite.renderOrder = 2;
    scene.add(sprite);
  }

  function monModel(form, x, z, scene) {
    const model = mon3d.create(form);
    if (!model) return null;
    model.name = `world-partner:${form.name}`;
    model.position.set(x, 0, z);
    model.scale.setScalar(.92);
    model.userData.artwork = true;
    scene.add(model);
    return model;
  }

  function cameraFor(world, areas, padding = { x: 80, y: 60 }) {
    const width = 1000 + 2 * padding.x, height = 600 + 2 * padding.y;
    const offset = areas.find((area) => area.id === world.place)?.offset || 0;
    const centerX = world.x + offset + .5, centerZ = world.y + .5;
    const unit = 64;
    const camera = new THREE.OrthographicCamera(-width / unit / 2, width / unit / 2,
      height / unit / 2, -height / unit / 2, .1, 200);
    const targetZ = centerZ - 30 / 51.2;
    camera.position.set(centerX, 24, targetZ + 18);
    camera.lookAt(centerX, 0, targetZ);
    camera.updateMatrixWorld();
    return camera;
  }

  function draw(world, place, areas, padding = { x: 80, y: 60 }, actors = {}) {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true });
      trainer3d.configureRenderer(renderer);
    }
    if (activeWorld) {
      activeWorld.meshes.forEach((mesh) => mesh.dispose());
      mon3d.release(activeWorld.partner);
    }
    const width = 1000 + 2 * padding.x, height = 600 + 2 * padding.y;
    renderer.setSize(width, height, false);
    const palette = palettes[place?.art] || palettes.forest;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(palette.sky);
    scene.fog = new THREE.Fog(palette.sky, 35, 74);
    scene.add(new THREE.HemisphereLight(0xe4f2ee, 0x414a43, 1.2));
    const sun = sunlight || (sunlight = new THREE.DirectionalLight(0xffe6cf, 1.65));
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

    const offset = areas.find((area) => area.id === world.place)?.offset || 0;
    const centerX = world.x + offset + .5, centerZ = world.y + .5;
    const camera = cameraFor(world, areas, padding);
    let partner = null;
    if (actors.partner) {
      const partnerX = offset + (actors.partnerPosition?.x ?? world.x) + .5;
      const partnerZ = (actors.partnerPosition?.y ?? world.y) + .5;
      partner = monModel(actors.partner, partnerX, partnerZ, scene);
    }
    const usedTrainers = new Set();
    function addTrainer(id, avatar, role, x, z, facing = "down") {
      const signature = JSON.stringify([avatar, role]);
      if (trainers.get(id)?.signature !== signature) {
        trainers.get(id)?.model.dispose();
        trainers.set(id, { signature, model: trainer3d.create(avatar, role) });
      }
      const model = trainers.get(id).model;
      model.group.name = id;
      model.group.scale.setScalar(.6);
      model.group.position.set(x, 0, z);
      model.pose(0, false, facing);
      scene.add(model.group);
      usedTrainers.add(id);
      return model;
    }
    const player = actors.avatar
      ? addTrainer("world-player", actors.avatar, "player", centerX, centerZ, actors.facing)
      : null;
    for (const person of actors.people || []) {
      addTrainer(`world-npc:${person.name}:${person.x}:${person.y}`, person.avatar || actors.avatar,
        person.role || "trainer", offset + person.x + .5, person.y + .5);
    }
    for (const [id, entry] of trainers) {
      if (!usedTrainers.has(id)) {
        entry.model.dispose();
        trainers.delete(id);
      }
    }

    const batches = new Map();
    function shape(kind, color, x, y, z, sx, sy, sz, rotation = 0, surface = null, tint = 1, tilt = 0) {
      const key = `${kind}:${color}:${surface}`;
      if (!batches.has(key)) batches.set(key, { kind, color, surface, matrices: [], tints: [] });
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
      const size = .85 + seed % 4 * .08;
      shadow(x, z, 1.2 * size, .8 * size);
      box(0x755339, x, .48 * size, z, .22 * size, .96 * size, .22 * size);
      if (snow) {
        shape("cone", colors.trees, x, .95 * size, z, 1.25 * size, 1.65 * size, 1.1 * size);
        shape("cone", colors.trees, x, 1.48 * size, z, .9 * size, 1.3 * size, .82 * size);
        shape("cone", 0xe7eeeb, x, 1.96 * size, z, .52 * size, .75 * size, .52 * size);
      } else {
        shape("cone", colors.trees, x, 1.05 * size, z, 1.25 * size, 1.8 * size, 1.15 * size);
        shape("cone", colors.trees, x, 1.58 * size, z, .86 * size, 1.3 * size, .85 * size);
        shape("cone", 0x718966, x, 1.98 * size, z, .5 * size, .72 * size, .52 * size);
      }
    };
    const rock = (x, z, color, scale = 1) => {
      shadow(x, z, .85 * scale, .6 * scale);
      shape("sphere", color, x, .22 * scale, z, .75 * scale, .5 * scale, .68 * scale);
    };
    const building = (x, z, kind, name) => {
      const tall = kind === "gym";
      const wall = kind === "lab" ? 0xe6e1bf : kind === "shop" ? 0xc7d7b6 : 0xe7d2a9;
      const roof = kind === "lab" ? 0x53879b : kind === "gym" ? 0x755873
        : kind === "shop" ? 0x518e79 : Math.floor(x) % 2 ? 0xa85c49 : 0x6f8d7c;
      const height = tall ? 1.65 : 1.25, size = tall ? 1.55 : 1.25;
      shadow(x, z - .3, size * 1.7, 1.5);
      box(0x777e70, x, .09, z - .45, size + .1, .18, .95);
      box(wall, x, height / 2, z - .45, size, height, .85);
      shape("pyramid", roof, x, height + .33, z - .45, size * 1.6, .75, 1.3, Math.PI / 4);
      box(0xf5dfb6, x, height - .04, z + .005, size + .04, .1, .06);
      box(0x704b36, x, .36, z + .01, .28, .72, .04);
      box(0xe4c580, x + .08, .35, z + .04, .035, .035, .025);
      if (kind === "shop") {
        box(0xf0d89d, x, .94, z + .09, .62, .14, .2);
        for (const dx of [-.22, 0, .22])
          box(0xd38c5d, x + dx, .95, z + .1, .1, .15, .21);
      }
      for (const dx of [-.4, .4]) {
        box(0xf3ead1, x + dx, .78, z + .01, .3, .36, .05);
        box(0x8dbdc7, x + dx, .78, z + .04, .22, .28, .03);
        box(0xf3ead1, x + dx, .78, z + .06, .025, .28, .02);
      }
      if (!tall) box(0x8c6b5b, x - .32, height + .55, z - .6, .2, .5, .2);
      if (name) label(name, x, height + 1.05, z - .45, scene);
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

    box(palette.ground, centerX, -.3, centerZ, 90, .15, 90);
    const home = { id: null, name: "Fernlight Town", kind: "town", art: "forest", offset: 0, landmarks: [] };
    for (const area of [home, ...areas].filter((entry) => Math.abs(entry.offset - offset) <= 20)) {
      const colors = palettes[area.art] || palettes.forest;
      const localScene = area.id ? "region" : "town";
      for (let x = 0; x < 20; x++) for (let z = 0; z < 12; z++) {
        const px = area.offset + x + .5, pz = z + .5;
        const tile = fernlightWorld.outdoorTile(localScene, area, x, z);
        const color = colors[tile === "path" ? "path" : tile === "water" ? "water" : "ground"];
        const tint = .97 + ((x * 19 + z * 13 + x * z * 7) % 7) * .005;
        const surface = tile === "path" && area.kind !== "town" ? "ground" : tile;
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
            (x * 11 + z * 7) % 5 === 0 &&
            !fernlightWorld.isBlocked(localScene, x, z, area.kind === "town", area)) {
          for (let i = 0; i < 3; i++)
            shape("cone", colors.trees, px + (i - 1) * .09, .055, pz + (i % 2) * .08,
              .045, .11 + i * .02, .045);
        }
        if (tile === "ground" && ["forest", "bellvine"].includes(area.art) && (x * 7 + z * 3) % 9 === 0 &&
            !fernlightWorld.isBlocked(localScene, x, z, area.kind === "town", area)) {
          const flower = (x + z) % 2 ? 0xf2b8cc : 0xf3db85;
          box(0x557c3f, px, .1, pz, .025, .2, .025);
          shape("sphere", flower, px, .23, pz, .13, .1, .13);
        }
        const town = area.kind === "town";
        const occupied = town && (["1,1", "2,1", "4,1", "5,1", "7,1", "8,1",
          "1,4", "3,4", "6,4", "8,4", "2,1", "3,1", "5,1", "6,1"].includes(`${x},${z}`));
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
      if (!area.id) {
        [[2, 2, "home", "HOME"], [5, 2, "lab", "FIELD LAB"], [7, 2, "home", "NURSERY"],
          [1, 5, "shop", "MONSTORE"], [3, 5, "home", ""], [6, 5, "home", ""], [8, 5, "home", ""]]
          .forEach(([x, z, kind, name]) => building(area.offset + x + .5, z + .5, kind, name));
      } else {
        if (area.kind === "town") {
          building(area.offset + 3.5, 2.5, "home", "NURSERY");
          building(area.offset + 1.5, 5.5, "shop", "MONSTORE");
          [3, 6, 8].forEach((x) => building(area.offset + x + .5, 5.5, "home", ""));
        }
        const grass = fernlightWorld.grassColors(area.art);
        for (const patch of area.grassPatches || []) {
          const x = area.offset + patch.x + .5, z = patch.y + .5;
          box(grass.ground, x, .035, z, .98, .04, .98);
          for (let i = 0; i < 12; i++) {
            const height = .32 + (patch.x + patch.y + i) % 3 * .06;
            const px = x + (i % 4 - 1.5) * .23, pz = z + (Math.floor(i / 4) - 1) * .28;
            shape("cone", i % 3 === 0 ? grass.tips : grass.blades, px,
              height / 2 + .05, pz, .2, height, .2, i * .7, null, 1, i % 2 ? .22 : -.22);
          }
        }
        for (const landmark of area.landmarks || []) {
          const x = area.offset + landmark.x + .5, z = landmark.y + .5;
          if (landmark.kind === "gym") building(x, z, "gym", "GYM");
          else if (["story", "villain"].includes(landmark.kind))
            shape("pyramid", 0xa57dcd, x, .65, z, .55, 1.3, .55, Math.PI / 4);
          if (landmark.kind !== "wild") label(landmark.title, x, landmark.kind === "gym" ? 3.3 : 2.2, z, scene);
        }
        for (const site of area.evolutionSites || []) {
          const x = area.offset + site.x + .5, z = site.y + .5;
          shape("pyramid", 0xa57dcd, x, .6, z, .5, 1.2, .5, Math.PI / 4);
          label(site.name, x, 1.7, z, scene);
        }
      }
    }
    const weatherArt = place?.art || "forest";
    if (weatherArt === "frost") {
      for (let index = 0; index < 90; index++) {
        const px = offset + (index * 7.3) % 20;
        const py = 1.2 + (index * 1.17) % 6;
        const pz = (index * 4.9) % 12;
        shape("sphere", 0xf5fbff, px, py, pz, .035, .035, .035);
      }
    } else if (weatherArt === "caldera") {
      for (let index = 0; index < 60; index++) {
        const px = offset + (index * 5.7) % 20;
        const py = .35 + (index * 1.31) % 5;
        const pz = (index * 3.8) % 12;
        shape("sphere", index % 3 ? 0xff8b3d : 0xffca62, px, py, pz, .025, .025, .025);
      }
    } else if (weatherArt === "storm") {
      for (let index = 0; index < 70; index++) {
        const px = offset + (index * 6.1) % 20;
        const py = 1 + (index * .83) % 7;
        const pz = (index * 4.3) % 12;
        box(0xd7e2dc, px, py, pz, .018, .35, .018);
      }
    } else if (weatherArt === "mire") {
      for (let index = 0; index < 45; index++) {
        const px = offset + (index * 8.2) % 20;
        const py = .28 + (index % 5) * .08;
        const pz = (index * 5.1) % 12;
        shape("sphere", 0xc3d4aa, px, py, pz, .16, .035, .16);
      }
    }
    const meshes = [];
    const tintColor = new THREE.Color();
    for (const { kind, color, surface, matrices, tints } of batches.values()) {
      const mesh = new THREE.InstancedMesh(geometry(kind), material(color, surface), matrices.length);
      matrices.forEach((matrix, index) => {
        mesh.setMatrixAt(index, matrix);
        if (surface === "ground" || surface === "path" || surface === "water")
          mesh.setColorAt(index, tintColor.setRGB(tints[index], tints[index], tints[index]));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = !["ground", "path", "water", "shadow"].includes(surface);
      mesh.receiveShadow = ["ground", "path", "water"].includes(surface);
      scene.add(mesh);
      meshes.push(mesh);
    }
    activeWorld = { scene, camera, meshes, player, partner, sun, padding };
    updateActors(world, areas, actors);
    return renderer.domElement;
  }

  function updateActors(world, areas, actors = {}) {
    if (!activeWorld) return;
    const { scene, padding, player, sun } = activeWorld;
    const offset = areas.find((area) => area.id === world.place)?.offset || 0;
    const x = world.x + offset + .5, z = world.y + .5;
    if (player) {
      player.group.position.set(x, actors.onWater ? .25 : 0, z);
      player.pose(world.x * 7 + world.y * 9, actors.walking, actors.facing);
    }
    sun.position.set(x - 8, 18, z + 12);
    sun.target.position.set(x, 0, z);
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
      const offset = areas.find((area) => area.id === world.place)?.offset || 0;
      const model = visitorModel.model;
      model.group.name = "world-friend";
      model.group.scale.setScalar(.6);
      model.group.position.set(offset + visitor.x + .5, 0, visitor.y + .5);
      activeWorld.scene.add(model.group);
    }
    renderer.render(activeWorld.scene, activeWorld.camera);
  }

  return { available, draw, cameraFor, updateActors, setVisitor };
})();
