const environment3d = (() => {
  const textures = new Map(), geometries = new Map();
  const windTime = { value: 0 };

  function noise(seed) {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  }

  function texture(kind, renderer) {
    if (textures.has(kind)) return textures.get(kind);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = kind === "path" ? "#8f8b82" : kind === "foliage" ? "#eeeeee" : "#dedede";
    ctx.fillRect(0, 0, 256, 256);
    if (kind === "ground" || kind === "dirt") {
      for (let i = 0; i < 900; i++) {
        const x = Math.floor(noise(i * 5 + 13) * 256), y = Math.floor(noise(i * 5 + 14) * 256);
        const shade = Math.floor(135 + noise(i * 5 + 15) * 100);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},.12)`;
        ctx.fillRect(x, y, 3 + noise(i * 5 + 16) * 13, 3 + noise(i * 5 + 17) * 11);
      }
    }
    if (kind === "ground") {
      for (let i = 0; i < 3000; i++) {
        const x = Math.floor(noise(i * 4 + 501) * 256), y = Math.floor(noise(i * 4 + 502) * 256);
        const shade = Math.floor(145 + noise(i * 4 + 503) * 110);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},.3)`;
        ctx.fillRect(x, y, 1 + noise(i * 4 + 504) * 2, 2 + noise(i * 4 + 505) * 7);
      }
    }
    if (["path", "roof", "wall", "wood"].includes(kind)) {
      const rows = kind === "roof" ? 8 : kind === "wall" ? 12 : kind === "wood" ? 4 : 5;
      const height = 256 / rows, width = kind === "roof" ? 32 : kind === "wood" ? 128 : 64;
      for (let row = -1; row < rows; row++) for (let col = -1; col < 5 + 256 / width; col++) {
        const x = col * width + (row % 2 ? width / 2 : 0), y = row * height;
        const shade = Math.floor(190 + noise(row * 41 + col) * 48);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(x + 1, y + 2, width - 2, height - 3);
        ctx.fillStyle = "#ffffff30";
        ctx.fillRect(x + 2, y + 2, width - 4, 2);
        ctx.fillStyle = "#23232326";
        ctx.fillRect(x + 2, y + height - 3, width - 3, 2);
      }
    }
    for (let i = 0; i < 2600; i++) {
      const x = Math.floor(noise(i * 3 + 1) * 256), y = Math.floor(noise(i * 3 + 2) * 256);
      const shade = Math.floor(100 + noise(i * 3) * 155);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},${kind === "ground" ? .48 : .22})`;
      ctx.fillRect(x, y, kind === "bark" ? 1 : 1 + i % 3,
        kind === "ground" ? 3 + i % 6 : kind === "bark" ? 9 + i % 28 : 1 + i % 2);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = renderer.capabilities?.getMaxAnisotropy() || 1;
    textures.set(kind, map);
    return map;
  }

  function geometry(kind) {
    if (geometries.has(kind)) return geometries.get(kind);
    let value;
    if (kind === "blade") {
      value = new THREE.BufferGeometry();
      value.setAttribute("position", new THREE.Float32BufferAttribute([
        -.5, -.5, 0, .5, -.5, 0, -.2, .08, .08,
        .5, -.5, 0, .25, .08, .08, -.2, .08, .08,
        -.2, .08, .08, .25, .08, .08, .18, .5, .15
      ], 3));
      value.setAttribute("color", new THREE.Float32BufferAttribute([
        .45, .45, .45, .45, .45, .45, .78, .78, .78,
        .45, .45, .45, .78, .78, .78, .78, .78, .78,
        .78, .78, .78, .78, .78, .78, 1, 1, 1
      ], 3));
      value.computeVertexNormals();
    } else if (kind === "roof") {
      const outline = new THREE.Shape();
      outline.moveTo(-.5, -.5);
      outline.lineTo(.5, -.5);
      outline.lineTo(0, .5);
      outline.closePath();
      value = new THREE.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false });
      value.translate(0, 0, -.5);
    } else if (kind === "branch") {
      value = new THREE.CylinderGeometry(.32, .5, 1, 8);
    } else {
      value = new THREE.SphereGeometry(.5, 20, 14);
      const positions = value.getAttribute("position");
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        const scale = 1 + .11 * Math.sin(x * 29 + z * 17) * Math.cos(y * 23 - z * 11);
        positions.setXYZ(i, x * scale, y * scale, z * scale);
      }
      value.computeVertexNormals();
    }
    geometries.set(kind, value);
    return value;
  }

  function material(color, surface, renderer) {
    const textured = ["ground", "dirt", "path", "roof", "wall", "wood", "bark", "foliage"].includes(surface);
    const value = new THREE.MeshStandardMaterial({
      color, roughness: surface === "water" ? .24 : .93,
      metalness: surface === "water" ? .12 : 0,
      emissive: surface === "screen" ? color : 0,
      emissiveIntensity: surface === "screen" ? .6 : 0,
      map: textured ? texture(surface, renderer) : null,
      bumpMap: textured ? texture(surface, renderer) : null,
      bumpScale: surface === "roof" ? .045 : .022,
      vertexColors: surface === "grass",
      side: surface === "grass" ? THREE.DoubleSide : THREE.FrontSide
    });
    if (surface === "grass") {
      value.onBeforeCompile = (shader) => {
        shader.uniforms.environmentTime = windTime;
        shader.vertexShader = `uniform float environmentTime;\n${shader.vertexShader}`
          .replace("#include <begin_vertex>", `#include <begin_vertex>
            vec3 windOrigin = position;
            #ifdef USE_INSTANCING
              windOrigin = (instanceMatrix * vec4(position, 1.0)).xyz;
            #endif
            float bend = smoothstep(-0.5, 0.5, position.y);
            transformed.x += sin(environmentTime * 1.6 + windOrigin.x * 1.9 + windOrigin.z) * bend * 0.16;
            transformed.z += cos(environmentTime * 1.2 + windOrigin.z * 1.7) * bend * 0.07;`);
      };
      value.customProgramCacheKey = () => "environment-grass";
    }
    return value;
  }

  function tree(shape, x, z, color, seed, scale = 1, snow = false, bloom = false) {
    const size = scale * (.85 + noise(seed) * .27);
    shape("branch", 0x755339, x, .58 * size, z, .25 * size, 1.16 * size, .25 * size, 0, "bark");
    for (const side of [-1, 1])
      shape("branch", 0x755339, x + side * .17 * size, 1.03 * size, z,
        .11 * size, .65 * size, .11 * size, seed, "bark", 1, side * .65);
    if (snow) {
      for (let layer = 0; layer < 4; layer++) {
        const width = (1.32 - layer * .25) * size, y = (.98 + layer * .38) * size;
        shape("cone", color, x, y, z, width, 1.12 * size, width, seed + layer * .5);
        shape("cone", 0xe7eeeb, x, y + .17 * size, z, width * .8, .83 * size, width * .8, seed + layer * .5);
      }
    } else {
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.4 + seed, radius = i < 6 ? .36 : .18;
        shape("foliage", color, x + Math.cos(angle) * radius * size,
          (1.45 + (i % 3) * .25) * size, z + Math.sin(angle) * radius * size,
          (.88 + noise(seed + i) * .22) * size, .8 * size, .91 * size,
          angle, "foliage", .94 + i % 3 * .13);
        if (bloom && i % 3 === 0)
          shape("foliage", 0xddb9bc, x + Math.cos(angle) * .5 * size,
            (1.56 + i % 2 * .3) * size, z + Math.sin(angle) * .5 * size,
            .28 * size, .18 * size, .3 * size);
      }
    }
  }

  function atmosphere(scene, { art = "forest", weather, sky = 0x99b2b6, span = 20 } = {}) {
    const biomeWeather = { frost: "snow", storm: "rain", cliffs: "sand", mire: "mist", caldera: "embers" };
    const type = weather === "sun" ? art === "caldera" ? "embers" : "clear"
      : weather || biomeWeather[art] || "clear";
    const skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { zenith: { value: new THREE.Color(sky) },
        horizon: { value: new THREE.Color(type === "rain" ? 0xadb9bb : 0xe4ddca) },
        time: { value: 0 }, cloudCover: { value: type === "rain" ? .72 : .38 } },
      vertexShader: `varying vec3 skyDirection;
        void main() {
          skyDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `varying vec3 skyDirection;
        uniform vec3 zenith; uniform vec3 horizon;
        uniform float time; uniform float cloudCover;
        float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p) {
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
            mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
        }
        void main() {
          vec3 d=normalize(skyDirection);
          float elevation=max(d.y,0.);
          vec3 color=mix(horizon,zenith,smoothstep(0.,.85,elevation));
          vec2 p=d.xz/max(.16,d.y)*2.5+vec2(time*.012,0.);
          float cloud=noise(p)*.57+noise(p*2.03)*.28+noise(p*4.07)*.15;
          cloud=smoothstep(1.-cloudCover,1.08-cloudCover,cloud)*smoothstep(0.,.16,elevation);
          color=mix(color,mix(horizon,vec3(1.),.28),cloud*.8);
          float sun=max(dot(d,normalize(vec3(-.5,.55,-.7))),0.);
          color+=vec3(1.,.8,.5)*(pow(sun,350.)*.75+pow(sun,12.)*.12);
          gl_FragColor=vec4(color,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), skyMaterial);
    dome.name = "environment-sky";
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    scene.add(dome);
    const count = type === "rain" ? 180 : type === "snow" ? 110
      : ["sand", "embers", "mist"].includes(type) ? 70 : 0;
    const particleMaterial = new THREE.MeshBasicMaterial({
      color: { rain: 0xc3d4dd, snow: 0xf3f6f7, sand: 0xd7bc90, embers: 0xf8b56a, mist: 0xbdcdc5 }[type] || 0xffffff,
      transparent: true, opacity: type === "mist" ? .12 : type === "rain" ? .45 : .72,
      depthWrite: false
    });
    const particles = new THREE.InstancedMesh(type === "rain"
      ? new THREE.BoxGeometry(.012, .35, .012)
      : new THREE.SphereGeometry(type === "mist" ? .5 : .025, 6, 4), particleMaterial, count);
    particles.name = `environment-weather:${type}`;
    particles.frustumCulled = false;
    scene.add(particles);
    const matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 0, 1);
    const position = new THREE.Vector3(), scale = new THREE.Vector3();
    const wrap = (value, range) => ((value % range) + range) % range;
    function update(time, x = 0, z = 0, reducedMotion = false) {
      const t = reducedMotion ? 0 : time;
      windTime.value = t;
      skyMaterial.uniforms.time.value = t;
      dome.position.set(x, 0, z);
      for (let i = 0; i < count; i++) {
        const speed = type === "rain" ? 7 : type === "snow" ? .65 : type === "sand" ? .15 : -.35;
        position.set(x + wrap(noise(i * 7) * span + t * (type === "sand" ? 2 : .3), span) - span / 2,
          type === "mist" ? .2 + noise(i) * .35 : .12 + wrap(noise(i * 7 + 1) * 7 - t * speed, 7),
          z + wrap(noise(i * 7 + 2) * span + Math.sin(t * .4 + i) * .2, span) - span / 2);
        rotation.setFromAxisAngle(axis, type === "rain" ? -.18 : 0);
        scale.set(1, 1, 1);
        if (type === "mist") scale.set(2.4, .18, 1.3);
        matrix.compose(position, rotation, scale);
        particles.setMatrixAt(i, matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    }
    update(0);
    return { type, update, dispose() {
      for (const mesh of [dome, particles]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
        if (mesh.isInstancedMesh) mesh.dispose();
      }
    } };
  }

  return { geometry, material, tree, atmosphere };
})();
