const mon3d = (() => {
  const assets = new Map();
  const loader = new THREE.TextureLoader();
  const maxMaskSize = 96;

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
    const pixels = context.getImageData(0, 0, width, height).data;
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
      depth: .14, bevelEnabled: true, bevelSegments: 2, bevelSize: .025,
      bevelThickness: .025, curveSegments: 2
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
      reliefPositions.setZ(index, .18 + luma * .07 + (1 - radial) * .025);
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
          transparent: true, alphaTest: .035, roughness: .82, metalness: 0,
          side: THREE.DoubleSide });
        asset.sideMaterial = new THREE.MeshToonMaterial({ color: model.sideColor, side: THREE.DoubleSide });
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

  function create(form) {
    const filename = filenameFor(form);
    if (!filename) return null;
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

  function release(group) {
    const instance = group?.userData?.mon3dInstance;
    if (!instance || instance.released) return;
    instance.released = true;
    instance.asset.instances.delete(instance);
    if (instance.fallback) instance.fallback.material.dispose();
    group.removeFromParent();
    group.clear();
    delete group.userData.mon3dInstance;
  }

  return { create, release, filenameFor };
})();
