const fernlightWorld = (() => {
  const skins = { light: "#f5d2b7", warm: "#dfad88", tan: "#c58d65", brown: "#956044", deep: "#603b31" };
  const hairs = { brown: "#583b30", black: "#24242b", blond: "#d8b15f", auburn: "#9b5135", silver: "#c9ced1" };
  const defaultAvatar = { style: "boy", age: 12, skin: "warm", hair: "brown" };
  const moves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const blocked = {
    house: new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
      "0,1", "1,1", "2,1", "7,1", "8,1", "9,1", "0,2", "1,2", "2,2", "8,2", "9,2",
      "0,3", "9,3", "0,4", "9,4", "0,5", "1,5", "2,5", "3,5", "5,5", "6,5", "7,5", "8,5", "9,5"]),
    town: new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
      "1,1", "2,1", "4,1", "5,1", "7,1", "8,1", "0,4", "0,5", "9,5"]),
    region: new Set(["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0",
      "2,1", "3,1", "6,1", "7,1", "0,5", "9,5"])
  };
  const actions = {
    house: { "4,5": "leave-house" },
    town: { "2,2": "enter-house", "5,2": "laboratory", "7,2": "nursery", "9,3": "route",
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
    const scene = ["house", "town", "region"].includes(value?.scene) ? value.scene : "house";
    const phase = ["setup", "explore", "starter"].includes(value?.phase) ? value.phase
      : hasStarter ? "explore" : "setup";
    const x = Number.isInteger(value?.x) && value.x >= 0 && value.x < 10 ? value.x : scene === "house" ? 4 : 2;
    const y = Number.isInteger(value?.y) && value.y >= 0 && value.y < 6 ? value.y : scene === "house" ? 3 : 2;
    const valid = !blocked[scene].has(`${x},${y}`);
    return { phase: hasStarter && phase === "starter" ? "explore" : phase, avatar, scene,
      place: scene === "region" && typeof value?.place === "string" ? value.place : null,
      journeyStarted: value?.journeyStarted === true,
      x: valid ? x : scene === "house" ? 4 : 2, y: valid ? y : scene === "house" ? 3 : 2 };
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
  return { defaultAvatar, normalizeAvatar, normalizeWorld, avatarSvg, isBlocked, nextPosition, actionAt, regionSvg, scenes };
})();
