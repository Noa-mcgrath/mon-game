const fernlightWorld = (() => {
  const skins = { light: "#f5d2b7", warm: "#dfad88", tan: "#c58d65", brown: "#956044", deep: "#603b31" };
  const hairs = { brown: "#583b30", black: "#24242b", blond: "#d8b15f", auburn: "#9b5135", silver: "#c9ced1" };
  const defaultAvatar = { style: "boy", age: 13, skin: "warm", hair: "brown" };
  const moves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const houseBlocked = new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
    "0,1", "1,1", "2,1", "7,1", "8,1", "9,1", "0,2", "1,2", "2,2", "8,2", "9,2",
    "0,3", "9,3", "0,4", "9,4", "0,5", "1,5", "2,5", "3,5", "5,5", "6,5", "7,5", "8,5", "9,5"]);
  const blocked = {
    house: houseBlocked, "neighbor-house": houseBlocked, lab: houseBlocked,
    nursery: houseBlocked, shop: houseBlocked, gym: new Set(),
    town: new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
      "1,1", "2,1", "4,1", "5,1", "7,1", "8,1", "0,4", "0,5", "9,5"]),
    region: new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
      "2,1", "3,1", "6,1", "7,1", "0,5", "9,5"])
  };
  const actions = {
    house: { "4,5": "leave-house", "5,2": "asteriastorage" },
    "neighbor-house": { "4,5": "leave-neighbor-house" },
    lab: { "4,5": "leave-lab", "5,2": "professor" },
    nursery: { "4,5": "leave-building", "5,2": "nursery-counter", "7,2": "asteriastorage" },
    shop: { "4,5": "leave-building", "5,2": "shop-counter" },
    gym: { "4,9": "leave-building", "5,2": "gym-leader" },
    town: { "1,5": "enter-house", "5,2": "enter-lab", "9,2": "nursery", "13,2": "monstore", "9,3": "route",
      "3,5": "neighbor", "6,5": "neighbor", "8,5": "neighbor" }
  };
  const neighborhoodBlocked = new Set(["1,4", "3,4", "6,4", "8,4"]);
  const regionTownBuildings = new Set(["2,1", "3,1", "5,1", "6,1", "1,4", "3,4", "6,4", "8,4"]);
  const interiorFurniture = { lab: new Set(["7,2"]) };
  const outdoorSize = { width: 20, height: 12 };
  const householdNames = ["Willow", "Reed", "Ashford"];
  const frontMailbox = (x, y) => ({ x: x + 1, y: y + 1 });
  const gymThemes = {
    fields: { name: "Fields", floor: "#476c46", wall: "#abc49a", accent: "#d8d27b", feature: "#78aa58", motif: "leaves", leader: { style: "girl", skin: "warm", hair: "#527a45", jacket: "#568052", accent: "#e8d88c", haircut: "petals" } },
    tide: { name: "Tidal", floor: "#315f77", wall: "#a7ccd3", accent: "#a5e1dc", feature: "#4fb4c4", motif: "waves", leader: { style: "girl", skin: "tan", hair: "#397f9a", jacket: "#236e8a", accent: "#b1e6e4", haircut: "waves" } },
    frost: { name: "Frost", floor: "#6d929f", wall: "#d4e6e9", accent: "#eafaff", feature: "#a4e1f4", motif: "crystals", leader: { style: "boy", skin: "light", hair: "#c8ecf3", jacket: "#598aa8", accent: "#e8faff", haircut: "crystals" } },
    stone: { name: "Stone", floor: "#756653", wall: "#c5b495", accent: "#e5c789", feature: "#aa9270", motif: "pillars", leader: { style: "girl", skin: "brown", hair: "#594237", jacket: "#89715c", accent: "#e0bd85", haircut: "rock" } },
    bell: { name: "Bell", floor: "#80637c", wall: "#e1cbdc", accent: "#f4d986", feature: "#db9ebf", motif: "bells", leader: { style: "boy", skin: "light", hair: "#b876a5", jacket: "#a46998", accent: "#f5dc8e", haircut: "bells" } },
    storm: { name: "Storm", floor: "#454e6c", wall: "#a2aab8", accent: "#ffe87a", feature: "#8da9d1", motif: "bolts", leader: { style: "girl", skin: "deep", hair: "#d7c554", jacket: "#495775", accent: "#ffdf57", haircut: "bolts" } },
    caldera: { name: "Caldera", floor: "#563d39", wall: "#9b7160", accent: "#ffb453", feature: "#eb713d", motif: "flames", leader: { style: "boy", skin: "tan", hair: "#c7492d", jacket: "#713d36", accent: "#ffab42", haircut: "flames" } },
    toxin: { name: "Toxin", floor: "#50485e", wall: "#a596b1", accent: "#b7e47e", feature: "#a879c4", motif: "bubbles", leader: { style: "girl", skin: "warm", hair: "#804c9c", jacket: "#5c426b", accent: "#b4e478", haircut: "coils" } }
  };
  Object.entries(gymThemes).forEach(([badgeId, theme]) => { theme.badgeId = badgeId; });
  const gymBadgeImages = new Map();
  function gymTheme(world, areas) {
    const area = areas.find((entry) => entry.id === world?.returnPosition?.place);
    const badge = area?.landmarks?.find((entry) => entry.kind === "gym")?.badgeId;
    return gymThemes[badge] || gymThemes.fields;
  }
  const avatarScale = .4;
  function avatarScaleFor(scene) {
    return isInterior(scene) ? .6 : avatarScale;
  }

  function buildingsAt(scene, place = null) {
    if (scene !== "town" && !(scene === "region" && place?.kind === "town")) return [];
    const location = scene === "town" ? "Fernlight" : place.name || "Town";
    const homes = [3, 6, 8].map((x, index) => ({
      x, y: 5, kind: "home", owner: `${householdNames[index]} family`,
      title: `${householdNames[index]} House`,
      mailbox: frontMailbox(x, 5)
    }));
    const buildings = scene === "town"
      ? [{ x: 1, y: 5, kind: "home", owner: "Your family", title: "Your home", mailbox: frontMailbox(1, 5) },
        { x: 5, y: 2, kind: "lab", title: "Professor Narsturk's Field Lab" },
        { x: 9, y: 2, kind: "nursery", title: `${location} Nursery` },
        { x: 13, y: 2, kind: "shop", title: `${location} Monstore` }]
      : [{ x: 3, y: 2, kind: "nursery", title: `${location} Nursery` },
        ...(place.landmarks || []).filter((entry) => entry.kind === "gym").map((entry) => ({
          x: entry.x, y: entry.y, kind: "gym", title: `${entry.title} - ${location}`
        })),
        { x: 10, y: 2, kind: "shop", title: `${location} Monstore` }];
    return [...buildings, ...homes];
  }

  function mailboxAt(scene, x, y, place = null) {
    return buildingsAt(scene, place).find((building) => building.mailbox?.x === x && building.mailbox.y === y) || null;
  }

  function interiorBuilding(world, areas) {
    const origin = world.returnPosition;
    if (!origin) return null;
    const place = areas.find((area) => area.id === origin.place);
    return buildingsAt(origin.scene, place).find((building) => building.x === origin.x && building.y === origin.y) || null;
  }
  const grassPatchSpots = {
    forest: [[8, 1], [14, 2], [6, 4], [16, 1], [8, 8]],
    water: [[8, 1], [14, 2], [6, 4], [2, 4]],
    frost: [[8, 1], [14, 2], [6, 4]],
    cliffs: [[8, 1], [14, 2]],
    bellvine: [[8, 1], [14, 2], [6, 4], [16, 1], [8, 8], [12, 10], [2, 9]],
    storm: [[8, 1], [14, 2], [6, 4], [16, 1]],
    mire: [[8, 1], [14, 2], [6, 4], [16, 1], [8, 8], [12, 10]],
    caldera: [[8, 1], [14, 2]]
  };
  const randomEncounterRules = Object.freeze({ grassChance: null, roamingCount: null });

  function grassColors(art) {
    return art === "frost" ? { ground: "#345f58", blades: "#72b7a3", tips: "#e5fff0" }
      : art === "caldera" ? { ground: "#574c2b", blades: "#bca64f", tips: "#ffe59b" }
        : { ground: "#285532", blades: "#65a944", tips: "#c5e87d" };
  }

  function wildGrassPosition(place, x, y) {
    return place.art !== "sand" && !isWaterTile(place.art, x, y) &&
      !isPathTile("region", place, x, y) && !isBlocked("region", x, y, false, place) &&
      ![...(place.landmarks || []), ...(place.evolutionSites || [])]
        .some((point) => point.x === x && point.y === y);
  }

  function buildAreas(events, towns) {
    const areas = [];
    events.forEach((event, eventIndex) => {
      let area = areas.find((entry) => entry.name === event.location);
      if (!area) {
        const town = towns.find((entry) => entry.name === event.location);
        area = { id: town?.id || event.id, name: event.location, kind: town ? "town" : event.type,
          art: event.terrain?.art || "cliffs", eventIndex, eventIndices: [], landmarks: [],
          offset: (areas.length + 1) * outdoorSize.width };
        areas.push(area);
      }
      const number = area.landmarks.length;
      const point = event.type === "gym" ? { x: 6, y: 2 }
        : number === 0 ? { x: 5, y: 3 }
          : { x: 11 + ((number - 1) % 3) * 3, y: number > 3 ? 9 : 7 };
      area.eventIndices.push(eventIndex);
      area.landmarks.push({ ...point, eventIndex, id: event.id, kind: event.type, title: event.title,
        ...(event.type === "gym" ? { badgeId: event.badgeId } : {}) });
    });
    areas.forEach((area) => {
      area.evolutionSites = area.id === "route-3-wild"
        ? [{ id: "aurora-basin", name: "Aurora Basin", x: 14, y: 8, hint: "Rimehart evolves on a level-up here at night." }]
        : area.id === "route-4-wild"
          ? [{ id: "sunforge-ruins", name: "Sunforge Ruins", x: 14, y: 8, hint: "Vitralisk evolves on a level-up here with Iron Defense equipped." }]
          : [];
      // Enlarging the visible grass must not add guaranteed battles before random rates are supplied.
      area.grassEncounterSpots = area.kind === "wild"
        ? (grassPatchSpots[area.art] || [])
          .filter(([x, y]) => wildGrassPosition(area, x, y))
          .map(([x, y]) => ({ x, y }))
        : [];
      const patches = new Map(area.grassEncounterSpots.map((point) => [`${point.x},${point.y}`, point]));
      if (area.kind === "wild") {
        const centers = [...area.grassEncounterSpots, { x: 7, y: 8 }, { x: 14, y: 10 }];
        for (const center of centers) {
          for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
            const x = center.x + dx, y = center.y + dy;
            if (wildGrassPosition(area, x, y)) patches.set(`${x},${y}`, { x, y });
          }
        }
      }
      area.grassPatches = [...patches.values()];
    });
    return areas;
  }

  function migrateArea(world, areas, nextEventIndex) {
    if (!world) return;
    const migrate = (position) => {
      if (position?.scene !== "region") return;
      const area = areas.find((entry) => entry.id === position.place ||
        entry.landmarks.some((landmark) => landmark.id === position.place));
      if (!area || area.eventIndex > nextEventIndex) return;
      if (world.version !== 2 && position.place !== area.id) {
        const landmark = area.landmarks.find((entry) => entry.id === position.place);
        if (landmark) { position.x = landmark.x; position.y = landmark.y; }
      }
      position.place = area.id;
    };
    migrate(world);
    migrate(world.returnPosition);
    world.version = 2;
  }

  function isInterior(scene) {
    return ["house", "neighbor-house", "lab", "nursery", "shop", "gym"].includes(scene);
  }

  function dimensions(scene) {
    return scene === "gym" ? { width: 10, height: 10 }
      : isInterior(scene) ? { width: 10, height: 6 } : outdoorSize;
  }

  function landmarkAt(place, x, y) {
    return place?.landmarks?.find((landmark) => landmark.x === x && landmark.y === y);
  }

  function isWildGrassTile(place, x, y) {
    return place?.grassPatches?.some((patch) => patch.x === x && patch.y === y) || false;
  }

  function isLegacyGrassEncounterTile(place, x, y) {
    return place?.grassEncounterSpots?.some((point) => point.x === x && point.y === y) || false;
  }

  function rollGrassEncounter(place, x, y, rules = randomEncounterRules, random = Math.random) {
    if (rules.grassChance === null) return false;
    if (!Number.isFinite(rules.grassChance) || rules.grassChance < 0 || rules.grassChance > 1) {
      throw new RangeError("Grass encounter chance must be null or a number between 0 and 1.");
    }
    return isLegacyGrassEncounterTile(place, x, y) && random() < rules.grassChance;
  }

  function wildFormAtLevel(creature, level) {
    let form = creature.stages[0];
    for (let index = 1; index < creature.stages.length; index++) {
      const next = creature.stages[index];
      const rule = creature.evolutionRules?.[index - 1];
      if ((rule && Object.keys(rule).some((key) => key !== "level")) ||
          (creature.friendshipFinalLevel && index === creature.stages.length - 1) ||
          (creature.friendshipEvolution && !creature.friendshipFinalLevel)) break;
      if (level < (rule?.level ?? next.level)) break;
      form = next;
    }
    return form;
  }

  function planWildEncounters({ place, pool, partyLevels, occupied = [], levelCap = 80 },
    rules = randomEncounterRules, random = Math.random) {
    const plan = { grassChance: rules.grassChance, grassPool: [], roamers: [] };
    if (rules.grassChance === null && rules.roamingCount === null) return plan;
    if ((rules.grassChance !== null && (!Number.isFinite(rules.grassChance) || rules.grassChance < 0 || rules.grassChance > 1)) ||
        (rules.roamingCount !== null && (!Number.isInteger(rules.roamingCount) || rules.roamingCount < 0))) {
      throw new RangeError("Encounter rules require a grass chance from 0 to 1 and a nonnegative roaming count, or null.");
    }
    if (!partyLevels.length || !partyLevels.every((level) => Number.isInteger(level) && level > 0) ||
        !Number.isInteger(levelCap) || levelCap < 1) {
      throw new RangeError("Wild encounter scaling requires positive party levels and a positive level cap.");
    }
    if (place.kind !== "wild") return plan;
    const level = Math.min(levelCap, Math.max(1,
      Math.round(partyLevels.reduce((sum, value) => sum + value, 0) / partyLevels.length)));
    const encounters = pool.filter((entry) => (entry.minLevel || 1) <= level)
      .map(({ creature }) => ({ creature, level, form: wildFormAtLevel(creature, level) }));
    if (!encounters.length) throw new Error(`No eligible wild Asteriamon at level ${level} in ${place.name}.`);
    if (rules.grassChance !== null) plan.grassPool = encounters;
    if (rules.roamingCount === null || rules.roamingCount === 0) return plan;
    const positions = [];
    for (let y = 1; y < outdoorSize.height - 1; y++) {
      for (let x = 1; x < outdoorSize.width - 1; x++) {
        if (wildGrassPosition(place, x, y) &&
            !occupied.some((point) => Math.abs(point.x - x) + Math.abs(point.y - y) <= 1)) positions.push({ x, y });
      }
    }
    while (positions.length && plan.roamers.length < rules.roamingCount) {
      const [position] = positions.splice(Math.floor(random() * positions.length), 1);
      const encounter = encounters[Math.floor(random() * encounters.length)];
      plan.roamers.push({ ...encounter, ...position });
    }
    return plan;
  }

  function exitAt(scene, x, y) {
    if (isInterior(scene) || y !== 3) return null;
    return x === outdoorSize.width - 1 ? "east" : x === 0 && scene === "region" ? "west" : null;
  }

  function nearOutdoorExit(x, y) {
    return (x <= 1 || x >= outdoorSize.width - 2) && y >= 2 && y <= 4;
  }

  function cameraFor(world, areas, projection = "isometric") {
    if (world.scene === "gym") return projection === "overhead"
      ? { x: 180, y: 74, offset: 0, projection } : { x: 180, y: 20, offset: 0, scale: .8 };
    if (isInterior(world.scene)) return projection === "overhead"
      ? { x: 180, y: 176.4, offset: 0, projection } : { x: 0, y: 0, offset: 0 };
    const offset = areas.find((area) => area.id === world.place)?.offset || 0;
    if (projection === "overhead") {
      return { x: 500 - (offset + world.x + .5) * 64, y: 330 - (world.y + .5) * 51.2,
        offset, projection };
    }
    const point = projectTile(offset + world.x + .5, world.y + .5);
    return { x: 500 - point.x, y: 330 - point.y, offset };
  }

  // Keep the existing room protocol's 10×6 coordinates by transporting outdoor chunks.
  function networkPosition(world) {
    if (world.scene === "gym") {
      return { scene: "region", place: `inside-gym-${world.returnPosition?.place || "fernlight"}-chunk-0-${Math.floor(world.y / 6)}`,
        x: world.x, y: world.y % 6 };
    }
    if (isInterior(world.scene)) {
      return { scene: "region", place: `inside-${world.scene}-${world.returnPosition?.place || "fernlight"}`,
        x: world.x, y: world.y };
    }
    return { scene: "region",
      place: `${world.scene === "town" ? "fernlight" : world.place}-chunk-${Math.floor(world.x / 10)}-${Math.floor(world.y / 6)}`,
      x: world.x % 10, y: world.y % 6 };
  }

  function localPosition(value) {
    const chunk = value?.place?.match(/^(.*)-chunk-([01])-([01])$/);
    return chunk ? { ...value, scene: chunk[1].startsWith("inside-gym-") ? "gym" : chunk[1] === "fernlight" ? "town" : "region",
      place: chunk[1] === "fernlight" ? null : chunk[1],
      x: value.x + Number(chunk[2]) * 10, y: value.y + Number(chunk[3]) * 6 } : value;
  }

  function normalizeAvatar(value) {
    if (!value || !["boy", "girl"].includes(value.style) || !Object.hasOwn(skins, value.skin) ||
        !Object.hasOwn(hairs, value.hair) || !Number.isInteger(value.age) || value.age < 1 || value.age > 120) return null;
    return { style: value.style, age: value.age, skin: value.skin, hair: value.hair };
  }

  function normalizeWorld(value, hasStarter) {
    const avatar = normalizeAvatar(value?.avatar) || (hasStarter ? { ...defaultAvatar } : null);
    const scene = isInterior(value?.scene) || ["town", "region"].includes(value?.scene) ? value.scene : "house";
    const phase = ["setup", "explore", "starter"].includes(value?.phase) ? value.phase
      : hasStarter ? "explore" : "setup";
    const interior = isInterior(scene);
    const size = dimensions(scene);
    const legacyTownHome = scene === "town" && value?.x === 2 && value?.y === 2;
    const x = legacyTownHome ? 1
      : Number.isInteger(value?.x) && value.x >= 0 && value.x < size.width ? value.x
        : interior ? 4 : scene === "town" ? 1 : 2;
    let y = legacyTownHome ? 5
      : Number.isInteger(value?.y) && value.y >= 0 && value.y < size.height ? value.y
        : interior ? 3 : scene === "town" ? 5 : 2;
    if (scene === "gym" && value?.gymLayout !== 2) y = Math.min(9, y + 4);
    const valid = !isBlocked(scene, x, y);
    const returnScene = value?.returnPosition?.scene === "region" ? "region" : "town";
    const returnPlace = returnScene === "region" && typeof value?.returnPosition?.place === "string"
      ? value.returnPosition.place : null;
    let returnPosition = interior && Number.isInteger(value?.returnPosition?.x) &&
      Number.isInteger(value?.returnPosition?.y) && value.returnPosition.x >= 0 && value.returnPosition.x < outdoorSize.width &&
      value.returnPosition.y >= 0 && value.returnPosition.y < outdoorSize.height &&
      (returnScene !== "region" || returnPlace) &&
      !isBlocked(returnScene, value.returnPosition.x, value.returnPosition.y, true)
      ? { scene: returnScene, place: returnPlace, x: value.returnPosition.x, y: value.returnPosition.y } : null;
    if (returnPosition?.y === 2) {
      if (scene === "nursery" && returnScene === "town" && returnPosition.x === 7)
        returnPosition = { ...returnPosition, x: 9 };
      if (scene === "shop" && returnPosition.x === 8)
        returnPosition = { ...returnPosition, x: returnScene === "town" ? 13 : 10 };
    }
    if (scene === "shop" && returnPosition?.x === 1 && returnPosition.y === 5)
      returnPosition = { ...returnPosition, x: returnScene === "town" ? 13 : 10, y: 2 };
    return { version: value?.version === 2 ? 2 : 1,
      phase: hasStarter && phase === "starter" ? "explore" : phase, avatar, scene,
      place: scene === "region" && typeof value?.place === "string" ? value.place : null,
      returnPosition, ...(scene === "gym" ? { gymLayout: 2 } : {}),
      journeyStarted: value?.journeyStarted === true,
      x: valid ? x : interior ? 4 : 2, y: valid ? y : interior ? 3 : 2 };
  }

  function overworldAvatarSvg(avatar, role = "player", direction = "down", appearance = null) {
    if (role === "gym-leader" && appearance) {
      const iris = appearance.style === "girl" ? "#36899d" : "#7d5536";
      const hairShapes = {
        petals: "M5 10 7 3 12 6 16 2 20 6 25 3 27 10 24 15H8z",
        waves: "M6 9Q4 2 12 5Q17 0 23 5Q29 7 25 17L22 23H19L21 12H10L12 23H8z",
        crystals: "M6 13 8 4 12 8 15 1 19 8 24 3 26 13 22 15H10z",
        rock: "M6 13 7 5 13 3 17 6 23 3 26 10 24 19H21V12H10v7H7z",
        bells: "M6 10Q7 2 16 4Q25 2 26 10L23 17H20L22 10H10L12 17H9z",
        bolts: "M5 12 9 2 12 8 17 1 19 8 26 3 24 14 21 17H9z",
        flames: "M6 14 8 5 12 9 15 1 19 8 23 3 27 13 23 16H9z",
        coils: "M6 11Q3 3 11 4Q16 0 21 4Q29 2 26 13L24 23H20L22 11H10L12 23H8z"
      };
      return `<svg viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path fill="#263832" opacity=".35" d="M7 36h18v2H7z"/>
        <path fill="${appearance.hair}" d="${hairShapes[appearance.haircut]}"/>
        <path fill="${skins[appearance.skin]}" d="M10 10h12v10H10zM7 24h4v7H7zm14 0h4v7h-4z"/>
        <path fill="#343b45" d="M10 28h12v8h-5v-4h-2v4h-5z"/>
        <path fill="${appearance.jacket}" d="M9 20h14l2 9h-5v-5l-1 6h-6l-1-6v5H7z"/>
        <path fill="${appearance.accent}" d="M10 20h12l-6 7zM14 28h4v2h-4z"/>
        <path fill="#fffdf3" d="M10 15h5v3h-5zm8 0h5v3h-5z"/>
        <path fill="${iris}" d="M11 15h3v3h-3zm8 0h3v3h-3z"/>
        <path fill="#1e2833" d="M12 16h1v2h-1zm8 0h1v2h-1z"/>
        <path fill="#fff" d="M11 15h1v1h-1zm8 0h1v1h-1z"/>
      </svg>`;
    }
    if (role === "nurse") {
      return `<svg viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges">
        <path fill="#263832" d="M7 36h18v2H7z" opacity=".35"/>
        <path fill="#765748" d="M7 9h18v15h-4v-5H11v5H7z"/>
        <path fill="#f5d2b7" d="M11 28h10v8h-4v-4h-2v4h-4zM8 26h3v5H8zm13 0h3v5h-3zM10 10h12v10H10z"/>
        <path fill="#725e59" d="M10 35h5v2h-5zm7 0h5v2h-5z"/>
        <path fill="#e2e8ec" d="M10 20h12l3 9-2 2H9l-2-2z"/>
        <path fill="#fff" d="M10 21h12v5h2v3h-3v-4h-1v5h-8v-5h-1v4H8v-3h2zM9 5h14v4H9z"/>
        <path fill="#c93b40" d="M15 5h2v4h-2zM14 6h4v2h-4z"/>
        <path fill="#765748" d="M8 9h2V8h12v1h2v6h-3v-3h-3v-1h-3v2h-5v2H8z"/>
        <path fill="#36899d" d="M11 16h2v2h-2zm8 0h2v2h-2z"/>
        <path fill="#1e2833" d="M12 17h1v1h-1zm8 0h1v1h-1z"/>
        <path fill="#fff" d="M11 16h1v1h-1zm8 0h1v1h-1z"/>
        <path fill="#b9c9d1" d="M15 21h2v2h-2zm0 4h2v1h-2zM10 28h12v1H10z"/>
      </svg>`;
    }
    const selected = normalizeAvatar(avatar) || defaultAvatar;
    const character = role === "professor" ? { ...selected, hair: "silver" }
      : role === "trainer" ? { ...selected, style: "girl", hair: "auburn" } : selected;
    const { style, skin, hair } = character;
    const iris = style === "girl" ? "#36899d" : "#7d5536";
    const coat = role === "gym-trainer" && appearance ? appearance.jacket
      : role === "professor" ? "#e3e6cf" : role === "trainer" ? "#c47860"
      : style === "girl" ? "#ce7f94" : "#609cb1";
    const side = direction === "left" || direction === "right";
    const back = direction === "up";
    return `<svg viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" shape-rendering="crispEdges">
      <g${direction === "left" ? ' transform="translate(32 0) scale(-1 1)"' : ""}>
      <path fill="#263832" d="M7 36h18v2H7z" opacity=".35"/>
      <path fill="${role === "professor" ? "#535456" : "#26333b"}" d="M10 28h12v8h-5v-4h-2v4h-5z"/>
      <path fill="#5b4840" d="M9 35h6v2H9zm8 0h6v2h-6z"/>
      ${style === "girl" ? `<path fill="${hairs[hair]}" d="M7 9h18v15h-4v-5H11v5H7z"/>` : ""}
      <path fill="#313b3b" d="M10 20h12v2h3v8h-4v-6h-1v6h-8v-6h-1v6H7v-8h3z"/>
      <path fill="${coat}" d="M10 22h12v2h2v5h-3v-6h-1v6h-8v-6h-1v6H8v-5h2z"/>
      <path fill="${skins[skin]}" d="M8 29h3v2H8zm13 0h3v2h-3zM10 10h12v10H10z"/>
      ${back ? `<path fill="${hairs[hair]}" d="M8 8h2V6h12v2h2v10h-2v2H10v-2H8z"/>`
        : side ? `<path fill="${hairs[hair]}" d="M8 8h2V6h11v2h2v5h-5v-2h-3v3h-3v5H9v-2H8z"/>
          <path fill="#27353b" d="M19 16h2v2h-2z"/>`
          : `${style === "boy"
            ? `<path fill="${hairs[hair]}" data-haircut="short-boy" d="M8 8h2V6h12v2h2v7h-3v-3h-3v-1h-3v2h-5v2H8z"/>`
            : `<path fill="${hairs[hair]}" d="M8 8h2V6h12v2h2v7h-3v-3h-3v-1h-3v2h-5v2H8z"/>`}
            <path fill="#27353b" d="M11 16h2v2h-2zm8 0h2v2h-2z"/>`}
      ${role === "professor" && !back ? `<path fill="#536573" d="${side
        ? "M17 15h4v1h-4zm2 1h1v3h-1z"
        : "M10 15h4v1h-4zm0 1h1v3h-1zm3 2h1v1h-1zm5-3h4v1h-4zm3 1h1v3h-1zm-3 2h1v1h-1zM14 16h4v1h-4z"}"/>` : ""}
      <path fill="#fff5da" opacity=".22" d="M11 7h8v1h-8z"/>
      ${back ? "" : side
        ? `<path fill="#fffdf3" d="M19 15h3v3h-3z"/><path fill="${iris}" d="M20 15h2v3h-2z"/>
          <path fill="#1e2833" d="M20 16h1v2h-1z"/><path fill="#fff" d="M20 15h1v1h-1z"/>`
        : `<path fill="#fffdf3" d="M10 15h5v3h-5zm8 0h5v3h-5z"/>
          <path fill="${iris}" d="M11 15h3v3h-3zm8 0h3v3h-3z"/>
          <path fill="#1e2833" d="M12 16h1v2h-1zm8 0h1v2h-1z"/>
          <path fill="#fff" d="M11 15h1v1h-1zm8 0h1v1h-1z"/>`}
      ${back ? `<path fill="#a98658" d="M12 23h8v7h-8z"/><path fill="#dec78f" d="M14 24h4v2h-4z"/>`
        : `<path fill="${role === "gym-trainer" && appearance ? appearance.accent : "#fff3dc"}" d="M14 23h4v2h-4z"/>
          ${role === "professor" ? `<path fill="#759b8d" d="M15 25h2v5h-2z"/>` : `<path fill="${role === "gym-trainer" && appearance ? appearance.accent : "#e0b766"}" d="M14 27h4v3h-4z"/>`}`}
      </g>
    </svg>`;
  }

  function avatarSvg(avatar, role = "player") {
    const selected = normalizeAvatar(avatar) || defaultAvatar;
    const character = role === "professor" ? { ...selected, hair: "silver" }
      : role === "trainer" ? { ...selected, style: "girl", hair: "auburn" } : selected;
    const { style, skin, hair } = character;
    const shirt = role === "professor" ? ["#e3e6cf", "#aabca9"]
      : role === "trainer" ? ["#eda77b", "#9d5346"]
        : style === "girl" ? ["#e9a1ae", "#a95270"] : ["#83b7cb", "#3a6e8c"];
    const id = `avatar-${role}-${style}-${skin}-${hair}`;
    const older = character.age >= 18;
    const hairHighlight = hair === "silver" ? "#eef1f1" : hair === "black" ? "#50515d"
      : hair === "blond" ? "#fff1a8" : hair === "auburn" ? "#c97a58" : "#986e58";
    const shirtAccent = role === "professor" ? "#f4f1e8" : role === "trainer" ? "#ffe0ad" : "#edf4d8";
    const roleLabel = role === "professor" ? "PROF." : role === "trainer" ? "TRAINER" : "";
    return `<svg viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${id}-skin" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="${skins[skin]}"/><stop offset=".62" stop-color="${skins[skin]}"/>
          <stop offset="1" stop-color="${skin === "light" ? "#d9ad93" : skin === "warm" ? "#b97d5d" : skin === "tan" ? "#9e684b" : skin === "brown" ? "#70442f" : "#42271f"}"/>
        </linearGradient>
        <linearGradient id="${id}-hair" x1="0" y1="0" x2=".8" y2="1">
          <stop stop-color="${hairHighlight}"/><stop offset=".18" stop-color="${hairs[hair]}"/>
          <stop offset="1" stop-color="${hairs[hair]}"/>
        </linearGradient>
        <linearGradient id="${id}-coat" x1="0" y1="0" x2=".8" y2="1">
          <stop stop-color="${shirt[0]}"/><stop offset="1" stop-color="${shirt[1]}"/>
        </linearGradient>
        <linearGradient id="${id}-trouser" x1="0" y1="0" x2=".5" y2="1">
          <stop stop-color="${role === "professor" ? "#535456" : "#4f6975"}"/>
          <stop offset="1" stop-color="${role === "professor" ? "#343b45" : "#263d48"}"/>
        </linearGradient>
        <radialGradient id="${id}-iris" cx="38%" cy="31%" r="72%">
          <stop stop-color="#d8f6df"/><stop offset=".36" stop-color="#70c8bc"/>
          <stop offset=".72" stop-color="#398794"/><stop offset="1" stop-color="#24475f"/>
        </radialGradient>
        <filter id="${id}-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feGaussianBlur stdDeviation="3"/>
        </filter>
      </defs>
      <ellipse cx="60" cy="177" rx="43" ry="7" fill="#101713" opacity=".45" filter="url(#${id}-shadow)"/>
      <g stroke="#31302e" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        ${style === "girl" ? `<path d="M29 43 Q22 63 28 91 Q37 98 44 87 L78 87 Q86 98 93 89 Q98 62 90 40Z" fill="url(#${id}-hair)"/>` : ""}
        <path d="M43 125 L40 166 Q45 172 57 168 L61 139 L65 168 Q76 172 81 166 L78 125Z" fill="url(#${id}-trouser)"/>
        <path d="M41 154 Q48 158 57 155 L57 168 Q47 172 40 166Z M65 155 Q73 158 80 154 L81 166 Q74 171 65 168Z" fill="#263e4d" stroke="none"/>
        <path d="M40 166 Q38 171 32 174 Q30 180 38 181 L53 181 Q59 180 57 168Z M65 168 Q64 180 70 181 L85 181 Q93 180 89 175 Q83 172 81 166Z" fill="#343a3b"/>
        <path d="M40 170 Q44 173 54 171 M69 171 Q77 173 83 170" fill="none" stroke="#71817b" stroke-width="1.5"/>
        <path d="M43 79 Q34 80 29 89 L22 118 Q22 123 28 125 Q34 126 36 120 L43 103 L42 130 Q60 136 79 130 L77 103 L84 120 Q87 126 93 124 Q98 122 96 117 L90 90 Q87 81 77 79 L69 76 L51 76Z" fill="url(#${id}-coat)"/>
        <path d="M29 90 Q26 102 25 112 M89 90 Q93 105 93 112 M42 122 Q60 126 78 122" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/>
        <path d="M49 82 Q60 88 71 82 L77 127 Q60 133 43 127Z" fill="${shirtAccent}" opacity="${role === "player" ? ".16" : ".24"}" stroke="none"/>
        <path d="M23 119 Q20 123 23 128 Q27 133 32 129 L35 123 M85 123 L88 129 Q93 133 97 128 Q100 124 96 119" fill="url(#${id}-skin)"/>
        <path d="M52 68 L52 78 Q60 86 68 78 L68 68Z" fill="url(#${id}-skin)"/>
        <path d="M49 78 L60 88 L71 78 M60 88 L60 126" fill="none" stroke="#e9ddc9" stroke-opacity=".7" stroke-width="2"/>
        ${role === "professor" ? `<path d="M49 78 L39 83 L36 130 Q43 135 53 135 L55 90Z M71 78 L81 83 L84 130 Q77 135 67 135 L65 90Z" fill="#e1e9dd"/>
          <path d="M48 80 L44 87 L51 90 L47 95 L55 108 M72 80 L76 87 L69 90 L73 95 L65 108" fill="none" stroke="#99aea2" stroke-width="1.5"/>
          <path d="M70 115 H79 V121 H70Z" fill="#b9cbbd" stroke="none"/>
          <circle cx="60" cy="101" r="10" fill="#b8cbd1" opacity=".28" stroke="#d7e7e3" stroke-width="1.4"/>
          <path d="M43 50 Q47 43 54 49 M66 49 Q73 43 77 50" fill="none" stroke="#65716b" stroke-width="1.4"/>`
          : `<path d="M45 87 Q40 100 40 119 M75 87 Q80 100 80 119" fill="none" stroke="#d8c49b" stroke-width="3"/>
          <path d="M55 111 H65 V121 H55Z" fill="#e9c878" stroke="#6e5940" stroke-width="1.5"/><circle cx="60" cy="116" r="2" fill="#f9edc9" stroke="none"/>`}
        ${style === "girl"
          ? `<path d="M30 43 Q25 25 36 16 Q44 8 60 8 Q81 8 90 23 Q95 34 90 49 L86 65 Q80 78 60 79 Q40 78 34 65Z" fill="url(#${id}-hair)"/>`
          : `<path d="M32 44 Q29 27 38 17 Q46 9 60 9 Q77 9 88 21 Q93 30 89 44 L86 51 Q82 39 76 33 Q68 38 60 34 Q51 40 44 34 Q38 39 35 48Z" fill="url(#${id}-hair)" data-haircut="short-boy"/>`}
        <path d="M34 45 Q28 42 28 49 Q28 57 35 58 M86 45 Q92 42 92 49 Q92 57 85 58" fill="url(#${id}-skin)"/>
        <path d="M35 37 Q35 22 59 20 Q82 21 85 37 L84 56 Q82 72 69 77 Q60 81 51 77 Q38 72 36 56Z" fill="url(#${id}-skin)"/>
        <path d="M38 38 Q43 29 50 27 Q40 36 39 47Z M82 38 Q77 29 70 27 Q80 36 81 47Z" fill="#fff" opacity=".13" stroke="none"/>
        <path d="M38 52 Q40 66 48 71 Q57 77 65 76 Q53 79 45 72 Q36 65 36 53Z" fill="#754c3d" opacity=".15" stroke="none"/>
        <path d="M39 40 Q44 37 50 40 M70 40 Q76 37 81 40" fill="none" stroke="#4a3831" stroke-width="2.6"/>
        <path d="M37 50 Q39 42 46 42 Q53 42 55 49 Q53 58 47 61 Q40 61 37 54Z
          M65 49 Q67 42 74 42 Q81 42 83 50 Q82 56 77 60 Q70 61 66 55Z"
          fill="#fffdf3" stroke="#302a32" stroke-width="2"/>
        <path d="M37 49 Q41 41 48 42 Q53 42 55 48 M65 48 Q67 42 73 42 Q80 41 83 49"
          fill="none" stroke="#302a32" stroke-width="2.8"/>
        <ellipse cx="46.5" cy="51" rx="4.6" ry="7.5" fill="url(#${id}-iris)" stroke="#294253" stroke-width="1"/>
        <ellipse cx="73.5" cy="51" rx="4.6" ry="7.5" fill="url(#${id}-iris)" stroke="#294253" stroke-width="1"/>
        <ellipse cx="46.5" cy="52" rx="2.1" ry="4.6" fill="#172b3b" stroke="none"/>
        <ellipse cx="73.5" cy="52" rx="2.1" ry="4.6" fill="#172b3b" stroke="none"/>
        <circle cx="45" cy="47.5" r="2" fill="#fff" stroke="none"/>
        <circle cx="72" cy="47.5" r="2" fill="#fff" stroke="none"/>
        <circle cx="49" cy="54" r="1.1" fill="#d9fff0" stroke="none"/>
        <circle cx="76" cy="54" r="1.1" fill="#d9fff0" stroke="none"/>
        ${role === "professor" ? `<g fill="none" stroke="#536573" stroke-width="1.5">
          <circle cx="46.5" cy="51" r="7.5"/><circle cx="73.5" cy="51" r="7.5"/>
          <path d="M54 50 Q60 47 66 50 M39 49 L34 47 M81 49 L86 47"/>
        </g>` : ""}
        <path d="M43 57 Q46 59 49 57 M70 57 Q73 59 76 57" fill="none" stroke="#d9fff0" stroke-opacity=".6" stroke-width="1"/>
        <ellipse cx="41" cy="63" rx="3.6" ry="1.5" fill="#e98191" opacity=".35" stroke="none"/>
        <ellipse cx="79" cy="63" rx="3.6" ry="1.5" fill="#e98191" opacity=".35" stroke="none"/>
        <path d="M59 51 Q57 57 60 58 M54 65 Q60 69 66 65" fill="none" stroke="#855e55" stroke-width="1.5"/>
        ${older ? `<path d="M40 57 Q43 60 48 58 M72 58 Q77 60 80 57 M49 69 Q60 74 71 69" fill="none" stroke="#6f5a4f" stroke-width="1.1" opacity=".65"/>` : ""}
        ${roleLabel ? `<rect x="49" y="128" width="22" height="8" rx="3" fill="#f4e7b5" stroke="#71835f" stroke-width="1"/>
          <text x="60" y="134" fill="#4f6147" stroke="none" font-family="system-ui,sans-serif" font-size="5.5" font-weight="800" text-anchor="middle">${roleLabel}</text>` : ""}
        ${style === "girl"
          ? `<path d="M32 44 Q26 29 38 16 Q48 6 60 11 Q70 5 81 16 Q93 27 89 43 L83 53 Q81 41 72 33 Q66 40 59 37 Q52 34 47 42 L42 50 L36 45Z" fill="url(#${id}-hair)"/>`
          : `<path d="M32 44 Q28 29 38 17 Q46 10 60 10 Q76 10 87 20 Q94 29 90 43 L86 49 L82 37 Q74 43 66 36 Q58 42 49 36 Q42 42 38 50 L34 54Z" fill="url(#${id}-hair)" data-haircut="short-boy"/>`}
        <path d="M38 28 Q44 15 53 14 M56 15 Q67 10 75 18 M74 18 Q83 22 86 31"
          fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2.8"/>
        <path d="M39 32 Q43 24 48 23 M78 23 Q82 26 84 31"
          fill="none" stroke="#fff6df" stroke-opacity=".42" stroke-width="1.3"/>
        ${style === "girl" ? `<path d="M34 42 Q29 57 33 72 M86 41 Q92 56 88 71" fill="none" stroke="${hairs[hair]}" stroke-width="8"/>` : ""}
        ${role === "trainer" ? `<path d="M43 14 Q50 4 65 5 Q79 6 84 16 Q75 12 62 13 Q53 13 43 14Z" fill="#f1c15f" stroke="#6e4c32"/>
          <path d="M81 14 Q92 17 96 24 Q86 23 77 19Z" fill="#dba64d" stroke="#6e4c32"/>
          <circle cx="61" cy="10" r="3" fill="#fff3be" stroke="#6e4c32" stroke-width="1"/>` : ""}
      </g>
    </svg>`;
  }

  function isBlocked(scene, x, y, town = false, place = null) {
    if (!blocked[scene]) return true;
    const size = dimensions(scene);
    if (x < 0 || y < 0 || x >= size.width || y >= size.height) return true;
    if (!isInterior(scene)) {
      if (x === 0 || x === size.width - 1) return y !== 3;
      if (y === 0 || y === size.height - 1) return true;
      if (y === 1 && ((scene === "town" && [5, 9, 13].includes(x)) ||
          (scene === "region" && (town || place?.kind === "town") && [3, 6, 10].includes(x)))) return true;
      if (x >= 10 || y >= 6) return ["12,4", "13,4", "16,9", "17,9", "4,8", "5,8"].includes(`${x},${y}`);
    }
    const tile = `${x},${y}`;
    return (scene === "gym" && (x === 0 || x === 9 || y === 0 || (y === 9 && x !== 4))) ||
      blocked[scene].has(tile) || interiorFurniture[scene]?.has(tile) ||
      (town && (scene === "region" ? regionTownBuildings : neighborhoodBlocked).has(tile)) ||
      (scene === "region" && place?.landmarks?.some((landmark) =>
        landmark.id === "gloam-finale" && x === landmark.x + 2 && y === landmark.y - 1)) || false;
  }

  function isTravelWater(scene, place, x, y) {
    return scene === "region" && place?.kind !== "town" &&
      isWaterTile(place?.art, x, y) && !isPathTile(scene, place, x, y);
  }

  function outdoorTile(scene, place, x, y) {
    if (isPathTile(scene, place, x, y)) return "path";
    return isTravelWater(scene, place, x, y) ? "water" : "ground";
  }

  function nextPosition(scene, x, y, direction, town = false, place = null, canTravelWater = true) {
    const delta = moves[direction];
    if (!delta || !blocked[scene]) return null;
    const nextX = x + delta[0], nextY = y + delta[1];
    if (isBlocked(scene, nextX, nextY, town, place) ||
        (!canTravelWater && isTravelWater(scene, place, nextX, nextY) &&
          !isTravelWater(scene, place, x, y))) return null;
    return { x: nextX, y: nextY };
  }

  function hasLineOfSight(scene, x, y, targetX, targetY, town = false, place = null) {
    if (![x, y, targetX, targetY].every(Number.isInteger) || !blocked[scene] ||
        (x === targetX && y === targetY)) return false;
    const dx = Math.abs(targetX - x), sx = x < targetX ? 1 : -1;
    const dy = -Math.abs(targetY - y), sy = y < targetY ? 1 : -1;
    let error = dx + dy;
    while (x !== targetX || y !== targetY) {
      const twiceError = error * 2;
      if (twiceError >= dy) { error += dy; x += sx; }
      if (twiceError <= dx) { error += dx; y += sy; }
      if (x === targetX && y === targetY) return true;
      if (isBlocked(scene, x, y, town, place)) return false;
    }
    return true;
  }

  function constrainMovement(scene, x, y, axis, amount, town = false, place = null, canTravelWater = true) {
    const radius = .16;
    const position = axis === "x" ? x : y;
    const other = axis === "x" ? y : x;
    let target = position + amount;
    const first = Math.floor(other - radius + .5);
    const last = Math.floor(other + radius + .5);
    for (let cross = first; cross <= last; cross++) {
      const tile = Math.floor(position + .5) + Math.sign(amount);
      const blockedX = axis === "x" ? tile : cross;
      const blockedY = axis === "x" ? cross : tile;
      const currentX = Math.floor(x + .5), currentY = Math.floor(y + .5);
      if (!isBlocked(scene, blockedX, blockedY, town, place) &&
          (canTravelWater || !isTravelWater(scene, place, blockedX, blockedY) ||
            isTravelWater(scene, place, currentX, currentY))) continue;
      const boundary = tile - Math.sign(amount) * (.5 + radius);
      if (amount > 0 && position <= boundary) target = Math.min(target, boundary);
      if (amount < 0 && position >= boundary) target = Math.max(target, boundary);
    }
    return target;
  }

  function actionAt(scene, x, y, place = null) {
    const exit = exitAt(scene, x, y);
    if (exit) return scene === "town" ? "route" : exit;
    if (mailboxAt(scene, x, y, place)) return "mailbox";
    if (place?.evolutionSites?.some((site) => site.x === x && site.y === y)) return "evolution-site";
    const landmark = landmarkAt(place, x, y);
    if (landmark && landmark.kind !== "wild") return "event";
    if (scene === "region") {
      return { "3,2": "region-nursery",
        "6,2": place?.landmarks ? null : "region-gym", "5,3": place?.landmarks ? null : "encounter", "10,2": "monstore",
        "3,5": "neighbor", "6,5": "neighbor", "8,5": "neighbor" }[`${x},${y}`] || null;
    }
    return (scene === "town" && x === 9 && y === 3) ? null : actions[scene]?.[`${x},${y}`] || null;
  }

  function interiorExitCollision(scene, x, y, direction) {
    if (!isInterior(scene)) return null;
    const position = nextPosition(scene, x, y, direction) ||
      (direction === "down" ? { x, y } : null);
    return position && actionAt(scene, position.x, position.y)?.startsWith("leave-") ? position : null;
  }

  function neighborhoodSvg() {
    const house = (x, roof, wall) => `<g transform="translate(${x} 405)">
      <rect x="4" y="32" width="138" height="72" rx="6" fill="${wall}" stroke="#674f40" stroke-width="5"/>
      <path d="M-3 35 73 0 149 35Z" fill="${roof}" stroke="#674f40" stroke-width="5" stroke-linejoin="round"/>
      <rect x="56" y="59" width="30" height="45" rx="3" fill="#795541"/>
      <g fill="#a3cacc" stroke="#f4e5c7" stroke-width="4"><rect x="14" y="52" width="28" height="25"/><rect x="100" y="52" width="28" height="25"/></g>
      <circle cx="80" cy="82" r="2" fill="#f3d28b"/>
    </g>`;
    return `<g>
      <path d="M105 390v145h90V390" fill="#e1cf9f" opacity=".8"/>
      <g transform="translate(78 400)">
        <rect x="0" y="30" width="145" height="80" rx="6" fill="#e8d9b8" stroke="#674f40" stroke-width="5"/>
        <path d="M-7 32 72 0 152 32Z" fill="#558b8d" stroke="#674f40" stroke-width="5" stroke-linejoin="round"/>
        <path d="M0 37h145v16H0Z" fill="#dcbd79"/><rect x="55" y="65" width="35" height="45" rx="3" fill="#795541"/>
        <g fill="#a3cacc" stroke="#f4e5c7" stroke-width="4"><rect x="12" y="65" width="30" height="26"/><rect x="104" y="65" width="30" height="26"/></g>
      </g>
      ${house(277, "#ae715a", "#e7d0ac")}
      ${house(577, "#8d7a9c", "#e5d7ba")}
      ${house(777, "#bf8b65", "#e8d4a9")}
    </g>`;
  }

  function regionSvg(place) {
    const palettes = {
      forest: ["#83a96e", "#e8d2a4"], water: ["#6aabb0", "#d4d0b1"],
      frost: ["#afc9c4", "#e5e3d6"], cliffs: ["#b99b73", "#e6c997"],
      bellvine: ["#8eae72", "#e8d5a5"], storm: ["#72877f", "#c6c0a3"],
      mire: ["#819783", "#c8c4a0"], caldera: ["#a57d62", "#e6bf8c"]
    };
    const [tint, road] = palettes[place.art] || palettes.forest;
    const town = place.kind === "town";
    const disturbed = place.kind === "story" || place.kind === "villain";
    const sanctuary = place.id === "gloam-finale";
    const flowers = [[155, 492], [213, 522], [287, 475], [716, 511], [780, 485], [848, 526]]
      .map(([x, y], index) => `<g transform="translate(${x} ${y})" opacity="${index % 2 ? ".75" : ".95"}">
        <path d="M0 3v26m0-14-10-7m10 11 10-8" fill="none" stroke="#38684b" stroke-width="4" stroke-linecap="round"/>
        <g fill="${index % 3 === 0 ? "#f8d47d" : index % 3 === 1 ? "#f5c3d1" : "#f4eee0"}">
          <ellipse cy="-6" rx="4" ry="8"/><ellipse cy="-6" rx="4" ry="8" transform="rotate(72)"/>
          <ellipse cy="-6" rx="4" ry="8" transform="rotate(144)"/><ellipse cy="-6" rx="4" ry="8" transform="rotate(216)"/>
          <ellipse cy="-6" rx="4" ry="8" transform="rotate(288)"/>
        </g><circle cy="-6" r="3" fill="#e6a84f"/>
      </g>`).join("");
    const heartroot = sanctuary ? `<g filter="url(#story-glow)">
      <circle cx="810" cy="136" r="82" fill="url(#heart-glow)" opacity=".8"/>
      <path d="M812 222V113m0 47q-12-47-58-61m58 49q19-48 59-72m-59 94q-36-30-63-25m63 35q35-40 66-29" fill="none" stroke="#8ccf8a" stroke-width="14" stroke-linecap="round"/>
      <g fill="#f5df9a" stroke="#7ab77d" stroke-width="4"><circle cx="754" cy="98" r="17"/><circle cx="870" cy="86" r="19"/><circle cx="810" cy="108" r="22"/></g>
      <path d="M812 216q-42 18-68 45m68-45q40 19 67 44m-67-44v49" fill="none" stroke="#87c993" stroke-width="7" stroke-linecap="round"/>
      <text x="812" y="58" text-anchor="middle" fill="#fff4cc" font-family="sans-serif" font-size="18" font-weight="bold">HEARTROOT</text>
    </g>` : "";
    const gloamVeil = disturbed ? `<g fill="none" stroke="#b89ad6" opacity=".72">
      <path d="M0 238q170-52 330 0t330 0 340 0" stroke-width="9"/>
      <path d="M90 248q110-38 220 0m390-3q118-42 236 0" stroke-width="4"/>
      <g fill="#d2a9eb" stroke="none"><circle cx="180" cy="212" r="5"/><circle cx="890" cy="222" r="6"/><circle cx="720" cy="188" r="4"/></g>
    </g>` : "";
    const marker = town ? `
      <g fill="#e7d4a9" stroke="#674f40" stroke-width="8"><rect x="215" y="72" width="270" height="128" rx="12"/><rect x="515" y="72" width="270" height="128" rx="12"/></g>
      <path d="M198 80 L350 15 L502 80Z" fill="#b56768" stroke="#674f40" stroke-width="7"/><path d="M498 80 L650 15 L802 80Z" fill="#55798f" stroke="#465b64" stroke-width="7"/>
      <g fill="#674f40"><rect x="325" y="142" width="50" height="58" rx="4"/><rect x="625" y="142" width="50" height="58" rx="4"/></g>
      <g fill="#a3cacc" stroke="#f4e5c7" stroke-width="5"><rect x="240" y="110" width="48" height="38" rx="3"/><rect x="412" y="110" width="48" height="38" rx="3"/><rect x="540" y="110" width="48" height="38" rx="3"/><rect x="712" y="110" width="48" height="38" rx="3"/></g>
      <path d="M310 285 V205 H390 V285 M610 285 V205 H690 V285" fill="${road}" opacity=".8"/>
      <g fill="#e7d49e"><circle cx="200" cy="228" r="8"/><circle cx="215" cy="238" r="6"/><circle cx="800" cy="228" r="8"/><circle cx="785" cy="238" r="6"/></g>`
      : `<g transform="translate(550 318)"><ellipse cy="28" rx="35" ry="12" fill="#20352877"/>
        ${place.kind === "wild"
          ? '<path d="M-50 30 Q-37 -2 -24 22 Q-12 -20 0 20 Q17 -13 27 23 Q42 0 51 30Z" fill="#456f48" stroke="#31523c" stroke-width="4"/><circle cy="-4" r="13" fill="#e8e1b5"/><circle cx="-4" cy="-7" r="2" fill="#26392d"/><circle cx="4" cy="-7" r="2" fill="#26392d"/>'
          : '<circle cy="-23" r="16" fill="#e8bc9c" stroke="#513e37" stroke-width="3"/><path d="M-24 28 L-20 -2 Q0 -15 20 -2 L24 28Z" fill="#8b6674" stroke="#513e37" stroke-width="4"/>'}
        </g>${["story", "villain"].includes(place.kind)
          ? '<rect x="463" y="370" width="174" height="30" rx="8" fill="#263e35" opacity=".9"/><text x="550" y="391" text-anchor="middle" fill="#fff6dc" font-family="sans-serif" font-weight="bold" font-size="16">GLOAM ACCORD</text>'
          : ""}`;
    return `<svg viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="heart-glow"><stop stop-color="#fff3bf" stop-opacity=".85"/><stop offset="1" stop-color="#b7e5a0" stop-opacity="0"/></radialGradient>
        <linearGradient id="map-shade" x2="0" y2="1"><stop stop-color="#10202b" stop-opacity=".48"/><stop offset=".38" stop-color="#10202b" stop-opacity=".04"/><stop offset="1" stop-color="#101811" stop-opacity=".34"/></linearGradient>
        <radialGradient id="map-vignette"><stop offset=".5" stop-color="#06100c" stop-opacity="0"/><stop offset="1" stop-color="#06100c" stop-opacity=".48"/></radialGradient>
        <filter id="raised-shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="12" stdDeviation="8" flood-color="#07110d" flood-opacity=".62"/></filter>
        <filter id="story-glow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="0" stdDeviation="9" flood-color="#d7f0a3" flood-opacity=".72"/></filter>
      </defs>
      <image href="art/areas/${place.art}.png" width="1000" height="600" preserveAspectRatio="xMidYMid slice"/>
      <rect width="1000" height="600" fill="${tint}" opacity=".08"/>
      <rect width="1000" height="600" fill="url(#map-shade)"/>
      <rect width="1000" height="600" fill="url(#map-vignette)"/>
      <path d="M-20 353Q210 325 430 356T850 351Q940 348 1020 359" fill="none" stroke="#18231b" stroke-width="54" opacity=".19" stroke-linecap="round"/>
      <path d="M-20 348Q210 320 430 351T850 346Q940 343 1020 354" fill="none" stroke="${road}" stroke-width="39" opacity=".25" stroke-linecap="round"/>
      <path d="M-20 335Q210 307 430 338T850 333Q940 330 1020 341" fill="none" stroke="#fff1d2" stroke-width="2" opacity=".28" stroke-linecap="round"/>
      ${flowers}
      ${heartroot}
      ${gloamVeil}
      <g filter="url(#raised-shadow)">${marker}</g>
      ${town ? neighborhoodSvg() : ""}
    </svg>`;
  }

  const scenes = {
    house: `<svg viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs><linearGradient id="wood" x2="0" y2="1"><stop stop-color="#aa7d57"/><stop offset="1" stop-color="#80593d"/></linearGradient></defs>
      <rect width="1000" height="600" fill="url(#wood)"/><path d="M0 300H1000 M0 400H1000 M0 500H1000" stroke="#72503a" stroke-width="5" opacity=".45"/>
      <rect width="1000" height="100" fill="#eee2c2"/><rect y="85" width="1000" height="15" fill="#654936"/>
      <rect x="45" y="58" width="250" height="212" rx="24" fill="#684b3e"/><rect x="60" y="90" width="220" height="170" rx="16" fill="#e7d8ba"/><rect x="70" y="135" width="200" height="115" rx="14" fill="#7fa7a7"/><path d="M70 169 Q160 145 270 169" fill="none" stroke="#d7e6d6" stroke-width="7"/>
      <rect x="390" y="5" width="160" height="80" rx="7" fill="#a8d7de" stroke="#745845" stroke-width="12"/><path d="M470 10V80 M395 45H545" stroke="#f3e7d0" stroke-width="8"/>
      <rect x="720" y="35" width="210" height="155" rx="14" fill="#7d5842" stroke="#563d32" stroke-width="8"/><path d="M740 90H910 M740 140H910" stroke="#533a30" stroke-width="8"/><path d="M770 55v30 m35-35v35 m40-28v28 m30-25v25" stroke="#e0bc79" stroke-width="14"/>
      <ellipse cx="520" cy="355" rx="170" ry="95" fill="#c6a674" stroke="#e4d3a7" stroke-width="10"/><ellipse cx="520" cy="355" rx="125" ry="65" fill="none" stroke="#e6d9bb" stroke-width="5"/>
      <rect x="390" y="548" width="120" height="52" rx="8" fill="#4a372f"/><path d="M405 570H495" stroke="#d1ac78" stroke-width="5"/>
      <text x="450" y="537" text-anchor="middle" fill="#fff5d8" font-size="24" font-family="sans-serif">EXIT</text>
    </svg>`,
    lab: `<svg viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs><linearGradient id="lab-floor" x2="0" y2="1"><stop stop-color="#b99b71"/><stop offset="1" stop-color="#806044"/></linearGradient></defs>
      <rect width="1000" height="600" fill="url(#lab-floor)"/><path d="M0 300H1000 M0 400H1000 M0 500H1000" stroke="#72503a" stroke-width="5" opacity=".4"/>
      <rect width="1000" height="100" fill="#d9e3d8"/><rect y="85" width="1000" height="15" fill="#536b63"/>
      <rect x="55" y="125" width="215" height="190" rx="14" fill="#78928b" stroke="#52665f" stroke-width="9"/>
      <path d="M75 175H250 M75 225H250 M75 275H250" stroke="#d6c89d" stroke-width="10"/>
      <g fill="#e8d8ae"><rect x="90" y="140" width="34" height="33" rx="5"/><rect x="150" y="190" width="38" height="34" rx="5"/><rect x="210" y="238" width="30" height="36" rx="5"/></g>
      <rect x="700" y="70" width="245" height="200" rx="16" fill="#a8d7de" stroke="#745845" stroke-width="12"/><path d="M822 76V264 M706 170H939" stroke="#f3e7d0" stroke-width="10"/>
      <ellipse cx="550" cy="370" rx="185" ry="55" fill="#6a4834" stroke="#d7bb82" stroke-width="10"/>
      <rect x="405" y="315" width="290" height="55" rx="12" fill="#a8784f" stroke="#674936" stroke-width="8"/>
      <rect x="430" y="370" width="24" height="115" fill="#674936"/><rect x="646" y="370" width="24" height="115" fill="#674936"/>
      <image href="art/professor-narsturk.png" x="462" y="95" width="150" height="210" preserveAspectRatio="xMidYMid meet"/>
      <rect x="390" y="548" width="120" height="52" rx="8" fill="#4a372f"/><path d="M405 570H495" stroke="#d1ac78" stroke-width="5"/>
      <text x="450" y="537" text-anchor="middle" fill="#fff5d8" font-size="24" font-family="sans-serif">EXIT</text>
      <text x="550" y="295" text-anchor="middle" fill="#fff5d8" font-size="19" font-weight="bold" font-family="sans-serif">PROFESSOR NARSTURK</text>
    </svg>`,
    town: `<svg viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs><linearGradient id="road" x2="0" y2="1"><stop stop-color="#e5d7af"/><stop offset="1" stop-color="#c5b88e"/></linearGradient></defs>
      <image href="art/areas/forest.png" width="1000" height="600" preserveAspectRatio="xMidYMid slice"/>
      <rect width="1000" height="600" fill="#6e9a65" opacity=".12"/>
      <path d="M0 290 Q250 270 420 300 Q690 275 1000 295 L1000 410 Q700 380 520 410 Q250 395 0 410Z" fill="url(#road)"/>
      <path d="M160 300V185H260V300 M450 300V185H550V300 M730 300V185H830V300" fill="#dbcda5"/>
      <g fill="#e7d4a9" stroke="#6e5845" stroke-width="7"><rect x="108" y="65" width="184" height="135" rx="10"/><rect x="408" y="54" width="184" height="146" rx="10"/><rect x="708" y="65" width="184" height="135" rx="10"/></g>
      <path d="M90 73 L200 8 L310 73Z" fill="#a75e4c" stroke="#71483b" stroke-width="7"/><path d="M390 62 L500 3 L610 62Z" fill="#567f91" stroke="#415f67" stroke-width="7"/><path d="M690 73 L800 8 L910 73Z" fill="#ac7775" stroke="#775551" stroke-width="7"/>
      <g fill="#76513e"><rect x="225" y="137" width="42" height="63" rx="5"/><rect x="525" y="137" width="42" height="63" rx="5"/><rect x="725" y="137" width="42" height="63" rx="5"/></g>
      <g fill="#9ecbd0" stroke="#f5e7cc" stroke-width="6"><rect x="135" y="100" width="55" height="43"/><rect x="435" y="94" width="55" height="43"/><rect x="810" y="100" width="55" height="43"/></g>
      <g fill="#376b4a" stroke="#305d40" stroke-width="5"><circle cx="65" cy="60" r="52"/><circle cx="62" cy="515" r="70"/><circle cx="945" cy="70" r="55"/><circle cx="950" cy="530" r="65"/></g>
      <g fill="#efd88d"><circle cx="300" cy="485" r="6"/><circle cx="340" cy="470" r="5"/><circle cx="690" cy="490" r="6"/><circle cx="725" cy="455" r="5"/></g>
      <ellipse cx="505" cy="490" rx="100" ry="55" fill="#8bbec1" stroke="#ede2c5" stroke-width="12"/><ellipse cx="505" cy="490" rx="38" ry="20" fill="#d0e7dc"/>
      ${neighborhoodSvg()}
    </svg>`
  };

  const lowPolyPalettes = {
    forest: { sky: ["#79bdcf", "#e7d49e"], ground: ["#67965a", "#78a867", "#5d8551"], path: "#cdb58a", water: "#398d9a", leaves: ["#286641", "#43844d", "#689947"], rock: "#777d68", roof: "#aa6550" },
    water: { sky: ["#54a9d0", "#f4dba4"], ground: ["#6eaa78", "#84b78a", "#578d72"], path: "#ddc59a", water: "#087f9b", leaves: ["#34754e", "#57905d", "#83a75e"], rock: "#808c88", roof: "#557f9d" },
    frost: { sky: ["#72a5d2", "#e0e8ed"], ground: ["#d9e3df", "#c5d5d6", "#edf0e9"], path: "#c7c3b0", water: "#6da5b6", leaves: ["#315c61", "#47777b", "#6a9690"], rock: "#8799a0", roof: "#638da7" },
    cliffs: { sky: ["#83b5c3", "#f6d295"], ground: ["#d0a259", "#e4bd70", "#b98c50"], path: "#f0d09a", water: "#568895", leaves: ["#647b4f", "#7d8b54", "#98a15e"], rock: "#806947", roof: "#9d5949" },
    bellvine: { sky: ["#91c7d4", "#f3d9a6"], ground: ["#719d5d", "#83ad68", "#5e874f"], path: "#d9c092", water: "#468f9a", leaves: ["#36744c", "#568f56", "#87a950"], rock: "#7c8268", roof: "#9c657d" },
    storm: { sky: ["#526781", "#9aa7a1"], ground: ["#587654", "#6d895d", "#496e59"], path: "#b9ad8c", water: "#3d7685", leaves: ["#315b48", "#496c4d", "#637c4d"], rock: "#626e70", roof: "#665d7e" },
    mire: { sky: ["#736f93", "#c3a9ac"], ground: ["#536f59", "#668064", "#486653"], path: "#aa9a7a", water: "#416e70", leaves: ["#385c4b", "#4b7255", "#6f8657"], rock: "#656962", roof: "#79607c" },
    caldera: { sky: ["#724e5b", "#f2ae74"], ground: ["#5d4946", "#745347", "#493e40"], path: "#c69a6b", water: "#3d9aa0", leaves: ["#49644b", "#657648", "#7e8249"], rock: "#554446", roof: "#995543" }
  };
  const iso = { x: 50, y: 25, originX: 400, originY: 72 };

  function projectTile(x, y, height = 0) {
    return { x: iso.originX + (x - y) * iso.x, y: iso.originY + (x + y) * iso.y - height };
  }

  function avatarPosition(x, y, camera = { x: 0, y: 0, offset: 0 }) {
    const point = camera.projection === "overhead"
      ? { x: (x + .5 + camera.offset) * 64, y: (y + .5) * 51.2 }
      : projectTile(x + 0.5 + camera.offset, y + 0.5);
    return { left: (point.x * (camera.scale || 1) + camera.x) / 10 - 5,
      top: (point.y * (camera.scale || 1) + camera.y) / 6 - 100 / 12 };
  }

  function peopleAt(world, areas) {
    if (world.scene === "lab") return [{ x: 5, y: 2, name: "Professor Narsturk" }];
    if (world.scene === "nursery") return [{ x: 5, y: 2, name: "Nursery attendant", role: "nurse" }];
    if (world.scene === "shop") return [{ x: 5, y: 2, name: "Monstore clerk" }];
    if (world.scene === "gym") {
      const area = areas.find((entry) => entry.id === world.returnPosition?.place);
      const leader = area?.landmarks.find((landmark) => landmark.kind === "gym");
      return leader ? [{ x: 5, y: 2, name: leader.title, role: "gym-leader",
        appearance: gymTheme(world, areas).leader }] : [];
    }
    if (isInterior(world.scene)) return [];
    const offset = cameraFor(world, areas).offset;
    return areas.filter((area) => Math.abs(area.offset - offset) <= outdoorSize.width)
      .flatMap((area) => area.landmarks
        .filter((landmark) => ["trainer", "elite", "champion"].includes(landmark.kind))
        .map((landmark) => ({ x: landmark.x + area.offset - offset, y: landmark.y, name: landmark.title })));
  }

  function polygon(ctx, points, fill, stroke = null) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index++) ctx.lineTo(points[index].x, points[index].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function outlinePolygon(ctx, points, stroke, width = 1.25) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index++) ctx.lineTo(points[index].x, points[index].y);
    ctx.closePath();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function tileCorners(x, y, height = 0) {
    return [
      projectTile(x, y, height), projectTile(x + 1, y, height),
      projectTile(x + 1, y + 1, height), projectTile(x, y + 1, height)
    ];
  }

  function drawPeak(ctx, x, summit, width, base, dark, light, snow = false) {
    const tip = { x, y: summit };
    const left = { x: x - width, y: base };
    const right = { x: x + width, y: base };
    const foot = { x: x + width * .18, y: base };
    polygon(ctx, [left, tip, foot], dark);
    polygon(ctx, [tip, right, foot], light);
    outlinePolygon(ctx, [left, tip, right], "#46545baa", 1.4);
    ctx.strokeStyle = "#ffffff45";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tip.x + width * .08, tip.y + (base - summit) * .28);
    ctx.lineTo(tip.x + width * .3, tip.y + (base - summit) * .58);
    ctx.moveTo(tip.x - width * .34, tip.y + (base - summit) * .63);
    ctx.lineTo(tip.x - width * .14, tip.y + (base - summit) * .8);
    ctx.stroke();
    if (snow) {
      polygon(ctx, [tip, { x: x - width * .42, y: summit + (base - summit) * .42 },
        { x: x - width * .12, y: summit + (base - summit) * .31 },
        { x: x + width * .04, y: summit + (base - summit) * .44 },
        { x: x + width * .25, y: summit + (base - summit) * .32 },
        { x: x + width * .42, y: summit + (base - summit) * .42 }], "#eef6ef");
    }
  }

  function drawBackdrop(ctx, palette, art) {
    const sky = ctx.createLinearGradient(0, 0, 0, 600);
    sky.addColorStop(0, palette.sky[0]);
    sky.addColorStop(1, palette.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1000, 600);
    ctx.fillStyle = "#fff1bd";
    ctx.globalAlpha = art === "storm" || art === "mire" ? 0.28 : 0.8;
    ctx.beginPath();
    ctx.arc(754, 125, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // The same distant landmarks appear from every route, behind the local terrain.
    drawPeak(ctx, 110, art === "caldera" ? 60 : 115, 180, 300, "#493d46", "#80534a");
    polygon(ctx, [{ x: 110, y: art === "caldera" ? 60 : 115 }, { x: 91, y: 161 },
      { x: 112, y: 155 }, { x: 133, y: 208 }, { x: 151, y: 215 },
      { x: 120, y: 148 }], "#ee7043");
    drawPeak(ctx, 308, art === "frost" ? 48 : 100, 177, 298, "#778f9b", "#a5bac1", true);
    drawPeak(ctx, 442, art === "frost" ? 82 : 142, 135, 290, "#687e8b", "#a2b3b4", true);
    drawPeak(ctx, 550, art === "frost" ? 55 : 97, 122, 282, "#7b929c", "#b1c6c7", true);

    polygon(ctx, [{ x: 510, y: 290 }, { x: 615, y: 233 }, { x: 704, y: 260 },
      { x: 795, y: 211 }, { x: 900, y: 255 }, { x: 1000, y: 225 },
      { x: 1000, y: 360 }, { x: 510, y: 360 }], "#d9a85d");
    polygon(ctx, [{ x: 598, y: 291 }, { x: 704, y: 260 }, { x: 795, y: 211 },
      { x: 760, y: 267 }, { x: 855, y: 246 }, { x: 1000, y: 286 },
      { x: 1000, y: 360 }, { x: 598, y: 360 }], "#f0c77b");
    polygon(ctx, [{ x: 0, y: 327 }, { x: 134, y: 276 }, { x: 246, y: 312 },
      { x: 386, y: 265 }, { x: 504, y: 312 }, { x: 630, y: 284 },
      { x: 722, y: 325 }, { x: 1000, y: 301 }, { x: 1000, y: 600 }, { x: 0, y: 600 }],
    art === "water" ? "#1389a1" : "#518a7d");
    polygon(ctx, [{ x: 0, y: 389 }, { x: 140, y: 340 }, { x: 244, y: 366 },
      { x: 345, y: 326 }, { x: 440, y: 357 }, { x: 540, y: 341 },
      { x: 654, y: 380 }, { x: 1000, y: 355 }, { x: 1000, y: 600 }, { x: 0, y: 600 }],
    art === "water" ? "#086c89" : palette.ground[0]);
    if (art === "water") {
      [[50, 415], [165, 481], [790, 415], [880, 490], [70, 550]].forEach(([x, y]) => {
        polygon(ctx, [{ x, y }, { x: x + 70, y: y - 9 }, { x: x + 46, y: y + 2 },
          { x: x + 8, y: y + 6 }], "#b9f1e8");
      });
      polygon(ctx, [{ x: 360, y: 272 }, { x: 405, y: 267 }, { x: 410, y: 355 },
        { x: 436, y: 415 }, { x: 368, y: 416 }, { x: 378, y: 355 }], "#b4e6e1");
      polygon(ctx, [{ x: 370, y: 273 }, { x: 383, y: 271 }, { x: 389, y: 354 },
        { x: 382, y: 391 }, { x: 395, y: 414 }, { x: 372, y: 411 }, { x: 382, y: 353 }], "#edf9ee");
      polygon(ctx, [{ x: 392, y: 270 }, { x: 402, y: 269 }, { x: 402, y: 352 },
        { x: 423, y: 411 }, { x: 410, y: 409 }, { x: 394, y: 354 }], "#e1f8f2");
      ctx.fillStyle = "#e8fbefbb";
      ctx.beginPath();
      ctx.ellipse(402, 412, 51, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (art === "mire") {
      polygon(ctx, [{ x: 0, y: 401 }, { x: 176, y: 370 }, { x: 293, y: 387 },
        { x: 155, y: 411 }, { x: 0, y: 423 }], "#c5b5c680");
      polygon(ctx, [{ x: 720, y: 408 }, { x: 1000, y: 373 }, { x: 1000, y: 395 },
        { x: 816, y: 426 }], "#c5b5c680");
    }
    // Roads continue past the playable board into the surrounding landscape.
    polygon(ctx, [{ x: 0, y: 204 }, { x: 225, y: 148 }, { x: 250, y: 171 },
      { x: 0, y: 249 }], palette.path);
    polygon(ctx, [{ x: 700, y: 385 }, { x: 725, y: 410 }, { x: 1000, y: 491 },
      { x: 1000, y: 450 }], palette.path);
    if (art === "bellvine" || art === "forest") {
      polygon(ctx, [{ x: 0, y: 500 }, { x: 180, y: 456 }, { x: 310, y: 499 },
        { x: 429, y: 467 }, { x: 594, y: 536 }, { x: 1000, y: 478 },
        { x: 1000, y: 600 }, { x: 0, y: 600 }], palette.ground[1]);
      const flowers = ["#ffcf68", "#f39ab0", "#e6d5f3", "#fff4d2"];
      for (let i = 0; i < 32; i++) {
        const x = 20 + (i * 127) % 970, y = 510 + (i * 37) % 80;
        polygon(ctx, [{ x, y: y - 4 }, { x: x + 4, y }, { x, y: y + 4 }, { x: x - 4, y }],
          flowers[i % flowers.length]);
      }
    } else if (art === "caldera") {
      polygon(ctx, [{ x: 0, y: 510 }, { x: 158, y: 475 }, { x: 260, y: 514 },
        { x: 394, y: 476 }, { x: 552, y: 545 }, { x: 704, y: 496 },
        { x: 1000, y: 535 }, { x: 1000, y: 600 }, { x: 0, y: 600 }], "#493d40");
      polygon(ctx, [{ x: 42, y: 600 }, { x: 218, y: 535 }, { x: 300, y: 551 },
        { x: 423, y: 512 }, { x: 310, y: 564 }, { x: 223, y: 548 }, { x: 85, y: 600 }], "#ee7043");
    } else if (art === "frost" || art === "cliffs" || art === "storm") {
      polygon(ctx, [{ x: 0, y: 540 }, { x: 173, y: 475 }, { x: 312, y: 519 },
        { x: 443, y: 479 }, { x: 609, y: 541 }, { x: 766, y: 494 },
        { x: 1000, y: 556 }, { x: 1000, y: 600 }, { x: 0, y: 600 }], palette.ground[1]);
      polygon(ctx, [{ x: 173, y: 475 }, { x: 312, y: 519 }, { x: 236, y: 511 },
        { x: 100, y: 545 }], art === "frost" ? "#f5f9ee" : art === "cliffs" ? "#f3d48b" : "#79938a");
    }

    const cloud = art === "storm" ? "#35455b" : "#718697";
    polygon(ctx, [{ x: 790, y: 68 }, { x: 832, y: 32 }, { x: 869, y: 45 },
      { x: 907, y: 17 }, { x: 958, y: 38 }, { x: 1000, y: 25 },
      { x: 1000, y: 151 }, { x: 956, y: 145 }, { x: 917, y: 160 },
      { x: 877, y: 139 }, { x: 835, y: 145 }, { x: 808, y: 115 }], cloud);
    polygon(ctx, [{ x: 835, y: 107 }, { x: 878, y: 71 }, { x: 910, y: 88 },
      { x: 947, y: 57 }, { x: 1000, y: 70 }, { x: 1000, y: 109 },
      { x: 946, y: 98 }, { x: 911, y: 119 }, { x: 878, y: 105 }], "#aab9bd");
    if (art === "storm") {
      polygon(ctx, [{ x: 915, y: 129 }, { x: 891, y: 178 }, { x: 911, y: 173 },
        { x: 899, y: 211 }, { x: 940, y: 158 }, { x: 919, y: 162 }, { x: 937, y: 129 }], "#ffe59b");
    }
  }

  function isPathTile(scene, place, x, y) {
    if (scene === "interior") return false;
    if (y === 3 || (y === 7 && x >= 3 && x <= 17) ||
        ([3, 10, 17].includes(x) && y >= 3 && y <= 9)) return true;
    if (scene === "town" || place?.kind === "town") {
      return (y === 2 && x >= 1 && x <= (scene === "town" ? 13 : 10)) ||
        (y >= 4 && [1, 3, 6, 8].includes(x));
    }
    return y === 2 && x >= 3 && x <= 6;
  }

  function isWaterTile(art, x, y) {
    if (art === "water") return (y === 5 && x >= 0 && x <= 16) ||
      (y === 6 && x >= 5 && x <= 8) ||
      (y === 8 && x >= 12 && x <= 15) ||
      (y === 9 && x >= 11 && x <= 16) ||
      (y === 10 && x >= 12 && x <= 16);
    if (art === "mire") return (x === 1 && y === 2) || (x === 8 && y === 4) || (x === 0 && y === 3);
    if (art === "caldera") return (x === 1 && y === 4) || (x === 8 && y === 1);
    return false;
  }

  function drawTileTexture(ctx, x, y, art, material) {
    const seed = Math.abs((x * 37 + y * 23 + x * y * 11) % 29);
    const center = projectTile(x + .5, y + .5);
    if (material === "water") {
      ctx.strokeStyle = "#d9fff0a0";
      ctx.lineWidth = 1;
      for (let ripple = 0; ripple < 3; ripple++) {
        const offsetX = ((seed + ripple * 9) % 19) - 9;
        const offsetY = ((seed * 3 + ripple * 5) % 9) - 4;
        ctx.beginPath();
        ctx.moveTo(center.x + offsetX - 6, center.y + offsetY);
        ctx.lineTo(center.x + offsetX + 5, center.y + offsetY - 2);
        ctx.stroke();
      }
      return;
    }

    if (material === "path") {
      const stones = art === "frost" ? ["#f5f9ee88", "#9eafad88"]
        : art === "caldera" ? ["#f0c77b88", "#674e4788"] : ["#fff1d088", "#9a806188"];
      for (let stone = 0; stone < 9; stone++) {
        const px = center.x + ((seed + stone * 13) % 31) - 15;
        const py = center.y + ((seed * 2 + stone * 7) % 11) - 5;
        const size = 1 + (seed + stone) % 2;
        polygon(ctx, [{ x: px, y: py - size }, { x: px + size * 1.4, y: py },
          { x: px, y: py + size }, { x: px - size * 1.4, y: py }], stones[stone % stones.length]);
      }
      return;
    }

    const grasses = art === "frost" ? ["#ffffff88", "#91b5b188"]
      : art === "caldera" ? ["#d5986488", "#66574b88"]
        : ["#d5e8a088", "#315e3c88"];
    for (let tuft = 0; tuft < 8; tuft++) {
      const px = center.x + ((seed + tuft * 11) % 29) - 14;
      const py = center.y + ((seed * 2 + tuft * 5) % 11) - 5;
      polygon(ctx, [{ x: px - 2, y: py + 2 }, { x: px, y: py - 3 },
        { x: px + 1, y: py + 2 }], grasses[tuft % grasses.length]);
      polygon(ctx, [{ x: px, y: py + 2 }, { x: px + 3, y: py - 1 },
        { x: px + 2, y: py + 2 }], grasses[(tuft + 1) % grasses.length]);
    }
  }

  function drawTile(ctx, x, y, palette, scene, place, index) {
    const corners = tileCorners(x, y);
    if (scene !== "connected" && x === 9) {
      const lower = corners.map((point) => ({ x: point.x, y: point.y + 22 }));
      polygon(ctx, [corners[1], corners[2], lower[2], lower[1]], "#1c302a");
    }
    if (scene !== "connected" && y === 5) {
      const lower = corners.map((point) => ({ x: point.x, y: point.y + 22 }));
      polygon(ctx, [corners[2], corners[3], lower[3], lower[2]], "#304537");
    }
    const water = scene !== "interior" && place?.kind !== "town" &&
      isWaterTile(place?.art || "forest", x, y) && !isPathTile(scene, place, x, y);
    const fill = water ? palette.water : isPathTile(scene, place, x, y)
      ? palette.path : palette.ground[scene === "interior" ? index % palette.ground.length : 0];
    polygon(ctx, corners, fill, scene === "interior" ? "#776d5c80" : null);
    if (scene === "interior") {
      polygon(ctx, [corners[0], { x: corners[0].x + 25, y: corners[0].y + 13 },
        { x: corners[0].x, y: corners[0].y + 14 }, corners[3]], "#ffffff12");
      ctx.strokeStyle = "#493b3029";
      ctx.lineWidth = .7;
      for (let plank = 1; plank < 4; plank++) {
        const from = projectTile(x + plank / 4, y), to = projectTile(x + plank / 4, y + 1);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
      return;
    }
    if (water) {
      const center = projectTile(x + 0.5, y + 0.5);
      const depth = ctx.createLinearGradient(0, 0, 1800, 900);
      depth.addColorStop(0, "#75c7c599");
      depth.addColorStop(1, "#064c70aa");
      polygon(ctx, corners, depth);
      ctx.strokeStyle = "#d4f1dc66";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(center.x - 12, center.y);
      ctx.lineTo(center.x + 8, center.y + 3);
      ctx.stroke();
    }
    if (!water && !isPathTile(scene, place, x, y)) {
      const art = place?.art || "forest";
      const center = projectTile(x + .5, y + .5);
      if (art === "caldera" && (x + y) % 2 === 0) {
        polygon(ctx, [{ x: center.x - 25, y: center.y - 5 }, { x: center.x - 5, y: center.y - 2 },
          { x: center.x + 2, y: center.y + 3 }, { x: center.x + 24, y: center.y + 5 },
          { x: center.x + 3, y: center.y + 7 }, { x: center.x - 8, y: center.y + 2 }], "#f36a39");
        polygon(ctx, [{ x: center.x - 18, y: center.y - 4 }, { x: center.x - 5, y: center.y - 2 },
          { x: center.x + 3, y: center.y + 4 }, { x: center.x - 8, y: center.y + 1 }], "#ffd16c");
      } else if (art === "frost" && (x + y) % 2 === 0) {
        polygon(ctx, [corners[0], { x: center.x + 20, y: center.y - 5 },
          { x: center.x - 4, y: center.y + 5 }, corners[3]], "#f5f9ee");
      } else if (art === "cliffs" && (x + y) % 2 === 0) {
        polygon(ctx, [corners[3], { x: center.x - 8, y: center.y - 4 },
          corners[1], { x: center.x + 7, y: center.y + 5 }], "#f3d48b");
      } else if ((art === "bellvine" || art === "forest") && (x + y) % 2 === 0) {
        const colors = ["#ffcf68", "#f39ab0", "#e6d5f3", "#fff4d2"];
        const seed = x * 37 + y * 23;
        for (let flower = 0; flower < 3; flower++) {
          const fx = center.x + ((seed + flower * 17) % 45) - 22;
          const fy = center.y + ((seed * 3 + flower * 7) % 15) - 7;
          ctx.fillStyle = colors[(flower + x + y) % colors.length];
          ctx.beginPath();
          ctx.ellipse(fx, fy, 2.4, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (["forest", "bellvine", "water", "mire"].includes(art) && (x * 3 + y) % 4 === 1) {
        polygon(ctx, [{ x: center.x - 12, y: center.y + 3 }, { x: center.x - 8, y: center.y - 5 },
          { x: center.x - 6, y: center.y + 1 }, { x: center.x, y: center.y - 6 },
          { x: center.x - 1, y: center.y + 3 }], "#315e3c88");
      } else if (art === "storm" && (x + y) % 2 === 0) {
        polygon(ctx, [{ x: center.x - 20, y: center.y }, { x: center.x + 3, y: center.y - 7 },
          { x: center.x + 21, y: center.y }, { x: center.x, y: center.y + 6 }], "#79938a");
      }
    }
    drawTileTexture(ctx, x, y, place?.art || "forest",
      water ? "water" : isPathTile(scene, place, x, y) ? "path" : "ground");
  }

  function drawBoardFrame(ctx, height = 6) {
    const north = projectTile(0, 0);
    const east = projectTile(10, 0);
    const south = projectTile(10, height);
    const west = projectTile(0, height);
    const drop = (point) => ({ x: point.x, y: point.y + 22 });
    polygon(ctx, [east, south, drop(south), drop(east)], "#1c302a");
    polygon(ctx, [south, west, drop(west), drop(south)], "#304537");
    return [north, east, south, west];
  }

  function drawBoard(ctx, palette, scene, place) {
    const height = scene === "gym" ? 10 : 6;
    const rim = drawBoardFrame(ctx, height);
    for (let depth = 0; depth < 10 + height; depth++) {
      for (let x = 0; x < 10; x++) {
        const y = depth - x;
        if (y >= 0 && y < height) drawTile(ctx, x, y, palette, scene === "gym" ? "interior" : scene, place, (x * 3 + y * 5) % 3);
      }
    }
    ctx.beginPath();
    ctx.moveTo(rim[0].x, rim[0].y);
    for (let index = 1; index < rim.length; index++) ctx.lineTo(rim[index].x, rim[index].y);
    ctx.closePath();
    ctx.strokeStyle = "#182b25";
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = "#d5c596";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTree(ctx, x, y, palette, scale = 1, bloom = false, snow = false) {
    const base = projectTile(x + 0.5, y + 0.5);
    ctx.fillStyle = "#172a1d66";
    ctx.beginPath();
    ctx.ellipse(base.x + 5, base.y + 4, 19 * scale, 8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    const trunkHeight = 24 * scale;
    polygon(ctx, [
      { x: base.x - 5 * scale, y: base.y }, { x: base.x + 5 * scale, y: base.y },
      { x: base.x + 4 * scale, y: base.y - trunkHeight }, { x: base.x - 4 * scale, y: base.y - trunkHeight }
    ], "#74513b", "#493a31");
    const clusters = [
      [-17, -45, 17, 18, 0], [17, -45, 17, 18, 0],
      [-19, -60, 16, 19, 1], [19, -60, 16, 19, 1],
      [0, -72, 22, 23, 1], [0, -53, 23, 20, 2]
    ];
    clusters.forEach(([dx, dy, rx, ry, color]) => {
      ctx.beginPath();
      ctx.ellipse(base.x + dx * scale, base.y + dy * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = palette.leaves[color];
      ctx.fill();
      ctx.strokeStyle = "#29402fbb";
      ctx.lineWidth = 1.2 * scale;
      ctx.stroke();
      for (let leaf = 0; leaf < 9; leaf++) {
        const angle = leaf * 2.4 + dx, radius = .3 + (leaf % 3) * .17;
        ctx.fillStyle = leaf % 3 ? "#112d1c18" : "#e4e6ac24";
        ctx.beginPath();
        ctx.ellipse(base.x + (dx + Math.cos(angle) * rx * radius) * scale,
          base.y + (dy + Math.sin(angle) * ry * radius) * scale,
          4 * scale, 2 * scale, angle, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.fillStyle = "#d9f2ae45";
    [[-17, -66, 7, 4], [0, -83, 9, 5], [8, -58, 8, 4]].forEach(([dx, dy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(base.x + dx * scale, base.y + dy * scale, rx * scale, ry * scale, -.3, 0, Math.PI * 2);
      ctx.fill();
    });
    if (snow) {
      ctx.fillStyle = "#e7f2eb";
      [[-17, -72, 11, 5], [0, -91, 13, 6], [18, -70, 10, 5]].forEach(([dx, dy, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(base.x + dx * scale, base.y + dy * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    if (bloom) {
      [[-17, -57, "#f4d184"], [15, -72, "#d6b9eb"], [5, -46, "#f4d184"]].forEach(([dx, dy, color]) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(base.x + dx * scale, base.y + dy * scale, 3 * scale, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.lineWidth = 1;
  }

  function drawRock(ctx, x, y, palette, scale = 1) {
    const base = projectTile(x + 0.5, y + 0.5);
    ctx.fillStyle = "#1b2b2066";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 3, 20 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    const peak = { x: base.x - 3 * scale, y: base.y - 29 * scale };
    const left = { x: base.x - 22 * scale, y: base.y - 9 * scale };
    const right = { x: base.x + 23 * scale, y: base.y - 8 * scale };
    const front = { x: base.x + 2 * scale, y: base.y + 2 * scale };
    polygon(ctx, [peak, left, front], palette.rock);
    polygon(ctx, [peak, front, right], "#a69b83");
    polygon(ctx, [left, front, right], "#596a5f");
    outlinePolygon(ctx, [peak, left, front, right], "#414b46cc", 1.4 * scale);
    ctx.strokeStyle = "#d8d1b680";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(peak.x + 4 * scale, peak.y + 7 * scale);
    ctx.lineTo(front.x - 4 * scale, front.y - 5 * scale);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  function buildingSize(kind) {
    return kind === "gym"
      ? { width: 69, depth: 32, height: 172, roofHeight: 46 }
      : { width: 60, depth: 28, height: 145, roofHeight: 40 };
  }

  function drawBuilding(ctx, x, y, palette, kind, label = "") {
    const base = projectTile(x + 0.5, y + 0.5);
    const { width, depth, height, roofHeight } = buildingSize(kind);
    ctx.fillStyle = "#14241c70";
    ctx.beginPath();
    ctx.ellipse(base.x + 4, base.y + 7, width + 10, depth + 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const back = { x: base.x, y: base.y - depth };
    const right = { x: base.x + width, y: base.y };
    const front = { x: base.x, y: base.y + depth };
    const left = { x: base.x - width, y: base.y };
    const topBack = { x: back.x, y: back.y - height };
    const topRight = { x: right.x, y: right.y - height };
    const topFront = { x: front.x, y: front.y - height };
    const topLeft = { x: left.x, y: left.y - height };
    ctx.lineWidth = 1.25;
    const wall = { gym: "#c5cbd1", lab: "#e6d9bb", nursery: "#f3f4ed",
      shop: "#d7e5d4", home: "#e4d3ad" }[kind];
    const roof = { gym: "#536e8a", lab: "#567f82", nursery: "#b76771",
      shop: "#648b75", home: palette.roof }[kind];
    polygon(ctx, [back, left, topLeft, topBack], "#9e8a70", "#705a48");
    polygon(ctx, [left, front, topFront, topLeft], "#c5af8d", "#705a48");
    polygon(ctx, [front, right, topRight, topFront], wall, "#705a48");
    const ridgeBack = { x: base.x, y: topBack.y - roofHeight };
    const ridgeFront = { x: base.x, y: topFront.y - roofHeight };
    const eaveLeft = { x: topLeft.x - 8, y: topLeft.y + 4 };
    const eaveRight = { x: topRight.x + 8, y: topRight.y + 4 };
    if (kind === "gym") {
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.ellipse(base.x, topFront.y - 5, width, roofHeight, 0, Math.PI, 2 * Math.PI);
      ctx.fill();
      polygon(ctx, [topLeft, topFront, topRight, topBack], "#8d9ea9", "#596879");
    } else if (kind === "nursery" || kind === "shop") {
      polygon(ctx, [topBack, topLeft, topFront, topRight], roof, "#657570");
      polygon(ctx, [topLeft, topFront, { x: topFront.x, y: topFront.y + 9 },
        { x: topLeft.x, y: topLeft.y + 9 }], "#e7ede6", "#9aa9a2");
      polygon(ctx, [topFront, topRight, { x: topRight.x, y: topRight.y + 9 },
        { x: topFront.x, y: topFront.y + 9 }], roof, "#657570");
    } else {
      polygon(ctx, [ridgeBack, ridgeFront, topFront, topLeft, eaveLeft], roof, "#5f443f");
      polygon(ctx, [ridgeBack, ridgeFront, topFront, topRight, eaveRight], "#754c48", "#5f443f");
      polygon(ctx, [ridgeBack, topBack, eaveLeft, topLeft], "#bb7861", "#5f443f");
      polygon(ctx, [ridgeBack, topBack, eaveRight, topRight], "#845451", "#5f443f");
    }
    const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    for (const eave of kind === "home" || kind === "lab" ? [topLeft, topRight] : []) {
      const frontEave = topFront;
      for (let row = 1; row < 7; row++) {
        const from = lerp(ridgeBack, eave, row / 7), to = lerp(ridgeFront, frontEave, row / 7);
        ctx.strokeStyle = row % 2 ? "#201c243b" : "#f4d0ab3d";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        for (let tile = 0; tile < 5; tile++) {
          const t = (tile + (row % 2 ? .5 : 0)) / 5;
          const joint = lerp(from, to, t);
          const next = lerp(lerp(ridgeBack, eave, (row + 1) / 7),
            lerp(ridgeFront, frontEave, (row + 1) / 7), t);
          ctx.beginPath();
          ctx.moveTo(joint.x, joint.y);
          ctx.lineTo(next.x, next.y);
          ctx.stroke();
        }
      }
    }
    const doorWidth = kind === "gym" ? 46 : 36;
    const doorHeight = kind === "gym" ? 105 : 90;
    const rightFaceY = (x) => front.y - (x - base.x) * depth / width;
    const doorLeft = base.x + 3;
    const doorRight = doorLeft + doorWidth;
    polygon(ctx, [
      { x: doorLeft, y: rightFaceY(doorLeft) - doorHeight },
      { x: doorRight, y: rightFaceY(doorRight) - doorHeight },
      { x: doorRight, y: rightFaceY(doorRight) },
      { x: doorLeft, y: rightFaceY(doorLeft) }
    ], "#eee0bf");
    const innerLeft = doorLeft + 4, innerRight = doorRight - 4;
    polygon(ctx, [
      { x: innerLeft, y: rightFaceY(innerLeft) - doorHeight + 4 },
      { x: innerRight, y: rightFaceY(innerRight) - doorHeight + 4 },
      { x: innerRight, y: rightFaceY(innerRight) - 2 },
      { x: innerLeft, y: rightFaceY(innerLeft) - 2 }
    ], "#624a3d");
    const leftWindowLeft = base.x - width * .75, leftWindowRight = base.x - width * .4;
    const leftFaceY = (x) => topFront.y + (x - base.x) * depth / width;
    polygon(ctx, [
      { x: leftWindowLeft, y: leftFaceY(leftWindowLeft) + 25 },
      { x: leftWindowRight, y: leftFaceY(leftWindowRight) + 25 },
      { x: leftWindowRight, y: leftFaceY(leftWindowRight) + 48 },
      { x: leftWindowLeft, y: leftFaceY(leftWindowLeft) + 48 }
    ], "#9bd0d1", "#eee0bf");
    const rightWindowLeft = base.x + width * .73, rightWindowRight = base.x + width * .95;
    polygon(ctx, [
      { x: rightWindowLeft, y: rightFaceY(rightWindowLeft) - height + 25 },
      { x: rightWindowRight, y: rightFaceY(rightWindowRight) - height + 25 },
      { x: rightWindowRight, y: rightFaceY(rightWindowRight) - height + 48 },
      { x: rightWindowLeft, y: rightFaceY(rightWindowLeft) - height + 48 }
    ], "#8dc6c7", "#eee0bf");
    ctx.strokeStyle = "#f4ead4aa";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftWindowLeft + 5, leftFaceY(leftWindowLeft) + 29);
    ctx.lineTo(leftWindowLeft + 5, leftFaceY(leftWindowLeft) + 44);
    ctx.moveTo(rightWindowLeft + 5, rightFaceY(rightWindowLeft) - height + 29);
    ctx.lineTo(rightWindowLeft + 5, rightFaceY(rightWindowLeft) - height + 44);
    ctx.stroke();
    ctx.lineWidth = 1;
    if (kind === "lab") {
      ctx.fillStyle = "#f8f1dc";
      for (const dx of [-5, 39]) ctx.fillRect(base.x + dx, topFront.y + 34, 5, height - 38);
      ctx.beginPath();
      ctx.arc(base.x, ridgeFront.y + 19, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#526e75";
      ctx.beginPath();
      ctx.moveTo(base.x, ridgeFront.y + 13);
      ctx.lineTo(base.x, ridgeFront.y + 19);
      ctx.lineTo(base.x + 5, ridgeFront.y + 19);
      ctx.stroke();
    } else if (kind === "nursery") {
      ctx.fillStyle = "#c8515c";
      ctx.fillRect(base.x - 4, topFront.y + 13, 8, 26);
      ctx.fillRect(base.x - 13, topFront.y + 22, 26, 8);
    } else if (kind === "shop") {
      polygon(ctx, [{ x: base.x, y: topFront.y + 30 }, { x: base.x + 53, y: topFront.y + 5 },
        { x: base.x + 57, y: topFront.y + 21 }, { x: base.x + 4, y: topFront.y + 46 }], "#f4e3b5", "#6a8069");
      ctx.strokeStyle = "#628b72";
      ctx.lineWidth = 5;
      for (let dx = 7; dx <= 49; dx += 14) {
        ctx.beginPath();
        ctx.moveTo(base.x + dx, topFront.y + 30 - dx * depth / width);
        ctx.lineTo(base.x + dx + 4, topFront.y + 46 - dx * depth / width);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    } else if (kind === "gym") {
      ctx.fillStyle = "#e7ecec";
      for (const dx of [-49, -35, 48, 57])
        ctx.fillRect(base.x + dx, topFront.y + 29, 5, 93);
    }
    if (label && kind !== "home") drawLabel(ctx, base.x, topFront.y + 16, label);
    return ridgeBack.y;
  }

  function drawMailbox(ctx, x, y) {
    const base = projectTile(x + .1, y + .9);
    drawBox(ctx, x + .1, y + .9, 6, 6, 24, "#65503c", "#a38a65");
    ctx.fillStyle = "#a52b35";
    ctx.fillRect(base.x + 6, base.y - 49, 3, 22);
    ctx.fillStyle = "#e5444b";
    ctx.fillRect(base.x + 8, base.y - 49, 12, 8);
    ctx.fillStyle = "#ffb779";
    ctx.fillRect(base.x + 9, base.y - 48, 8, 2);
    polygon(ctx, [{ x: base.x - 12, y: base.y - 25 }, { x: base.x - 12, y: base.y - 36 },
      { x: base.x - 5, y: base.y - 42 }, { x: base.x + 11, y: base.y - 36 },
      { x: base.x + 11, y: base.y - 25 }], "#507c7e", "#304f53");
    ctx.fillStyle = "#182f35";
    ctx.fillRect(base.x - 8, base.y - 34, 15, 2);
    ctx.fillStyle = "#eddfbb";
    ctx.fillRect(base.x - 5, base.y - 30, 9, 4);
  }

  function drawBridge(ctx, x, y) {
    const corners = [projectTile(x, y), projectTile(x + 2, y),
      projectTile(x + 2, y + 1), projectTile(x, y + 1)];
    const drop = (point) => ({ x: point.x, y: point.y + 9 });
    polygon(ctx, [corners[1], corners[2], drop(corners[2]), drop(corners[1])], "#513f35");
    polygon(ctx, [corners[2], corners[3], drop(corners[3]), drop(corners[2])], "#74513b");
    polygon(ctx, corners, "#a7774d");
    for (let plank = 0; plank < 8; plank++) {
      const start = x + plank / 4;
      const end = start + .25;
      polygon(ctx, [projectTile(start, y), projectTile(end, y),
        projectTile(end, y + 1), projectTile(start, y + 1)],
      plank % 2 ? "#ba8a58" : "#8e6342");
    }
    drawBox(ctx, x + .12, y + .12, 9, 9, 18, "#553c32", "#c79a5e");
    drawBox(ctx, x + 1.76, y + .12, 9, 9, 18, "#553c32", "#c79a5e");
    drawBox(ctx, x + .12, y + .88, 9, 9, 18, "#553c32", "#c79a5e");
    drawBox(ctx, x + 1.76, y + .88, 9, 9, 18, "#553c32", "#c79a5e");
  }

  function drawRiverCrossing(ctx, x, y) {
    const corners = [projectTile(x, y), projectTile(x + 1, y),
      projectTile(x + 1, y + 2), projectTile(x, y + 2)];
    polygon(ctx, corners, "#a7774d");
    for (let plank = 0; plank < 8; plank++) {
      const start = y + plank / 4;
      polygon(ctx, [projectTile(x, start), projectTile(x + 1, start),
        projectTile(x + 1, start + .25), projectTile(x, start + .25)],
      plank % 2 ? "#ba8a58" : "#8e6342");
    }
    for (const [px, py] of [[x + .1, y + .1], [x + .8, y + .1],
      [x + .1, y + 1.8], [x + .8, y + 1.8]]) {
      drawBox(ctx, px, py, 7, 7, 14, "#553c32", "#c79a5e");
    }
  }

  function drawFlame(ctx, x, y) {
    const base = projectTile(x + .5, y + .5);
    ctx.fillStyle = "#ffb94b55";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [{ x: base.x - 10, y: base.y }, { x: base.x - 7, y: base.y - 15 },
      { x: base.x - 1, y: base.y - 29 }, { x: base.x + 3, y: base.y - 16 },
      { x: base.x + 9, y: base.y - 22 }, { x: base.x + 10, y: base.y - 7 },
      { x: base.x + 7, y: base.y }], "#e65c31");
    polygon(ctx, [{ x: base.x - 5, y: base.y }, { x: base.x - 3, y: base.y - 11 },
      { x: base.x + 1, y: base.y - 20 }, { x: base.x + 5, y: base.y - 8 },
      { x: base.x + 5, y: base.y }], "#ffd16c");
  }

  function drawWaterfall(ctx, x, y) {
    const base = projectTile(x + .5, y + .5);
    polygon(ctx, [{ x: base.x - 42, y: base.y }, { x: base.x - 38, y: base.y - 65 },
      { x: base.x - 20, y: base.y - 92 }, { x: base.x + 27, y: base.y - 88 },
      { x: base.x + 42, y: base.y - 55 }, { x: base.x + 40, y: base.y + 2 }], "#687e7b");
    polygon(ctx, [{ x: base.x - 25, y: base.y - 82 }, { x: base.x + 22, y: base.y - 80 },
      { x: base.x + 17, y: base.y - 14 }, { x: base.x + 32, y: base.y + 2 },
      { x: base.x - 30, y: base.y + 2 }, { x: base.x - 17, y: base.y - 14 }], "#a6dedb");
    polygon(ctx, [{ x: base.x - 18, y: base.y - 79 }, { x: base.x - 7, y: base.y - 80 },
      { x: base.x - 5, y: base.y - 15 }, { x: base.x - 15, y: base.y }], "#edf9f1");
    polygon(ctx, [{ x: base.x + 4, y: base.y - 80 }, { x: base.x + 12, y: base.y - 80 },
      { x: base.x + 10, y: base.y - 17 }, { x: base.x + 21, y: base.y }], "#d9f6ef");
    ctx.fillStyle = "#e8fbefbb";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 1, 33, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLabel(ctx, x, y, text) {
    ctx.font = "bold 11px system-ui, sans-serif";
    const width = Math.min(148, text.length * 7 + 16);
    ctx.fillStyle = "#13251eD9";
    ctx.fillRect(x - width / 2, y - 15, width, 20);
    ctx.fillStyle = "#fff6dc";
    ctx.textAlign = "center";
    ctx.fillText(text, x, y - 1, width - 8);
  }

  function drawCrystal(ctx, x, y, palette, color = "#bd91df") {
    const base = projectTile(x + 0.5, y + 0.5);
    ctx.fillStyle = "#17291d80";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 5, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const tip = { x: base.x, y: base.y - 65 };
    const left = { x: base.x - 17, y: base.y - 31 };
    const right = { x: base.x + 17, y: base.y - 31 };
    const front = { x: base.x, y: base.y - 18 };
    polygon(ctx, [tip, left, front], color);
    polygon(ctx, [tip, front, right], "#f2d9ff");
    polygon(ctx, [left, front, right], "#755c99");
    polygon(ctx, [left, front, { x: base.x, y: base.y }, { x: base.x - 12, y: base.y - 5 }], "#594b79");
    if (palette) {
      ctx.strokeStyle = "#f7e6ff80";
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - 57);
      ctx.lineTo(base.x - 5, base.y - 34);
      ctx.stroke();
    }
  }

  function drawWildMon(ctx, x, y) {
    const base = projectTile(x + 0.5, y + 0.5);
    ctx.fillStyle = "#15271b90";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 4, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [{ x: base.x - 21, y: base.y - 8 }, { x: base.x - 13, y: base.y - 30 },
      { x: base.x, y: base.y - 24 }, { x: base.x + 16, y: base.y - 29 },
      { x: base.x + 23, y: base.y - 8 }, { x: base.x + 12, y: base.y + 1 },
      { x: base.x - 12, y: base.y + 1 }], "#59845a");
    polygon(ctx, [{ x: base.x - 12, y: base.y - 26 }, { x: base.x, y: base.y - 43 },
      { x: base.x + 13, y: base.y - 25 }, { x: base.x + 8, y: base.y - 12 },
      { x: base.x - 8, y: base.y - 12 }], "#e4d5a5");
    ctx.fillStyle = "#24362d";
    ctx.beginPath();
    ctx.arc(base.x - 4, base.y - 25, 2, 0, Math.PI * 2);
    ctx.arc(base.x + 5, base.y - 25, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWildGrass(ctx, x, y, art) {
    const base = projectTile(x + .5, y + .5);
    const colors = grassColors(art);
    const foliage = [colors.ground, colors.blades, colors.tips];
    polygon(ctx, [
      { x: base.x - 30, y: base.y + 2 }, { x: base.x - 18, y: base.y - 8 },
      { x: base.x, y: base.y - 11 }, { x: base.x + 19, y: base.y - 8 },
      { x: base.x + 30, y: base.y - 1 }, { x: base.x + 18, y: base.y + 7 },
      { x: base.x, y: base.y + 9 }, { x: base.x - 20, y: base.y + 6 }
    ], colors.ground, "#193a2b99");
    const blades = [-28, -24, -20, -16, -12, -8, -4, 4, 8, 12, 16, 20, 24, 28];
    ctx.lineWidth = 1.1;
    blades.forEach((offset, index) => {
      const px = base.x + offset;
      const groundY = base.y + 5 + index % 2;
      const height = 22 + (x * 5 + y * 3 + index * 7) % 11;
      const color = foliage[index % foliage.length];
      polygon(ctx, [
        { x: px - 5, y: groundY }, { x: px - 5, y: groundY - height * .48 },
        { x: px - 1, y: groundY - height }, { x: px + 1, y: groundY - height * .42 },
        { x: px + 5, y: groundY }
      ], color, `${foliage[0]}cc`);
      polygon(ctx, [
        { x: px, y: groundY }, { x: px + 3, y: groundY - height * .4 },
        { x: px + 8, y: groundY - height * .75 }, { x: px + 7, y: groundY }
      ], foliage[(index + 2) % foliage.length]);
      ctx.strokeStyle = `${foliage[2]}cc`;
      ctx.lineWidth = .8;
      ctx.beginPath();
      ctx.moveTo(px, groundY - 2);
      ctx.lineTo(px - 1, groundY - height * .62);
      ctx.stroke();
    });
    if (art === "bellvine") {
      ctx.fillStyle = "#f4d184";
      ctx.beginPath();
      ctx.arc(base.x - 19, base.y - 2, 2, 0, Math.PI * 2);
      ctx.arc(base.x + 20, base.y - 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 1;
  }

  function drawFlower(ctx, x, y) {
    const base = projectTile(x + 0.5, y + 0.5);
    ctx.strokeStyle = "#356441";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(base.x, base.y - 10);
    ctx.stroke();
    ctx.fillStyle = "#f6d48a";
    for (let petal = 0; petal < 5; petal++) {
      const angle = petal * Math.PI * 2 / 5;
      ctx.beginPath();
      ctx.arc(base.x + Math.cos(angle) * 4, base.y - 12 + Math.sin(angle) * 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawProps(ctx, scene, place, palette, theme = null, badgeImage = null) {
    const art = place?.art || "forest";
    if (isInterior(scene)) {
      drawInterior(ctx, scene, theme, badgeImage);
      return;
    }
    const trees = art === "frost"
      ? [[0, 0], [2, 0], [8, 0], [9, 1], [0, 4], [9, 5]]
      : [[0, 0], [2, 0], [4, 0], [7, 0], [9, 0], [0, 2], [9, 2], [0, 4], [9, 4]];
    trees.forEach(([x, y], index) => {
      if (["forest", "bellvine", "water", "frost"].includes(art)) {
        drawTree(ctx, x, y, palette, index % 3 === 0 ? 1.05 : .82, art === "bellvine", art === "frost");
        } else {
        drawRock(ctx, x, y, palette, index % 2 ? .9 : 1.1);
      }
    });
    if (art === "bellvine" || art === "forest") {
      [[1, 4], [2, 5], [7, 4], [8, 5]].forEach(([x, y]) => drawFlower(ctx, x, y));
    }
    if (scene === "town") {
      for (const building of buildingsAt(scene)) {
        drawBuilding(ctx, building.x, building.y, palette, building.kind, building.title);
        if (building.mailbox) drawMailbox(ctx, building.mailbox.x, building.mailbox.y);
      }
      return;
    }
    if (place?.kind === "town") {
      for (const building of buildingsAt("region", place)) {
        drawBuilding(ctx, building.x, building.y, palette, building.kind, building.title);
        if (building.mailbox) drawMailbox(ctx, building.mailbox.x, building.mailbox.y);
      }
      return;
    }
    if (place?.id === "gloam-finale") {
      drawTree(ctx, 7, 1, palette, 2.35, true);
      drawLabel(ctx, projectTile(7.5, 1.5).x, projectTile(7.5, 1.5).y - 104, "HEARTROOT");
      drawCrystal(ctx, 5, 3, palette, "#9d78c9");
    } else if (place?.kind === "wild") {
      place.grassPatches?.forEach(({ x, y }) => drawWildGrass(ctx, x, y, art));
    } else if (place?.kind === "story" || place?.kind === "villain") {
      drawCrystal(ctx, 5, 3, palette);
    } else if (!["trainer", "champion", "elite"].includes(place?.kind)) {
      drawRock(ctx, 5, 3, palette, 1.4);
    }
  }

  function drawInterior(ctx, scene, theme, badgeImage) {
    const home = scene === "house" || scene === "neighbor-house";
    if (scene === "gym") {
      const court = (inset) => [
        projectTile(1.2 + inset, 1.5 + inset), projectTile(8.8 - inset, 1.5 + inset),
        projectTile(8.8 - inset, 8.7 - inset), projectTile(1.2 + inset, 8.7 - inset)
      ];
      polygon(ctx, court(0), theme.accent);
      polygon(ctx, court(.08), theme.floor);
      outlinePolygon(ctx, court(.35), theme.accent, 3);
      for (const [left, right] of [[.1, .9], [9.1, 9.9]]) {
        polygon(ctx, [projectTile(left, .7), projectTile(right, .7),
          projectTile(right, 9.2), projectTile(left, 9.2)], theme.feature);
      }
      if (badgeImage) {
        const center = projectTile(5, 5);
        ctx.save();
        ctx.transform(50, 25, -50, 25, center.x, center.y);
        ctx.drawImage(badgeImage, -1.3, -1.3, 2.6, 2.6);
        ctx.restore();
      }
      for (const x of [.5, 9.5]) for (const y of [1.4, 3, 4.7, 6.4, 8]) {
        const point = projectTile(x, y);
        drawBox(ctx, x, y, 35, 18, 15, theme.floor, theme.accent);
        const disk = (dx, dy, rx, ry, color) => {
          ctx.beginPath();
          ctx.ellipse(point.x + dx, point.y + dy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        };
        const poly = (points, color) => polygon(ctx,
          points.map(([dx, dy]) => ({ x: point.x + dx, y: point.y + dy })), color);
        if (theme.motif === "leaves") {
          drawBox(ctx, x, y, 25, 12, 14, "#65533b", theme.feature);
          for (const dx of [-9, 0, 9]) {
            disk(dx, -28, 8, 11, theme.feature);
            disk(dx, -42 - (dx === 0 ? 5 : 0), 5, 5, theme.accent);
          }
        } else if (theme.motif === "waves") {
          disk(0, -19, 17, 8, theme.feature);
          disk(-6, -29, 9, 12, theme.feature);
          disk(3, -38, 6, 6, theme.accent);
        } else if (theme.motif === "crystals") {
          for (const dx of [-9, 0, 9])
            poly([[dx - 6, -15], [dx, dx === 0 ? -55 : -42], [dx + 6, -15]], dx === 0 ? theme.accent : theme.feature);
        } else if (theme.motif === "pillars") {
          poly([[-17, -15], [-14, -32], [-4, -40], [12, -36], [17, -15]], theme.feature);
          poly([[-7, -16], [-5, -31], [3, -37], [8, -16]], theme.accent);
        } else if (theme.motif === "bells") {
          poly([[-2, -15], [-2, -56], [2, -56], [2, -15]], theme.feature);
          poly([[-14, -25], [-8, -44], [8, -44], [14, -25]], theme.accent);
          disk(0, -23, 4, 4, theme.feature);
        } else if (theme.motif === "bolts") {
          drawBox(ctx, x, y, 24, 12, 18, theme.floor, theme.feature);
          poly([[3, -55], [-12, -30], [-2, -30], [-8, -15], [13, -39], [3, -39], [9, -55]], theme.accent);
        } else if (theme.motif === "flames") {
          poly([[-14, -15], [-11, -32], [-5, -25], [2, -56], [13, -34], [14, -15]], theme.feature);
          poly([[-7, -15], [-4, -30], [2, -39], [8, -15]], theme.accent);
        } else if (theme.motif === "bubbles") {
          drawBox(ctx, x, y, 24, 12, 20, "#474250", theme.accent);
          for (let i = 0; i < 3; i++)
            disk((i - 1) * 7, -35 - i * 10, 4 + i, 4 + i, i === 1 ? theme.accent : theme.feature);
        }
      }
      drawLabel(ctx, projectTile(5, 0).x, projectTile(5, 0).y - 80, `${theme.name.toUpperCase()} ARENA`);
      return;
    }
    drawInteriorRug(ctx, home ? "#b35f54" : scene === "gym" ? "#74526c"
      : scene === "nursery" ? "#d99a9d" : scene === "shop" ? "#6d9d89" : "#7ba9a4");
    if (scene === "lab") {
      drawBox(ctx, 2.5, 2.5, 72, 26, 18, "#79563d", "#c69b62");
      drawBox(ctx, 7, 2.5, 65, 24, 16, "#637b77", "#a9d8d1");
      drawBox(ctx, 2.5, 2.5, 25, 12, 12, "#668d85", "#d9f4de");
      drawBox(ctx, 7, 2.5, 22, 12, 12, "#3d7c83", "#b2e8de");
      drawShelf(ctx, 7.6, 1.2, "#5a7870", ["#dfc47b", "#99d7ce", "#d98880"]);
      drawScreen(ctx, 2.5, 2.5, "#a9e3d6");
      drawPlant(ctx, 8.5, 2.5);
      drawLabel(ctx, projectTile(5.5, 2.5).x, projectTile(5.5, 2.5).y - 64, "PROF. NARSTURK");
    } else if (home) {
      drawBed(ctx, 2.5, 2.5);
      drawShelf(ctx, 7.6, 1.2, "#80583f", ["#dfb96e", "#8ba69a", "#d18570"]);
      drawBox(ctx, 8.5, 2.5, 48, 23, 24, "#76533d", "#c89460");
      drawPlant(ctx, 1.5, 1.5);
      if (scene === "house") {
        drawBox(ctx, 5, 1.5, 40, 18, 30, "#467c7e", "#92c5c8");
        drawScreen(ctx, 5, 1.5, "#a9dcda");
      } else {
        drawBox(ctx, 5, 1.5, 48, 22, 20, "#76533d", "#d6ac79");
        drawPlant(ctx, 5, 1.5, 20);
      }
    } else {
      drawBox(ctx, 5, 1.5, 125, 35, 22, "#70513c",
        scene === "nursery" ? "#d19b9c" : scene === "shop" ? "#7ba5a2" : "#b98e62");
      if (scene === "nursery") {
        drawBed(ctx, 2.5, 2.5);
        drawBed(ctx, 8.4, 2.3);
        drawShelf(ctx, 2.2, 1.2, "#a66970", ["#e8ddd0", "#9ecfc0", "#e7b5ab"]);
        drawBox(ctx, 7.5, 1.2, 45, 20, 42, "#467c7e", "#92c5c8");
        drawScreen(ctx, 7.5, 1.2, "#a9dcda");
        drawPlant(ctx, 1.5, 1.5);
        drawMedicalCross(ctx, 5, 1.5);
      } else if (scene === "shop") {
        drawShelf(ctx, 2.2, 1.4, "#6b7660", ["#e1a96a", "#cc7773", "#9fc9bd"]);
        drawShelf(ctx, 7.6, 1.2, "#6b7660", ["#d88b76", "#dfc16f", "#9fc9bd"]);
        drawBox(ctx, 8.5, 2.5, 42, 20, 20, "#6b7660", "#b8cda9");
        drawScreen(ctx, 5, 1.5, "#9ed6c4");
      } else {
        drawShelf(ctx, 2.2, 1.4, "#705b52", ["#d9b866", "#ede0a5", "#d9b866"]);
        drawShelf(ctx, 7.6, 1.2, "#705b52", ["#d9b866", "#ede0a5", "#d9b866"]);
        drawBox(ctx, 8.5, 2.5, 48, 22, 18, "#795f52", "#b99b7a");
        drawPlant(ctx, 1.5, 2.5);
      }
    }
  }

  function drawInteriorRug(ctx, color) {
    const corners = (inset) => [
      projectTile(3 + inset, 3 + inset), projectTile(6.7 - inset, 3 + inset),
      projectTile(6.7 - inset, 4.7 - inset), projectTile(3 + inset, 4.7 - inset)
    ];
    polygon(ctx, corners(0), "#e8d5ae");
    polygon(ctx, corners(.12), color);
    polygon(ctx, corners(.25), "#ffffff22");
  }

  function drawShelf(ctx, x, y, color, items) {
    const base = projectTile(x, y);
    drawBox(ctx, x, y, 52, 22, 54, "#51443c", color);
    for (let row = 0; row < 2; row++) {
      for (let item = 0; item < 3; item++) {
        ctx.fillStyle = items[(item + row) % items.length];
        ctx.fillRect(base.x - 20 + item * 7, base.y - 47 + row * 16 + item * 3, 5, 10);
      }
    }
  }

  function drawPlant(ctx, x, y, height = 0) {
    const base = projectTile(x, y, height);
    polygon(ctx, [{ x: base.x - 9, y: base.y - 8 }, { x: base.x + 9, y: base.y - 8 },
      { x: base.x + 6, y: base.y + 2 }, { x: base.x - 6, y: base.y + 2 }], "#b97858");
    polygon(ctx, [{ x: base.x, y: base.y - 8 }, { x: base.x - 12, y: base.y - 21 },
      { x: base.x - 2, y: base.y - 19 }, { x: base.x, y: base.y - 32 },
      { x: base.x + 5, y: base.y - 18 }, { x: base.x + 13, y: base.y - 25 },
      { x: base.x + 8, y: base.y - 10 }], "#54845d");
  }

  function drawScreen(ctx, x, y, color) {
    const base = projectTile(x, y);
    ctx.fillStyle = "#344d48";
    ctx.fillRect(base.x - 12, base.y - 48, 24, 18);
    ctx.fillStyle = color;
    ctx.fillRect(base.x - 9, base.y - 45, 18, 12);
  }

  function drawMedicalCross(ctx, x, y) {
    const base = projectTile(x, y);
    ctx.fillStyle = "#fff4e8";
    ctx.fillRect(base.x - 4, base.y - 36, 8, 20);
    ctx.fillRect(base.x - 10, base.y - 30, 20, 8);
  }

  function drawInteriorExit(ctx, scene) {
    const y = scene === "gym" ? 9 : 5;
    const corners = tileCorners(4, y);
    const center = projectTile(4.5, y + .5);
    polygon(ctx, corners, "#477d62", "#e7f2bf");
    polygon(ctx, [
      { x: center.x + 17, y: center.y - 10 }, { x: center.x + 23, y: center.y - 7 },
      { x: center.x - 1, y: center.y + 5 }, { x: center.x + 8, y: center.y + 6 },
      { x: center.x - 18, y: center.y + 10 }, { x: center.x - 13, y: center.y - 4 },
      { x: center.x - 8, y: center.y + 1 }
    ], "#fff5c3");
    drawLabel(ctx, center.x - 28, center.y + 43, "EXIT");
  }

  function drawInteriorBackdrop(ctx, scene, theme = null) {
    const lab = scene === "lab";
    const floor = ctx.createLinearGradient(0, 0, 0, 600);
    floor.addColorStop(0, lab ? "#92734f" : "#a07951");
    floor.addColorStop(1, lab ? "#624d3d" : "#6e5038");
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, 1000, 600);
    const wall = scene === "nursery" ? "#edcfc4" : scene === "shop" ? "#d5e0cc"
      : scene === "gym" ? theme.wall : lab ? "#c9d4c8" : "#e4d7ba";
    polygon(ctx, [projectTile(0, 0), projectTile(10, 0),
      projectTile(10, 0, 90), projectTile(0, 0, 90)], wall);
    const height = scene === "gym" ? 10 : 6;
    polygon(ctx, [projectTile(0, 0), projectTile(0, height),
      projectTile(0, height, 90), projectTile(0, 0, 90)], lab ? "#a9bdb2" : "#c8b392");
    for (const x of [2, 7]) drawInteriorWindow(ctx, x, scene === "gym");
  }

  function drawInteriorWindow(ctx, x, banner) {
    const panel = (left, right, bottom, top) => [
      projectTile(left, 0, bottom), projectTile(right, 0, bottom),
      projectTile(right, 0, top), projectTile(left, 0, top)
    ];
    polygon(ctx, panel(x, x + .85, 23, 78), "#715b4b");
    polygon(ctx, panel(x + .08, x + .77, 29, 72), banner ? "#9a5d68" : "#a8d7dc");
    if (banner) {
      polygon(ctx, panel(x + .31, x + .54, 41, 60), "#e9c77f");
    } else {
      polygon(ctx, panel(x + .39, x + .46, 29, 72), "#f3ead4");
      polygon(ctx, panel(x + .08, x + .77, 48, 53), "#f3ead4");
    }
  }

  function drawBox(ctx, x, y, width, depth, height, face, top) {
    const base = projectTile(x, y);
    const left = { x: base.x - width / 2, y: base.y };
    const back = { x: base.x, y: base.y - depth / 2 };
    const right = { x: base.x + width / 2, y: base.y };
    const front = { x: base.x, y: base.y + depth / 2 };
    const lift = (point) => ({ x: point.x, y: point.y - height });
    polygon(ctx, [left, front, lift(front), lift(left)], face);
    polygon(ctx, [front, right, lift(right), lift(front)], "#3d4b42");
    polygon(ctx, [lift(left), lift(front), lift(right), lift(back)], top);
  }

  function drawBed(ctx, x, y) {
    const base = projectTile(x, y);
    drawBox(ctx, x, y, 72, 34, 17, "#76533c", "#e6d9bf");
    polygon(ctx, [{ x: base.x - 25, y: base.y - 21 }, { x: base.x - 8, y: base.y - 28 },
      { x: base.x + 1, y: base.y - 23 }, { x: base.x - 16, y: base.y - 16 }], "#f5ead6");
    polygon(ctx, [{ x: base.x + 4, y: base.y - 30 }, { x: base.x + 31, y: base.y - 19 },
      { x: base.x + 27, y: base.y - 12 }, { x: base.x + 1, y: base.y - 23 }], "#7396a0");
  }

  function drawConnected(ctx, world, areas, camera, foreground, padding = { x: 0, y: 0 }) {
    const home = { id: null, name: "Fernlight Town", kind: "town", art: "forest", offset: 0 };
    const currentOffset = camera.offset;
    const playerPoint = projectTile(world.x + camera.offset + .5, world.y + .5);
    const playerDepth = world.x + world.y + camera.offset;
    const occluders = [];
    for (const area of [home, ...areas].filter((entry) => Math.abs(entry.offset - currentOffset) <= outdoorSize.width)) {
      ctx.setTransform(1, 0, 0, 1, padding.x + camera.x + area.offset * iso.x, padding.y + camera.y + area.offset * iso.y);
      const palette = lowPolyPalettes[area.art] || lowPolyPalettes.forest;
      const scene = area.id ? "region" : "town";
      const buildings = buildingsAt(scene, area);
      const renderBuilding = (x, y, kind, label = "") => {
        const base = projectTile(x + area.offset + .5, y + .5);
        const { width, depth, height, roofHeight } = buildingSize(kind);
        const top = base.y - depth - height - roofHeight;
        // Fade foreground buildings that would otherwise hide the player.
        if (foreground && x + y + area.offset > playerDepth + 1 &&
            Math.abs(base.x - playerPoint.x) < width + 40 &&
            base.y + depth > playerPoint.y - 50 && top < playerPoint.y + 50) {
          occluders.push({ x, y, kind, label, palette, offset: area.offset, depth: x + y + area.offset });
        } else {
          drawBuilding(ctx, x, y, palette, kind, label);
        }
        return top - area.offset * iso.y;
      };
      for (let depth = 0; depth < outdoorSize.width + outdoorSize.height; depth++) {
        for (let x = 0; x < outdoorSize.width; x++) {
          const y = depth - x;
          if (y < 0 || y >= outdoorSize.height) continue;
          drawTile(ctx, x, y, palette, "connected", area, (x * 3 + y * 5) % 3);
          const building = buildings.some((entry) => entry.x === x && entry.y - 1 === y) ||
            (area.kind === "town" && (neighborhoodBlocked.has(`${x},${y}`) ||
              regionTownBuildings.has(`${x},${y}`)));
          if (area.kind !== "town" && isBlocked(scene, x, y, area.kind === "town") && isWaterTile(area.art, x, y) &&
              x > 0 && x < outdoorSize.width - 1 && y > 0 && y < outdoorSize.height - 1) {
            drawRock(ctx, x, y, palette, .7);
          }
          if (isBlocked(scene, x, y, area.kind === "town") && !building && !nearOutdoorExit(x, y) &&
              (area.kind === "town" || !isWaterTile(area.art, x, y)) &&
              ((x + y) % 2 === 0 || (["forest", "bellvine"].includes(area.art) && y === 0))) {
            if (["forest", "bellvine", "water", "frost"].includes(area.art)) {
              drawTree(ctx, x, y, palette, .76 + ((x * 3 + y * 5) % 4) * .09,
                area.art === "bellvine", area.art === "frost");
            } else {
              drawRock(ctx, x, y, palette);
              if (area.art === "caldera" && (x * 3 + y) % 4 === 0) drawFlame(ctx, x, y);
            }
          }
        }
      }
      if (area.art === "water" && area.kind !== "town") {
        drawWaterfall(ctx, 0, 5);
        drawBridge(ctx, 17, 3);
        drawRiverCrossing(ctx, 3, 4);
        drawRiverCrossing(ctx, 10, 4);
      }
      for (const building of buildings) {
        renderBuilding(building.x, building.y, building.kind, building.title);
        if (building.mailbox) drawMailbox(ctx, building.mailbox.x, building.mailbox.y);
      }
      if (area.id) {
        area.grassPatches?.forEach(({ x, y }) => drawWildGrass(ctx, x, y, area.art));
        area.evolutionSites?.forEach((site) => {
          drawCrystal(ctx, site.x, site.y, palette);
        });
        for (const landmark of area.landmarks) {
          const { x, y, kind } = landmark;
          if (kind === "gym" && !buildings.some((building) => building.kind === "gym"))
            renderBuilding(x, y, "gym", `${area.name || "Town"} Gym - ${landmark.title}`);
          else if (kind === "story" || kind === "villain") drawCrystal(ctx, x, y, palette);
          if (kind === "wild") continue;
          const point = projectTile(x + .5, y + .5);
          if (["trainer", "elite", "champion", "story", "villain"].includes(kind)) {
            drawLabel(ctx, point.x, point.y - 75, landmark.title);
          }
          if (landmark.id === "gloam-finale") {
            drawTree(ctx, x + 2, y - 1, palette, 2.1, true);
            drawLabel(ctx, point.x + 150, point.y - 130, "HEARTROOT");
          }
        }
      }
    }
    ctx.setTransform(1, 0, 0, 1, padding.x, padding.y);
    if (foreground) {
      foreground.globalAlpha = .4;
      occluders.sort((a, b) => a.depth - b.depth).forEach(({ x, y, kind, label, palette, offset }) => {
        foreground.setTransform(1, 0, 0, 1, padding.x + camera.x + offset * iso.x, padding.y + camera.y + offset * iso.y);
        drawBuilding(foreground, x, y, palette, kind, label);
      });
      foreground.globalAlpha = 1;
      foreground.setTransform(1, 0, 0, 1, padding.x, padding.y);
    }
  }

  function drawOverworld(canvas, scene, place = null, world = null, areas = [], foregroundCanvas = null,
      padding = { x: 0, y: 0 }) {
    if (!canvas || typeof canvas.getContext !== "function") throw new TypeError("An overworld canvas is required.");
    canvas.width = 1000 + 2 * padding.x;
    canvas.height = 600 + 2 * padding.y;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The browser could not create a 2D overworld canvas.");
    let foreground = null;
    if (foregroundCanvas) {
      foregroundCanvas.width = canvas.width;
      foregroundCanvas.height = canvas.height;
      foreground = foregroundCanvas.getContext("2d");
      if (!foreground) throw new Error("The browser could not create a foreground canvas.");
    }
    ctx.setTransform(scene === "gym" ? .8 : 1 + 2 * padding.x / 1000, 0, 0,
      scene === "gym" ? .8 : 1 + 2 * padding.y / 600, scene === "gym" ? 180 : 0, scene === "gym" ? 20 : 0);
    const art = place?.art || "forest";
    const interior = isInterior(scene);
    const basePalette = lowPolyPalettes[art] || lowPolyPalettes.forest;
    const theme = scene === "gym" ? gymTheme(world, areas) : null;
    let badgeImage = null;
    if (theme) {
      if (!gymBadgeImages.has(theme.badgeId)) {
        const image = document.createElement("img");
        image.addEventListener("error", (error) => console.error(`Could not load the ${theme.name} Gym badge emblem.`, error), { once: true });
        image.src = `art/${theme.badgeId}-badge.svg`;
        gymBadgeImages.set(theme.badgeId, image);
      }
      const image = gymBadgeImages.get(theme.badgeId);
      if (image.complete && image.naturalWidth) badgeImage = image;
      else if (!image.complete) image.addEventListener("load", () => {
        if (canvas.isConnected) drawOverworld(canvas, scene, place, world, areas, foregroundCanvas, padding);
      }, { once: true });
    }
    const palette = interior ? { ...basePalette,
      ground: scene === "gym" ? [theme.floor, theme.floor, theme.floor]
        : scene === "lab" ? ["#bdc9b8", "#ced8c7", "#aebfac"] : ["#a97e55", "#b58b60", "#966e4d"],
      path: "#a97e55" } : basePalette;
    if (interior) drawInteriorBackdrop(ctx, scene, theme);
    else drawBackdrop(ctx, palette, art);
    ctx.setTransform(scene === "gym" ? .8 : 1, 0, 0, scene === "gym" ? .8 : 1,
      scene === "gym" ? 180 : padding.x, scene === "gym" ? 20 : padding.y);
    if (!interior && world) {
      drawConnected(ctx, world, areas, cameraFor(world, areas), foreground, padding);
      return;
    }
    drawBoard(ctx, palette, scene === "gym" ? "gym" : interior ? "interior" : scene, interior ? null : place);
    if (interior) drawInteriorExit(ctx, scene);
    if (!interior && (place?.kind === "story" || place?.kind === "villain")) {
      ctx.fillStyle = "#563c7799";
      ctx.beginPath();
      ctx.ellipse(510, 338, 205, 56, -.05, 0, Math.PI * 2);
      ctx.fill();
    }
    drawProps(ctx, scene, place, palette, theme, badgeImage);
    if (!interior && (place?.kind === "story" || place?.kind === "villain")) drawLabel(ctx, 515, 267, "GLOAM ACCORD");
  }

  return { defaultAvatar, normalizeAvatar, normalizeWorld, avatarSvg, overworldAvatarSvg, isBlocked, nextPosition, hasLineOfSight, constrainMovement, actionAt,
    regionSvg, scenes, drawOverworld, avatarPosition, peopleAt, buildAreas, migrateArea, dimensions, landmarkAt, exitAt,
    cameraFor, networkPosition, localPosition, isInterior, interiorExitCollision, isWildGrassTile, isTravelWater, outdoorTile, nearOutdoorExit,
    grassColors, isLegacyGrassEncounterTile, randomEncounterRules, rollGrassEncounter, wildFormAtLevel, planWildEncounters,
    buildingsAt, mailboxAt, interiorBuilding, gymTheme, gymThemes, avatarScale, avatarScaleFor };
})();
