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
      "1,1", "2,1", "4,1", "5,1", "7,1", "8,1", "0,4", "0,5", "9,5"])
  };
  const actions = {
    house: { "4,5": "leave-house" },
    town: { "2,2": "enter-house", "5,2": "laboratory", "7,2": "nursery", "9,3": "route" }
  };

  function normalizeAvatar(value) {
    if (!value || !["boy", "girl"].includes(value.style) || !Object.hasOwn(skins, value.skin) ||
        !Object.hasOwn(hairs, value.hair) || !Number.isInteger(value.age) || value.age < 1 || value.age > 120) return null;
    return { style: value.style, age: value.age, skin: value.skin, hair: value.hair };
  }

  function normalizeWorld(value, hasStarter) {
    const avatar = normalizeAvatar(value?.avatar);
    const scene = value?.scene === "town" ? "town" : "house";
    const phase = ["setup", "explore", "starter"].includes(value?.phase) ? value.phase
      : hasStarter ? "explore" : "setup";
    const x = Number.isInteger(value?.x) && value.x >= 0 && value.x < 10 ? value.x : scene === "house" ? 4 : 2;
    const y = Number.isInteger(value?.y) && value.y >= 0 && value.y < 6 ? value.y : scene === "house" ? 3 : 2;
    const valid = !blocked[scene].has(`${x},${y}`);
    return { phase: hasStarter && phase === "starter" ? "explore" : phase, avatar, scene,
      journeyStarted: value?.journeyStarted === true,
      x: valid ? x : scene === "house" ? 4 : 2, y: valid ? y : scene === "house" ? 3 : 2 };
  }

  function avatarSvg(avatar) {
    const { style, skin, hair } = normalizeAvatar(avatar) || defaultAvatar;
    return `<svg viewBox="0 0 80 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="40" cy="104" rx="24" ry="5" fill="#192d2370"/>
      <path d="M27 75 L25 96 Q27 103 34 100 L40 84 L46 100 Q53 103 55 96 L53 75Z" fill="#3c5265" stroke="#283e48" stroke-width="2"/>
      <path d="M24 50 Q17 52 16 73 L20 76 Q25 75 28 62 L30 81 Q40 85 51 81 L53 62 Q56 75 60 76 L64 73 Q63 52 56 50 L49 47 H31Z" fill="${style === "girl" ? "#b96878" : "#547eaa"}" stroke="#314c52" stroke-width="2"/>
      <path d="M17 72 Q17 80 22 80 Q26 78 24 73 M56 73 Q54 78 58 80 Q63 80 63 72" fill="${skins[skin]}" stroke="#714b3d" stroke-width="1.5"/>
      ${style === "girl" ? `<path d="M22 29 Q17 48 22 58 L31 55 L49 55 L58 58 Q63 45 58 27Z" fill="${hairs[hair]}" stroke="#352d30" stroke-width="2"/>` : ""}
      <ellipse cx="40" cy="31" rx="20" ry="23" fill="${skins[skin]}" stroke="#714b3d" stroke-width="2"/>
      <path d="M20 31 Q18 6 40 7 Q62 6 60 31 Q54 28 50 20 Q37 28 21 25Z" fill="${hairs[hair]}" stroke="#352d30" stroke-width="2"/>
      <ellipse cx="33" cy="33" rx="2" ry="3" fill="#282b2a"/><ellipse cx="47" cy="33" rx="2" ry="3" fill="#282b2a"/>
      <path d="M36 41 Q40 44 44 41" fill="none" stroke="#945e55" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M33 49 Q40 55 47 49" fill="none" stroke="#f4e3c9" stroke-width="3"/>
    </svg>`;
  }

  function nextPosition(scene, x, y, direction) {
    const delta = moves[direction];
    if (!delta || !blocked[scene]) return null;
    const nextX = x + delta[0], nextY = y + delta[1];
    if (nextX < 0 || nextX >= 10 || nextY < 0 || nextY >= 6 || blocked[scene].has(`${nextX},${nextY}`)) return null;
    return { x: nextX, y: nextY };
  }

  function actionAt(scene, x, y) {
    return actions[scene]?.[`${x},${y}`] || null;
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
      <defs><linearGradient id="grass" x2="0" y2="1"><stop stop-color="#87ad72"/><stop offset="1" stop-color="#5a8b61"/></linearGradient><linearGradient id="road" x2="0" y2="1"><stop stop-color="#e5d7af"/><stop offset="1" stop-color="#c5b88e"/></linearGradient></defs>
      <rect width="1000" height="600" fill="url(#grass)"/>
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
    </svg>`
  };
  return { defaultAvatar, normalizeAvatar, normalizeWorld, avatarSvg, nextPosition, actionAt, scenes };
})();
