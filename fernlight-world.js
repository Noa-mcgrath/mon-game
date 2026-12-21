const fernlightWorld = (() => {
  const skins = { light: "#f5d2b7", warm: "#dfad88", tan: "#c58d65", brown: "#956044", deep: "#603b31" };
  const hairs = { brown: "#583b30", black: "#24242b", blond: "#d8b15f", auburn: "#9b5135", silver: "#c9ced1" };
  const defaultAvatar = { style: "boy", age: 12, skin: "warm", hair: "brown" };
  const moves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const houseBlocked = new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
    "0,1", "1,1", "2,1", "7,1", "8,1", "9,1", "0,2", "1,2", "2,2", "8,2", "9,2",
    "0,3", "9,3", "0,4", "9,4", "0,5", "1,5", "2,5", "3,5", "5,5", "6,5", "7,5", "8,5", "9,5"]);
  const blocked = {
    house: houseBlocked, "neighbor-house": houseBlocked, lab: houseBlocked,
    town: new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
      "1,1", "2,1", "4,1", "5,1", "7,1", "8,1", "0,4", "0,5", "9,5"]),
    region: new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
      "2,1", "3,1", "6,1", "7,1", "0,5", "9,5"])
  };
  const actions = {
    house: { "4,5": "leave-house" },
    "neighbor-house": { "4,5": "leave-neighbor-house" },
    lab: { "4,5": "leave-lab", "5,2": "professor" },
    town: { "2,2": "enter-house", "5,2": "enter-lab", "7,2": "nursery", "9,3": "route",
      "1,5": "monstore", "3,5": "neighbor", "6,5": "neighbor", "8,5": "neighbor" }
  };
  const neighborhoodBlocked = new Set(["1,4", "3,4", "6,4", "8,4"]);

  function normalizeAvatar(value) {
    if (!value || !["boy", "girl"].includes(value.style) || !Object.hasOwn(skins, value.skin) ||
        !Object.hasOwn(hairs, value.hair) || !Number.isInteger(value.age) || value.age < 1 || value.age > 120) return null;
    return { style: value.style, age: value.age, skin: value.skin, hair: value.hair };
  }

  function normalizeWorld(value, hasStarter) {
    const avatar = normalizeAvatar(value?.avatar) || (hasStarter ? { ...defaultAvatar } : null);
    const scene = ["house", "neighbor-house", "lab", "town", "region"].includes(value?.scene) ? value.scene : "house";
    const phase = ["setup", "explore", "starter"].includes(value?.phase) ? value.phase
      : hasStarter ? "explore" : "setup";
    const interior = ["house", "neighbor-house", "lab"].includes(scene);
    const x = Number.isInteger(value?.x) && value.x >= 0 && value.x < 10 ? value.x : interior ? 4 : 2;
    const y = Number.isInteger(value?.y) && value.y >= 0 && value.y < 6 ? value.y : interior ? 3 : 2;
    const valid = !blocked[scene].has(`${x},${y}`);
    const returnScene = value?.returnPosition?.scene === "region" ? "region" : "town";
    const returnPlace = returnScene === "region" && typeof value?.returnPosition?.place === "string"
      ? value.returnPosition.place : null;
    const returnPosition = interior && Number.isInteger(value?.returnPosition?.x) &&
      Number.isInteger(value?.returnPosition?.y) && value.returnPosition.x >= 0 && value.returnPosition.x < 10 &&
      value.returnPosition.y >= 0 && value.returnPosition.y < 6 &&
      (returnScene !== "region" || returnPlace) &&
      !isBlocked(returnScene, value.returnPosition.x, value.returnPosition.y, true)
      ? { scene: returnScene, place: returnPlace, x: value.returnPosition.x, y: value.returnPosition.y } : null;
    return { phase: hasStarter && phase === "starter" ? "explore" : phase, avatar, scene,
      place: scene === "region" && typeof value?.place === "string" ? value.place : null,
      returnPosition,
      journeyStarted: value?.journeyStarted === true,
      x: valid ? x : interior ? 4 : 2, y: valid ? y : interior ? 3 : 2 };
  }

  function avatarSvg(avatar) {
    const { style, skin, hair } = normalizeAvatar(avatar) || defaultAvatar;
    const shirt = style === "girl" ? ["#ee9aaa", "#b85f79"] : ["#87b8d5", "#477aa1"];
    const skinHighlights = { light: "#ffe6d3", warm: "#f3c6a4", tan: "#e5b188", brown: "#c58d6e", deep: "#966957" };
    const hairHighlights = { brown: "#98715b", black: "#57535a", blond: "#f4d786", auburn: "#cb7956", silver: "#f2f1e9" };
    return `<svg viewBox="0 0 80 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="avatar-shirt-${style}" x1="0" x2="1" y1="0" y2="0"><stop stop-color="${shirt[1]}"/><stop offset=".48" stop-color="${shirt[0]}"/><stop offset="1" stop-color="${shirt[1]}"/></linearGradient>
        <linearGradient id="avatar-trousers" x1="0" x2="1"><stop stop-color="#293e4b"/><stop offset=".5" stop-color="#536c78"/><stop offset="1" stop-color="#293e4b"/></linearGradient>
        <radialGradient id="avatar-face-${skin}" cx=".34" cy=".2" r=".9"><stop stop-color="${skinHighlights[skin]}"/><stop offset="1" stop-color="${skins[skin]}"/></radialGradient>
        <linearGradient id="avatar-hair-${hair}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${hairHighlights[hair]}"/><stop offset=".52" stop-color="${hairs[hair]}"/><stop offset="1" stop-color="${hairs[hair]}"/></linearGradient>
      </defs>
      <ellipse cx="40" cy="104" rx="24" ry="5" fill="#192d23aa"/>
      <path d="M27 75 25 96Q27 103 34 100l6-16 6 16q7 3 9-4l-3-21Z" fill="url(#avatar-trousers)" stroke="#283e48" stroke-width="2" stroke-linejoin="round"/>
      <path d="M24 50Q17 52 16 73l4 3q5-1 8-14l2 19q10 4 21 0l2-19q3 13 7 14l4-3q-1-21-8-23l-7-3H31Z" fill="url(#avatar-shirt-${style})" stroke="#314c52" stroke-width="2" stroke-linejoin="round"/>
      <path d="M31 54v25m18-25v25" fill="none" stroke="#ffffff55" stroke-width="2"/>
      <path d="m37 65 3-4 4 4-4 4Z" fill="#f2d887" stroke="#a27e43" stroke-width="1"/>
      <path d="M17 72 Q17 80 22 80 Q26 78 24 73 M56 73 Q54 78 58 80 Q63 80 63 72" fill="${skins[skin]}" stroke="#714b3d" stroke-width="1.5"/>
      ${style === "girl" ? `<path d="M22 29Q17 48 22 58l9-3h18l9 3q5-13 0-31Z" fill="url(#avatar-hair-${hair})" stroke="#352d30" stroke-width="2"/>` : ""}
      <ellipse cx="40" cy="31" rx="20" ry="23" fill="url(#avatar-face-${skin})" stroke="#714b3d" stroke-width="2"/>
      <path d="M20 31Q18 6 40 7q22-1 20 24-6-3-10-11-13 8-29 5Z" fill="url(#avatar-hair-${hair})" stroke="#352d30" stroke-width="2"/>
      <ellipse cx="33" cy="33" rx="2" ry="3" fill="#282b2a"/><ellipse cx="47" cy="33" rx="2" ry="3" fill="#282b2a"/>
      <path d="M36 41 Q40 44 44 41" fill="none" stroke="#945e55" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M33 49Q40 55 47 49" fill="none" stroke="#f4e3c9" stroke-width="3"/>
      <path d="M26 27q3-13 16-15" fill="none" stroke="#ffffff4a" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }

  function isBlocked(scene, x, y, town = false) {
    return blocked[scene].has(`${x},${y}`) || (town && neighborhoodBlocked.has(`${x},${y}`));
  }

  function nextPosition(scene, x, y, direction, town = false) {
    const delta = moves[direction];
    if (!delta || !blocked[scene]) return null;
    const nextX = x + delta[0], nextY = y + delta[1];
    if (nextX < 0 || nextX >= 10 || nextY < 0 || nextY >= 6 || isBlocked(scene, nextX, nextY, town)) return null;
    return { x: nextX, y: nextY };
  }

  function actionAt(scene, x, y) {
    if (scene === "region") {
      return { "0,3": "west", "9,3": "east", "3,2": "region-nursery",
        "6,2": "region-gym", "5,3": "encounter", "1,5": "monstore",
        "3,5": "neighbor", "6,5": "neighbor", "8,5": "neighbor" }[`${x},${y}`] || null;
    }
    return actions[scene]?.[`${x},${y}`] || null;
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
        <text x="72" y="28" text-anchor="middle" fill="#fff9e9" font-family="sans-serif" font-size="16" font-weight="bold">MONSTORE</text>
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
    const biomeNames = {
      forest: "FERNLIGHT WOODLAND", water: "GLASSWATER COAST", frost: "FROSTLINE PASS",
      cliffs: "MOONFALL HIGHLANDS", bellvine: "BELLVINE GROVE", storm: "THUNDERBLOOM RIDGE",
      mire: "MIREGLASS WETLAND", caldera: "CALDERA RISE"
    };
    const title = place.kind === "wild" ? "WILD MON" : place.kind === "trainer" ? "TRAINER"
      : place.kind === "story" || place.kind === "villain" ? "GLOAM ACCORD" : "CHALLENGE";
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
      <g fill="#e7d49e"><circle cx="200" cy="228" r="8"/><circle cx="215" cy="238" r="6"/><circle cx="800" cy="228" r="8"/><circle cx="785" cy="238" r="6"/></g>
      <g font-family="sans-serif" font-weight="bold" font-size="21" fill="#fff8e6" text-anchor="middle"><text x="350" y="68">NURSERY</text><text x="650" y="68">GYM</text></g>`
      : `<g transform="translate(550 318)"><ellipse cy="28" rx="35" ry="12" fill="#20352877"/>
        ${place.kind === "wild"
          ? '<path d="M-50 30 Q-37 -2 -24 22 Q-12 -20 0 20 Q17 -13 27 23 Q42 0 51 30Z" fill="#456f48" stroke="#31523c" stroke-width="4"/><circle cy="-4" r="13" fill="#e8e1b5"/><circle cx="-4" cy="-7" r="2" fill="#26392d"/><circle cx="4" cy="-7" r="2" fill="#26392d"/>'
          : '<circle cy="-23" r="16" fill="#e8bc9c" stroke="#513e37" stroke-width="3"/><path d="M-24 28 L-20 -2 Q0 -15 20 -2 L24 28Z" fill="#8b6674" stroke="#513e37" stroke-width="4"/>'}
        </g><rect x="463" y="370" width="174" height="30" rx="8" fill="#263e35" opacity=".9"/><text x="550" y="391" text-anchor="middle" fill="#fff6dc" font-family="sans-serif" font-weight="bold" font-size="16">${title}</text>`;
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
      <g>
        <rect x="18" y="17" width="310" height="68" rx="16" fill="#10231bcc" stroke="#f2e7d0" stroke-opacity=".48" stroke-width="2"/>
        <text x="38" y="47" fill="#fff8e6" font-family="sans-serif" font-size="19" font-weight="bold" letter-spacing="3">ASTERWILD</text>
        <text x="39" y="69" fill="#e4edda" font-family="sans-serif" font-size="11" font-weight="bold" letter-spacing="1.5">${biomeNames[place.art] || "WILD COUNTRY"}</text>
      </g>
      <g font-family="sans-serif" font-weight="bold" font-size="19" fill="#fff8df" stroke="#344439" stroke-width="4" paint-order="stroke">
        <text x="18" y="306">← WEST</text><text x="862" y="306">EAST →</text>
      </g>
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
      <g font-family="sans-serif" font-weight="bold" font-size="22" fill="#fff7df" text-anchor="middle"><text x="200" y="57">HOME</text><text x="500" y="49">LAB</text><text x="800" y="57">NURSERY</text><text x="950" y="275">ROUTE 1 →</text></g>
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

  function avatarPosition(x, y) {
    const point = projectTile(x + 0.5, y + 0.5);
    return { left: point.x / 10 - 5, top: point.y / 6 - 100 / 12 };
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
    if (y === 3) return true;
    if (scene === "town" || place?.kind === "town") {
      return (y === 2 && x >= 1 && x <= 8) || (y >= 4 && [1, 3, 6, 8].includes(x));
    }
    return y === 2 && x >= 3 && x <= 6;
  }

  function isWaterTile(art, x, y) {
    if (art === "water") return y === 0 || y === 5 || (x <= 1 && y < 3) || (x >= 8 && y > 2);
    if (art === "mire") return (x === 1 && y === 2) || (x === 8 && y === 4) || (x === 0 && y === 3);
    if (art === "caldera") return (x === 1 && y === 4) || (x === 8 && y === 1);
    return false;
  }

  function drawTile(ctx, x, y, palette, scene, place, index) {
    const corners = tileCorners(x, y);
    if (x === 9) {
      const lower = corners.map((point) => ({ x: point.x, y: point.y + 22 }));
      polygon(ctx, [corners[1], corners[2], lower[2], lower[1]], "#1c302a");
    }
    if (y === 5) {
      const lower = corners.map((point) => ({ x: point.x, y: point.y + 22 }));
      polygon(ctx, [corners[2], corners[3], lower[3], lower[2]], "#304537");
    }
    const water = isWaterTile(place?.art || "forest", x, y) && !isPathTile(scene, place, x, y);
    const fill = water ? palette.water : isPathTile(scene, place, x, y)
      ? palette.path : palette.ground[index % palette.ground.length];
    polygon(ctx, corners, fill, "#19352db0");
    if (water) {
      const center = projectTile(x + 0.5, y + 0.5);
      polygon(ctx, [corners[0], { x: center.x, y: center.y - 7 }, corners[1]], "#a9e3dd33");
      ctx.strokeStyle = "#d4f1dc66";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(center.x - 12, center.y);
      ctx.lineTo(center.x + 8, center.y + 3);
      ctx.stroke();
    } else if (isPathTile(scene, place, x, y)) {
      const center = projectTile(x + 0.5, y + 0.5);
      polygon(ctx, [corners[0], { x: center.x, y: center.y - 7 }, corners[1]], "#fff4d033");
    } else if ((x + y) % 3 === 0) {
      polygon(ctx, [corners[0], { x: corners[0].x + 25, y: corners[0].y + 13 }, corners[3]], "#ffffff0c");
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
        for (let flower = 0; flower < 4; flower++) {
          const fx = center.x - 20 + flower * 12;
          const fy = center.y + (flower % 2 ? 3 : -3);
          polygon(ctx, [{ x: fx, y: fy - 3 }, { x: fx + 3, y: fy },
            { x: fx, y: fy + 3 }, { x: fx - 3, y: fy }], colors[(flower + x + y) % colors.length]);
        }
      } else if (art === "storm" && (x + y) % 2 === 0) {
        polygon(ctx, [{ x: center.x - 20, y: center.y }, { x: center.x + 3, y: center.y - 7 },
          { x: center.x + 21, y: center.y }, { x: center.x, y: center.y + 6 }], "#79938a");
      }
    }
  }

  function drawBoardFrame(ctx) {
    const north = projectTile(0, 0);
    const east = projectTile(10, 0);
    const south = projectTile(10, 6);
    const west = projectTile(0, 6);
    const drop = (point) => ({ x: point.x, y: point.y + 22 });
    polygon(ctx, [east, south, drop(south), drop(east)], "#1c302a");
    polygon(ctx, [south, west, drop(west), drop(south)], "#304537");
    return [north, east, south, west];
  }

  function drawBoard(ctx, palette, scene, place) {
    const rim = drawBoardFrame(ctx);
    for (let depth = 0; depth <= 15; depth++) {
      for (let x = 0; x < 10; x++) {
        const y = depth - x;
        if (y >= 0 && y < 6) drawTile(ctx, x, y, palette, scene, place, (x * 3 + y * 5) % 3);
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
    ], "#74513b");
    const tiers = [
      { height: 34, width: 22, z: 24 },
      { height: 31, width: 28, z: 43 },
      { height: 30, width: 34, z: 59 }
    ];
    tiers.forEach((tier, index) => {
      const size = tier.width * scale;
      const bottom = base.y - tier.z * scale;
      const tip = { x: base.x, y: base.y - (tier.z + tier.height) * scale };
      const left = { x: base.x - size, y: bottom };
      const right = { x: base.x + size, y: bottom };
      const rear = { x: base.x, y: bottom - 8 * scale };
      polygon(ctx, [tip, left, rear], palette.leaves[(index + 1) % palette.leaves.length]);
      polygon(ctx, [tip, rear, right], palette.leaves[index % palette.leaves.length]);
      polygon(ctx, [tip, left, right], palette.leaves[(index + 2) % palette.leaves.length]);
      if (snow) {
        polygon(ctx, [tip, { x: tip.x - size * .45, y: tip.y + tier.height * scale * .45 },
          { x: tip.x, y: tip.y + tier.height * scale * .34 },
          { x: tip.x + size * .45, y: tip.y + tier.height * scale * .45 }], "#e7f2eb");
      }
      if (bloom && index === 2) {
        ctx.fillStyle = "#f4d184";
        ctx.beginPath();
        ctx.arc(base.x - size * 0.42, bottom - 11 * scale, 3 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d6b9eb";
        ctx.beginPath();
        ctx.arc(base.x + size * 0.48, bottom - 17 * scale, 3 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    });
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
  }

  function drawBuilding(ctx, x, y, palette, kind, label = "") {
    const base = projectTile(x + 0.5, y + 0.5);
    const width = kind === "gym" ? 45 : 35;
    const depth = kind === "gym" ? 21 : 17;
    const height = kind === "gym" ? 52 : 42;
    const roofHeight = kind === "gym" ? 26 : 20;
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
    const wall = kind === "gym" ? "#e1cba5" : "#e4d3ad";
    polygon(ctx, [back, left, topLeft, topBack], "#9e8a70");
    polygon(ctx, [left, front, topFront, topLeft], "#c5af8d");
    polygon(ctx, [front, right, topRight, topFront], wall);
    const ridgeBack = { x: base.x, y: topBack.y - roofHeight };
    const ridgeFront = { x: base.x, y: topFront.y - roofHeight };
    const eaveLeft = { x: topLeft.x - 8, y: topLeft.y + 4 };
    const eaveRight = { x: topRight.x + 8, y: topRight.y + 4 };
    polygon(ctx, [ridgeBack, ridgeFront, topFront, topLeft, eaveLeft], palette.roof);
    polygon(ctx, [ridgeBack, ridgeFront, topFront, topRight, eaveRight], "#754c48");
    polygon(ctx, [ridgeBack, topBack, eaveLeft, topLeft], "#bb7861");
    polygon(ctx, [ridgeBack, topBack, eaveRight, topRight], "#845451");
    const doorTop = { x: base.x + 3, y: topFront.y + 10 };
    polygon(ctx, [
      { x: doorTop.x - 7, y: doorTop.y + 21 }, { x: doorTop.x + 6, y: doorTop.y + 17 },
      { x: doorTop.x + 6, y: doorTop.y + 34 }, { x: doorTop.x - 7, y: doorTop.y + 37 }
    ], "#624a3d");
    polygon(ctx, [
      { x: base.x - 22, y: topFront.y + 10 }, { x: base.x - 10, y: topFront.y + 7 },
      { x: base.x - 10, y: topFront.y + 18 }, { x: base.x - 22, y: topFront.y + 21 }
    ], "#9bd0d1");
    if (label) drawLabel(ctx, base.x, ridgeBack.y - 5, label);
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

  function drawPerson(ctx, x, y, palette, robe = "#557c9a") {
    const base = projectTile(x + 0.5, y + 0.5);
    ctx.fillStyle = "#17291d80";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 3, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [{ x: base.x - 7, y: base.y }, { x: base.x, y: base.y + 3 },
      { x: base.x + 7, y: base.y }, { x: base.x + 5, y: base.y - 17 }, { x: base.x - 5, y: base.y - 17 }], "#394956");
    polygon(ctx, [{ x: base.x - 10, y: base.y - 17 }, { x: base.x, y: base.y - 22 },
      { x: base.x + 10, y: base.y - 17 }, { x: base.x + 8, y: base.y - 42 },
      { x: base.x - 8, y: base.y - 42 }], robe);
    ctx.fillStyle = "#e7b995";
    ctx.beginPath();
    ctx.arc(base.x, base.y - 51, 9, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [{ x: base.x - 9, y: base.y - 53 }, { x: base.x - 4, y: base.y - 63 },
      { x: base.x + 8, y: base.y - 61 }, { x: base.x + 10, y: base.y - 51 }], "#4e403a");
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

  function drawProps(ctx, scene, place, palette) {
    const art = place?.art || "forest";
    if (["house", "neighbor-house", "lab"].includes(scene)) {
      drawInterior(ctx, scene, palette);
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
      [
        [2, 2, "home", "HOME"], [5, 2, "lab", "FIELD LAB"], [7, 2, "nursery", "NURSERY"],
        [1, 5, "shop", "MONSTORE"], [3, 5, "home", ""], [6, 5, "home", ""], [8, 5, "home", ""]
      ].forEach(([x, y, kind, label]) => drawBuilding(ctx, x, y, palette, kind, label));
      drawLabel(ctx, projectTile(9.5, 3.5).x, projectTile(9.5, 3.5).y - 14, "ROUTE 1");
      return;
    }
    if (place?.kind === "town") {
      drawBuilding(ctx, 3, 2, palette, "nursery", "NURSERY");
      drawBuilding(ctx, 6, 2, palette, "gym", "GYM");
      drawBuilding(ctx, 1, 5, palette, "shop", "MONSTORE");
      [[3, 5], [6, 5], [8, 5]].forEach(([x, y]) => drawBuilding(ctx, x, y, palette, "home"));
      return;
    }
    if (place?.id === "gloam-finale") {
      drawTree(ctx, 7, 1, palette, 2.35, true);
      drawLabel(ctx, projectTile(7.5, 1.5).x, projectTile(7.5, 1.5).y - 104, "HEARTROOT");
      drawCrystal(ctx, 5, 3, palette, "#9d78c9");
    } else if (place?.kind === "wild") {
      drawWildMon(ctx, 5, 3);
    } else if (place?.kind === "trainer" || place?.kind === "champion" || place?.kind === "elite") {
      drawPerson(ctx, 5, 3, palette, "#8c6174");
    } else if (place?.kind === "story" || place?.kind === "villain") {
      drawCrystal(ctx, 5, 3, palette);
    } else {
      drawRock(ctx, 5, 3, palette, 1.4);
    }
  }

  function drawInterior(ctx, scene, palette) {
    const lab = scene === "lab";
    drawBox(ctx, 4.5, 5.1, 58, 21, 14, "#503a30", "#73503a");
    if (lab) {
      drawBox(ctx, 2.5, 2.5, 72, 26, 18, "#79563d", "#c69b62");
      drawBox(ctx, 7, 2.5, 65, 24, 16, "#637b77", "#a9d8d1");
      drawPerson(ctx, 5, 2, palette, "#547d83");
      drawLabel(ctx, projectTile(5.5, 2.5).x, projectTile(5.5, 2.5).y - 64, "PROF. NARSTURK");
    } else {
      drawBed(ctx, 2.5, 2.5);
      drawBox(ctx, 7, 2.5, 50, 20, 35, "#76533d", "#b68759");
      if (scene === "house") drawBox(ctx, 5, 1.5, 40, 18, 30, "#467c7e", "#92c5c8");
    }
  }

  function drawInteriorBackdrop(ctx, scene) {
    const lab = scene === "lab";
    const floor = ctx.createLinearGradient(0, 0, 0, 600);
    floor.addColorStop(0, lab ? "#92734f" : "#a07951");
    floor.addColorStop(1, lab ? "#624d3d" : "#6e5038");
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, 1000, 600);
    ctx.fillStyle = lab ? "#c9d4c8" : "#e4d7ba";
    ctx.fillRect(0, 0, 1000, 82);
    ctx.fillStyle = lab ? "#566d64" : "#674b38";
    ctx.fillRect(0, 78, 1000, 10);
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

  function drawOverworld(canvas, scene, place = null) {
    if (!canvas || typeof canvas.getContext !== "function") throw new TypeError("An overworld canvas is required.");
    canvas.width = 1000;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The browser could not create a 2D overworld canvas.");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const art = place?.art || "forest";
    const interior = ["house", "neighbor-house", "lab"].includes(scene);
    const basePalette = lowPolyPalettes[art] || lowPolyPalettes.forest;
    const palette = interior ? { ...basePalette, ground: ["#a97e55", "#b58b60", "#966e4d"], path: "#a97e55" } : basePalette;
    if (interior) drawInteriorBackdrop(ctx, scene);
    else drawBackdrop(ctx, palette, art);
    drawBoard(ctx, palette, interior ? "interior" : scene, interior ? null : place);
    if (!interior && (place?.kind === "story" || place?.kind === "villain")) {
      ctx.fillStyle = "#563c7799";
      ctx.beginPath();
      ctx.ellipse(510, 338, 205, 56, -.05, 0, Math.PI * 2);
      ctx.fill();
    }
    drawProps(ctx, scene, place, palette);
    if (!interior && (place?.kind === "story" || place?.kind === "villain")) drawLabel(ctx, 515, 267, "GLOAM ACCORD");
    const label = place?.name || (scene === "lab" ? "PROFESSOR NARSTURK'S LAB"
      : scene === "house" ? "YOUR HOME" : scene === "neighbor-house" ? "A NEIGHBOR'S HOME" : "FERNLIGHT TOWN");
    drawLabel(ctx, 170, 39, "ASTERWILD");
    drawLabel(ctx, 170, 65, label.toUpperCase());
  }

  return { defaultAvatar, normalizeAvatar, normalizeWorld, avatarSvg, isBlocked, nextPosition, actionAt,
    regionSvg, scenes, drawOverworld, avatarPosition };
})();
