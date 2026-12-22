const trainer3d = (() => {
  const skins = { light: 0xf5d2b7, warm: 0xdfad88, tan: 0xc58d65, brown: 0x956044, deep: 0x603b31 };
  const hairs = { brown: 0x583b30, black: 0x24242b, blond: 0xd8b15f, auburn: 0x9b5135, silver: 0xc9ced1 };

  function create(avatar = {}, role = "player") {
    const girl = avatar.style === "girl";
    const professor = role === "professor";
    const skin = skins[avatar.skin] ?? skins.warm;
    const hair = professor ? hairs.silver : hairs[avatar.hair] ?? hairs.brown;
    const jacket = professor ? 0xeee9db : girl ? 0x303443 : role === "trainer" ? 0x657862 : 0x58acd0;
    const accent = professor ? 0x568b86 : girl ? 0xe36c80 : 0xe47850;
    const dark = 0x283345, trousers = 0x444952, white = 0xf4f1e8;
    const resources = new Set(), materials = new Map();
    const group = new THREE.Group();
    group.name = `${role}-model`;
    const body = new THREE.Group();
    body.name = "trainer-body";
    group.add(body);
    const sphere = new THREE.SphereGeometry(1, 32, 24);
    const cylinder = new THREE.CylinderGeometry(1, 1, 1, 24);
    const sleeve = new THREE.CylinderGeometry(.94, .82, 1, 24);
    [sphere, cylinder, sleeve].forEach((value) => resources.add(value));

    function material(color, metal = false) {
      const key = `${color}:${metal}`;
      if (!materials.has(key)) {
        const value = new THREE.MeshStandardMaterial({ color, roughness: metal ? .3 : .72,
          metalness: metal ? .65 : 0 });
        materials.set(key, value);
        resources.add(value);
      }
      return materials.get(key);
    }
    function mesh(parent, geometry, color, x, y, z, sx = 1, sy = 1, sz = 1, metal = false) {
      const value = new THREE.Mesh(geometry, material(color, metal));
      value.position.set(x, y, z);
      value.scale.set(sx, sy, sz);
      value.castShadow = true;
      value.receiveShadow = true;
      parent.add(value);
      return value;
    }
    function oval(parent, color, x, y, z, sx, sy, sz) {
      return mesh(parent, sphere, color, x, y, z, sx, sy, sz);
    }
    function panel(parent, color, points, depth, z = 0, bevel = .018) {
      const shape = new THREE.Shape();
      points.forEach(([x, y], index) => index ? shape.lineTo(x, y) : shape.moveTo(x, y));
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0,
        bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, steps: 1, curveSegments: 12 });
      resources.add(geometry);
      return mesh(parent, geometry, color, 0, 0, z);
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
    function segment(parent, color, y, length, width, depth = width) {
      return mesh(parent, sleeve, color, 0, y, 0, width, length, depth);
    }

    const legs = [-1, 1].map((side) => {
      const leg = pivot(body, side < 0 ? "left-leg" : "right-leg", side * .17, 1.18, 0);
      segment(leg, girl && !professor ? skin : trousers, -.25, .55, .136);
      const knee = pivot(leg, "knee", 0, -.5, 0);
      oval(knee, girl && !professor ? skin : trousers, 0, 0, 0, .115, .09, .11);
      segment(knee, girl && !professor ? skin : trousers, -.19, .47, .119);
      if (girl && !professor) {
        segment(leg, 0x3e7e9f, -.07, .27, .146, .143);
        segment(knee, dark, -.35, .22, .116);
      }
      oval(knee, dark, 0, -.48, .072, .14, .12, .225);
      oval(knee, white, 0, -.55, .077, .145, .045, .23);
      oval(knee, accent, 0, -.45, .17, .125, .07, .11);
      for (let i = 0; i < 3; i++)
        seam(knee, white, [[-.065, -.4 + i * .025, .17], [.065, -.4 + i * .025, .17]], .008);
      return leg;
    });
    oval(body, girl && !professor ? 0x3e7e9f : trousers, 0, 1.2, 0, .29, .17, .185);
    oval(body, white, 0, 1.62, 0, .305, .39, .186);
    oval(body, jacket, 0, 1.68, -.055, .326, .37, .18);
    panel(body, jacket, [[-.31, 1.98], [-.12, 1.94], [-.10, 1.31], [-.32, 1.29]], .12, .08);
    panel(body, jacket, [[.12, 1.94], [.31, 1.98], [.32, 1.29], [.10, 1.31]], .12, .08);
    seam(body, white, [[-.12, 1.92, .222], [-.10, 1.6, .228], [-.10, 1.32, .222]], .012);
    seam(body, white, [[.12, 1.92, .222], [.10, 1.6, .228], [.10, 1.32, .222]], .012);
    mesh(body, cylinder, skin, 0, 2.035, 0, .105, .2, .105);
    if (!girl && !professor) {
      oval(body, 0x23618b, 0, 1.98, -.075, .32, .145, .22);
      panel(body, 0x23618b, [[-.28, 1.98], [0, 1.78], [.28, 1.98], [0, 1.92]], .045, .205);
      seam(body, white, [[-.08, 1.99, .27], [-.055, 1.86, .265]], .014);
      seam(body, white, [[.08, 1.99, .27], [.055, 1.86, .265]], .014);
      oval(body, 0xc6d2d7, 0, 1.81, .266, .027, .045, .013);
    }
    if (professor) {
      panel(body, jacket, [[-.3, 1.7], [-.08, 1.56], [-.08, .99], [-.32, .99]], .13, .08);
      panel(body, jacket, [[.08, 1.56], [.3, 1.7], [.32, .99], [.08, .99]], .13, .08);
    }
    const arms = [-1, 1].map((side) => {
      const arm = pivot(body, side < 0 ? "left-arm" : "right-arm", side * .355, 1.94, 0);
      arm.rotation.z = side * .1;
      oval(arm, girl && !professor ? skin : jacket, 0, 0, 0, .105, .11, .105);
      segment(arm, girl && !professor ? skin : jacket, -.16, .37, .105);
      const elbow = pivot(arm, "elbow", 0, -.34, 0);
      oval(elbow, girl && !professor ? skin : jacket, 0, 0, 0, .09, .08, .09);
      segment(elbow, girl && !professor ? skin : jacket, -.15, .34, .087);
      segment(elbow, girl ? dark : 0x23618b, -.28, .10, .09);
      oval(elbow, skin, 0, -.37, .02, .087, .105, .077);
      return arm;
    });

    const head = pivot(body, "trainer-head", 0, 2.43, 0);
    oval(head, skin, 0, 0, 0, .28, .345, .255);
    oval(head, skin, 0, -.15, .065, .22, .19, .19);
    for (const side of [-1, 1]) {
      oval(head, skin, side * .278, -.035, 0, .06, .095, .065);
      oval(head, hair, side * .25, .10, -.04, .065, .18, .16);
      const x = side * .115;
      oval(head, dark, x, .005, .235, .066, .111, .024);
      oval(head, white, x, -.003, .25, .055, .095, .018);
      oval(head, girl ? 0x36899d : 0x7d5536, x, -.008, .267, .034, .078, .01);
      oval(head, 0x1e2833, x, -.008, .276, .018, .061, .006);
      oval(head, 0xffffff, x - .012, .027, .282, .012, .022, .005);
      seam(head, hair, [[x - .048, .137, .227], [x, .148, .24], [x + .042, .135, .23]], .013);
    }
    oval(head, skin, 0, -.08, .26, .029, .042, .033);
    seam(head, 0x8c584e, [[-.057, -.176, .224], [0, -.187, .238], [.057, -.172, .224]], .009);
    oval(head, hair, 0, .115, -.067, .293, .278, .23);
    panel(head, hair, [[-.28, .14], [-.3, -.15], [-.43, -.23], [-.23, -.22], [-.3, -.32],
      [-.11, -.22], [.11, -.22], [.3, -.32], [.23, -.22], [.43, -.23], [.3, -.15], [.28, .14]], .10, -.20);
    const fringe = [[-.26, .22], [-.18, .29], [.20, .27], [.26, .13], [.15, .12],
      [.09, .04], [.03, .15], [-.08, .08], [-.12, .17], [-.25, .09]];
    panel(head, hair, professor ? fringe : fringe.map(([x, y]) => [x, Math.min(y, .15)]),
      .045, .205, .012);
    if (girl) {
      const ponytail = pivot(head, "ponytail", 0, .17, -.20);
      oval(ponytail, hair, 0, .15, -.14, .25, .32, .2);
      panel(ponytail, hair, [[-.17, .25], [-.37, .43], [-.12, .42], [.02, .24],
        [.18, .47], [.37, .45], [.16, .20], [.24, -.1], [.38, -.43], [.17, -.37],
        [.26, -.69], [.06, -.57], [0, -.82], [-.19, -.61], [-.32, -.66], [-.23, -.38]], .13, -.15);
      oval(ponytail, accent, 0, .21, .015, .13, .055, .12);
      for (const side of [-1, 1]) {
        const lock = oval(head, hair, side * .265, -.34, -.01, .095, .32, .12);
        lock.rotation.z = side * .16;
      }
    }
    if (!professor) {
      const crown = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
      resources.add(crown);
      mesh(head, crown, girl ? white : accent, 0, .19, -.015, .316, .245, .29);
      const brim = panel(head, girl ? accent : dark,
        [[-.30, -.01], [-.37, .23], [-.24, .39], [0, .44], [.24, .39], [.37, .23], [.30, -.01]],
        .024, 0, .012);
      brim.rotation.x = Math.PI / 2;
      brim.position.set(0, .195, .10);
      seam(head, dark, [[-.29, .198, .05], [0, .20, .286], [.29, .198, .05]], .012);
      oval(head, girl ? accent : dark, 0, .31, .25, .071, .063, .015);
      oval(head, white, 0, .31, .267, .035, .031, .009);
      seam(head, girl ? accent : dark, [[0, .43, -.01], [0, .40, .12], [0, .37, .19]], .006);
    } else {
      for (const x of [-.115, .115])
        oval(head, 0x536573, x, 0, .265, .079, .062, .009);
      seam(head, 0xc5d5d9, [[-.05, .01, .277], [0, .025, .285], [.05, .01, .277]], .01, true);
    }

    seam(body, girl ? accent : dark, [[-.28, 1.98, .16], [-.07, 1.75, .24],
      [.17, 1.48, .24], [.40, 1.26, .08]], .043);
    seam(body, girl ? accent : dark, [[-.28, 1.98, -.14], [0, 1.65, -.21], [.40, 1.26, -.08]], .043);
    const bag = pivot(body, "shoulder-bag", .43, 1.25, -.005);
    bag.rotation.z = .12;
    oval(bag, girl ? accent : dark, 0, -.03, 0, .14, .255, .22);
    oval(bag, girl ? 0xc9506d : 0x3c6179, .06, .08, .015, .10, .12, .20);
    seam(bag, white, [[.13, .07, -.15], [.15, .09, 0], [.13, .07, .15]], .008);
    mesh(bag, cylinder, 0xc7d5da, .145, .04, .04, .025, .045, .025, true);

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
    return { group, pose, dispose() { resources.forEach((value) => value.dispose()); } };
  }

  function configureRenderer(renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  return { create, configureRenderer };
})();
