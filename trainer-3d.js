const trainer3d = (() => {
  const skins = { light: 0xf5d2b7, warm: 0xdfad88, tan: 0xc58d65, brown: 0x956044, deep: 0x603b31 };
  const hairs = { brown: 0x583b30, black: 0x24242b, blond: 0xd8b15f, auburn: 0x9b5135, silver: 0xc9ced1 };

  function create(avatar = {}, role = "player", appearance = null) {
    const player = role === "player";
    const nurse = role === "nurse";
    const leader = role === "gym-leader" && appearance;
    const gymOutfit = (role === "gym-leader" || role === "gym-trainer") && appearance;
    const girl = nurse || (leader ? appearance.style === "girl" : avatar.style === "girl");
    const professor = role === "professor";
    const feminine = girl && !professor && !nurse;
    const masculine = !girl && !professor && !nurse;
    const skin = nurse ? skins.light : skins[leader ? appearance.skin : avatar.skin] ?? skins.warm;
    const hair = leader ? appearance.hair : nurse ? 0x765748 : professor ? hairs.silver : hairs[avatar.hair] ?? hairs.brown;
    const jacket = gymOutfit ? appearance.jacket : nurse ? 0xf4f6f7 : professor ? 0xe3e6cf : feminine ? 0xc36f91 : masculine ? 0x315e8b : 0x758264;
    const shirt = gymOutfit ? appearance.jacket : masculine ? 0xb9d8e8 : jacket;
    const accent = gymOutfit ? appearance.accent : nurse ? 0xd8e2e8 : professor ? 0x638d85 : feminine ? 0xf2bdce : masculine ? 0x8db6d8 : 0xe6b45e;
    const dark = feminine ? 0x63445c : masculine ? 0x26374a : 0x343b45;
    const trousers = nurse ? skin : feminine ? 0xa697ae : masculine ? 0x315b8e : 0x535456, white = 0xf4f1e8;
    const resources = new Set(), materials = new Map(), textures = new Map();
    const group = new THREE.Group();
    group.name = `${role}-model`;
    const body = new THREE.Group();
    body.name = "trainer-body";
    group.add(body);
    const sphere = new THREE.SphereGeometry(1, 32, 24);
    const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24);
    const sleeve = new THREE.CylinderGeometry(.94, .82, 1, 24);
    [sphere, cylinder, sleeve].forEach((value) => resources.add(value));

    function surfaceTexture(kind) {
      if (textures.has(kind)) return textures.get(kind);
      const size = 32, data = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const index = (y * size + x) * 4;
        const value = kind === "hair"
          ? 128 + Math.round(14 * Math.cos(x * Math.PI / 4))
          : 128 + ((x % 4 === 0 ? 8 : 0) + (y % 4 === 0 ? 8 : 0));
        data[index] = data[index + 1] = data[index + 2] = value;
        data[index + 3] = 255;
      }
      const texture = new THREE.DataTexture(data, size, size);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(3, 3);
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      textures.set(kind, texture);
      resources.add(texture);
      return texture;
    }
    function material(color, metal = false, finish = "cloth") {
      const key = `${color}:${metal}:${finish}`;
      if (!materials.has(key)) {
        const textured = !metal && (finish === "cloth" || finish === "hair");
        const value = new THREE.MeshStandardMaterial({ color,
          roughness: metal ? .3 : { cloth: .76, hair: .3, skin: .56, eye: .22 }[finish],
          metalness: metal ? .65 : 0,
          bumpMap: textured ? surfaceTexture(finish) : null,
          bumpScale: finish === "hair" ? .003 : .0035 });
        materials.set(key, value);
        resources.add(value);
      }
      return materials.get(key);
    }
    function mesh(parent, geometry, color, x, y, z, sx = 1, sy = 1, sz = 1, metal = false, finish = "cloth") {
      const value = new THREE.Mesh(geometry, material(color, metal, finish));
      value.position.set(x, y, z);
      value.scale.set(sx, sy, sz);
      value.castShadow = true;
      value.receiveShadow = true;
      parent.add(value);
      return value;
    }
    function oval(parent, color, x, y, z, sx, sy, sz, finish = "cloth") {
      return mesh(parent, sphere, color, x, y, z, sx, sy, sz, false, finish);
    }
    function panel(parent, color, points, depth, z = 0, bevel = .018, finish = "cloth") {
      const shape = new THREE.Shape();
      points.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y));
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0,
        bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, steps: 1, curveSegments: 12 });
      resources.add(geometry);
      return mesh(parent, geometry, color, 0, 0, z, 1, 1, 1, false, finish);
    }
    function seam(parent, color, points, radius = .012, metal = false) {
      const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
      const geometry = new THREE.TubeGeometry(curve, Math.max(8, points.length * 5), radius, 6, false);
      resources.add(geometry);
      return mesh(parent, geometry, color, 0, 0, 0, 1, 1, 1, metal);
    }
    function pivot(parent, name, x, y, z) {
      const value = new THREE.Group();
      value.name = name;
      value.position.set(x, y, z);
      parent.add(value);
      return value;
    }
    function segment(parent, color, y, length, width, depth = width, finish = "cloth") {
      return mesh(parent, sleeve, color, 0, y, 0, width, length, depth, false, finish);
    }

    const legs = [-1, 1].map((side) => {
      const leg = pivot(body, side < 0 ? "left-leg" : "right-leg", side * .17, 1.18, 0);
      const upperLeg = segment(leg, trousers, -.25, .55, .136);
      if (masculine) {
        upperLeg.name = "blue-jeans-leg";
        seam(leg, 0x80a9d2, [[side * .105, -.49, .08], [side * .105, -.28, .12],
          [side * .105, -.06, .08]], .006);
      }
      const knee = pivot(leg, "knee", 0, -.5, 0);
      oval(knee, trousers, 0, 0, 0, .115, .09, .11);
      const lowerLeg = segment(knee, trousers, -.19, .47, .119);
      if (masculine) {
        lowerLeg.name = "blue-jeans-leg";
        seam(knee, 0x80a9d2, [[side * .09, -.39, .07], [side * .09, -.18, .105],
          [side * .09, .02, .07]], .006);
      }
      if (!nurse) {
        segment(knee, dark, -.31, .28, .13);
        segment(knee, accent, -.2, .055, .132);
      }
      oval(knee, dark, 0, -.48, .072, .14, .12, .225);
      oval(knee, 0x88765f, 0, -.55, .077, .145, .045, .23);
      if (feminine) {
        oval(knee, accent, 0, -.42, .22, .09, .04, .025);
        oval(knee, white, 0, -.42, .244, .025, .025, .01);
        for (const x of [-.04, .04]) {
          seam(knee, white, [[x, -.31, .12], [x, -.36, .14], [x * .8, -.4, .18]], .007);
        }
      }
      return leg;
    });
    const waistband = oval(body, trousers, 0, 1.2, 0, .29, .17, .185);
    if (masculine) {
      waistband.name = "blue-jeans";
      seam(body, 0x80a9d2, [[-.24, 1.31, .12], [-.12, 1.34, .17], [0, 1.34, .18],
        [.12, 1.34, .17], [.24, 1.31, .12]], .008);
      for (const side of [-1, 1]) {
        seam(body, 0x80a9d2, [[side * .25, 1.30, .11], [side * .20, 1.22, .18],
          [side * .13, 1.20, .19]], .006);
      }
    }
    if (feminine) {
      const skirtGeometry = new THREE.CylinderGeometry(.28, .40, .32, 64, 4);
      const positions = skirtGeometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        const pleat = 1 + .035 * (1 - (y + .16) / .32) * Math.cos(Math.atan2(z, x) * 8);
        positions.setXYZ(i, x * pleat, y, z * pleat);
      }
      positions.needsUpdate = true;
      skirtGeometry.computeVertexNormals();
      resources.add(skirtGeometry);
      const skirt = mesh(body, skirtGeometry, jacket, 0, 1.15, 0, 1, 1, .77);
      skirt.name = "explorer-skirt";
      const hemPoints = Array.from({ length: 128 }, (_, i) => {
        const angle = i * Math.PI * 2 / 128;
        const radius = .4 * (1 + .035 * Math.cos(angle * 8));
        return new THREE.Vector3(Math.cos(angle) * radius, .99, Math.sin(angle) * radius * .77);
      });
      const hemGeometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hemPoints, true),
        128, .015, 8, true);
      resources.add(hemGeometry);
      mesh(body, hemGeometry, accent, 0, 0, 0);
      for (const x of [-.20, 0, .20]) {
        seam(body, accent, [[x * .65, 1.28, .22], [x, 1.02, .285]], .009);
      }
    }
    if (nurse) {
      const skirtGeometry = new THREE.CylinderGeometry(.28, .39, .46, 48, 1);
      resources.add(skirtGeometry);
      const skirt = mesh(body, skirtGeometry, jacket, 0, 1.12, 0, 1, 1, .77);
      skirt.name = "nurse-skirt";
      seam(body, accent, [[-.26, 1.31, .15], [0, 1.30, .23], [.26, 1.31, .15]], .012);
    }
    function torsoRadius(y) {
      const height = THREE.MathUtils.clamp((y - 1.29) / .69, 0, 1);
      return .32 - .035 * Math.sin(height * Math.PI);
    }
    function torsoFront(x, y) {
      const radius = torsoRadius(y);
      return .72 * Math.sqrt(Math.max(0, radius * radius - x * x));
    }
    let tunic;
    if (professor) {
      oval(body, white, 0, 1.62, 0, .305, .39, .186);
      oval(body, jacket, 0, 1.68, -.055, .326, .37, .18);
      tunic = panel(body, jacket, [[-.31, 1.98], [.31, 1.98], [.33, 1.34],
        [.09, 1.24], [-.32, 1.34]], .13, .08);
    } else {
      const profile = Array.from({ length: 25 }, (_, i) => {
        const y = 1.29 + .69 * i / 24;
        return new THREE.Vector2(torsoRadius(y), y);
      });
      const torsoGeometry = new THREE.LatheGeometry(profile, 48);
      resources.add(torsoGeometry);
      tunic = mesh(body, torsoGeometry, shirt, 0, 0, 0, 1, 1, .72);
    }
    tunic.name = "field-tunic";
    if (gymOutfit) {
      const sash = panel(body, accent, [[-.29, 1.91], [-.19, 1.98], [.29, 1.42],
        [.18, 1.36]], .025, .24);
      sash.name = "leader-elemental-outfit";
      const brooch = oval(body, accent, .18, 1.78, .27, .075, .075, .035);
      brooch.name = "leader-emblem";
    }
    if (professor) {
      seam(body, accent, [[-.29, 1.38, .225], [.08, 1.29, .225], [.30, 1.38, .225]], .012);
      seam(body, dark, [[-.30, 1.48, .23], [0, 1.46, .23], [.30, 1.48, .23]], .026);
    } else if (!nurse) {
      const onTunic = (points, lift = .012) => points.map(([x, y]) => [x, y, torsoFront(x, y) + lift]);
      seam(body, accent, onTunic([[-.27, 1.38], [-.15, 1.34], [.08, 1.31], [.22, 1.35], [.27, 1.38]]), .012);
      seam(body, dark, onTunic([[-.27, 1.48], [-.15, 1.47], [0, 1.46], [.15, 1.47], [.27, 1.48]], .02), .026);
    }
    if (!masculine && !nurse) {
      oval(body, accent, 0, 1.47, professor ? .258 : torsoFront(0, 1.47) + .05, .055, .043, .016);
    }
    mesh(body, cylinder, skin, 0, 2.035, 0, player ? .085 : .105, .2, player ? .085 : .105, false, "skin");
    if (nurse) {
      panel(body, white, [[-.20, 1.98], [0, 1.84], [-.08, 1.77], [-.25, 1.91]], .025, .21);
      panel(body, white, [[.20, 1.98], [0, 1.84], [.08, 1.77], [.25, 1.91]], .025, .21);
      for (const y of [1.73, 1.61, 1.49]) oval(body, accent, 0, y, torsoFront(0, y) + .012, .018, .018, .01);
      seam(body, accent, [[.12, 1.74, .22], [.23, 1.74, .18]], .008);
    }
    if (professor) {
      panel(body, jacket, [[-.3, 1.7], [-.08, 1.56], [-.08, .99], [-.32, .99]], .13, .08);
      panel(body, jacket, [[.08, 1.56], [.3, 1.7], [.32, .99], [.08, .99]], .13, .08);
      panel(body, white, [[-.21, 1.88], [0, 1.72], [.21, 1.88], [.13, 1.97], [0, 1.84],
        [-.13, 1.97]], .04, .225);
    } else if (feminine) {
      const mantleShape = new THREE.Shape();
      mantleShape.moveTo(-.39, 2.01);
      mantleShape.quadraticCurveTo(-.39, 2.07, -.29, 2.1);
      mantleShape.lineTo(.25, 2.1);
      mantleShape.quadraticCurveTo(.34, 2.06, .4, 1.96);
      mantleShape.quadraticCurveTo(.37, 1.86, .30, 1.78);
      mantleShape.quadraticCurveTo(.20, 1.72, .06, 1.69);
      mantleShape.quadraticCurveTo(-.03, 1.74, -.12, 1.84);
      mantleShape.quadraticCurveTo(-.24, 1.85, -.35, 1.82);
      mantleShape.quadraticCurveTo(-.4, 1.9, -.39, 2.01);
      const mantleGeometry = new THREE.ExtrudeGeometry(mantleShape, { depth: .065,
        bevelEnabled: true, bevelThickness: .018, bevelSize: .018, bevelSegments: 3, curveSegments: 12 });
      resources.add(mantleGeometry);
      const mantle = mesh(body, mantleGeometry, accent, 0, 0, .18);
      mantle.name = "explorer-mantle";
      seam(body, white, [[-.32, 1.86, .26], [-.12, 1.88, .26], [.06, 1.74, .26],
        [.29, 1.82, .26]], .012);
      panel(body, accent, [[-.38, 1.98], [-.27, 1.93], [-.27, 1.42], [-.42, 1.32],
        [-.46, 1.53]], .045, -.16);
      oval(body, dark, .17, 1.91, .26, .055, .055, .018);
      oval(body, white, .17, 1.91, .28, .022, .022, .008);
      if (feminine) {
        for (let i = 0; i < 5; i++) {
          const angle = i * Math.PI * 2 / 5;
          oval(body, white, .17 + Math.cos(angle) * .032, 1.91 + Math.sin(angle) * .032,
            .28, .019, .019, .009);
        }
        oval(body, 0xe6b45e, .17, 1.91, .295, .014, .014, .008);
      }
    }
    const arms = [-1, 1].map((side) => {
      const arm = pivot(body, side < 0 ? "left-arm" : "right-arm", side * .355, 1.94, 0);
      arm.rotation.z = side * .1;
      oval(arm, jacket, 0, 0, 0, .105, .11, .105);
      segment(arm, jacket, -.16, .37, .105);
      const elbow = pivot(arm, "elbow", 0, -.34, 0);
      oval(elbow, nurse ? skin : jacket, 0, 0, 0, .09, .08, .09, nurse ? "skin" : "cloth");
      segment(elbow, nurse ? skin : jacket, -.15, .34, .087, .087, nurse ? "skin" : "cloth");
      if (!nurse) segment(elbow, feminine ? accent : dark, -.28, .10, .095);
      if (feminine) {
        oval(arm, accent, 0, -.04, 0, .13, .08, .13);
        oval(elbow, white, 0, -.28, .088, .035, .035, .012);
      }
      const hand = pivot(elbow, side < 0 ? "left-hand" : "right-hand", 0, -.38, .02);
      oval(hand, skin, 0, 0, 0, .076, .075, .05, "skin");
      for (let finger = 0; finger < 4; finger++) {
        const x = (finger - 1.5) * .035;
        const length = [.043, .055, .052, .04][finger];
        const digit = oval(hand, skin, x, -.052, 0, .017, length, .027, "skin");
        digit.name = `finger-${finger + 1}`;
      }
      const thumb = oval(hand, skin, -side * .075, -.015, .015, .03, .052, .035, "skin");
      thumb.name = "thumb";
      thumb.rotation.z = -side * .4;
      return arm;
    });

    const head = pivot(body, "trainer-head", 0, 2.43, 0);
    const faceGeometry = new THREE.SphereGeometry(1, 48, 32);
    const facePositions = faceGeometry.attributes.position;
    for (let i = 0; i < facePositions.count; i++) {
      const y = facePositions.getY(i);
      const jaw = 1 - (player ? .24 : .1) * Math.max(0, (-y - .12) / .88);
      facePositions.setX(i, facePositions.getX(i) * jaw);
    }
    facePositions.needsUpdate = true;
    faceGeometry.computeVertexNormals();
    resources.add(faceGeometry);
    const face = mesh(head, faceGeometry, skin, 0, 0, 0, .28, .345, .255, false, "skin");
    face.name = "face";
    const earShade = new THREE.Color(skin).multiplyScalar(.78).getHex();
    const eyes = [], closedEyes = [];
    for (const side of [-1, 1]) {
      oval(head, skin, side * .278, -.035, 0, .06, .095, .065, "skin");
      oval(head, earShade, side * .295, -.035, .053, .022, .047, .009, "skin");
      oval(head, hair, side * .25, .10, -.04, .065, .18, .16, "hair");
      const x = side * .115;
      const eye = pivot(head, side < 0 ? "left-eye" : "right-eye", x, 0, 0);
      eye.position.z = -.008;
      eye.scale.set(1.12, 1.08, 1);
      if (player) {
        function eyeContour(width, height, z, color) {
          const shape = new THREE.Shape();
          shape.moveTo(-width, .015 * side);
          shape.quadraticCurveTo(-width * .65, height, width * .65, height * .78);
          shape.quadraticCurveTo(width, height * .6, width, .015 * side);
          shape.quadraticCurveTo(width * .65, -height * .9, 0, -height);
          shape.quadraticCurveTo(-width * .8, -height * .9, -width, .015 * side);
          const geometry = new THREE.ShapeGeometry(shape, 16);
          resources.add(geometry);
          return mesh(eye, geometry, color, 0, 0, z, 1, 1, 1, false, "eye");
        }
        eyeContour(.073, .082, .247, dark);
        eyeContour(.063, .068, .251, white);
        oval(eye, girl ? 0x36899d : 0x7d5536, 0, -.004, .26, .035, .059, .008, "eye");
        oval(eye, 0x1e2833, 0, -.004, .269, .017, .045, .005, "eye");
        oval(eye, 0xffffff, -.012, .02, .275, .011, .014, .004, "eye");
        oval(eye, 0xffffff, .012, -.025, .275, .005, .006, .003, "eye");
      } else {
        oval(eye, dark, 0, .005, .235, .066, .111, .024);
        oval(eye, white, 0, -.003, .25, .055, .095, .018, "eye");
        oval(eye, girl ? 0x36899d : 0x7d5536, 0, -.008, .267, .034, .078, .01, "eye");
        oval(eye, 0x1e2833, 0, -.008, .276, .018, .061, .006, "eye");
        oval(eye, 0xffffff, -.012, .027, .282, .012, .022, .005);
        oval(eye, 0xffffff, .013, -.035, .28, .006, .009, .004);
      }
      eyes.push(eye);
      const closedEye = seam(head, dark, [[x - .045, .005, .24], [x, -.008, .245],
        [x + .045, .005, .24]], .009);
      closedEye.name = side < 0 ? "left-eyelid" : "right-eyelid";
      closedEye.visible = false;
      closedEyes.push(closedEye);
      seam(head, hair, [[x - .048, .137, .227], [x, .148, .24], [x + .042, .135, .23]], .013);
      if (feminine) {
        seam(eye, dark, [[-side * .045, .084, .253], [side * .045, .075, .25],
          [side * .065, .095, .235]], .008);
        const blush = new THREE.Color(skin).lerp(new THREE.Color(0xd58c91), .45).getHex();
        const cheek = oval(head, blush, side * .17, -.10, .186, .033, .012, .006, "skin");
        cheek.rotation.y = side * .55;
      }
    }
    oval(head, skin, 0, -.08, .25, player ? .017 : .029, player ? .026 : .042,
      player ? .018 : .033, "skin");
    const smile = seam(head, 0x93515a,
      [[-.052, -.172, .211], [0, -.188, .219], [.052, -.172, .211]], .008);
    smile.name = "smile";
    const mouth = pivot(head, "open-mouth", 0, -.183, .219);
    oval(mouth, 0x68343d, 0, 0, 0, .044, .035, .012);
    oval(mouth, 0xdf8791, 0, -.014, .012, .022, .009, .005);
    mouth.visible = false;
    const hairCap = oval(head, hair, 0, .115, -.067, .293, .278, .23, "hair");
    hairCap.name = "hair-cap";
    oval(head, hair, 0, -.09, -.16, .28, .25, .11, "hair");
    function sweptHair(parent, name) {
      const shape = new THREE.Shape();
      shape.moveTo(-.28, .19);
      shape.quadraticCurveTo(-.29, .32, -.16, .35);
      shape.quadraticCurveTo(.04, .41, .22, .30);
      shape.quadraticCurveTo(.28, .26, .28, .13);
      shape.quadraticCurveTo(.21, .18, .16, .20);
      shape.quadraticCurveTo(.04, .17, -.04, .10);
      shape.quadraticCurveTo(-.02, .16, -.01, .19);
      shape.quadraticCurveTo(-.13, .14, -.25, .105);
      shape.quadraticCurveTo(-.23, .16, -.28, .19);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: .035, bevelEnabled: true,
        bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 16 });
      resources.add(geometry);
      const lock = mesh(parent, geometry, hair, 0, 0, .19, 1, 1, 1, false, "hair");
      lock.name = name;
    }
    if (feminine || nurse) {
      const fringe = pivot(head, "swept-fringe", 0, 0, 0);
      if (player) sweptHair(fringe, "swept-hair-shape");
      else {
        const left = oval(fringe, hair, -.12, .22, .105, .17, .11, .10, "hair");
        left.rotation.z = .24;
        const right = oval(fringe, hair, .10, .235, .105, .16, .10, .10, "hair");
        right.rotation.z = -.18;
      }
      for (const side of [-1, 1]) {
        const lock = oval(head, hair, side * .25, -.04, -.005, .07, .19, .115, "hair");
        lock.rotation.z = -side * .08;
      }
    } else if (girl) {
      panel(head, hair, [[-.27, .19], [-.20, .31], [.12, .32], [.27, .20], [.25, .12],
        [.10, .19], [-.03, .12], [-.16, .16], [-.25, .08]], .04, .205, .012, "hair");
    } else {
      const haircut = pivot(head, "short-boy-haircut", 0, 0, 0);
      if (player) sweptHair(haircut, "swept-hair-shape");
      else {
        panel(haircut, hair, [[-.27, .20], [-.22, .31], [-.08, .34], [.09, .33],
          [.23, .27], [.27, .17], [.20, .12], [.08, .17], [-.05, .13],
          [-.18, .17], [-.27, .12]], .04, .205, .012, "hair");
        oval(haircut, hair, -.16, .19, .215, .13, .085, .08, "hair");
        oval(haircut, hair, .05, .215, .215, .16, .075, .075, "hair");
      }
      for (const side of [-1, 1]) {
        const temple = oval(haircut, hair, side * .255, .07, .025, .055, .125, .09, "hair");
        temple.rotation.z = -side * .05;
      }
    }
    if (girl && !leader) {
      const ponytail = pivot(head, "ponytail", .08, -.04, -.24);
      oval(ponytail, accent, 0, 0, 0, .115, .055, .10);
      if (feminine) {
        oval(ponytail, hair, 0, -.30, -.04, .115, .31, .11, "hair");
        const braid = pivot(ponytail, "braid", 0, 0, 0);
        const braidShade = new THREE.Color(hair).lerp(new THREE.Color(white), .03).getHex();
        for (let i = 0; i < 5; i++) {
          const width = .085 - i * .007;
          for (const side of [-1, 1]) {
            const strand = oval(braid, side < 0 ? hair : braidShade, side * width * .52,
              -.12 - i * .095 + side * .016, -.12, width, .095, .065, "hair");
            strand.rotation.z = side * .48;
          }
        }
      } else {
        oval(ponytail, hair, .02, -.14, -.04, .14, .17, .12, "hair");
        oval(ponytail, hair, -.015, -.34, -.045, .12, .17, .11, "hair");
        oval(ponytail, hair, .025, -.51, -.035, .085, .12, .08, "hair");
      }
      oval(ponytail, accent, .025, -.59, -.035, .065, .035, .065);
      if (feminine) {
        const bow = pivot(ponytail, "hair-bow", 0, .015, -.09);
        for (const side of [-1, 1]) {
          const loop = oval(bow, accent, side * .105, 0, 0, .105, .065, .035);
          loop.rotation.z = side * .3;
        }
        oval(bow, white, 0, 0, -.025, .035, .04, .03);
      }
    }
    if (masculine) {
      const jacketGroup = new THREE.Group();
      jacketGroup.name = "jacket";
      body.add(jacketGroup);
      const leftPanel = panel(jacketGroup, jacket, [[-.31, 1.98], [-.025, 1.94],
        [-.045, 1.31], [-.29, 1.34]], .035, .19);
      leftPanel.name = "jacket-left-panel";
      const rightPanel = panel(jacketGroup, jacket, [[.025, 1.94], [.31, 1.98],
        [.29, 1.34], [.045, 1.31]], .035, .19);
      rightPanel.name = "jacket-right-panel";
      panel(jacketGroup, accent, [[-.29, 1.98], [-.19, 2.035], [-.08, 1.94],
        [-.16, 1.82]], .025, .225);
      panel(jacketGroup, accent, [[.19, 2.035], [.29, 1.98], [.16, 1.82],
        [.08, 1.94]], .025, .225);
      seam(jacketGroup, 0x8db6d8, [[-.20, 1.78, .239], [-.22, 1.56, .241],
        [-.21, 1.38, .238]], .008);
      seam(jacketGroup, 0x8db6d8, [[.20, 1.78, .239], [.22, 1.56, .241],
        [.21, 1.38, .238]], .008);
      for (const y of [1.73, 1.57, 1.41]) {
        oval(jacketGroup, 0xc5d9e8, 0, y, .244, .018, .018, .012);
      }
      for (const side of [-1, 1]) {
        seam(jacketGroup, 0x8db6d8, [[side * .20, 1.51, .244], [side * .12, 1.49, .247],
          [side * .06, 1.51, .245]], .006);
      }
    }
    if (leader) {
      const haircuts = {
        petals: [[-.3, .18], [-.28, .36], [-.17, .30], [-.1, .43], [0, .32], [.1, .43], [.18, .30], [.28, .36], [.3, .18]],
        waves: [[-.3, .17], [-.28, .35], [-.1, .4], [.04, .31], [.18, .4], [.29, .3], [.29, .17]],
        crystals: [[-.3, .17], [-.25, .42], [-.14, .29], [0, .51], [.09, .3], [.23, .44], [.3, .17]],
        rock: [[-.3, .17], [-.28, .35], [-.15, .41], [-.02, .35], [.12, .43], [.29, .32], [.3, .17]],
        bells: [[-.3, .17], [-.25, .37], [-.1, .41], [0, .34], [.1, .41], [.25, .37], [.3, .17]],
        bolts: [[-.3, .17], [-.23, .46], [-.12, .3], [.02, .52], [.08, .3], [.28, .44], [.3, .17]],
        flames: [[-.3, .17], [-.22, .39], [-.13, .3], [0, .53], [.09, .32], [.23, .45], [.3, .17]],
        coils: [[-.3, .17], [-.28, .36], [-.13, .43], [0, .34], [.14, .43], [.28, .36], [.3, .17]]
      };
      const style = panel(head, hair, haircuts[appearance.haircut], .08, .08, .012, "hair");
      style.name = `leader-hair-${appearance.haircut}`;
      if (["waves", "bells", "coils", "petals"].includes(appearance.haircut)) {
        for (const side of [-1, 1]) {
          const lock = oval(head, hair, side * .28, -.16, -.09, .09,
            appearance.haircut === "coils" ? .3 : .21, .1, "hair");
          lock.rotation.z = side * (appearance.haircut === "waves" ? .3 : .12);
        }
      }
      oval(head, accent, -.22, .3, .18, .055, .045, .025);
    } else if (nurse) {
      const cap = panel(head, jacket, [[-.29, .33], [-.23, .46], [.23, .46], [.29, .33],
        [.22, .28], [-.22, .28]], .08, .02);
      cap.name = "nurse-cap";
      const cross = pivot(head, "nurse-cross", 0, .375, .11);
      panel(cross, 0xc93b40, [[-.025, -.06], [.025, -.06], [.025, .06], [-.025, .06]], .012);
      panel(cross, 0xc93b40, [[-.06, -.025], [.06, -.025], [.06, .025], [-.06, .025]], .012);
    } else if (professor) {
      const frame = new THREE.TorusGeometry(.07, .008, 8, 32);
      resources.add(frame);
      for (const x of [-.115, .115])
        mesh(head, frame, 0x536573, x, 0, .29, 1.05, 1.35, 1);
      seam(head, 0xc5d5d9, [[-.05, .01, .277], [0, .025, .285], [.05, .01, .277]], .01, true);
    } else {
      const clip = oval(head, accent, -.21, .20, feminine ? .205 : .24, .06, .035, .016);
      clip.name = "leaf-clip";
      clip.rotation.z = -.5;
      if (feminine) {
        for (let i = 0; i < 5; i++) {
          const angle = i * Math.PI * 2 / 5;
          oval(head, white, -.21 + Math.cos(angle) * .037, .20 + Math.sin(angle) * .037,
            .224, .025, .025, .012);
        }
        oval(head, 0xe6b45e, -.21, .20, .237, .018, .018, .01);
      }
    }

    if (!nurse && !leader) {
      seam(body, dark, [[-.28, 1.98, .16], [-.07, 1.75, .25],
        [.17, 1.48, professor ? .24 : torsoFront(.17, 1.48) + .04], [.40, 1.26, .08]], .043);
      seam(body, dark, [[-.28, 1.98, -.14], [0, 1.65, -.21], [.40, 1.26, -.08]], .043);
      const bag = pivot(body, "shoulder-bag", .43, 1.25, -.005);
      bag.rotation.z = .12;
      oval(bag, dark, 0, -.03, 0, .14, .21, .19);
      oval(bag, jacket, .06, .06, .015, .10, .12, .18);
      seam(bag, white, [[.13, .07, -.15], [.15, .09, 0], [.13, .07, .15]], .008);
      mesh(bag, cylinder, 0xc7d5da, .145, .04, .04, .025, .045, .025, true);
      if (feminine) {
        oval(bag, accent, 0, .025, .18, .085, .06, .024);
        oval(bag, 0xe6b45e, 0, .01, .201, .025, .025, .012);
        for (const x of [-.20, .20]) {
          oval(body, white, x, 1.56, torsoFront(x, 1.56) + .012, .018, .018, .009);
          seam(body, accent, [x - .06, x, x + .06].map((px, index) => {
            const y = index === 1 ? 1.57 : 1.60;
            return [px, y, torsoFront(px, y) + .012];
          }), .006);
        }
      }
    }

    function express(time = 0, talking = false) {
      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      const cycle = ((time % 4) + 4) % 4;
      const blink = reducedMotion ? 0 : Math.max(0, 1 - Math.abs(cycle - 3) / .12);
      eyes.forEach((eye, index) => {
        eye.scale.y = Math.max(.02, 1 - blink);
        eye.visible = blink < .95;
        closedEyes[index].visible = blink >= .95;
      });
      mouth.visible = !reducedMotion && talking && Math.sin(time * 10) > 0;
      smile.visible = !mouth.visible;
    }

    function pose(phase = 0, walking = false, facing = "down") {
      group.rotation.y = ({ down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 })[facing] ?? 0;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) walking = false;
      const swing = walking ? Math.sin(phase) : 0;
      legs[0].rotation.x = swing * .38;
      legs[1].rotation.x = -swing * .38;
      legs.forEach((leg, index) => {
        leg.getObjectByName("knee").rotation.x = Math.max(0, Math.sin(phase + index * Math.PI)) * (walking ? .3 : 0);
      });
      arms[0].rotation.x = -swing * .28;
      arms[1].rotation.x = swing * .28;
      body.position.y = walking ? Math.abs(Math.cos(phase)) * .025 : 0;
    }
    return { group, pose, express, dispose() { resources.forEach((value) => value.dispose()); } };
  }

  function configureRenderer(renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  let portraitRenderer;
  function renderPortrait(canvas, avatar, role) {
    if (!portraitRenderer) {
      portraitRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      configureRenderer(portraitRenderer);
      portraitRenderer.setSize(360, 480, false);
    }
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xe4f2ee, 0x414a43, 1.2));
    const light = new THREE.DirectionalLight(0xffe6cf, 1.65);
    light.position.set(-8, 18, 12);
    scene.add(light);
    const camera = new THREE.OrthographicCamera(-1.2, 1.2, 1.6, -1.6, .1, 20);
    camera.position.set(0, 1.5, 6);
    camera.lookAt(0, 1.5, 0);
    const model = create(avatar, role);
    model.pose(0, false, "down");
    try {
      scene.add(model.group);
      portraitRenderer.render(scene, camera);
      canvas.width = 360;
      canvas.height = 480;
      canvas.getContext("2d").drawImage(portraitRenderer.domElement, 0, 0, 360, 480);
    } finally {
      model.dispose();
    }
  }

  return { create, configureRenderer, renderPortrait };
})();
