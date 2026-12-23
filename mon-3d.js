const mon3d = (() => {
  const assets = new Map();
  const loader = new THREE.TextureLoader();
  const maxMaskSize = 96;
  const individuallySculptedForms = new Set([
    "glacidrake", "aurorawyrm", "sporkin", "venomuse", "toxiflora",
    "emberkit", "foliflare", "kitsunefall", "dunlet", "burrowl",
    "terraptor", "chipling", "grotesque", "gargoyleth", "fizzwick",
    "stormwick", "tempestwraith"
  ]);

  function filenameFor(form) {
    return String(form?.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function pointKey(x, y) {
    return `${x},${y}`;
  }

  function signedArea(points) {
    let area = 0;
    for (let index = 0; index < points.length; index++) {
      const current = points[index], next = points[(index + 1) % points.length];
      area += current[0] * next[1] - next[0] * current[1];
    }
    return area / 2;
  }

  function distanceToLine(point, start, end) {
    const dx = end[0] - start[0], dy = end[1] - start[1];
    const length = dx * dx + dy * dy;
    if (!length) return Math.hypot(point[0] - start[0], point[1] - start[1]);
    return Math.abs(dy * point[0] - dx * point[1] + end[0] * start[1] - end[1] * start[0]) /
      Math.sqrt(length);
  }

  function simplifyOpenLine(points, start, end, tolerance, keep) {
    let farthest = -1, greatest = tolerance;
    for (let index = start + 1; index < end; index++) {
      const distance = distanceToLine(points[index], points[start], points[end]);
      if (distance > greatest) {
        greatest = distance;
        farthest = index;
      }
    }
    if (farthest < 0) return;
    keep[farthest] = true;
    simplifyOpenLine(points, start, farthest, tolerance, keep);
    simplifyOpenLine(points, farthest, end, tolerance, keep);
  }

  function simplifyLoop(points) {
    if (points.length <= 8) return points;
    const line = [...points, points[0]];
    let opposite = 1, greatest = 0;
    for (let index = 1; index < points.length; index++) {
      const distance = (points[index][0] - points[0][0]) ** 2 +
        (points[index][1] - points[0][1]) ** 2;
      if (distance > greatest) {
        greatest = distance;
        opposite = index;
      }
    }
    const keep = Array(line.length).fill(false);
    keep[0] = true;
    keep[opposite] = true;
    keep[line.length - 1] = true;
    simplifyOpenLine(line, 0, opposite, .8, keep);
    simplifyOpenLine(line, opposite, line.length - 1, .8, keep);
    const simplified = line.filter((point, index) => keep[index]);
    simplified.pop();
    return simplified.length >= 4 ? simplified : points;
  }

  function contoursFromMask(mask, width, height) {
    const edges = [];
    const starts = new Map();
    function filled(x, y) {
      return x >= 0 && x < width && y >= 0 && y < height && mask[y * width + x];
    }
    function add(x, y, nx, ny, direction) {
      const edge = { x, y, nx, ny, direction, visited: false };
      edges.push(edge);
      const key = pointKey(x, y);
      if (!starts.has(key)) starts.set(key, []);
      starts.get(key).push(edge);
    }
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (!filled(x, y)) continue;
      if (!filled(x, y - 1)) add(x, y, x + 1, y, 0);
      if (!filled(x + 1, y)) add(x + 1, y, x + 1, y + 1, 1);
      if (!filled(x, y + 1)) add(x + 1, y + 1, x, y + 1, 2);
      if (!filled(x - 1, y)) add(x, y + 1, x, y, 3);
    }
    const loops = [];
    for (const first of edges) {
      if (first.visited) continue;
      const points = [];
      let edge = first, closed = false;
      for (let step = 0; edge && step <= edges.length; step++) {
        if (edge.visited) break;
        edge.visited = true;
        points.push([edge.x, edge.y]);
        const key = pointKey(edge.nx, edge.ny);
        if (key === pointKey(first.x, first.y)) {
          closed = true;
          break;
        }
        const candidates = (starts.get(key) || []).filter((candidate) => !candidate.visited);
        const turnOrder = [1, 0, 3, 2];
        candidates.sort((a, b) =>
          turnOrder.indexOf((a.direction - edge.direction + 4) % 4) -
          turnOrder.indexOf((b.direction - edge.direction + 4) % 4));
        edge = candidates[0];
      }
      if (!closed || points.length < 4) continue;
      const area = signedArea(points);
      if (area > width * height * .0008) loops.push({ points: simplifyLoop(points), area });
    }
    return loops.sort((a, b) => b.area - a.area).slice(0, 24).map((loop) => loop.points);
  }

  function prepareArtwork(image) {
    const sourceWidth = image.naturalWidth || image.width;
    const sourceHeight = image.naturalHeight || image.height;
    if (!sourceWidth || !sourceHeight) throw new Error("Mon artwork has no image dimensions.");
    const resize = Math.min(1, 128 / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * resize));
    const height = Math.max(1, Math.round(sourceHeight * resize));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, width, height);
    const imageData = context.getImageData(0, 0, width, height);
    const pixels = imageData.data;
    const edgeIndices = [];
    for (let x = 0; x < width; x++) {
      edgeIndices.push(x, (height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      edgeIndices.push(y * width, y * width + width - 1);
    }
    const edgeColors = new Map();
    for (const index of edgeIndices) {
      const offset = index * 4;
      if (pixels[offset + 3] < 16) continue;
      const red = pixels[offset], green = pixels[offset + 1], blue = pixels[offset + 2];
      const key = `${Math.floor(red / 32)},${Math.floor(green / 32)},${Math.floor(blue / 32)}`;
      const color = edgeColors.get(key) || { count: 0, red: 0, green: 0, blue: 0 };
      color.count++;
      color.red += red;
      color.green += green;
      color.blue += blue;
      edgeColors.set(key, color);
    }
    let background = null;
    for (const color of edgeColors.values())
      if (!background || color.count > background.count) background = color;
    const edgePixelCount = edgeColors.size
      ? edgeIndices.filter((index) => pixels[index * 4 + 3] >= 16).length
      : 0;
    const backgroundMask = new Uint8Array(width * height);
    if (background && background.count / edgePixelCount >= .6) {
      const red = background.red / background.count;
      const green = background.green / background.count;
      const blue = background.blue / background.count;
      const matchesBackground = (index) => {
        const offset = index * 4;
        return pixels[offset + 3] >= 16 &&
          Math.abs(pixels[offset] - red) <= 40 &&
          Math.abs(pixels[offset + 1] - green) <= 40 &&
          Math.abs(pixels[offset + 2] - blue) <= 40;
      };
      const queue = new Int32Array(width * height);
      let head = 0, tail = 0;
      function enqueue(index) {
        if (backgroundMask[index] || !matchesBackground(index)) return;
        backgroundMask[index] = 1;
        queue[tail++] = index;
      }
      edgeIndices.forEach(enqueue);
      while (head < tail) {
        const index = queue[head++];
        const x = index % width, y = Math.floor(index / width);
        if (x > 0) enqueue(index - 1);
        if (x + 1 < width) enqueue(index + 1);
        if (y > 0) enqueue(index - width);
        if (y + 1 < height) enqueue(index + width);
      }
      for (let index = 0; index < backgroundMask.length; index++)
        if (backgroundMask[index]) pixels[index * 4 + 3] = 0;
      if (tail) context.putImageData?.(imageData, 0, 0);
    }
    let left = width, top = height, right = -1, bottom = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 16) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
    if (right < left || bottom < top) {
      left = 0;
      top = 0;
      right = width - 1;
      bottom = height - 1;
    }
    const cropWidth = right - left + 1, cropHeight = bottom - top + 1;
    const artCanvas = document.createElement("canvas");
    artCanvas.width = cropWidth;
    artCanvas.height = cropHeight;
    artCanvas.getContext("2d").drawImage(canvas, left, top, cropWidth, cropHeight,
      0, 0, cropWidth, cropHeight);

    const maskScale = maxMaskSize / Math.max(cropWidth, cropHeight);
    const maskWidth = Math.max(8, Math.round(cropWidth * maskScale));
    const maskHeight = Math.max(8, Math.round(cropHeight * maskScale));
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = maskWidth;
    maskCanvas.height = maskHeight;
    const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });
    maskContext.drawImage(artCanvas, 0, 0, maskWidth, maskHeight);
    const maskPixels = maskContext.getImageData(0, 0, maskWidth, maskHeight).data;
    const mask = new Uint8Array(maskWidth * maskHeight);
    for (let index = 0; index < mask.length; index++)
      mask[index] = Number(maskPixels[index * 4 + 3] > 24);
    const contours = contoursFromMask(mask, maskWidth, maskHeight);
    if (!contours.length) contours.push([[0, 0], [maskWidth, 0], [maskWidth, maskHeight], [0, maskHeight]]);
    const scale = 1.55 / Math.max(cropWidth, cropHeight);
    const modelWidth = cropWidth * scale, modelHeight = cropHeight * scale;
    const shapes = contours.map((contour) => {
      const points = contour.map(([x, y]) =>
        [(x / maskWidth - .5) * modelWidth, (.5 - y / maskHeight) * modelHeight]);
      const shape = new THREE.Shape();
      shape.moveTo(points[0][0], points[0][1]);
      points.slice(1).forEach(([x, y]) => shape.lineTo(x, y));
      shape.closePath();
      return shape;
    });
    const geometry = new THREE.ExtrudeGeometry(shapes, {
      depth: .2, bevelEnabled: true, bevelSegments: 3, bevelSize: .035,
      bevelThickness: .035, curveSegments: 2
    });
    const positions = geometry.attributes.position, uvs = geometry.attributes.uv;
    for (let index = 0; index < positions.count; index++) {
      uvs.setXY(index,
        THREE.MathUtils.clamp((positions.getX(index) + modelWidth / 2) / modelWidth, 0, 1),
        THREE.MathUtils.clamp((positions.getY(index) + modelHeight / 2) / modelHeight, 0, 1));
    }
    uvs.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();

    const artTexture = new THREE.CanvasTexture(artCanvas);
    artTexture.colorSpace = THREE.SRGBColorSpace;
    artTexture.needsUpdate = true;
    const artPixels = artCanvas.getContext("2d", { willReadFrequently: true })
      .getImageData(0, 0, cropWidth, cropHeight).data;
    const reliefGeometry = new THREE.PlaneGeometry(modelWidth, modelHeight,
      maskWidth - 1, maskHeight - 1);
    const reliefPositions = reliefGeometry.attributes.position;
    const reliefUvs = reliefGeometry.attributes.uv;
    for (let index = 0; index < reliefPositions.count; index++) {
      const u = reliefUvs.getX(index), v = reliefUvs.getY(index);
      const pixelX = Math.min(cropWidth - 1, Math.round(u * (cropWidth - 1)));
      const pixelY = Math.min(cropHeight - 1, Math.round((1 - v) * (cropHeight - 1)));
      const pixel = (pixelY * cropWidth + pixelX) * 4;
      const luma = (artPixels[pixel] * .2126 + artPixels[pixel + 1] * .7152 +
        artPixels[pixel + 2] * .0722) / 255;
      const radial = Math.min(1, Math.hypot(u - .5, v - .5) * 1.4);
      reliefPositions.setZ(index, .245 + luma * .11 + (1 - radial) * .07);
    }
    reliefPositions.needsUpdate = true;
    reliefGeometry.computeVertexNormals();
    reliefGeometry.computeBoundingSphere();

    let r = 0, g = 0, b = 0, count = 0;
    const stride = Math.max(1, Math.floor(cropWidth * cropHeight / 8000));
    for (let pixel = 0; pixel < cropWidth * cropHeight; pixel += stride) {
      const index = pixel * 4;
      if (artPixels[index + 3] < 16) continue;
      r += artPixels[index];
      g += artPixels[index + 1];
      b += artPixels[index + 2];
      count++;
    }
    const sideColor = count
      ? new THREE.Color((Math.round(r / count) << 16) | (Math.round(g / count) << 8) |
        Math.round(b / count)).multiplyScalar(.48)
      : new THREE.Color(0x536178);
    return { geometry, reliefGeometry, artTexture, modelWidth, modelHeight, sideColor };
  }

  function install(instance, asset) {
    if (instance.released || !asset.geometry) return;
    if (instance.fallback) {
      instance.group.remove(instance.fallback);
      instance.fallback.material.dispose();
      instance.fallback = null;
    }
    const outline = new THREE.Mesh(asset.geometry, asset.outlineMaterial);
    outline.position.set(0, asset.modelHeight / 2 + asset.modelHeight * .02, -.035);
    outline.scale.set(1.04, 1.04, 1);
    outline.castShadow = true;
    outline.renderOrder = 1;
    const body = new THREE.Mesh(asset.geometry, [asset.frontMaterial, asset.sideMaterial]);
    body.position.y = asset.modelHeight / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    body.renderOrder = 2;
    const relief = new THREE.Mesh(asset.reliefGeometry, asset.frontMaterial);
    relief.position.y = asset.modelHeight / 2;
    relief.castShadow = true;
    relief.receiveShadow = true;
    relief.renderOrder = 3;
    relief.userData.reliefSurface = true;
    instance.group.add(outline, body, relief);
    instance.body = body;
    instance.group.userData.modelReady = true;
    if (instance.group.userData.displayHeight) resizeToHeight(instance.group);
  }

  function loadAsset(filename) {
    let asset = assets.get(filename);
    if (asset) return asset;
    asset = { instances: new Set(), geometry: null, failed: false };
    assets.set(filename, asset);
    const url = `art/${filename}.png`;
    asset.texture = loader.load(url, (texture) => {
      try {
        const model = prepareArtwork(texture.image);
        asset.geometry = model.geometry;
        asset.reliefGeometry = model.reliefGeometry;
        asset.surfaceTexture = model.artTexture;
        asset.modelWidth = model.modelWidth;
        asset.modelHeight = model.modelHeight;
        asset.frontMaterial = new THREE.MeshStandardMaterial({ map: model.artTexture,
          transparent: true, alphaTest: .035, roughness: .74, metalness: 0,
          side: THREE.DoubleSide });
        asset.sideMaterial = new THREE.MeshStandardMaterial({ color: model.sideColor,
          roughness: .78, side: THREE.DoubleSide });
        asset.outlineMaterial = new THREE.MeshBasicMaterial({ color: 0x18202d,
          side: THREE.DoubleSide });
        for (const instance of asset.instances) install(instance, asset);
      } catch (error) {
        asset.failed = true;
        console.error(`Could not build a 3D model from ${url}:`, error);
      }
    }, undefined, (error) => {
      asset.failed = true;
      console.error(`Could not load Mon artwork for a 3D model: ${url}`, error);
    });
    asset.texture.colorSpace = THREE.SRGBColorSpace;
    return asset;
  }

  function createFrostlet() {
    const group = new THREE.Group();
    group.name = "mon-model:frostlet";
    const geometries = new Set(), materials = new Map();
    function material(color, roughness = .66) {
      if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness }));
      return materials.get(color);
    }
    const ice = new THREE.MeshPhysicalMaterial({
      color: 0xa6e5fa, roughness: .12, metalness: 0, transmission: .68,
      thickness: .18, ior: 1.31, clearcoat: 1, clearcoatRoughness: .06
    });
    materials.set("ice", ice);
    const sphere = new THREE.SphereGeometry(1, 40, 28);
    const crystal = new THREE.OctahedronGeometry(1, 0);
    const cone = new THREE.ConeGeometry(1, 1, 8);
    const bar = new THREE.BoxGeometry(1, 1, 1);
    geometries.add(sphere);
    geometries.add(crystal);
    geometries.add(cone);
    geometries.add(bar);
    const torsoGeometry = sphere.clone();
    const torsoPositions = torsoGeometry.getAttribute("position");
    const torsoColors = [];
    const blue = new THREE.Color(0x91bde5), cream = new THREE.Color(0xe9eff5);
    for (let index = 0; index < torsoPositions.count; index++) {
      const x = Math.abs(torsoPositions.getX(index)), z = torsoPositions.getZ(index);
      const blend = THREE.MathUtils.smoothstep(z, .28, .75) *
        (1 - THREE.MathUtils.smoothstep(x, .35, .76));
      const color = blue.clone().lerp(cream, blend);
      torsoColors.push(color.r, color.g, color.b);
    }
    torsoGeometry.setAttribute("color", new THREE.Float32BufferAttribute(torsoColors, 3));
    geometries.add(torsoGeometry);
    const torsoMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .58 });
    const irisMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x238fc4, roughness: .2, clearcoat: .8, clearcoatRoughness: .12
    });
    const pupilMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x17335d, roughness: .16, clearcoat: .9, clearcoatRoughness: .08
    });
    materials.set("torso", torsoMaterial);
    materials.set("iris", irisMaterial);
    materials.set("pupil", pupilMaterial);
    function part(parent, geometry, color, name, position, scale) {
      const mesh = new THREE.Mesh(geometry, color.isMaterial ? color : material(color));
      mesh.name = name;
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      mesh.castShadow = color !== ice;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function ellipsoid(parent, color, name, position, scale) {
      return part(parent, sphere, color, name, position, scale);
    }
    function shapeGeometry(points, depth = .008, bevel = false) {
      const shape = new THREE.Shape();
      shape.moveTo(...points[0]);
      for (const point of points.slice(1)) shape.lineTo(...point);
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel,
        bevelThickness: .008, bevelSize: .008, bevelSegments: 1 });
      geometries.add(geometry);
      return geometry;
    }
    function tailGeometry() {
      const positions = [], indices = [];
      const rings = 20, segments = 16;
      for (let ring = 0; ring <= rings; ring++) {
        const t = ring / rings;
        const radius = .28 * Math.pow(1 - t, .8) + .002;
        const y = .02 + .06 * t + .32 * t * t;
        const z = -.78 * t;
        for (let segment = 0; segment <= segments; segment++) {
          const angle = segment * Math.PI * 2 / segments;
          positions.push(Math.cos(angle) * radius, y + Math.sin(angle) * radius * .85, z);
        }
      }
      for (let ring = 0; ring < rings; ring++) for (let segment = 0; segment < segments; segment++) {
        const a = ring * (segments + 1) + segment;
        const b = a + segments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      geometries.add(geometry);
      return geometry;
    }
    const body = new THREE.Group();
    body.name = "body";
    body.position.y = .53;
    group.add(body);
    part(body, torsoGeometry, torsoMaterial, "torso", [0, .04, -.12], [.45, .48, .63]);
    ellipsoid(body, 0xe9eff5, "throat", [0, .34, .27], [.245, .27, .12]);
    const head = new THREE.Group();
    head.name = "head";
    head.position.set(0, .55, .28);
    body.add(head);
    ellipsoid(head, 0x9bc7eb, "head-shape", [0, .05, 0], [.49, .37, .4]);
    ellipsoid(head, 0xb9d8ef, "muzzle", [0, -.16, .29], [.35, .17, .18]);
    const mouthShape = new THREE.Shape();
    mouthShape.moveTo(-.19, -.145);
    mouthShape.quadraticCurveTo(0, -.195, .19, -.145);
    mouthShape.quadraticCurveTo(.12, -.31, 0, -.32);
    mouthShape.quadraticCurveTo(-.12, -.31, -.19, -.145);
    const mouthGeometry = new THREE.ShapeGeometry(mouthShape, 12);
    geometries.add(mouthGeometry);
    const mouth = new THREE.Group();
    mouth.name = "mouth";
    mouth.position.y = -.145;
    head.add(mouth);
    part(mouth, mouthGeometry, 0x542d42, "mouth-interior", [0, .145, .478], [1, 1, 1]);
    ellipsoid(mouth, 0xf18a9a, "tongue", [0, -.123, .482], [.09, .04, .01]);
    const eyes = [];
    for (const side of [-1, 1]) {
      ellipsoid(head, 0x4f7298, "nostril", [side * .085, -.095, .461], [.018, .011, .009]);
      const eye = new THREE.Group();
      eye.name = side < 0 ? "left-eye" : "right-eye";
      eye.position.set(side * .215, .09, .33);
      eye.rotation.y = side * .25;
      eye.rotation.z = side * -.08;
      head.add(eye);
      eyes.push(eye);
      ellipsoid(eye, 0x21395e, "eye-outline", [0, 0, 0], [.125, .172, .05]);
      ellipsoid(eye, 0xf3f8fc, "eye-white", [0, 0, .025], [.107, .15, .043]);
      ellipsoid(eye, irisMaterial, "iris", [0, -.008, .059], [.081, .126, .03]);
      ellipsoid(eye, pupilMaterial, "pupil", [0, .035, .081], [.059, .085, .018]);
      ellipsoid(eye, 0xffffff, "eye-glint", [-.025, .078, .098], [.025, .032, .01]);
      ellipsoid(eye, 0xc9f7ff, "eye-glint", [.033, -.065, .087], [.016, .02, .009]);
      const cheek = part(head, crystal, ice, "cheek-crystal",
        [side * .44, -.105, .17], [.17, .095, .13]);
      cheek.rotation.z = side * .3;
      const cheekHighlight = part(head, crystal, 0xd7f8ff, "cheek-facet",
        [side * .475, -.075, .265], [.065, .035, .014]);
      cheekHighlight.rotation.z = side * .3;
      const ear = part(head, cone, 0x9bc7eb, "head-fin", [side * .4, .23, -.1], [.14, .3, .12]);
      ear.rotation.z = -side * 1.05;
      const lowerFin = part(head, cone, 0x8ab8df, "lower-head-fin",
        [side * .44, .09, -.12], [.11, .22, .1]);
      lowerFin.rotation.z = -side * 1.3;
    }
    const crown = new THREE.Group();
    crown.name = "snowflake-crown";
    crown.position.set(0, .585, .37);
    crown.rotation.x = -.18;
    head.add(crown);
    ellipsoid(head, 0x85b8d8, "crown-base", [0, .34, .2], [.19, .085, .2]);
    part(head, crystal, ice, "crown-anchor", [0, .405, .265], [.15, .12, .13]);
    for (const side of [-1, 1]) {
      const root = part(head, crystal, ice, "crown-root",
        [side * .11, .38, .22], [.08, .08, .11]);
      root.rotation.z = side * -.35;
    }
    const diamond = shapeGeometry([[0, .13], [.085, .015], [0, -.105], [-.085, .015]]);
    const gem = shapeGeometry([[0, .13], [.085, .015], [0, -.105], [-.085, .015]], .04, true);
    const facet = shapeGeometry([[0, .11], [.069, .015], [0, -.085], [-.025, .015]]);
    for (let index = 0; index < 6; index++) {
      const angle = index * Math.PI / 3;
      const tipWidth = index === 3 ? .6 : 1;
      const arm = part(crown, bar, 0x7db5d3, "snowflake-outline",
        [Math.sin(angle) * .15, Math.cos(angle) * .15, 0], [.07, .3, .025]);
      arm.rotation.z = -angle;
      const armLight = part(crown, bar, ice, "snowflake-arm",
        [Math.sin(angle) * .15, Math.cos(angle) * .15, .016], [.042, .29, .008]);
      armLight.rotation.z = -angle;
      const tip = part(crown, diamond, 0x75b2d2, "snowflake-tip-outline",
        [Math.sin(angle) * .32, Math.cos(angle) * .32, .02], [1.12 * tipWidth, 1.12, 1]);
      tip.rotation.z = -angle;
      const tipColor = part(crown, gem, ice, "snowflake-tip",
        [Math.sin(angle) * .32, Math.cos(angle) * .32, .028], [tipWidth, 1, 1]);
      tipColor.rotation.z = -angle;
      const tipFacet = part(crown, facet, 0xcaf5ff, "snowflake-facet",
        [Math.sin(angle) * .32, Math.cos(angle) * .32, .078], [tipWidth, 1, 1]);
      tipFacet.rotation.z = -angle;
    }
    part(crown, diamond, 0xe0f9ff, "snowflake-center", [0, 0, .09], [.7, .7, 1]);
    crown.traverse((part) => { part.castShadow = false; });
    const legs = [];
    for (const side of [-1, 1]) for (const front of [true, false]) {
      const leg = new THREE.Group();
      leg.name = `${side < 0 ? "left" : "right"}-${front ? "front" : "back"}-leg`;
      leg.position.set(side * .31, -.12, front ? .27 : -.43);
      body.add(leg);
      ellipsoid(leg, 0x92bfe6, "leg", [0, -.19, 0], [front ? .16 : .19, .28, .18]);
      ellipsoid(leg, 0xabcfea, "foot", [0, -.36, .07], [.18, .09, .21]);
      for (let toe = -1; toe <= 1; toe++)
        ellipsoid(leg, 0xf1f6fa, "claw", [toe * .095, -.39, .235], [.044, .045, .075]);
      legs.push({ leg, side, front });
    }
    const tail = new THREE.Group();
    tail.name = "tail";
    tail.position.set(0, -.02, -.63);
    body.add(tail);
    part(tail, tailGeometry(), 0x91bde5, "tail-shape", [0, 0, 0], [1, 1, 1]);
    for (let index = 0; index < 4; index++) {
      const spike = part(body, cone, ice, "back-crystal",
        [0, .49 - index * .035, -.15 - index * .19], [.13 - index * .015, .26 - index * .025, .12]);
      spike.rotation.x = -.3;
      const highlight = part(body, crystal, 0xc9f4ff, "back-crystal-facet",
        [.035, .5 - index * .05, -.13 - index * .19], [.035, .075 - index * .01, .045]);
      highlight.rotation.x = -.3;
      for (const side of [-1, 1]) {
        const marking = part(body, crystal, 0x5287ba, "back-marking",
          [side * .28, .31 - index * .025, -.16 - index * .17], [.065, .035, .08]);
        marking.rotation.z = side * .65;
      }
    }
    group.userData.modelReady = true;
    group.userData.frostlet = { body, head, eyes, mouth, legs, tail, geometries, materials };
    pose(group, 0);
    return group;
  }

  function createStarterModel(name) {
    const group = new THREE.Group();
    group.name = `mon-model:${filenameFor({ name })}`;
    const geometries = new Set(), materials = new Map(), legs = [];
    const sphere = new THREE.SphereGeometry(1, 32, 24);
    const cone = new THREE.ConeGeometry(1, 1, 12);
    const crystal = new THREE.OctahedronGeometry(1, 1);
    const stone = new THREE.DodecahedronGeometry(1, 0);
    const haloGeometry = new THREE.TorusGeometry(1, .035, 8, 48);
    geometries.add(sphere);
    geometries.add(cone);
    geometries.add(crystal);
    geometries.add(stone);
    geometries.add(haloGeometry);
    function material(color, roughness = .62, metalness = 0) {
      const key = `${color}:${roughness}:${metalness}`;
      if (!materials.has(key)) materials.set(key,
        new THREE.MeshStandardMaterial({ color, roughness, metalness }));
      return materials.get(key);
    }
    function part(parent, geometry, color, partName, position, scale, rotation = [0, 0, 0]) {
      const mesh = new THREE.Mesh(geometry, material(color));
      mesh.name = partName;
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function ball(parent, color, partName, position, scale) {
      return part(parent, sphere, color, partName, position, scale);
    }
    function fin(parent, color, partName, position, scale, rotation = [0, 0, 0]) {
      return part(parent, crystal, color, partName, position, scale, rotation);
    }
    function leafGeometry() {
      const shape = new THREE.Shape();
      shape.moveTo(0, -.5);
      shape.quadraticCurveTo(-.34, -.1, 0, .5);
      shape.quadraticCurveTo(.34, -.1, 0, -.5);
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: .055, bevelEnabled: true, bevelSegments: 2, bevelSize: .018,
        bevelThickness: .018, curveSegments: 8
      });
      geometries.add(geometry);
      return geometry;
    }
    function addLeaf(parent, color, partName, position, scale, rotation = [0, 0, 0]) {
      return part(parent, leafGeometry(), color, partName, position, scale, rotation);
    }
    function limb(parent, side, front, color, index) {
      const leg = new THREE.Group();
      leg.name = `${side < 0 ? "left" : "right"}-${front ? "front" : "back"}-leg`;
      leg.position.set(side * .28, -.18, front ? .32 : -.34);
      parent.add(leg);
      ball(leg, color, "leg-shape", [0, -.19, 0], [.13, .25, .14]);
      ball(leg, color, "foot", [0, -.38, .08], [.16, .08, .19]);
      legs.push({ leg, side, front, index });
      return leg;
    }
    function eyes(parent, color, scale = 1) {
      for (const side of [-1, 1]) {
        ball(parent, 0x29233e, "eye-outline", [side * .19, .035, .304],
          [.08 * scale, .115 * scale, .045]);
        ball(parent, color, "eye", [side * .19, .035, .34],
          [.058 * scale, .09 * scale, .035]);
        ball(parent, 0xffffff, "eye-glint", [side * .19 - .014, .075, .37],
          [.02, .024, .012]);
      }
    }
    const body = new THREE.Group();
    body.name = "body";
    group.add(body);
    let tail = null;
    const frostLine = ["glacidrake", "aurorawyrm"].includes(filenameFor({ name }));
    const mushroomLine = ["sporkin", "venomuse", "toxiflora"].includes(filenameFor({ name }));
    const birdLine = ["dunlet", "burrowl", "terraptor"].includes(filenameFor({ name }));
    const stoneLine = ["chipling", "grotesque", "gargoyleth"].includes(filenameFor({ name }));
    const stormLine = ["fizzwick", "stormwick", "tempestwraith"].includes(filenameFor({ name }));

    if (frostLine) {
      const grown = name !== "Glacidrake";
      const base = grown ? 0x8dbbe7 : 0x94c4ee;
      const deep = 0x344c82, pale = 0xe9f3ff, ice = 0x9feaff;
      const dragon = name === "Glacidrake";
      body.position.y = dragon ? .86 : 1.15;
      ball(body, base, "torso", [0, .05, -.12], dragon ? [.56, .47, .83] : [.5, .47, .72]);
      ball(body, pale, "chest", [0, .02, .34], [.32, .39, .24]);
      const neck = ball(body, base, "neck", [0, dragon ? .45 : .56, .24],
        dragon ? [.32, .7, .31] : [.28, .55, .28]);
      neck.rotation.x = -.16;
      ball(body, pale, "throat", [0, dragon ? .43 : .5, .45],
        dragon ? [.19, .57, .12] : [.17, .42, .12]);
      const head = new THREE.Group();
      head.name = "head";
      head.position.set(0, dragon ? 1.02 : 1.0, .42);
      body.add(head);
      ball(head, base, "head-shape", [0, 0, 0], [.42, .3, .39]);
      ball(head, pale, "muzzle", [0, -.12, .29], [.3, .15, .2]);
      eyes(head, 0x59a9ff, dragon ? .9 : 1.1);
      for (const side of [-1, 1]) {
        const horn = fin(head, ice, "ice-crown-spike",
          [side * .23, .28, -.03], [.11, .38, .12], [0, 0, side * -.48]);
        horn.material = material(ice, .22, .08);
        fin(head, 0xc3f3ff, "cheek-crystal",
          [side * .36, -.08, .14], [.16, .09, .11], [0, 0, side * .3]);
      }
      for (let index = 0; index < (dragon ? 7 : 5); index++) {
        const z = .35 - index * .2;
        fin(body, index % 2 ? ice : 0x5f9fd7, "back-ice-spike",
          [0, .44 - index * .018, z], [.13, .31 - index * .015, .18],
          [-.25, 0, index % 2 ? .12 : -.12]);
      }
      for (const side of [-1, 1]) for (const front of [true, false]) {
        const leg = limb(body, side, front, base, legs.length);
        for (let toe = -1; toe <= 1; toe++)
          fin(leg, pale, "ice-claw", [toe * .075, -.39, .22], [.035, .07, .09]);
        for (let shard = 0; shard < 2; shard++)
          fin(leg, ice, "ankle-crystal",
            [side * .1, -.12 + shard * .12, .04], [.055, .15, .07], [0, 0, side * .4]);
      }
      tail = new THREE.Group();
      tail.name = "tail";
      tail.position.set(0, -.02, -.75);
      body.add(tail);
      ball(tail, base, "tail-shape", [0, .08, -.4], [.2, .22, .58]);
      for (let index = 0; index < (dragon ? 3 : 5); index++)
        fin(tail, index % 2 ? ice : 0x64a9e2, "tail-ice-feather",
          [0, .1 + index * .025, -.34 - index * .16], [.12, .2, .25],
          [-.22, 0, (index - 1) * .06]);
      if (name === "Aurorawyrm") {
        const wing = new THREE.Group();
        wing.name = "aurora-wings";
        body.add(wing);
        for (const side of [-1, 1]) {
          for (let feather = 0; feather < 3; feather++) {
            const membrane = addLeaf(wing,
              [0x73d9ff, 0x8b9cff, 0xd493ef][feather], "aurora-wing-feather",
              [side * (.35 + feather * .17), .4 - feather * .08, -.05],
              [.48, .85 - feather * .09, .48],
              [side * -.2, side * -.14, side * -.65]);
            membrane.material = new THREE.MeshPhysicalMaterial({
              color: [0x73d9ff, 0x8b9cff, 0xd493ef][feather],
              roughness: .24, metalness: .12, transparent: true, opacity: .88,
              side: THREE.DoubleSide, clearcoat: .8
            });
            materials.set(`aurora-wing:${side}:${feather}`, membrane.material);
          }
        }
      }
    } else if (birdLine) {
      const chick = name === "Dunlet";
      const raptor = name === "Terraptor";
      const brown = chick ? 0xb77b4b : raptor ? 0x805034 : 0x9a6140;
      const featherColors = [0x9b6039, 0xc4814b, 0xe6c28a, 0x684433];
      body.position.y = chick ? .58 : raptor ? 1.12 : .88;
      ball(body, brown, "owl-body", [0, 0, -.05],
        chick ? [.39, .43, .43] : raptor ? [.5, .56, .57] : [.46, .5, .52]);
      ball(body, 0xf0dfbd, "feathered-bib", [0, -.08, .31],
        chick ? [.28, .3, .18] : [.34, .4, .2]);
      const head = new THREE.Group();
      head.name = "head";
      head.position.set(0, .34, .24);
      body.add(head);
      ball(head, brown, "owl-head", [0, 0, 0], chick ? [.38, .34, .34] : [.4, .33, .36]);
      ball(head, 0xf1dfbb, "facial-disk", [0, -.015, .19], [.31, .26, .12]);
      for (const side of [-1, 1]) {
        ball(head, 0xf1b84d, "eye-ring", [side * .145, .045, .3], [.105, .13, .045]);
        ball(head, 0x37291f, "eye", [side * .145, .045, .34], [.067, .095, .03]);
        ball(head, 0xffffff, "eye-glint", [side * .165, .085, .366], [.021, .028, .012]);
        fin(head, featherColors[0], "ear-tuft", [side * .26, .28, -.02],
          [.12, .25, .1], [0, 0, side * -.28]);
      }
      const beak = part(head, cone, 0x493b32, "hooked-beak",
        [0, -.08, .35], [.09, .16, .08], [Math.PI / 2, 0, Math.PI]);
      beak.material = material(0x493b32, .36);
      for (const side of [-1, 1]) {
        const wing = new THREE.Group();
        wing.name = side < 0 ? "left-wing" : "right-wing";
        wing.position.set(side * .32, .03, -.02);
        body.add(wing);
        wing.rotation.z = side * (chick ? .15 : -.08);
        const featherCount = chick ? 4 : raptor ? 7 : 6;
        for (let index = 0; index < featherCount; index++) {
          const length = chick ? .28 : raptor ? .57 : .46;
          addLeaf(wing, featherColors[index % featherColors.length], "layered-wing-feather",
            [side * (.04 + index * .035), .08 - index * .025, -.03 - index * .045],
            [.15, length - index * .035, .6],
            [0, side * .14, side * (.28 + index * .08)]);
        }
      }
      const legCount = raptor ? 3 : 2;
      for (const side of [-1, 1]) {
        const leg = limb(body, side, true, 0x554237, legs.length);
        leg.position.set(side * .2, -.28, .18);
        for (let toe = -1; toe <= 1; toe++)
          fin(leg, 0x312c29, "curved-owl-talon",
            [toe * .09, -.38, .19 + Math.abs(toe) * -.025], [.055, .1, .12]);
        for (let feather = 0; feather < legCount; feather++)
          addLeaf(body, featherColors[(feather + 1) % featherColors.length],
            "tail-feather", [side * feather * .08, .02, -.4 - feather * .11],
            [.13, chick ? .25 : .38, .5], [0, side * .12, side * .3]);
      }
      if (raptor) {
        for (let index = 0; index < 3; index++)
          fin(body, featherColors[index], "brow-plume", [0, .45 + index * .055, .27],
            [.12, .31, .11], [0, 0, (index - 1) * .28]);
      }
    } else if (stoneLine) {
      const pebble = name === "Chipling";
      const winged = name !== "Chipling";
      const awakened = name === "Gargoyleth";
      const granite = pebble ? 0xaaa79d : awakened ? 0x777e8d : 0x8e929e;
      const shadowStone = 0x555e72, moss = 0x71865b;
      body.position.y = pebble ? .58 : awakened ? 1.15 : .92;
      part(body, pebble ? stone : new THREE.BoxGeometry(1, 1, 1), granite,
        "stone-torso", [0, .02, 0], pebble ? [.4, .39, .35] : [.63, .67, .42]);
      if (!pebble) geometries.add(body.children[0].geometry);
      ball(body, granite, "stone-head", [0, .52, .1],
        awakened ? [.38, .33, .34] : [.34, .31, .31]);
      for (const side of [-1, 1]) {
        fin(body, granite, "stone-ear", [side * .3, .75, .02],
          [.12, .28, .12], [0, 0, side * -.42]);
        ball(body, awakened ? 0x55d7ff : 0x121a27, "glowing-guardian-eye",
          [side * .15, .55, .4], [.08, .11, .04]);
        fin(body, shadowStone, "shoulder-stone", [side * .48, .24, .04],
          [.24, .29, .22], [0, 0, side * .25]);
        const leg = limb(body, side, true, granite, legs.length);
        leg.position.set(side * .25, -.36, .12);
        if (awakened)
          fin(leg, shadowStone, "greave-stone", [0, -.17, .01],
            [.16, .24, .16], [0, 0, side * .18]);
      }
      for (let index = 0; index < (awakened ? 7 : pebble ? 2 : 4); index++) {
        const angle = index * Math.PI * 2 / (awakened ? 7 : pebble ? 2 : 4);
        const shard = fin(body, index % 2 ? granite : shadowStone, "back-stone-shard",
          [Math.sin(angle) * .18, .16 + (index % 2) * .11, -.23],
          [.17, awakened ? .3 : .21, .14], [0, 0, -angle]);
        shard.rotation.x = -.3;
      }
      for (const side of [-1, 1]) {
        ball(body, moss, "moss-patch", [side * .36, .46, .18], [.18, .05, .12]);
        if (winged) {
          const wing = new THREE.Group();
          wing.name = side < 0 ? "left-stone-wing" : "right-stone-wing";
          wing.position.set(side * .44, .42, -.14);
          body.add(wing);
          wing.rotation.z = side * -.2;
          for (let index = 0; index < (awakened ? 4 : 3); index++)
            fin(wing, index % 2 ? granite : shadowStone, "bat-wing-stone-finger",
              [side * (.14 + index * .12), .13 - index * .07, 0],
              [.11, .42 - index * .045, .08],
              [0, 0, side * (.35 + index * .2)]);
        }
      }
      if (awakened) {
        const halo = part(body, haloGeometry, 0x83ceff, "ruin-guardian-halo",
          [0, 1.05, -.13], [.52, .52, .1]);
        halo.material = new THREE.MeshStandardMaterial({
          color: 0x91d9ff, emissive: 0x2879bd, emissiveIntensity: 1.5,
          metalness: .4, roughness: .26
        });
        materials.set("ruin-halo", halo.material);
      }
    } else if (stormLine) {
      const spark = name === "Fizzwick";
      const wraith = name === "Tempestwraith";
      const glow = 0xffdf78, storm = 0x777ba8, deep = 0x333850;
      body.position.y = spark ? .85 : wraith ? 1.25 : 1;
      if (spark) {
        ball(body, 0xfff0a3, "spark-orb", [0, 0, 0], [.48, .48, .43]);
        ball(body, 0xffd64b, "glowing-eye", [-.16, .05, .36], [.105, .14, .055]);
        ball(body, 0xffd64b, "glowing-eye", [.16, .05, .36], [.105, .14, .055]);
        ball(body, deep, "smile", [0, -.15, .4], [.07, .025, .02]);
        for (const side of [-1, 1]) {
          fin(body, glow, "spark-flame", [side * .22, .39, 0],
            [.1, .28, .1], [0, 0, side * -.4]);
          fin(body, glow, "electric-arc", [side * .5, .06, -.02],
            [.06, .4, .06], [0, 0, side * .5]);
        }
        fin(body, glow, "crown-flame", [0, .55, -.04], [.14, .36, .12]);
      } else {
        const hood = new THREE.Group();
        hood.name = "storm-hood";
        body.add(hood);
        ball(hood, storm, "hood-shell", [0, .35, -.02],
          wraith ? [.56, .48, .4] : [.47, .4, .37]);
        ball(hood, deep, "shadowed-face", [0, .29, .29],
          wraith ? [.35, .35, .12] : [.3, .29, .11]);
        for (const side of [-1, 1])
          ball(hood, glow, "spirit-eye", [side * .13, .33, .405],
            [.07, .12, .035]);
        const torso = ball(body, storm, "floating-wraith-body",
          [0, -.05, -.03], wraith ? [.55, .65, .35] : [.39, .5, .3]);
        torso.rotation.z = Math.PI;
        fin(body, glow, "storm-emblem", [0, .03, .34], [.11, .17, .035]);
        for (const side of [-1, 1]) {
          const arm = new THREE.Group();
          arm.name = side < 0 ? "left-spectral-arm" : "right-spectral-arm";
          arm.position.set(side * .35, .05, .04);
          body.add(arm);
          fin(arm, storm, "spectral-sleeve", [side * .19, -.03, 0],
            [.16, .42, .15], [0, 0, side * .72]);
          for (let finger = 0; finger < 3; finger++)
            fin(arm, 0xc8d7f0, "spectral-finger",
              [side * (.31 + finger * .04), -.24 - finger * .04, .05],
              [.035, .15, .035], [0, 0, side * (.4 + finger * .12)]);
        }
        const robe = addLeaf(body, storm, "storm-robe-tail",
          [0, -.52, -.08], wraith ? [.66, .75, .85] : [.48, .56, .75],
          [0, 0, Math.PI]);
        robe.material = material(storm, .92);
        if (wraith) {
          const lantern = new THREE.Group();
          lantern.name = "storm-lantern";
          lantern.position.set(.66, -.03, .22);
          body.add(lantern);
          const frame = part(lantern, haloGeometry, 0x826b45, "lantern-frame",
            [0, 0, 0], [.24, .33, .24]);
          frame.rotation.y = Math.PI / 2;
          ball(lantern, glow, "lantern-light", [0, 0, .03], [.12, .17, .12]);
          for (const side of [-1, 1])
            fin(lantern, 0x806848, "lantern-spire",
              [side * .17, .18, 0], [.04, .13, .04]);
        }
        const halo = part(body, haloGeometry, glow, "storm-halo",
          [0, .92, -.2], [.56, .56, .08]);
        halo.rotation.x = .18;
        halo.material = new THREE.MeshStandardMaterial({
          color: 0xffe083, emissive: 0xd58b23, emissiveIntensity: 1.3,
          metalness: .22, roughness: .3
        });
        materials.set("storm-halo", halo.material);
      }
    } else if (mushroomLine) {
      const small = name === "Sporkin";
      const queen = name === "Toxiflora";
      body.position.y = small ? .62 : queen ? 1.3 : 1;
      const skin = 0xf2d9c4, purple = 0x61427f, magenta = 0xda65ce;
      ball(body, skin, "body-core", [0, 0, 0], small ? [.34, .38, .3] : queen ? [.37, .52, .3] : [.28, .42, .24]);
      const head = new THREE.Group();
      head.name = "head";
      head.position.set(0, small ? .32 : queen ? .88 : .7, .04);
      body.add(head);
      ball(head, skin, "face", [0, 0, .02], small ? [.34, .3, .28] : [.25, .3, .23]);
      eyes(head, 0xaa63d9, small ? 1.2 : .92);
      ball(head, 0x7d3b83, "smile", [0, -.14, .285], [.07, .025, .014]);
      const capY = small ? .28 : queen ? .31 : .32;
      const cap = ball(head, purple, "mushroom-cap", [0, capY, -.01],
        small ? [.65, .22, .51] : [.5, .2, .43]);
      cap.rotation.x = -.08;
      ball(head, 0x9874a8, "cap-underside", [0, capY - .1, .06],
        small ? [.55, .07, .42] : [.42, .06, .34]);
      const spots = small ? 7 : 5;
      for (let index = 0; index < spots; index++) {
        const angle = index * Math.PI * 2 / spots;
        ball(head, index % 2 ? 0xf9a8f4 : 0xffc7fa, "glowing-mushroom-spot",
          [Math.cos(angle) * .38, capY + .07 + Math.sin(angle) * .045, Math.sin(angle) * .27],
          [.075, .045, .06]);
      }
      if (small) {
        for (const side of [-1, 1]) {
          const arm = limb(body, side, true, skin, legs.length);
          arm.position.set(side * .3, -.01, .04);
          arm.rotation.z = side * -.45;
          ball(body, skin, "short-foot", [side * .19, -.34, .06], [.13, .13, .18]);
        }
      } else {
        for (const side of [-1, 1]) {
          const arm = new THREE.Group();
          arm.name = side < 0 ? "left-arm" : "right-arm";
          arm.position.set(side * .3, .38, .02);
          body.add(arm);
          ball(arm, skin, "arm-shape", [side * .1, -.16, .03], [.1, .28, .11]);
          arm.rotation.z = side * -.24;
          const leg = new THREE.Group();
          leg.name = side < 0 ? "left-leg" : "right-leg";
          leg.position.set(side * .15, -.34, .02);
          body.add(leg);
          ball(leg, skin, "leg-shape", [0, -.12, .03], [.1, .25, .11]);
          legs.push({ leg, side, front: true, index: legs.length });
        }
        const petals = queen ? 12 : 7;
        for (let index = 0; index < petals; index++) {
          const angle = index * Math.PI * 2 / petals;
          const radius = queen ? .48 : .32;
          addLeaf(body, index % 2 ? 0x682f86 : magenta,
            queen ? "royal-flower-skirt-petal" : "petal-skirt",
            [Math.sin(angle) * radius, -.13, Math.cos(angle) * .16],
            [queen ? .34 : .26, queen ? .72 : .5, .8],
            [Math.cos(angle) * .18, 0, -angle]);
        }
        const wings = new THREE.Group();
        wings.name = "fairy-wings";
        wings.position.set(0, .37, -.2);
        body.add(wings);
        for (const side of [-1, 1]) for (let pair = 0; pair < 2; pair++)
          addLeaf(wings, pair ? 0xc58bda : 0xa9d9ed, "fairy-wing",
            [side * (.27 + pair * .05), pair ? -.16 : .18, 0],
            [pair ? .4 : .34, pair ? .65 : .55, .5],
            [0, side * .28, side * (pair ? -.65 : -.48)]);
        if (queen) {
          for (const side of [-1, 1]) {
            const vine = fin(body, 0x3c754d, "thorn-vine",
              [side * .53, .2, -.02], [.09, .62, .08], [0, 0, side * .62]);
            vine.material = material(0x3c754d, .72);
            fin(vine, 0x9f4b77, "vine-thorn", [side * .7, .28, .1],
              [.07, .22, .07], [0, 0, side * .5]);
          }
          const bloom = new THREE.Group();
          bloom.name = "crown-bloom";
          head.add(bloom);
          for (let index = 0; index < 5; index++) {
            const angle = index * Math.PI * 2 / 5;
            addLeaf(bloom, index % 2 ? magenta : 0xf09add, "crown-petal",
              [Math.sin(angle) * .12, .3 + Math.cos(angle) * .07, .03],
              [.19, .33, .9], [0, 0, -angle]);
          }
          ball(bloom, 0xffd77b, "crown-pollen", [0, .31, .12], [.1, .1, .08]);
        }
      }
    } else {
      const baby = name === "Emberkit";
      const mature = name === "Kitsunefall";
      const orange = baby ? 0xd77a37 : mature ? 0xc94b27 : 0xdf6530;
      const cream = 0xf4e4c5, leafGreen = 0x718a45;
      body.position.y = baby ? .55 : mature ? 1.1 : .86;
      ball(body, orange, "torso", [0, 0, -.08],
        baby ? [.39, .34, .57] : mature ? [.48, .46, .71] : [.45, .4, .65]);
      ball(body, cream, "chest", [0, .03, .31], [.25, .3, .19]);
      const head = new THREE.Group();
      head.name = "head";
      head.position.set(0, .3, .43);
      body.add(head);
      ball(head, orange, "head-shape", [0, .04, .02], [.34, .3, .34]);
      ball(head, cream, "muzzle", [0, -.1, .27], [.25, .13, .17]);
      eyes(head, 0x9c542b, .9);
      for (const side of [-1, 1]) {
        const ear = addLeaf(head, leafGreen, "leaf-ear",
          [side * .2, .38, -.04], [.23, .64, .62],
          [side * -.16, 0, side * -.22]);
        addLeaf(ear, 0xc6aa69, "leaf-ear-center", [0, 0, .08],
          [.12, .42, .36], [0, 0, 0]);
      }
      for (const side of [-1, 1]) for (const front of [true, false]) {
        const leg = limb(body, side, front, baby ? orange : 0x664332, legs.length);
        if (front) ball(leg, cream, "ankle-fur", [0, -.24, .01], [.14, .11, .13]);
      }
      const tailCount = mature ? 9 : baby ? 1 : 3;
      tail = new THREE.Group();
      tail.name = "tail";
      tail.position.set(0, .03, -.53);
      body.add(tail);
      for (let index = 0; index < tailCount; index++) {
        const angle = tailCount === 1 ? 0 : (index / (tailCount - 1) - .5) * 1.5;
        const tailPart = ball(tail, orange, mature ? "nine-tail-flame" : "flame-tail",
          [Math.sin(angle) * (mature ? .42 : .12), mature ? .12 : .08,
            -.15 - Math.cos(angle) * (mature ? .15 : .07)],
          [mature ? .19 : .2, mature ? .24 : .22, mature ? .72 : .78]);
        tailPart.rotation.x = -.5;
        tailPart.rotation.y = angle;
        fin(tail, index % 2 ? 0xffbd46 : 0xff7138, "tail-flame-tip",
          [Math.sin(angle) * (mature ? .48 : .13), mature ? .31 : .26,
            -.5 - Math.cos(angle) * .16], [.09, .3, .12], [0, 0, angle * .35]);
      }
      if (!baby) {
        for (let index = 0; index < (mature ? 11 : 7); index++) {
          const angle = index * Math.PI * 2 / (mature ? 11 : 7);
          addLeaf(body, index % 2 ? 0xd9412b : 0xf19a38, "autumn-mane-feather",
            [Math.sin(angle) * .32, .18, .24 + Math.cos(angle) * .16],
            [.2, .38, .5], [0, 0, -angle]);
        }
      } else {
        for (const side of [-1, 1])
          addLeaf(body, leafGreen, "shoulder-leaf",
            [side * .28, .2, .32], [.2, .38, .5], [0, side * .25, side * -.8]);
      }
    }
    group.userData.modelReady = true;
    group.userData.starterModel = { body, legs, tail, restY: body.position.y, geometries, materials };
    pose(group, 0);
    return group;
  }

  function pose(group, time, walking = false, attack = 0) {
    const model = group?.userData?.frostlet;
    if (!model) {
      const starter = group?.userData?.starterModel;
      if (starter) {
        const stride = walking ? Math.sin(time * 9) : 0;
        const lunge = Math.sin(Math.max(0, Math.min(1, attack)) * Math.PI);
        starter.body.position.y = starter.restY + Math.sin(time * 2.4) * .012 +
          Math.abs(stride) * .02 + lunge * .06;
        starter.body.rotation.x = -lunge * .1;
        starter.legs.forEach(({ leg, side, front, index }) => {
          leg.rotation.x = stride * .38 * side * (front ? 1 : -1) +
            (walking ? Math.sin(time * 9 + index) * .05 : 0);
        });
        if (starter.tail) starter.tail.rotation.x = Math.sin(time * (walking ? 7 : 2)) *
          (walking ? .12 : .055);
        return;
      }
      if (!group?.userData?.mon3dInstance) return;
      const stride = walking ? Math.sin(time * 9) : 0;
      for (const visual of group.children) {
        visual.userData.restY ??= visual.position.y;
        visual.position.y = visual.userData.restY + (walking ? Math.abs(stride) * .045 : Math.sin(time * 2.4) * .008);
        visual.rotation.z = stride * .045;
      }
      return;
    }
    const stride = walking ? Math.sin(time * 9) : 0;
    const lunge = Math.sin(Math.max(0, Math.min(1, attack)) * Math.PI);
    const blink = Math.max(0, 1 - Math.abs(time % 4.8 - 3.4) / .12);
    for (const eye of model.eyes) eye.scale.y = 1 - blink * .96;
    const mouthClose = Math.max(0, 1 - Math.abs(time % 5.2 - 2.8) / .55);
    model.mouth.scale.y = Math.min(1, .7 - mouthClose * .65 + lunge * .3);
    model.body.position.y = .53 + Math.sin(time * 2.4) * .012 + Math.abs(stride) * .025 + lunge * .08;
    model.body.position.z = lunge * .18;
    model.body.rotation.x = -lunge * .15;
    model.head.rotation.x = Math.sin(time * 2.4) * .025 - lunge * .12;
    model.tail.rotation.z = Math.sin(time * (walking ? 7 : 2)) * (walking ? .18 : .08);
    for (const { leg, side, front } of model.legs)
      leg.rotation.x = stride * .48 * side * (front ? 1 : -1) - (front ? lunge * .3 : 0);
  }

  function create(form) {
    const filename = filenameFor(form);
    if (!filename) return null;
    if (filename === "frostlet") return createFrostlet();
    if (individuallySculptedForms.has(filename))
      return createStarterModel(String(form?.name || ""));
    const asset = loadAsset(filename);
    const group = new THREE.Group();
    group.name = `mon-model:${filename}`;
    const instance = { asset, group, released: false, fallback: null, body: null };
    asset.instances.add(instance);
    group.userData.mon3dInstance = instance;
    if (asset.geometry) {
      install(instance, asset);
    } else {
      const fallbackMaterial = new THREE.SpriteMaterial({ map: asset.texture,
        transparent: true, alphaTest: .025, depthWrite: true });
      const fallback = new THREE.Sprite(fallbackMaterial);
      fallback.scale.set(1.35, 1.35, 1);
      fallback.position.y = .675;
      group.add(fallback);
      instance.fallback = fallback;
    }
    return group;
  }

  function resizeToHeight(group) {
    group.scale.setScalar(1);
    group.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(group);
    const height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height <= 0) throw new Error("Cannot size a Mon model with no height.");
    group.scale.setScalar(group.userData.displayHeight / height);
  }

  function setDisplayHeight(group, height) {
    if (!group || !Number.isFinite(height) || height <= 0)
      throw new Error("Mon display height must be a positive number.");
    group.userData.displayHeight = height;
    resizeToHeight(group);
  }

  function release(group) {
    const frostlet = group?.userData?.frostlet;
    const customModel = frostlet || group?.userData?.starterModel;
    if (customModel) {
      customModel.geometries.forEach((geometry) => geometry.dispose());
      customModel.materials.forEach((material) => material.dispose());
      group.removeFromParent();
      group.clear();
      delete group.userData.frostlet;
      delete group.userData.starterModel;
      return;
    }
    const instance = group?.userData?.mon3dInstance;
    if (!instance || instance.released) return;
    instance.released = true;
    instance.asset.instances.delete(instance);
    if (instance.fallback) instance.fallback.material.dispose();
    group.removeFromParent();
    group.clear();
    delete group.userData.mon3dInstance;
  }

  return { create, release, filenameFor, pose, setDisplayHeight };
})();
