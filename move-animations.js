const moveAnimations = (() => {
  const colors = {
    Normal: "#e7dfc7", Fire: "#ff914c", Water: "#59caff", Electric: "#ffe66a",
    Grass: "#a5e76b", Ice: "#b1f3ff", Fighting: "#ffb18b", Poison: "#d58bff",
    Ground: "#dbaf78", Flying: "#bce7ef", Psychic: "#f49edb", Bug: "#c5e863",
    Rock: "#c5b495", Ghost: "#a6a0fa", Dragon: "#a5acff", Dark: "#ba9dcf",
    Steel: "#d4e4ee", Fairy: "#ffc4e9", Light: "#ffe8a0"
  };
  const signatures = {
    "Aurora Fang": { style: "fangs", motif: "crystal", accent: "#bda4ff" },
    "Rime Decree": { style: "crown", motif: "crystal", accent: "#f1d78c" },
    "Wilting Venom": { style: "wilt", motif: "petal", accent: "#8ab670" },
    "Venom Bloom": { style: "bloom", motif: "petal", accent: "#ff9ecb" },
    "Autumn Blaze": { style: "vortex", motif: "leaf", accent: "#ffdc75" },
    "Sovereign Chime": { style: "resonance", motif: "bell", accent: "#f5d47a" },
    "Lantern Haze": { style: "swarm", motif: "lantern", accent: "#91ffce" },
    "Riptide Palm": { style: "palm", motif: "wave", accent: "#ecf9ff" },
    "Dune Talon": { style: "dive", motif: "claw", accent: "#f6d29a" },
    "Midnight Dive": { style: "eclipse", motif: "wing", accent: "#b5c1d9" },
    "Phantom Arc": { style: "lightning", motif: "ghost", accent: "#b2a1ff" },
    "Caldera Surge": { style: "eruption", motif: "flame", accent: "#72e7e4" },
    "Special Delivery": { style: "delivery", motif: "parcel", accent: "#f4d28a" },
    "Pursuit Dive": { style: "pursuit", motif: "feather", accent: "#a6c9f8" },
    "Aurora Requiem": { style: "aurora", motif: "note", accent: "#b5ffcd" },
    "Tectonic Shift": { style: "fissure", motif: "rock", accent: "#ffb966" },
    "Faultbreaker": { style: "fault", motif: "metal", accent: "#e1ecff" },
    "Orbital Alignment": { style: "orbit", motif: "star", accent: "#a5e6ff" },
    "Haven Veil": { style: "sanctuary", motif: "petal", accent: "#d6f6ed", self: true },
    "Eclipse Passage": { style: "portal", motif: "star", accent: "#f4d6ff" },
    "Masquerade Mind": { style: "illusion", motif: "mask", accent: "#adbdff" },
    "Delirium Venom": { style: "trance", motif: "eye", accent: "#f7b7ef" },
    "Falseleaf Rend": { style: "crosscut", motif: "leaf", accent: "#c09e7a" },
    "Starfall Wish": { style: "meteor", motif: "star", accent: "#d2c7ff" },
    "Brimstone Belch": { style: "fumes", motif: "bubble", accent: "#ffad53" },
    "Timberfrost Charge": { style: "forest", motif: "pine", accent: "#c4f4ff" },
    "Drowned Haunt": { style: "haunt", motif: "sail", accent: "#77e3d6" },
    "Lilywake": { style: "lily", motif: "lotus", accent: "#ffd1e9" },
    "Mourning Current": { style: "procession", motif: "lantern", accent: "#91e5dc" },
    "Glacier Press": { style: "glacier", motif: "crystal", accent: "#edfaff" },
    "Wishfoam": { style: "wishfoam", motif: "bubble", accent: "#9ce5ff", self: true },
    "Sovereign Current": { style: "river", motif: "wave", accent: "#f5dc8e" },
    "Undertow Thread": { style: "weave", motif: "thread", accent: "#82dfff" },
    "Suncrest Roar": { style: "suncrest", motif: "crystal", accent: "#ffbe56" },
    "Promise Glow": { style: "promise", motif: "plus", accent: "#ffd1e1", self: true },
    "Trailflash": { style: "lighttrail", motif: "spark", accent: "#8bbdff" },
    "Aurora Cascade": { style: "cascade", motif: "crystal", accent: "#a9f5e1" },
    "Eclipse Feint": { style: "lightfeint", motif: "claw", accent: "#8d7ba3" },
    "Caustic Gleam": { style: "caustic", motif: "bubble", accent: "#bfed60" },
    "Vigil Flame": { style: "vigil", motif: "lantern", accent: "#d9d4f5" },
    "Cathedral Break": { style: "cathedral", motif: "metal", accent: "#8fc6f4" },
    "Sunlace": { style: "sunlace", motif: "thread", accent: "#b3ed8c" },
    "Furnace Rush": { style: "furnace", motif: "flame", accent: "#ffe08a" },
    "Kilncoil": { style: "kilncoil", motif: "rock", accent: "#ffc46b" },
    "Sylvan Frostfire": { style: "sylvanfrost", motif: "crystal", accent: "#b8f5ff" },
    "Honeyed Hex": { style: "honeyhex", motif: "petal", accent: "#ffc76b" },
    "Ravel Lash": { style: "ravellash", motif: "thread", accent: "#f1b0d7" },
    "Homeward Toll": { style: "hometoll", motif: "bell", accent: "#d8e8ff" },
    "Veilwind": { style: "veilwind", motif: "thread", accent: "#d3f1ff" },
    "Strata Breaker": { style: "strata", motif: "rock", accent: "#f0c98b" },
    "Snowstar Promise": { style: "snowstar", motif: "star", accent: "#b1f3ff" },
    "Heartstring Spark": { style: "heartstring", motif: "thread", accent: "#ffb9dd" },
    "Astral Requiem": { style: "starveil", motif: "star", accent: "#d5c1ff" },
    "Zenith Rampart": { style: "rampart", motif: "metal", accent: "#80e5ee" },
    "Bloomfire": { style: "bloomfire", motif: "petal", accent: "#ffd1b2" }
  };
  const healing = new Set(["Recover", "Roost", "Slack Off", "Synthesis", "Moonlight", "Rest",
    "Life Dew", "Heal Pulse", "Healing Wish", "Wish", "Aqua Ring", "Strength Sap", "Dawn Mend", "Morning Sun"]);
  const shields = new Set(["Protect", "Reflect", "Light Screen", "Safeguard", "Aurora Veil",
    "Mist", "Substitute", "Harden", "Withdraw", "Iron Defense", "Defense Curl"]);
  const fields = new Set(["Hail", "Snowscape", "Rain Dance", "Sandstorm", "Misty Terrain",
    "Trick Room", "Gravity", "Tailwind", "Perish Song", "Sunny Day", "Electric Terrain"]);
  const hostileStatus = new Set(["Growl", "Play Nice", "Leer", "Tail Whip", "Sand Attack", "Feather Dance",
    "Charm", "Baby-Doll Eyes", "Scary Face", "Fake Tears", "Taunt", "Torment", "Trick",
    "Switcheroo", "Skill Swap", "Memento", "Hypnosis", "Glare", "Gastro Acid", "Disable",
    "Toxic", "Poison Gas", "Will-O-Wisp", "Confuse Ray", "Sweet Kiss", "Leech Seed",
    "String Shot", "Soak", "Stealth Rock", "Toxic Spikes", "Sticky Web", "Imprison"]);
  const active = new Map();
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const mix = (a, b, t) => a + (b - a) * t;

  function profile(move) {
    const signature = signatures[move.name];
    let style;
    if (signature) style = signature.style;
    else if (healing.has(move.name)) style = "heal";
    else if (shields.has(move.name)) style = "shield";
    else if (fields.has(move.name)) style = "weather";
    else if (move.category === "Status") style = "aura";
    else if (/Beam|Cannon|Flamethrower|Hydro Pump|Breath|Ray|Bolt/i.test(move.name)) style = "beam";
    else if (/Slash|Claw|Cut|Scissor|Chop|Rend/i.test(move.name)) style = "slash";
    else if (/Quake|Bulldoze|Stomping|Earth Power|Surf|Wave|Discharge|Blizzard|Hurricane|Eruption/i.test(move.name)) style = "wave";
    else style = move.category === "Physical" ? "strike" : "projectile";
    return {
      style, motif: signature?.motif || (style === "heal" ? "plus" : "spark"),
      color: colors[move.type] || colors.Normal, accent: signature?.accent || "#f5fff7",
      signature: signature ? move.name : null,
      self: signature?.self || healing.has(move.name) || shields.has(move.name) ||
        (move.category === "Status" && !hostileStatus.has(move.name) && !fields.has(move.name)),
      field: fields.has(move.name)
    };
  }

  function mark(ctx, motif, x, y, size, rotation, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.5, size / 7);
    ctx.beginPath();
    if (["leaf", "petal", "feather", "wing"].includes(motif)) {
      ctx.moveTo(-size, 0);
      ctx.quadraticCurveTo(0, -size, size, 0);
      ctx.quadraticCurveTo(0, size, -size, 0);
      ctx.fill();
      ctx.strokeStyle = "#18342788";
      ctx.beginPath(); ctx.moveTo(-size, 0); ctx.lineTo(size, 0); ctx.stroke();
    } else if (["crystal", "rock", "metal", "flame"].includes(motif)) {
      ctx.moveTo(0, -size * 1.6); ctx.lineTo(size * .65, 0);
      ctx.lineTo(0, size); ctx.lineTo(-size * .65, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#ffffff99"; ctx.beginPath(); ctx.moveTo(0, -size * 1.6); ctx.lineTo(0, size); ctx.stroke();
    } else if (["star", "spark", "plus", "claw"].includes(motif)) {
      const points = motif === "star" ? 5 : 4;
      for (let i = 0; i < points * 2; i++) {
        const angle = i * Math.PI / points - Math.PI / 2;
        const radius = i % 2 ? size * .3 : size;
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      ctx.closePath(); ctx.fill();
    } else if (motif === "pine") {
      ctx.moveTo(0, -size * 1.6); ctx.lineTo(size, size * .7);
      ctx.lineTo(-size, size * .7); ctx.closePath(); ctx.fill();
      ctx.fillRect(-size * .12, size * .5, size * .24, size * .8);
    } else if (["mask", "eye", "ghost"].includes(motif)) {
      ctx.ellipse(0, 0, size, size * .7, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-size * .55, -size * .12, size * .3, size * .2);
      ctx.fillRect(size * .25, -size * .12, size * .3, size * .2);
    } else if (["parcel", "lantern", "bell", "sail"].includes(motif)) {
      ctx.moveTo(-size * .7, size * .7); ctx.lineTo(-size * .55, -size * .6);
      ctx.lineTo(size * .55, -size * .6); ctx.lineTo(size * .7, size * .7);
      ctx.closePath(); ctx.stroke();
      ctx.moveTo(0, -size); ctx.lineTo(0, size); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, size * .25, 0, Math.PI * 2); ctx.fill();
    } else if (motif === "note") {
      ctx.arc(-size * .2, size * .5, size * .4, 0, Math.PI * 2); ctx.fill();
      ctx.moveTo(size * .15, size * .5); ctx.lineTo(size * .15, -size); ctx.lineTo(size * .8, -size * .6); ctx.stroke();
    } else if (motif === "lotus") {
      for (let i = -1; i <= 1; i++) {
        ctx.save(); ctx.rotate(i * .6); ctx.beginPath();
        ctx.ellipse(0, -size * .4, size * .35, size, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    } else if (motif === "thread" || motif === "wave") {
      ctx.moveTo(-size, 0); ctx.bezierCurveTo(-size * .3, -size, size * .3, size, size, 0); ctx.stroke();
    } else {
      ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-size * .3, -size * .35, size * .2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function draw(ctx, width, height, from, to, look, progress, missed) {
    ctx.clearRect(0, 0, width, height);
    const travel = clamp((progress - .12) / .42);
    const arrival = .54;
    const burst = clamp((progress - arrival) / (1 - arrival));
    const scale = Math.max(22, Math.min(width, height) * .14);
    const end = missed ? { x: to.x, y: Math.max(15, to.y - scale * 1.3) } : to;
    const focus = look.self ? from : end;
    const x = mix(from.x, end.x, travel), y = mix(from.y, end.y, travel);
    const angle = Math.atan2(end.y - from.y, end.x - from.x);
    const fade = Math.min(1, progress * 8) * (1 - clamp((progress - .75) / .25));
    ctx.globalAlpha = fade;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = look.color;
    ctx.shadowBlur = 12;

    function ring(cx, cy, radius, color, squash = 1) {
      ctx.strokeStyle = color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, radius), Math.max(1, radius * squash), 0, 0, Math.PI * 2); ctx.stroke();
    }
    function beam(color, offset = 0) {
      ctx.strokeStyle = color; ctx.lineWidth = scale * (.1 + Math.sin(progress * Math.PI) * .15);
      ctx.beginPath(); ctx.moveTo(from.x, from.y + offset); ctx.lineTo(x, y + offset); ctx.stroke();
    }
    function scatter(motif, count, falling = false) {
      for (let i = 0; i < count; i++) {
        const phase = (progress * 1.25 + i / count) % 1;
        const theta = i * 2.399 + progress * 4;
        const radius = scale * (.4 + phase * 1.25);
        const px = focus.x + Math.cos(theta) * radius;
        const py = falling ? focus.y - scale * 1.8 + phase * scale * 3 : focus.y + Math.sin(theta) * radius * .7;
        mark(ctx, motif, px, py, scale * (.09 + (i % 3) * .035), theta, i % 2 ? look.accent : look.color);
      }
    }

    if (look.style === "starveil") {
      ctx.strokeStyle = look.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const px = from.x + Math.cos(i * 2.4) * scale * .8;
        const py = from.y + Math.sin(i * 2.4) * scale * .6;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      for (let i = 0; i < 7; i++) mark(ctx, "star",
        from.x + Math.cos(i * 2.4) * scale * .8, from.y + Math.sin(i * 2.4) * scale * .6,
        scale * .1, progress, look.accent);
      ring(x, y, scale * (.35 + burst), look.color, .55);
      if (progress > arrival) ring(from.x, from.y, scale * (1.3 - burst), look.accent, .3);
      scatter("star", 16);
    } else if (look.style === "rampart") {
      for (let i = 0; i < 3; i++) ring(x, y, scale * (.55 + i * .2), i % 2 ? look.accent : look.color,
        .25 + Math.sin(travel * Math.PI / 2) * .75);
      for (let i = 0; i < 6; i++) {
        const theta = i * Math.PI / 3 + progress;
        mark(ctx, "metal", mix(end.x, from.x, burst) + Math.cos(theta) * scale * .6,
          mix(end.y, from.y, burst) + Math.sin(theta) * scale * .6,
          scale * .17, theta, look.color);
      }
      ring(from.x, from.y, scale * burst, look.accent);
    } else if (look.style === "bloomfire") {
      for (let i = 0; i < 6; i++) {
        const theta = i * Math.PI / 3 + progress * .5;
        mark(ctx, "petal", x + Math.cos(theta) * scale * (.3 + burst),
          y + Math.sin(theta) * scale * (.3 + burst), scale * .4, theta,
          i % 2 ? look.accent : look.color);
      }
      mark(ctx, "flame", x, y, scale * .4, 0, look.color);
      if (progress > arrival) {
        const returning = clamp(burst * 1.5);
        for (let i = 0; i < 5; i++) mark(ctx, "spark", mix(end.x, from.x, returning),
          mix(end.y, from.y, returning) + Math.sin(i * 2 + progress * 8) * scale * .2,
          scale * .1, progress + i, look.accent);
      }
      scatter("petal", 12);
    } else if (look.style === "heartstring") {
      ring(x, y, scale * (.3 + burst * .5), look.accent, .7);
      mark(ctx, "spark", x, y, scale * .4, progress * Math.PI, look.color);
      ring(from.x, from.y, scale * (.25 + burst * .7), look.accent, .5);
      scatter("spark", 10);
    } else if (look.style === "snowstar") {
      mark(ctx, "star", x, y, scale * .55, progress * Math.PI, look.color);
      ring(x, y, scale * (.4 + burst), look.accent);
      scatter("crystal", 16, true);
    } else if (["suncrest", "promise", "lighttrail", "cascade", "lightfeint", "caustic", "vigil", "cathedral", "sunlace"].includes(look.style)) {
      if (look.style === "suncrest") {
        for (let i = 0; i < 5; i++) ring(x, y, scale * ((progress * 2 + i / 5) % 1) * 1.8, i % 2 ? look.accent : look.color);
        scatter("crystal", 9);
      } else if (look.style === "promise") {
        for (let i = 0; i < 3; i++) ring(from.x, from.y, scale * (.4 + i * .25), i % 2 ? look.accent : look.color, .55 + progress * .3);
        scatter("plus", 12, true);
      } else if (look.style === "lighttrail") {
        beam(look.color);
        for (let i = 0; i < 8; i++) {
          const t = clamp(travel - i * .06);
          mark(ctx, "spark", mix(from.x, end.x, t), mix(from.y, end.y, t) + Math.sin(i * 2) * scale * .15, scale * .12, angle, look.accent);
        }
        ring(from.x, from.y, scale * progress, look.accent, .3);
      } else if (look.style === "cascade") {
        for (let i = -3; i <= 3; i++) {
          ctx.strokeStyle = i % 2 ? look.accent : look.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(end.x + i * scale * .2, end.y - scale * 1.8);
          ctx.bezierCurveTo(end.x + i * scale * .35, end.y - scale, end.x - i * scale * .2, end.y, end.x + i * scale * .25, end.y + scale * burst);
          ctx.stroke();
        }
        scatter("crystal", 14, true);
      } else if (look.style === "lightfeint") {
        ring(from.x, from.y, scale * (.3 + travel), look.accent);
        mark(ctx, "claw", x, y, scale * .7, angle + progress * Math.PI, look.color);
        ring(end.x, end.y, scale * burst, look.color, .4);
      } else if (look.style === "caustic") {
        beam(look.color);
        scatter("bubble", 18, true);
        ring(end.x, end.y, scale * burst, look.accent, .3);
      } else if (look.style === "vigil") {
        mark(ctx, "lantern", x, y, scale * .45, Math.sin(progress * 6) * .2, look.color);
        for (let i = 0; i < 4; i++) ring(x, y, scale * (.3 + i * .2), i % 2 ? look.accent : look.color, .7);
        scatter("spark", 7, true);
      } else if (look.style === "cathedral") {
        for (let i = -2; i <= 2; i++) mark(ctx, "metal", x + i * scale * .28, y - Math.sin((i + 2) / 4 * Math.PI) * scale * .5, scale * .28, progress * .5, i % 2 ? look.accent : look.color);
        ring(end.x, end.y, scale * burst * 1.7, look.accent, .5);
      } else {
        for (let i = -2; i <= 2; i++) {
          ctx.strokeStyle = i % 2 ? look.accent : look.color;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(end.x - scale, end.y + i * scale * .3);
          ctx.lineTo(end.x + scale, end.y - i * scale * .3); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(end.x + i * scale * .3, end.y - scale);
          ctx.lineTo(end.x - i * scale * .3, end.y + scale); ctx.stroke();
        }
        scatter("spark", 10);
      }
    } else if (look.style === "furnace") {
      for (let i = 0; i < 5; i++) {
        const t = clamp(travel - i * .08);
        const px = mix(from.x, end.x, t), py = mix(from.y, end.y, t);
        const swirl = scale * (.25 + i * .08);
        mark(ctx, "flame", px + Math.cos(progress * 9 + i) * swirl,
          py + Math.sin(progress * 9 + i) * swirl, scale * (.2 + (i % 2) * .08),
          angle + progress * 5 + i, i % 2 ? look.accent : look.color);
      }
      beam(look.color);
      ring(end.x, end.y, scale * burst, look.accent, .6);
    } else if (look.style === "kilncoil") {
      for (let i = 0; i < 4; i++) {
        const radius = scale * (.3 + i * .2);
        const rotation = progress * 8 + i * Math.PI / 2;
        mark(ctx, "rock", x + Math.cos(rotation) * radius, y + Math.sin(rotation) * radius,
          scale * .24, rotation, i % 2 ? look.accent : look.color);
      }
      beam(look.color);
      ring(end.x, end.y, scale * burst * 1.4, look.accent, .5);
    } else if (look.style === "sylvanfrost") {
      beam(look.color);
      for (let i = 0; i < 7; i++) {
        const t = clamp(travel - i * .1);
        mark(ctx, i % 2 ? "flame" : "crystal", mix(from.x, end.x, t),
          mix(from.y, end.y, t) + Math.sin(i + progress * 7) * scale * .25,
          scale * (.16 + (i % 3) * .04), angle + i * .4, i % 2 ? look.color : look.accent);
      }
      ring(end.x, end.y, scale * burst, look.accent, .35);
    } else if (["heal", "shield", "aura", "sanctuary", "wishfoam"].includes(look.style)) {
      ring(focus.x, focus.y, scale * (.6 + .4 * Math.sin(progress * Math.PI)), look.color);
      if (["shield", "sanctuary"].includes(look.style)) {
        ctx.fillStyle = look.color + "25";
        ctx.beginPath(); ctx.ellipse(focus.x, focus.y, scale * .8, scale * 1.15, 0, 0, Math.PI * 2); ctx.fill();
        ring(focus.x, focus.y, scale * 1.15, look.accent, .85);
      }
      scatter(look.motif, look.signature ? 15 : 9, look.style === "heal" || look.style === "wishfoam");
    } else if (look.style === "weather") {
      for (let i = 0; i < 24; i++) {
        const px = ((i * 97 + progress * width * .3) % width);
        const py = ((i * 53 + progress * height) % height);
        mark(ctx, look.motif, px, py, scale * .08, progress * 2, look.color);
      }
      ring(width / 2, height * .7, width * progress * .65, look.accent, .2);
    } else if (["beam", "lightning", "aurora", "river", "weave", "palm"].includes(look.style)) {
      if (look.style === "lightning" || look.style === "weave") {
        ctx.strokeStyle = look.color; ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const t = travel * i / 16;
          const offset = Math.sin(i * 2.1 + progress * 15) * scale * .23;
          ctx.lineTo(mix(from.x, end.x, t) - Math.sin(angle) * offset, mix(from.y, end.y, t) + Math.cos(angle) * offset);
        }
        ctx.stroke();
      } else {
        beam(look.color);
        if (look.signature) { beam(look.accent, -scale * .17); beam(look.accent, scale * .17); }
      }
      scatter(look.motif, look.signature ? 12 : 5);
    } else if (["wave", "fissure", "fault", "glacier", "eruption", "forest"].includes(look.style)) {
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        if (t > travel) continue;
        const px = mix(from.x, end.x, t), py = mix(from.y, end.y, t);
        const lift = Math.sin(clamp((progress - t * .3) * 2) * Math.PI) * scale;
        if (look.style === "wave") ring(px, py, scale * (.25 + lift / scale * .5), look.color, .45);
        else mark(ctx, look.motif, px, py - lift * .3, scale * (.18 + lift / scale * .22), i % 2 ? -.3 : .3, i % 2 ? look.color : look.accent);
      }
      if (look.signature) scatter(look.motif, 9, look.style === "glacier");
    } else if (["slash", "strike", "fangs", "dive", "pursuit", "crosscut", "delivery"].includes(look.style)) {
      beam(look.color);
      if (progress > .25) {
        ctx.save(); ctx.translate(focus.x, focus.y); ctx.rotate(angle);
        ctx.strokeStyle = look.accent; ctx.lineWidth = scale * .12;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath(); ctx.moveTo(-scale * .6, i * scale * .3 - scale * .35);
          ctx.lineTo(scale * .6, i * scale * .3 + scale * .35); ctx.stroke();
          if (look.style === "crosscut") { ctx.beginPath(); ctx.moveTo(-scale * .6, scale * .6); ctx.lineTo(scale * .6, -scale * .6); ctx.stroke(); }
        }
        ctx.restore();
      }
      if (look.signature) mark(ctx, look.motif, x, y, scale * .45, angle + progress * 2, look.color);
    } else if (["eclipse", "portal", "haunt"].includes(look.style)) {
      ring(from.x, from.y, scale * (.4 + progress * .4), look.color, .65);
      ctx.fillStyle = "#111225bb";
      ctx.beginPath(); ctx.arc(focus.x, focus.y, scale * Math.sin(progress * Math.PI), 0, Math.PI * 2); ctx.fill();
      ring(focus.x, focus.y, scale * Math.sin(progress * Math.PI), look.accent);
      scatter(look.motif, 13);
    } else if (["orbit", "illusion", "trance", "resonance", "crown"].includes(look.style)) {
      const count = look.style === "crown" ? 5 : 7;
      const points = [];
      for (let i = 0; i < count; i++) {
        const theta = i / count * Math.PI * 2 + progress * 4;
        const radius = scale * (.6 + .4 * Math.sin(progress * Math.PI));
        const px = focus.x + Math.cos(theta) * radius, py = focus.y + Math.sin(theta) * radius * .6;
        points.push([px, py]); mark(ctx, look.motif, px, py, scale * .21, theta * .3, i % 2 ? look.color : look.accent);
      }
      ctx.strokeStyle = look.color; ctx.lineWidth = 1.5; ctx.beginPath();
      points.forEach(([px, py]) => ctx.lineTo(px, py)); ctx.closePath(); ctx.stroke();
      if (look.style === "resonance") ring(focus.x, focus.y, scale * progress * 2, look.accent);
    } else if (look.signature) {
      const count = look.style === "meteor" ? 10 : 16;
      scatter(look.motif, count, ["meteor", "wilt", "fumes", "procession"].includes(look.style));
      if (["vortex", "lily", "bloom"].includes(look.style)) {
        for (let i = 0; i < 3; i++) ring(focus.x, focus.y, scale * ((progress + i / 3) % 1) * 1.6, i % 2 ? look.color : look.accent, .55);
      }
      mark(ctx, look.motif, x, y, scale * .45, progress * 5, look.accent);
    } else {
      for (let i = 0; i < 7; i++) {
        const t = clamp(travel - i * .04);
        mark(ctx, "spark", mix(from.x, end.x, t), mix(from.y, end.y, t), scale * (.2 - i * .018), progress * 3, i % 2 ? look.color : look.accent);
      }
    }
    if (burst > 0 && !missed && !look.self && !look.field) {
      ctx.globalAlpha = fade * (1 - burst);
      ring(end.x, end.y, scale * (.25 + burst * 1.2), look.accent);
      for (let i = 0; i < 8; i++) {
        const theta = i * Math.PI / 4;
        mark(ctx, look.motif, end.x + Math.cos(theta) * scale * burst, end.y + Math.sin(theta) * scale * burst, scale * .12, theta, look.color);
      }
    }
    ctx.globalAlpha = 1;
  }

  function clear(container) {
    for (const effect of active.get(container) || []) effect.cancel();
  }

  function play(container, source, target, move, { missed = false } = {}) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
    const bounds = container.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return Promise.resolve();
    const look = profile(move);
    const canvas = document.createElement("canvas");
    canvas.className = "move-effects";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.error(`Could not create move animation for ${move.name}: Canvas 2D is unavailable.`);
      return Promise.resolve();
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(bounds.width * ratio); canvas.height = Math.ceil(bounds.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    function center(element) {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2 - bounds.left, y: rect.top + rect.height / 2 - bounds.top };
    }
    const from = center(source), to = center(target);
    const duration = look.signature ? 900 : 650;
    let frame, started, timer, impact, shake, settled = false;
    const result = new Promise((resolve) => { impact = resolve; });
    const effects = active.get(container) || new Set();
    const settle = () => { if (!settled) { settled = true; impact(); } };
    const effect = { cancel() {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      shake?.cancel();
      canvas.remove(); effects.delete(effect);
      if (!effects.size) active.delete(container);
      settle();
    } };
    effects.add(effect); active.set(container, effects);
    container.append(canvas);
    timer = window.setTimeout(effect.cancel, duration + 100);
    function tick(time) {
      started ??= time;
      const progress = clamp((time - started) / duration);
      draw(ctx, bounds.width, bounds.height, from, to, look, progress, missed);
      if (progress >= .54 && !settled) {
        if (!missed && !look.self && !look.field && move.category === "Physical") {
          shake = container.animate([
            { transform: "translate(0, 0)" }, { transform: "translate(-3px, 1px)" },
            { transform: "translate(3px, -1px)" }, { transform: "translate(0, 0)" }
          ], { duration: 160, easing: "ease-out" });
        }
        settle();
      }
      if (progress >= 1) effect.cancel();
      else frame = window.requestAnimationFrame(tick);
    }
    frame = window.requestAnimationFrame(tick);
    return result;
  }

  return { profile, play, clear, duration: 900 };
})();
