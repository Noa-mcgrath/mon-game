function installBattleEffects() {
  const originalStart = startMatch;
  const originalFinish = finishMatch;
  const originalReset = resetBattle;
  const originalRenderMoves = renderMoves;
  const originalRenderSelection = renderSelection;
  const signaturePp = {
    "Special Delivery": 15, "Aurora Requiem": 10, "Tectonic Shift": 10,
    "Starfall Wish": 10, "Brimstone Belch": 10, "Timberfrost Charge": 10, "Drowned Haunt": 10,
    "Faultbreaker": 10, "Orbital Alignment": 10, "Haven Veil": 10,
    "Eclipse Passage": 10, "Masquerade Mind": 10, "Delirium Venom": 10,
    "Falseleaf Rend": 10, "Lilywake": 10, "Mourning Current": 10, "Glacier Press": 10, "Wishfoam": 10,
    "Sovereign Current": 10, "Undertow Thread": 10,
    "Gleam Spark": 30, "Radiant Beam": 15, "Prism Lance": 10, "Dawn Mend": 10,
    "Suncrest Roar": 10, "Promise Glow": 10, "Trailflash": 15, "Aurora Cascade": 10,
    "Eclipse Feint": 10, "Caustic Gleam": 10, "Vigil Flame": 10, "Cathedral Break": 10, "Sunlace": 15,
    "Glowglint": 30, "Guiding Gleam": 20, "Radiant Ray": 15, "Snowstar Promise": 10, "Heartstring Spark": 10,
    "Astral Requiem": 10, "Zenith Rampart": 10, "Bloomfire": 10
  };
  const contactMoves = new Set([
    "Tackle", "Scratch", "Peck", "Quick Attack", "Wing Attack", "Aerial Ace", "Brave Bird",
    "Special Delivery", "Dig", "Flame Wheel", "Ice Fang",
    "Wood Hammer", "Timberfrost Charge", "Astonish", "Vine Whip",
    "Flame Charge", "Metal Claw", "Bug Bite", "Shadow Sneak",
    "Pound", "Aqua Jet", "Rock Smash", "Brick Break", "Aqua Tail", "Drain Punch",
    "Liquidation", "Wave Crash", "Close Combat", "Drill Peck", "Dune Talon",
    "Shadow Claw", "Midnight Dive", "Phantom Force", "Pursuit Dive", "Double-Edge",
    "U-turn", "Facade", "Stomping Tantrum", "Head Smash", "Body Press", "Horn Leech",
    "Faultbreaker", "Glacier Press", "Metal Claw", "Slash", "Iron Head", "Heavy Slam", "Knock Off",
    "Falseleaf Rend", "Bug Bite", "Leech Life", "Lunge", "Feint", "Sucker Punch",
    "Night Slash", "Throat Chop", "Slash", "X-Scissor", "Wrap", "Dragon Tail", "Dragon Rush", "Outrage", "Skitter Smack", "Razor Shell",
    "Prism Lance", "Eclipse Feint", "Cathedral Break", "Nuzzle", "Spark"
  ]);
  const soundMoves = new Set(["Aurora Requiem", "Hyper Voice", "Bug Buzz", "Disarming Voice", "Perish Song", "Growl", "Suncrest Roar"]);
  const moveAccuracy = {
    "Toxic": .9, "Poison Gas": .9, "Will-O-Wisp": .85, "Leech Seed": .9, "Confuse Ray": 1,
    "Fire Spin": .85, "Whirlpool": .85, "Mud Bomb": .85, "Smog": .7, "Stone Edge": .8,
    "Head Smash": .8, "Hurricane": .7, "Blizzard": .7, "Hydro Pump": .8, "Fire Blast": .85,
    "Draco Meteor": .9, "Icicle Crash": .9, "Rock Slide": .9, "Sweet Kiss": .75,
    "Wrap": .9, "Dragon Tail": .9, "Dragon Rush": .75, "String Shot": .95, "Skitter Smack": .9, "Razor Shell": .95
  };
  const freshBoosts = () => ({ atk: 0, def: 0, spa: 0, spd: 0, spe: 0, accuracy: 0 });
  let battle = null;
  const falseFrontUsed = new WeakMap();

  function makeCombatant(creature, level, enemy = false) {
    const stats = creatureStats(creature, level, !enemy);
    const available = stats.form.abilities || [];
    const savedAbility = enemy ? null : stats.ability;
    const ability = available.includes(savedAbility) ? savedAbility : available[0] || null;
    const pp = {};
    stats.moves.forEach((move) => {
      if (signaturePp[move.name]) pp[move.name] = signaturePp[move.name];
      else pp[move.name] = 20;
    });
    const saved = creatureProgress(creature);
    if (saved?.pp && typeof saved.pp === "object") {
      stats.moves.forEach((move) => {
        if (Number.isSafeInteger(saved.pp[move.name]) && saved.pp[move.name] >= 0) pp[move.name] = saved.pp[move.name];
      });
    }
    return {
      creature, level, form: stats.form,
      hp: !enemy && gameMode === "adventure" ? adventureHp(creature) : stats.maxHp,
      maxHp: stats.maxHp, ability,
      heldItem: saved?.heldItem || null,
      moves: stats.moves, pp, status: null, toxicTurns: 0, sleepTurns: 0, trap: null, disabled: null,
      boosts: freshBoosts(), flashFire: false, flinched: false, confused: 0, infatuated: false,
      perish: 0, leechSeed: null, lastMoveFailed: false, acted: false
    };
  }

  function player() {
    return battle.party[state.playerIndex];
  }

  function actor(side) {
    return side === "player" ? player() : battle.enemy;
  }

  function other(side) {
    return side === "player" ? "enemy" : "player";
  }

  function label(mon) {
    return mon.form.name;
  }

  function consumeHeldItem(mon, kind) {
    if (mon.heldItem !== kind) return false;
    mon.heldItem = null;
    if (mon !== battle.enemy && mon.creature) {
      const saved = creatureProgress(mon.creature);
      if (saved) saved.heldItem = null;
    }
    return true;
  }

  function stageMultiplier(stage, accuracy = false) {
    const base = accuracy ? 3 : 2;
    return stage >= 0 ? (base + stage) / base : base / (base - stage);
  }

  function changeBoost(mon, stat, amount, source = mon, reflected = false) {
    const side = mon === battle.enemy ? "enemy" : "player";
    if (amount < 0 && source !== mon && battle.sides[side].heartstring) {
      addLog(`${label(mon)} was protected from the stat drop by Heartstring Spark.`);
      return;
    }
    if (amount < 0 && source !== mon && mon.ability === "Mirror Armor" && !reflected) {
      addLog(`${label(mon)} reflected the stat drop with Mirror Armor.`);
      changeBoost(source, stat, amount, mon, true);
      return;
    }
    if (amount < 0 && source !== mon && (["White Smoke", "Clear Body"].includes(mon.ability) || (battle.sides[side].mist && source.ability !== "Infiltrator") ||
        (stat === "def" && mon.ability === "Big Pecks") || (stat === "accuracy" && mon.ability === "Keen Eye"))) {
      addLog(`${label(mon)}'s ${battle.sides[side].mist ? "Mist" : mon.ability} prevented the stat drop.`);
      return;
    }
    const previous = mon.boosts[stat];
    mon.boosts[stat] = Math.max(-6, Math.min(6, previous + amount));
    const names = { atk: "Attack", def: "Defense", spa: "Special Attack", spd: "Special Defense", spe: "Speed", accuracy: "accuracy" };
    if (mon.boosts[stat] !== previous) addLog(`${label(mon)}'s ${names[stat]} ${amount > 0 ? "rose" : "fell"}.`);
  }

  function setStatus(mon, status, source = null) {
    if (mon.hp <= 0 || mon.status) return false;
    if (source && source.ability !== "Infiltrator" && battle.sides[mon === battle.enemy ? "enemy" : "player"].safeguard) return false;
    if (battle.misty && !mon.form.types.includes("Flying") && mon.ability !== "Levitate") return false;
    if ((status === "burn" && (mon.form.types.includes("Fire") || ["Water Veil", "Water Bubble"].includes(mon.ability))) ||
        (status === "freeze" && mon.form.types.includes("Ice")) ||
        (status === "paralysis" && mon.form.types.includes("Electric")) ||
        (["poison", "toxic"].includes(status) && source?.ability !== "Corrosion" && (mon.form.types.includes("Steel") ||
          (mon.form.types.includes("Poison") && mon.ability !== "Poison Heal")))) return false;
    mon.status = status;
    mon.toxicTurns = 0;
    if (status === "sleep") mon.sleepTurns = 2;
    const messages = { burn: "was burned", freeze: "was frozen", poison: "was poisoned", toxic: "was badly poisoned", paralysis: "was paralyzed", sleep: "fell asleep" };
    addLog(`${label(mon)} ${messages[status]}!`);
    return true;
  }

  function setWeather(kind) {
    battle.weather = { kind, turns: 5 };
    addLog(`${kind === "sun" ? "Harsh sunlight" : kind === "snow" ? "Snow" : kind === "rain" ? "Rain" : "A sandstorm"} began.`);
  }

  function enter(side, mon) {
    falseFrontUsed.set(mon, false);
    mon.riverSovereignUsed = false;
    mon.strataGuardUsed = false;
    mon.starveilUsed = false;
    mon.rekindlingGraceUsed = false;
    const conditions = battle.sides[side];
    if (conditions.rocks && mon.hp > 0 && mon.ability !== "Magic Guard") {
      const effectiveness = typeEffectiveness("Rock", mon.form.types);
      const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp * effectiveness / 8)));
      mon.hp -= damage;
      addLog(`Stealth Rock dealt ${damage} damage to ${label(mon)}.`);
    }
    if (mon.hp <= 0) return;
    if (conditions.toxicSpikes && !mon.form.types.includes("Flying") && mon.ability !== "Levitate") {
      if (mon.form.types.includes("Poison")) {
        conditions.toxicSpikes = 0;
        addLog(`${label(mon)} absorbed the Toxic Spikes.`);
      } else setStatus(mon, conditions.toxicSpikes > 1 ? "toxic" : "poison");
    }
    if (conditions.stickyWeb && !mon.form.types.includes("Flying") && mon.ability !== "Levitate") {
      changeBoost(mon, "spe", -1, actor(other(side)));
    }
    if (mon.ability === "Snow Warning") setWeather("snow");
    if (mon.ability === "Sand Stream") setWeather("sand");
    if (mon.ability === "Tailwind Sense") {
      conditions.tailwind = 2;
      addLog(`${label(mon)}'s Tailwind Sense started Tailwind for two turns.`);
    }
    if (mon.ability === "Phantom Fog") {
      battle.sides[other(side)].fog = 5;
      addLog(`${label(mon)}'s Phantom Fog reduced opposing accuracy for five turns.`);
    }
  }

  function syncHealth() {
    if (gameMode === "adventure") {
      let changed = false;
      battle.party.forEach((mon) => {
        const saved = creatureProgress(mon.creature);
        if (saved.hp !== mon.hp) {
          saved.hp = mon.hp;
          changed = true;
        }
      });
      if (changed) saveProgress();
    }
    const active = player();
    state.playerHp = active.hp;
    state.playerHpMax = active.maxHp;
    state.enemyHp = battle.enemy.hp;
    state.enemyHpMax = battle.enemy.maxHp;
    updateHealth("player", active.hp, active.maxHp);
    updateHealth("enemy", battle.enemy.hp, battle.enemy.maxHp);
    $("player-element").textContent = `${active.form.types.join(" / ")}${active.status ? ` · ${active.status}` : ""}`;
    $("enemy-element").textContent = `${battle.enemy.form.types.join(" / ")}${battle.enemy.status ? ` · ${battle.enemy.status}` : ""}`;
    const conditions = [];
    if (typeof battle3d !== "undefined") battle3d.setWeather(battle.weather?.kind);
    if (battle.weather) conditions.push(`${battle.weather.kind} (${battle.weather.turns})`);
    if (battle.misty) conditions.push(`Misty Terrain (${battle.misty})`);
    ["player", "enemy"].forEach((side) => {
      const field = battle.sides[side];
      if (field.tailwind) conditions.push(`${side} Tailwind (${field.tailwind})`);
      if (field.fog) conditions.push(`${side} accuracy fog (${field.fog})`);
      if (field.rocks) conditions.push(`${side} Stealth Rock`);
      if (field.toxicSpikes) conditions.push(`${side} Toxic Spikes (${field.toxicSpikes})`);
      if (field.stickyWeb) conditions.push(`${side} Sticky Web`);
      if (field.mist) conditions.push(`${side} Mist (${field.mist})`);
      if (field.veil) conditions.push(`${side} Aurora Veil (${field.veil})`);
    });
    $("battle-conditions").textContent = conditions.length ? `Conditions: ${conditions.join(" · ")}` : "Conditions: clear";
  }

  function legalSwitches() {
    return battle.party.map((mon, index) => ({ mon, index }))
      .filter(({ mon, index }) => index !== state.playerIndex && mon.hp > 0);
  }

  function switchPlayer(index, speedBoost = false) {
    const previous = player();
    const next = battle.party[index];
    if (!next || next.hp <= 0 || index === state.playerIndex) return;
    if (previous.ability === "Natural Cure") previous.status = null;
    previous.boosts = freshBoosts();
    previous.disabled = null;
    previous.flashFire = false;
    previous.roost = false;
    previous.trap = null;
    previous.confused = 0;
    previous.aquaRing = false;
    previous.outrageTurns = 0;
    if (previous.originalForm) { previous.form = previous.originalForm; previous.originalForm = null; }
    previous.infatuated = false;
    previous.perish = 0;
    previous.leechSeed = null;
    previous.toxicTurns = 0;
    battle.enemy.infatuated = false;
    if (battle.enemy.trap?.source === previous) battle.enemy.trap = null;
    state.playerIndex = index;
    setCreature("player", next.creature, next.hp, next.level, next.maxHp);
    addLog(`${label(next)} entered the battle.`);
    enter("player", next);
    if (speedBoost && next.hp > 0) changeBoost(next, "spe", 1);
    syncHealth();
  }

  function chooseSwitch(moveName) {
    return new Promise((resolve) => {
      battle.switchChoice = resolve;
      $("battle-message").textContent = `${moveName}: choose a teammate${moveName === "Special Delivery" ? " to receive the Speed boost" : ""}.`;
      renderBattleControls();
    });
  }

  function renderBattleControls() {
    const switches = $("battle-switches");
    switches.replaceChildren();
    $("use-tonic").textContent = `Use Healing Sprout (${progress.tonics})`;
    $("use-tonic").disabled = !state.active || !battle || state.waiting || gameMode !== "adventure" || progress.tonics < 1 || player().hp >= player().maxHp;
    const wild = gameMode === "adventure" && state.currentEvent?.type === "wild";
    const owned = wild && progress.campaign.unlockedCreatureIds.includes(state.enemy.id);
    $("use-orb").textContent = `Use Asteria Orb (${progress.orbs ?? 0})`;
    $("use-orb").disabled = !state.active || !battle || state.waiting || !wild || owned || progress.orbs < 1 || Boolean(battle.switchChoice);
    $("use-orb").title = owned ? "This Mon is already in your collection." : "Catch chance improves as the wild Mon's HP decreases.";
    if (!state.active || !battle) {
      $("battle-conditions").textContent = "";
      return;
    }
    legalSwitches().forEach(({ mon, index }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "onboarding-secondary";
      button.textContent = `Switch to ${label(mon)} (${mon.hp}/${mon.maxHp})`;
      button.disabled = !battle.switchChoice && (state.waiting || Boolean(player().trap) || Boolean(player().outrageTurns));
      button.addEventListener("click", () => {
        if (battle.switchChoice) {
          const resolve = battle.switchChoice;
          battle.switchChoice = null;
          resolve(index);
        } else {
          takeTurn({ kind: "switch", index });
        }
      });
      switches.append(button);
    });
    const prismStats = {
      mightPrism: ["Might Prism", "atk"],
      guardPrism: ["Guard Prism", "def"],
      hastePrism: ["Haste Prism", "spe"],
      focusPrism: ["Focus Prism", "spa"],
      haloPrism: ["Halo Prism", "spd"],
      starPrism: ["Star Prism", "accuracy"]
    };
    Object.entries(prismStats).forEach(([kind, [name, stat]]) => {
      const count = progress.items?.[kind] ?? 0;
      if (!count) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "onboarding-secondary";
      button.textContent = `Use ${name} (${count})`;
      button.disabled = state.waiting || Boolean(battle.switchChoice) || player().hp <= 0;
      button.addEventListener("click", () => {
        if (!state.waiting && !battle.switchChoice && player().hp > 0) takeTurn({ kind: "catalog", item: kind, stat });
      });
      switches.append(button);
    });
  }

  function availableMoves(mon) {
    return mon.moves.filter((move) => mon.pp[move.name] !== 0 && mon.disabled?.name !== move.name &&
      (!mon.outrageTurns || move.name === "Outrage"));
  }

  renderMoves = function () {
    if (!battle || !state.active) {
      originalRenderMoves();
      renderBattleControls();
      return;
    }
    const mon = player();
    const noMoves = availableMoves(mon).length === 0;
    document.querySelectorAll(".move-button").forEach((button, index) => {
      const move = noMoves && index === 0 ? { name: "Struggle", type: "Normal", category: "Physical", power: 12, displayPower: 50 } : mon.moves[index];
      const blocked = !move || (!noMoves && !availableMoves(mon).includes(move));
      button.disabled = state.waiting || blocked || (noMoves && index !== 0);
      button.querySelector("strong").textContent = move ? move.name : "Move";
      const pp = move && mon.pp[move.name] !== undefined ? ` · PP ${mon.pp[move.name]}/${signaturePp[move.name]}` : "";
      const disabled = move && mon.disabled?.name === move.name ? " · Disabled" : "";
      button.querySelector("small").textContent = move ? `${move.type} · ${move.category}${pp}${disabled}` : "Learn more moves by leveling up";
      button.querySelector(".move-power").textContent = move && move.category !== "Status" ? `PWR ${move.displayPower}` : "—";
    });
    $("forfeit-button").disabled = state.waiting;
    renderBattleControls();
  };

  renderSelection = function () {
    originalRenderSelection();
    renderBattleControls();
  };

  function speed(mon, side) {
    let value = mon.form.spe * stageMultiplier(mon.boosts.spe);
    if (battle.sides[side].tailwind) value *= 2;
    if (mon.heldItem === "softFeather") value *= 1.1;
    if (mon.ability === "Swift Swim" && battle.weather?.kind === "rain") value *= 2;
    if (mon.ability === "Slush Rush" && battle.weather?.kind === "snow") value *= 2;
    if (mon.ability === "Sand Rush" && battle.weather?.kind === "sand") value *= 2;
    if (mon.status === "paralysis") value *= .5;
    return value;
  }

  function canAct(mon) {
    if (mon.flinched) {
      if (mon.heldItem === "shellCharm") {
        mon.flinched = false;
        addLog(`${label(mon)} resisted the flinch with Shell Charm.`);
        return true;
      }
      addLog(`${label(mon)} flinched.`);
      return false;
    }
    if (mon.status === "sleep") {
      if (--mon.sleepTurns > 0) {
        addLog(`${label(mon)} is asleep.`);
        return false;
      }
      mon.status = null;
      addLog(`${label(mon)} woke up.`);
    }
    if (mon.status === "paralysis" && Math.random() < .25) {
      addLog(`${label(mon)} is fully paralyzed.`);
      return false;
    }
    if (mon.infatuated && Math.random() < .5) {
      addLog(`${label(mon)} is immobilized by infatuation.`);
      return false;
    }
    if (mon.confused > 0) {
      mon.confused--;
      if (Math.random() < 1 / 3) {
        const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
        mon.hp -= damage;
        addLog(`${label(mon)} hurt itself in confusion for ${damage} damage.`);
        return false;
      }
    }
    if (mon.status === "freeze") {
      if (Math.random() >= .2) {
        addLog(`${label(mon)} is frozen solid.`);
        return false;
      }
      mon.status = null;
      addLog(`${label(mon)} thawed out.`);
    }
    return true;
  }

  function hitChance(attacker, defender, side, move) {
    if (attacker.ability === "Seismic Sense" || (move.name === "Timberfrost Charge" && battle.weather?.kind === "snow")) return 1;
    if (["Aerial Ace", "Disarming Voice", "Shock Wave"].includes(move.name)) return 1;
    let chance = (moveAccuracy[move.name] ?? 1) * stageMultiplier(attacker.boosts.accuracy, true);
    if (attacker.ability === "Compound Eyes") chance *= 1.3;
    if ((move.name === "Blizzard" && battle.weather?.kind === "snow") || (move.name === "Hurricane" && battle.weather?.kind === "rain")) chance = 1;
    if (battle.sides[side].fog) chance *= .9;
    if ((defender.ability === "Snow Cloak" && battle.weather?.kind === "snow") ||
        (defender.ability === "Sand Veil" && battle.weather?.kind === "sand")) chance *= .8;
    return Math.min(1, chance);
  }

  function damageFor(attacker, defender, side, move) {
    const defenderTypes = defender.roost ? defender.form.types.filter((type) => type !== "Flying") : defender.form.types;
    const result = calculateDamage(attacker.creature, attacker.level, defender.creature, defender.level, move, state.currentEvent?.terrain, defenderTypes);
    if (!result.damage) return result;
    let modifier = 1;
    const heldTypeBoosts = {
      cinderBerry: "Fire", rippleBerry: "Water", rootBerry: "Grass",
      boltBerry: "Electric", gloomBerry: "Dark", tidePearl: "Water",
      stoneNacre: "Rock", galeRibbon: "Flying", ironSeed: "Steel"
    };
    if (heldTypeBoosts[attacker.heldItem] === move.type) {
      const isBerry = ["cinderBerry", "rippleBerry", "rootBerry", "boltBerry", "gloomBerry"].includes(attacker.heldItem);
      if (!isBerry || attacker.hp <= attacker.maxHp / 2) {
        modifier *= 1.2;
        if (isBerry) {
          addLog(`${label(attacker)}'s held berry empowered ${move.name}.`);
          consumeHeldItem(attacker, attacker.heldItem);
        }
      }
    }
    if (attacker.heldItem === "suncrest" && move.type === "Light") modifier *= 1.2;
    if (attacker.heldItem === "echoCharm" && soundMoves.has(move.name)) modifier *= 1.2;
    if (attacker.heldItem === "bastionBerry" && result.effectiveness > 1) {
      modifier *= .75;
      addLog(`${label(defender)} softened the super-effective hit with Bastion Berry.`);
      consumeHeldItem(defender, "bastionBerry");
    }
    if (move.category === "Physical") {
      const attackStat = move.name === "Body Press" ? "def" : "atk";
      modifier *= stageMultiplier(attacker.boosts[attackStat]) / stageMultiplier(defender.boosts.def);
      if (move.name === "Body Press") modifier *= attacker.form.def / Math.max(1, attacker.form.atk);
      if (attacker.status === "burn" && move.name !== "Facade") modifier *= .5;
      if (defender.ability === "Marvel Scale" && defender.status) modifier /= 1.5;
      if (battle.weather?.kind === "snow" && defender.form.types.includes("Ice")) modifier /= 1.5;
    } else {
      modifier *= stageMultiplier(attacker.boosts.spa) / stageMultiplier(defender.boosts.spd);
    }
    if (move.category === "Special" && battle.weather?.kind === "sand" && defender.form.types.includes("Rock")) modifier /= 1.5;
    if (attacker.ability === "Frost Chorus" && soundMoves.has(move.name)) modifier *= 1.3;
    if (attacker.ability === "Overgrow" && attacker.hp <= attacker.maxHp / 3 && move.type === "Grass") modifier *= 1.5;
    if (attacker.ability === "Torrent" && attacker.hp <= attacker.maxHp / 3 && move.type === "Water") modifier *= 1.5;
    if (attacker.ability === "Swarm" && attacker.hp <= attacker.maxHp / 3 && move.type === "Bug") modifier *= 1.5;
    if (attacker.ability === "Water Bubble" && move.type === "Water") modifier *= 2;
    if (attacker.ability === "Tinted Lens" && result.effectiveness > 0 && result.effectiveness < 1) modifier *= 2;
    if (attacker.ability === "Solar Power" && battle.weather?.kind === "sun" && move.category === "Special") modifier *= 1.5;
    if (attacker.ability === "Ember Bloom" && ["Grass", "Fire"].includes(move.type)) modifier *= 1.2;
    if (attacker.ability === "Lantern Lure" && move.type === "Ghost") modifier *= 1.2;
    if (move.refrigerated) modifier *= 1.2;
    if (attacker.ability === "Flash Fire" && attacker.flashFire && move.type === "Fire") modifier *= 1.5;
    if (defender.ability === "Seismic Sense" && move.type === "Ground") modifier *= .75;
    if (defender.ability === "Eerie Armor" && ["Ghost", "Dark"].includes(move.type)) modifier *= .75;
    if (defender.ability === "Filter" && result.effectiveness > 1) modifier *= .75;
    if (defender.ability === "Strata Guard" && result.effectiveness > 1 && !defender.strataGuardUsed) {
      defender.strataGuardUsed = true;
      modifier *= .75;
      addLog(`${label(defender)} softened the impact with Strata Guard.`);
    }
    if (defender.ability === "Multiscale" && defender.hp === defender.maxHp) modifier *= .5;
    if (defender.ability === "Thick Fat" && ["Fire", "Ice"].includes(move.type)) modifier *= .5;
    if (defender.ability === "Water Bubble" && move.type === "Fire") modifier *= .5;
    if (battle.sides[other(side)].veil && attacker.ability !== "Infiltrator") modifier *= .5;
    if (battle.misty && move.type === "Dragon" && !defenderTypes.includes("Flying") && defender.ability !== "Levitate") modifier *= .5;
    if (move.name === "Facade" && attacker.status) modifier *= 2;
    if (move.name === "Venoshock" && ["poison", "toxic"].includes(defender.status)) modifier *= 2;
    if (move.name === "Hex" && defender.status) modifier *= 2;
    if (move.name === "Brine" && defender.hp <= defender.maxHp / 2) modifier *= 2;
    if (move.name === "Stomping Tantrum" && move.previousMoveFailed) modifier *= 2;
    if (battle.weather?.kind === "rain") {
      if (move.type === "Water") modifier *= 1.5;
      if (move.type === "Fire") modifier *= .5;
      if (move.name === "Drowned Haunt") modifier *= 1.3;
    }
    if (battle.weather?.kind === "sun") {
      if (move.type === "Fire") modifier *= 1.5;
      if (move.type === "Water") modifier *= .5;
    }
    let damage = move.name === "Night Shade" ? attacker.level : Math.max(1, Math.floor(result.damage * modifier));
    if (defender.ability === "Starveil" && !defender.starveilUsed) {
      defender.starveilUsed = true;
      damage = Math.max(1, Math.floor(damage * .75));
      addLog(`${label(defender)} softened the hit with Starveil.`);
    }
    if (defender.ability === "Sturdy" && defender.hp === defender.maxHp && damage >= defender.hp && defender.hp > 1) {
      damage = defender.hp - 1;
      addLog(`${label(defender)} endured the hit with Sturdy!`);
    }
    if (attacker.heldItem === "prismLens" && Math.random() < .2) {
      damage = Math.max(1, Math.floor(damage * 1.5));
      addLog(`${label(attacker)} struck with Prism Lens critical force!`);
    }
    return { ...result, damage };
  }

  function heal(mon, fraction, reason) {
    const amount = Math.min(mon.maxHp - mon.hp, Math.max(1, Math.floor(mon.maxHp * fraction)));
    mon.hp += amount;
    addLog(`${label(mon)} restored ${amount} HP${reason ? ` ${reason}` : ""}.`);
  }

  function statusMove(side, attacker, defender, move) {
    const own = battle.sides[side];
    const opposing = battle.sides[other(side)];
    const selfBoosts = {
      "Agility": { spe: 2 }, "Rock Polish": { spe: 2 }, "Harden": { def: 1 },
      "Withdraw": { def: 1 }, "Defense Curl": { def: 1 }, "Iron Defense": { def: 2 }, "Dragon Dance": { atk: 1, spe: 1 },
      "Calm Mind": { spa: 1, spd: 1 }, "Cosmic Power": { def: 1, spd: 1 }, "Swords Dance": { atk: 2 },
      "Coil": { atk: 1, def: 1, accuracy: 1 }, "Quiver Dance": { spa: 1, spd: 1, spe: 1 },
      "Hone Claws": { atk: 1, accuracy: 1 }, "Howl": { atk: 1 }, "Charge": { spd: 1 },
      "Guiding Gleam": { accuracy: 1 }
    };
    if (selfBoosts[move.name]) {
      Object.entries(selfBoosts[move.name]).forEach(([stat, amount]) => changeBoost(attacker, stat, amount));
    } else if (["Roost", "Recover", "Slack Off", "Synthesis", "Moonlight", "Morning Sun"].includes(move.name)) {
      const weatherHeal = ["Synthesis", "Moonlight", "Morning Sun"].includes(move.name) && battle.weather
        ? battle.weather.kind === "sun" ? 2 / 3 : .25 : .5;
      heal(attacker, weatherHeal, `with ${move.name}`);
      if (move.name === "Roost") attacker.roost = true;
    } else if (["Life Dew", "Heal Pulse", "Haven Veil", "Wishfoam", "Healing Wish", "Dawn Mend", "Promise Glow"].includes(move.name)) {
      const fraction = ["Life Dew", "Haven Veil", "Wishfoam", "Dawn Mend", "Promise Glow"].includes(move.name) ? .25 : move.name === "Heal Pulse" ? .5 : 1;
      heal(attacker, fraction, `with ${move.name}`);
      if (["Haven Veil", "Wishfoam", "Promise Glow"].includes(move.name)) attacker.confused = 0;
    } else if (move.name === "Aqua Ring") {
      attacker.aquaRing = true;
      addLog(`${label(attacker)} surrounded itself with an Aqua Ring.`);
    } else if (move.name === "Safeguard") {
      own.safeguard = 5;
      addLog(`${label(attacker)} protected its side with Safeguard.`);
    } else if (move.name === "Rest") {
      if (attacker.hp === attacker.maxHp) addLog("Rest failed.");
      else { attacker.hp = attacker.maxHp; attacker.status = "sleep"; attacker.sleepTurns = 2; addLog(`${label(attacker)} rested and fell asleep.`); }
    } else if (move.name === "Helping Hand") {
      addLog("Helping Hand requires an ally in battle.");
    } else if (move.name === "Mist") {
      own.mist = 5;
      addLog(`${label(attacker)} protected its side with Mist.`);
    } else if (move.name === "Tailwind") {
      own.tailwind = 4;
      addLog(`${label(attacker)} started Tailwind.`);
    } else if (move.name === "Aurora Veil") {
      if (battle.weather?.kind !== "snow") addLog("Aurora Veil requires snow.");
      else { own.veil = 5; addLog(`${label(attacker)} raised Aurora Veil.`); }
    } else if (move.name === "Misty Terrain") {
      battle.misty = 5;
      addLog("Misty Terrain covered the battlefield.");
    } else if (move.name === "Stealth Rock") {
      opposing.rocks = true;
      addLog("Stealth Rock was set on the opposing side.");
    } else if (move.name === "Toxic Spikes") {
      opposing.toxicSpikes = Math.min(2, opposing.toxicSpikes + 1);
      addLog("Toxic Spikes were scattered on the opposing side.");
    } else if (move.name === "Sticky Web") {
      opposing.stickyWeb = true;
      addLog("Sticky Web was spread on the opposing side.");
    } else if (move.name === "Perish Song") {
      [attacker, defender].forEach((mon) => {
        if (mon.ability === "Soundproof") addLog(`${label(mon)} blocked Perish Song with Soundproof.`);
        else { mon.perish = 3; addLog(`${label(mon)} heard the Perish Song.`); }
      });
    } else if (["Growl", "Play Nice", "Feather Dance", "Charm", "Sand Attack", "Tail Whip"].includes(move.name)) {
      changeBoost(defender, move.name === "Sand Attack" ? "accuracy" : move.name === "Tail Whip" ? "def" : "atk", ["Growl", "Play Nice", "Sand Attack", "Tail Whip"].includes(move.name) ? -1 : -2, attacker);
    } else if (move.name === "Strength Sap") {
      heal(attacker, defender.form.atk * stageMultiplier(defender.boosts.atk) / attacker.maxHp, "with Strength Sap");
      changeBoost(defender, "atk", -1, attacker);
    } else if (move.name === "String Shot") {
      changeBoost(defender, "spe", -2, attacker);
    } else if (move.name === "Soak") {
      defender.originalForm ||= defender.form;
      defender.form = { ...defender.form, types: ["Water"] };
      addLog(`${label(defender)} became Water-type.`);
    } else if (["Poison Gas", "Toxic", "Will-O-Wisp"].includes(move.name)) {
      setStatus(defender, move.name === "Will-O-Wisp" ? "burn" : move.name === "Toxic" ? "toxic" : "poison", attacker);
    } else if (["Confuse Ray", "Sweet Kiss"].includes(move.name)) {
      if (opposing.safeguard && attacker.ability !== "Infiltrator") addLog("Safeguard prevented confusion.");
      else { defender.confused = 3; addLog(`${label(defender)} became confused.`); }
    } else if (move.name === "Leech Seed") {
      if (defender.form.types.includes("Grass") || defender.leechSeed) addLog(`Leech Seed failed against ${label(defender)}.`);
      else { defender.leechSeed = side; addLog(`${label(defender)} was seeded.`); }
    } else return false;
    return true;
  }

  async function useMove(side, attacker, move) {
    if (attacker.disabled?.name === move.name) {
      addLog(`${label(attacker)} cannot use ${move.name} while it is disabled.`);
      return;
    }
    if (!canAct(attacker)) return;
    if (move.name === "Outrage" && !attacker.outrageTurns) attacker.outrageTurns = 2 + Math.floor(Math.random() * 2);
    const defender = actor(other(side));
    if (attacker.pp[move.name] !== undefined) attacker.pp[move.name]--;
    move = { ...move, previousMoveFailed: attacker.lastMoveFailed };
    attacker.lastMoveFailed = false;
    if (attacker.ability === "Refrigerate" && move.type === "Normal" && move.category !== "Status") {
      move.type = "Ice";
      move.refrigerated = true;
    }
    const selfStatus = ["Agility", "Rock Polish", "Harden", "Withdraw", "Iron Defense", "Dragon Dance",
      "Calm Mind", "Cosmic Power", "Swords Dance", "Roost", "Recover", "Slack Off", "Synthesis",
      "Moonlight", "Mist", "Tailwind", "Aurora Veil", "Misty Terrain", "Stealth Rock", "Toxic Spikes", "Perish Song",
      "Life Dew", "Heal Pulse", "Haven Veil", "Wishfoam", "Healing Wish", "Aqua Ring", "Safeguard", "Rest", "Helping Hand", "Defense Curl", "Coil", "Sticky Web",
      "Dawn Mend", "Promise Glow", "Morning Sun", "Quiver Dance", "Hone Claws", "Howl", "Charge", "Guiding Gleam"];
    const automatic = ["Hail", "Snowscape", "Rain Dance", "Sandstorm", "Sunny Day", "Wish"].includes(move.name) ||
      (move.category === "Status" && selfStatus.includes(move.name));
    const missed = !automatic && Math.random() >= hitChance(attacker, defender, side, move);
    const currentBattle = battle;
    $("battle-message").textContent = `${label(attacker)} used ${move.name}!`;
    await animateAttack(side, move, { missed });
    if (!state.active || battle !== currentBattle) return;
    if (["Hail", "Snowscape", "Rain Dance", "Sandstorm", "Sunny Day"].includes(move.name)) {
      setWeather(move.name === "Sunny Day" ? "sun" : ["Hail", "Snowscape"].includes(move.name) ? "snow" : move.name === "Sandstorm" ? "sand" : "rain");
      return;
    }
    if (move.name === "Wish") {
      if (battle.sides[side].wish) {
        addLog("A wish is already waiting for this side.");
      } else {
        battle.sides[side].wish = { turns: 2, heal: Math.max(1, Math.floor(attacker.maxHp / 2)), owner: attacker, cure: attacker.ability === "Wishgranter" };
        addLog(`${label(attacker)} made a wish.`);
      }
      return;
    }
    if (move.category === "Status" && selfStatus.includes(move.name)) {
      statusMove(side, attacker, defender, move);
      return;
    }
    if (missed) {
      if (move.name === "Outrage") attacker.outrageTurns = 0;
      addLog(`${label(attacker)}'s ${move.name} missed.`);
      attacker.lastMoveFailed = true;
      return;
    }
    if ((defender.ability === "Levitate" && move.type === "Ground") ||
        (defender.ability === "Soundproof" && soundMoves.has(move.name))) {
      addLog(`${label(defender)} blocked ${move.name} with ${defender.ability}.`);
      attacker.lastMoveFailed = true;
      return;
    }
    if (defender.ability === "Lightning Rod" && move.type === "Electric") {
      addLog(`${label(defender)} absorbed the Electric move with Lightning Rod.`);
      changeBoost(defender, "spa", 1);
      attacker.lastMoveFailed = true;
      return;
    }
    if (defender.ability === "Water Absorb" && move.type === "Water") {
      heal(defender, .25, "with Water Absorb");
      attacker.lastMoveFailed = true;
      return;
    }
    if (defender.ability === "Flash Fire" && move.type === "Fire") {
      defender.flashFire = true;
      addLog(`${label(defender)} absorbed the Fire move with Flash Fire.`);
      attacker.lastMoveFailed = true;
      return;
    }
    if (defender.ability === "Sap Sipper" && move.type === "Grass") {
      addLog(`${label(defender)} absorbed the Grass move with Sap Sipper.`);
      changeBoost(defender, "atk", 1);
      attacker.lastMoveFailed = true;
      return;
    }
    if (move.category === "Status") {
      if (!statusMove(side, attacker, defender, move)) {
        addLog(`${move.name} has no implemented effect.`);
        attacker.lastMoveFailed = true;
      }
      return;
    }
    const { damage, effectiveness } = damageFor(attacker, defender, side, move);
    const dealt = Math.min(defender.hp, damage);
    defender.hp -= dealt;
    if (dealt > 0) {
      $(`${other(side)}-card`).classList.add("hit");
      window.setTimeout(() => $(`${other(side)}-card`).classList.remove("hit"), 250);
    }
    addLog(`${label(attacker)} used ${move.name} for ${dealt} damage${effectiveness === 0 ? " — no effect!" : effectiveness > 1 ? " — super effective!" : effectiveness < 1 ? " — not very effective." : "."}`);
    if (!dealt) { if (move.name === "Outrage") attacker.outrageTurns = 0; attacker.lastMoveFailed = true; return; }
    if (move.name === "Heartstring Spark") {
      battle.sides[side].heartstring = true;
      addLog(`${label(attacker)} protected its side with Heartstring Spark.`);
    }
    if (move.name === "Snowstar Promise" && battle.weather?.kind !== "snow") setWeather("snow");
    if (move.name === "Astral Requiem") {
      Object.assign(battle.sides[side], { spikes: 0, toxicSpikes: 0, rocks: false, stickyWeb: false });
      addLog(`${label(attacker)} cleared its side's entry hazards with Astral Requiem.`);
    }
    if (defender.ability === "False Front" && contactMoves.has(move.name) &&
        defender.hp > 0 && !falseFrontUsed.get(defender)) {
      falseFrontUsed.set(defender, true);
      changeBoost(attacker, "def", -1, defender);
      addLog(`${label(defender)}'s False Front reduced ${label(attacker)}'s Defense.`);
    }

    if (["Starfall Wish", "Lilywake", "Bloomfire"].includes(move.name)) {
      const healed = Math.min(attacker.maxHp - attacker.hp, Math.floor(dealt / 4));
      attacker.hp += healed;
      if (healed) addLog(`${label(attacker)} restored ${healed} HP.`);
    }
    if (["Absorb", "Mega Drain", "Draining Kiss", "Giga Drain", "Drain Punch", "Horn Leech", "Leech Life"].includes(move.name)) {
      const fraction = move.name === "Draining Kiss" ? .75 : .5;
      const amount = Math.min(attacker.maxHp - attacker.hp, Math.max(1, Math.floor(dealt * fraction)));
      attacker.hp += amount;
      if (amount) addLog(`${label(attacker)} drained ${amount} HP.`);
    }
    if (move.name === "Tectonic Shift") {
      battle.sides[other(side)].rocks = true;
      addLog("Stealth Rock was set on the opposing side.");
    }
    if (defender.hp > 0) {
      if (["Drowned Haunt", "Fire Spin", "Whirlpool", "Infestation", "Sand Tomb", "Wrap"].includes(move.name)) {
        defender.trap = { turns: 4 + Math.floor(Math.random() * 2), source: attacker, name: move.name };
        addLog(`${label(defender)} was trapped by ${move.name}.`);
      }
      const secondary = defender.ability !== "Shield Dust";
      if (secondary && move.name === "Mystical Fire") changeBoost(defender, "spa", -1, attacker);
      if (secondary && (move.name === "Nuzzle" || (move.name === "Spark" && Math.random() < .3))) setStatus(defender, "paralysis", attacker);
      if (secondary && move.name === "Radiant Ray" && Math.random() < .2) changeBoost(defender, "spa", -1, attacker);
      if (secondary && move.name === "Suncrest Roar" && Math.random() < .2) changeBoost(defender, "spd", -1, attacker);
      if (secondary && move.name === "Aurora Cascade" && Math.random() < .3) changeBoost(defender, "spa", -1, attacker);
      if (secondary && move.name === "Cathedral Break" && Math.random() < .2) changeBoost(defender, "def", -1, attacker);
      if (secondary && move.name === "Sunlace" && Math.random() < .3) changeBoost(defender, "spe", -1, attacker);
      if (secondary && move.name === "Caustic Gleam" && Math.random() < .2) setStatus(defender, "poison", attacker);
      if (secondary && move.name === "Vigil Flame" && Math.random() < .2) setStatus(defender, "burn", attacker);
      if (secondary && move.name === "Acid Spray") changeBoost(defender, "spd", -2, attacker);
      if (secondary && move.name === "Sovereign Current" && Math.random() < .2) changeBoost(defender, "def", -1, attacker);
      if (secondary && move.name === "Undertow Thread" && Math.random() < .3) changeBoost(defender, "spe", -1, attacker);
      if (secondary && move.name === "Skitter Smack") changeBoost(defender, "spa", -1, attacker);
      if (secondary && move.name === "Lunge") changeBoost(defender, "atk", -1, attacker);
      if (secondary && move.name === "Razor Shell" && Math.random() < .5) changeBoost(defender, "def", -1, attacker);
      if (secondary && move.name === "Glacier Press" && Math.random() < .3) changeBoost(defender, "spe", -1, attacker);
      if (secondary && move.name === "Mourning Current" && Math.random() < .3) changeBoost(defender, "spa", -1, attacker);
      if (secondary && move.name === "Aurora Requiem" && Math.random() < .2) changeBoost(defender, "spe", -1, attacker);
      if (secondary && move.name === "Timberfrost Charge" && Math.random() < .2) setStatus(defender, "freeze", attacker);
      if (secondary && move.name === "Brimstone Belch") {
        const roll = Math.random();
        if (roll < .2) setStatus(defender, "toxic", attacker);
        else if (roll < .4) setStatus(defender, "burn", attacker);
      }
      if (secondary && ["Mud-Slap", "Mud Bomb", "Mirror Shot"].includes(move.name) && (move.name === "Mud-Slap" || Math.random() < .3)) changeBoost(defender, "accuracy", -1, attacker);
      if (secondary && ["Bulldoze", "Rock Tomb", "Icy Wind"].includes(move.name)) changeBoost(defender, "spe", -1, attacker);
      if (secondary && ["Rock Smash", "Liquidation"].includes(move.name) && Math.random() < (move.name === "Rock Smash" ? .5 : .2)) changeBoost(defender, "def", -1, attacker);
      if (secondary && move.name === "Faultbreaker" && Math.random() < .3) changeBoost(defender, "def", -1, attacker);
      if (secondary && move.name === "Orbital Alignment" && Math.random() < .3) changeBoost(defender, "spd", -1, attacker);
      if (secondary && move.name === "Eclipse Passage" && Math.random() < .2) changeBoost(defender, "spd", -1, attacker);
      if (secondary && move.name === "Masquerade Mind" && Math.random() < .3) changeBoost(defender, "spa", -1, attacker);
      if (secondary && move.name === "Delirium Venom" && Math.random() < .3) defender.confused = 3;
      if (secondary && ["Struggle Bug", "Moonblast"].includes(move.name) && (move.name === "Struggle Bug" || Math.random() < .3)) changeBoost(defender, "spa", -1, attacker);
      if (secondary && ["Acid", "Shadow Ball", "Earth Power", "Energy Ball"].includes(move.name) && Math.random() < .1) changeBoost(defender, "spd", -1, attacker);
      if (secondary && ["Poison Sting", "Sludge", "Sludge Bomb", "Smog"].includes(move.name) && Math.random() < (move.name === "Smog" ? .4 : .3)) setStatus(defender, "poison", attacker);
      if (secondary && ["Ember", "Flamethrower", "Fire Blast", "Lava Plume", "Scald", "Flame Wheel"].includes(move.name) && Math.random() < (["Lava Plume", "Scald"].includes(move.name) ? .3 : .1)) setStatus(defender, "burn", attacker);
      if (secondary && ["Powder Snow", "Ice Beam", "Blizzard", "Ice Fang", "Freeze-Dry"].includes(move.name) && Math.random() < .1) setStatus(defender, "freeze", attacker);
      if (secondary && ["Dragon Breath", "Thunder Shock", "Discharge", "Thunderbolt"].includes(move.name) && Math.random() < (["Dragon Breath", "Discharge"].includes(move.name) ? .3 : .1)) setStatus(defender, "paralysis", attacker);
      if (secondary && (!battle.sides[other(side)].safeguard || attacker.ability === "Infiltrator") && ["Water Pulse", "Hurricane"].includes(move.name) && Math.random() < (move.name === "Water Pulse" ? .2 : .3)) {
        defender.confused = 3;
        addLog(`${label(defender)} became confused.`);
      }
      if (move.name === "Clear Smog") { defender.boosts = freshBoosts(); addLog(`${label(defender)}'s stat changes were cleared.`); }
      if (secondary && !defender.acted && ((attacker.ability === "Stench" && Math.random() < .1) ||
          (["Air Slash", "Rock Slide", "Icicle Crash"].includes(move.name) && Math.random() < .3) ||
          (move.name === "Astonish" && Math.random() < .3) ||
          (["Twister", "Dragon Rush"].includes(move.name) && Math.random() < .2))) defender.flinched = true;
    }
    if (move.name === "Flame Charge") changeBoost(attacker, "spe", 1);
    if (move.name === "Zenith Rampart" && Math.random() < .5) changeBoost(attacker, "def", 1);
    if (move.name === "Charge Beam" && Math.random() < .7) changeBoost(attacker, "spa", 1);
    if (move.name === "Metal Claw" && Math.random() < .1) changeBoost(attacker, "atk", 1);
    if (["Draco Meteor", "Leaf Storm", "Overheat"].includes(move.name)) changeBoost(attacker, "spa", -2);
    if (move.name === "Close Combat") { changeBoost(attacker, "def", -1); changeBoost(attacker, "spd", -1); }
    if (defender.ability === "Cursed Body" && defender.hp > 0 && Math.random() < .3) {
      attacker.disabled = { name: move.name, turns: 5 };
      if (move.name === "Outrage") attacker.outrageTurns = 0;
      addLog(`${label(defender)}'s Cursed Body disabled ${move.name}.`);
    }
    if (contactMoves.has(move.name) && attacker.hp > 0) {
      if (defender.ability === "Flame Body" && Math.random() < .3) setStatus(attacker, "burn");
      if (defender.ability === "Brimstone Fumes" && Math.random() < .3) setStatus(attacker, Math.random() < .5 ? "poison" : "burn");
      if (defender.ability === "Static" && Math.random() < .3) setStatus(attacker, "paralysis");
      if (defender.ability === "Cute Charm" && Math.random() < .3) { attacker.infatuated = true; addLog(`${label(attacker)} became infatuated.`); }
      if (defender.ability === "Effect Spore" && !attacker.form.types.includes("Grass") && Math.random() < .3) {
        const statuses = ["poison", "paralysis", "sleep"];
        setStatus(attacker, statuses[Math.floor(Math.random() * statuses.length)]);
      }
    }
    if (["Brave Bird", "Double-Edge", "Wood Hammer", "Wave Crash", "Head Smash"].includes(move.name) && attacker.ability !== "Magic Guard") {
      const recoil = Math.min(attacker.hp, Math.max(1, Math.floor(dealt / (move.name === "Head Smash" ? 2 : 3))));
      attacker.hp -= recoil;
      addLog(`${label(attacker)} took ${recoil} recoil damage.`);
    }
    if (attacker.ability === "River Sovereign" && !attacker.riverSovereignUsed && move.type === "Water") {
      attacker.riverSovereignUsed = true;
      changeBoost(attacker, "spe", 1);
      addLog(`${label(attacker)} gained momentum with River Sovereign.`);
    }
    if (attacker.hp > 0 && attacker.ability === "Heart Circuit" && move.type === "Electric" && attacker.heartCircuitTurn !== battle.turn) {
      attacker.heartCircuitTurn = battle.turn;
      heal(attacker, 1 / 16, "with Heart Circuit");
    }
    if (attacker.hp > 0 && attacker.ability === "Rekindling Grace" && !attacker.rekindlingGraceUsed && move.type === "Fire" && attacker.status) {
      attacker.rekindlingGraceUsed = true;
      attacker.status = null;
      attacker.toxicTurns = 0;
      attacker.sleepTurns = 0;
      addLog(`${label(attacker)} was cured by Rekindling Grace.`);
    }
    if (move.name === "Outrage" && attacker.outrageTurns && --attacker.outrageTurns === 0) {
      attacker.confused = 2 + Math.floor(Math.random() * 4);
      addLog(`${label(attacker)} became confused after Outrage.`);
    }
    if (move.name === "Dragon Tail" && side === "enemy" && defender.hp > 0 && legalSwitches().length) {
      const choices = legalSwitches();
      switchPlayer(choices[Math.floor(Math.random() * choices.length)].index);
    }
    syncHealth();
    if (["Special Delivery", "U-turn", "Trailflash", "Volt Switch"].includes(move.name) && side === "player" && defender.hp > 0 && attacker.hp > 0 && !attacker.trap && legalSwitches().length) {
      const activeBattle = battle;
      const index = await chooseSwitch(move.name);
      if (battle !== activeBattle || !state.active || index === null) return;
      switchPlayer(index, move.name === "Special Delivery");
    }
  }

  function resolveFaints() {
    if (!state.active || !battle) return false;
    syncHealth();
    while (battle.enemy.hp <= 0) {
      if (battle.enemyIndex + 1 >= battle.enemyTeam.length) {
        finishMatch(true);
        return false;
      }
      const previous = battle.enemy;
      addLog(`${label(previous)} fainted.`);
      if (player().trap?.source === previous) player().trap = null;
      player().infatuated = false;
      battle.enemy = battle.enemyTeam[++battle.enemyIndex];
      state.enemy = battle.enemy.creature;
      state.enemyLevel = battle.enemy.level;
      state.enemyMoves = battle.enemy.moves;
      setCreature("enemy", state.enemy, battle.enemy.hp, state.enemyLevel, battle.enemy.maxHp);
      if (state.currentEvent?.opponentName) {
        $("enemy-name").textContent = state.currentEvent.opponentName;
        $("enemy-level").textContent = `Level ${state.enemyLevel} · ${label(battle.enemy)}`;
      }
      $("battle-message").textContent = `${state.currentEvent.opponentName} sent out ${label(battle.enemy)}!`;
      addLog($("battle-message").textContent);
      enter("enemy", battle.enemy);
      syncHealth();
    }
    while (player().hp <= 0) {
      const next = legalSwitches()[0];
      if (!next) {
        finishMatch(false);
        return false;
      }
      addLog(`${label(player())} fainted.`);
      switchPlayer(next.index);
    }
    return true;
  }

  function endRound() {
    ["player", "enemy"].forEach((side) => {
      const mon = actor(side);
      if (mon.hp <= 0) return;
      if (["burn", "poison", "toxic"].includes(mon.status)) {
        if (mon.ability === "Poison Heal" && ["poison", "toxic"].includes(mon.status)) {
          heal(mon, 1 / 8, "with Poison Heal");
        } else if (mon.ability !== "Magic Guard") {
          const fraction = mon.status === "burn" ? 1 / 16 : mon.status === "poison" ? 1 / 8 : ++mon.toxicTurns / 16;
          const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp * fraction)));
          mon.hp -= damage;
          addLog(`${label(mon)} took ${damage} ${mon.status} damage.`);
        }
      }
      if (mon.hp > 0 && mon.trap) {
        if (mon.trap.source.hp <= 0) mon.trap = null;
        else {
          if (mon.heldItem === "shellCharm") {
            addLog(`${label(mon)} resisted the binding with Shell Charm.`);
            mon.heldItem = null;
            if (mon.creature) {
              const saved = creatureProgress(mon.creature);
              if (saved) saved.heldItem = null;
            }
          } else if (mon.ability !== "Magic Guard") {
            const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
            mon.hp -= damage;
            addLog(`${label(mon)} took ${damage} damage from ${mon.trap.name}.`);
          }
          mon.trap.turns--;
          if (!mon.trap.turns) mon.trap = null;
        }
      }
      if (mon.hp > 0 && mon.leechSeed && mon.ability !== "Magic Guard") {
        const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
        mon.hp -= damage;
        const recipient = actor(mon.leechSeed);
        const recovered = Math.min(recipient.maxHp - recipient.hp, damage);
        if (recipient.hp > 0) recipient.hp += recovered;
        addLog(`Leech Seed drained ${damage} HP from ${label(mon)}.`);
      }
      if (mon.hp > 0 && battle.weather?.kind === "sand" && !["Magic Guard", "Sand Rush", "Sand Veil"].includes(mon.ability) && !mon.form.types.some((type) => ["Rock", "Ground", "Steel"].includes(type))) {
        const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 16)));
        mon.hp -= damage;
        addLog(`${label(mon)} took ${damage} sandstorm damage.`);
      }
      if (mon.hp > 0 && battle.weather?.kind === "snow" && ["Evergreen", "Ice Body", "Wishlight"].includes(mon.ability)) {
        const amount = Math.min(mon.maxHp - mon.hp, Math.max(1, Math.floor(mon.maxHp / (mon.ability === "Evergreen" ? 8 : 16))));
        mon.hp += amount;
        if (amount) addLog(`${label(mon)} restored ${amount} HP with ${mon.ability}.`);
      }
      if (mon.hp > 0 && mon.aquaRing) heal(mon, 1 / 16, "with Aqua Ring");
      if (mon.hp > 0 && battle.weather?.kind === "rain" && mon.ability === "Rain Dish") heal(mon, 1 / 16, "with Rain Dish");
      if (mon.hp > 0 && mon.status && battle.weather?.kind === "rain" && mon.ability === "Hydration") {
        mon.status = null;
        addLog(`${label(mon)} was cured by Hydration.`);
      }
      if (mon.hp > 0 && mon.status && mon.ability === "Shed Skin" && Math.random() < 1 / 3) {
        mon.status = null;
        addLog(`${label(mon)} shed its status condition.`);
      }
      if (mon.hp > 0 && mon.ability === "Solar Power" && battle.weather?.kind === "sun") {
        const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
        mon.hp -= damage;
        addLog(`${label(mon)} took ${damage} damage from Solar Power.`);
      }
      if (mon.hp > 0 && mon.perish && --mon.perish === 0) {
        mon.hp = 0;
        addLog(`${label(mon)} fainted from Perish Song.`);
      }
      if (mon.disabled && --mon.disabled.turns <= 0) mon.disabled = null;
      mon.flinched = false;
      mon.acted = false;
      mon.roost = false;
    });
    ["player", "enemy"].forEach((side) => {
      const field = battle.sides[side];
      if (field.wish && --field.wish.turns <= 0) {
        const mon = actor(side);
        if (mon.hp > 0) {
          const amount = Math.min(mon.maxHp - mon.hp, field.wish.heal);
          mon.hp += amount;
          if (field.wish.cure && mon !== field.wish.owner && mon.status) {
            mon.status = null;
            addLog(`${label(mon)}'s status was cured by Wishgranter.`);
          }
          addLog(`${label(mon)} received ${amount} HP from Wish.`);
        }
        field.wish = null;
      }
      if (field.tailwind) field.tailwind--;
      if (field.fog) field.fog--;
      if (field.mist) field.mist--;
      if (field.veil) field.veil--;
      if (field.safeguard) field.safeguard--;
      field.heartstring = false;
    });
    if (battle.weather && --battle.weather.turns <= 0) {
      addLog(`The ${battle.weather.kind} ended.`);
      battle.weather = null;
    }
    if (battle.misty) battle.misty--;
    syncHealth();
  }

  async function takeTurn(action) {
    if (!state.active || state.waiting || !battle) return;
    if (action.kind === "switch" && player().outrageTurns) return;
    const currentBattle = battle;
    const playerAtStart = player();
    const enemy = battle.enemy;
    const enemyMoves = availableMoves(enemy);
    const enemyMove = enemyMoves.length ? enemyMoves[Math.floor(Math.random() * enemyMoves.length)]
      : { name: "Struggle", type: "Normal", category: "Physical", power: 12, displayPower: 50 };
    state.waiting = true;
    playerAtStart.acted = false;
    enemy.acted = false;
    renderMoves();
    const priority = (move) => ["Quick Attack", "Ice Shard", "Aqua Jet", "Shadow Sneak"].includes(move.name) ? 1 : move.name === "Dragon Tail" ? -6 : 0;
    const playerPriority = action.kind === "move" ? priority(action.move) : 2;
    const enemyPriority = priority(enemyMove);
    const playerFirst = playerPriority !== enemyPriority ? playerPriority > enemyPriority : speed(playerAtStart, "player") >= speed(enemy, "enemy");
    const turns = playerFirst ? ["player", "enemy"] : ["enemy", "player"];
    for (const side of turns) {
      if (!state.active || battle !== currentBattle) return;
      if (side === "player") {
        if (player() !== playerAtStart || playerAtStart.hp <= 0) continue;
        playerAtStart.acted = true;
        if (action.kind === "switch") switchPlayer(action.index);
        else if (action.kind === "catalog") {
          const statNames = { atk: "Attack", def: "Defense", spe: "Speed", spa: "Special Attack", spd: "Special Defense", accuracy: "accuracy" };
          const previous = progress.items[action.item] ?? 0;
          if (!previous) continue;
          progress.items[action.item] = previous - 1;
          changeBoost(player(), action.stat, 1);
          if (!saveProgress()) {
            progress.items[action.item] = previous;
            state.waiting = false;
            $("battle-message").textContent = "Could not save the battle item. Restore browser storage and try again.";
            renderMoves();
            return;
          }
          addLog(`${label(player())}'s ${statNames[action.stat] || "stats"} rose!`);
        }
        else if (action.kind === "tonic") {
          const amount = Math.min(30, player().maxHp - player().hp);
          player().hp += amount;
          progress.tonics--;
          saveProgress();
          addLog(`A Healing Sprout restored ${amount} HP to ${label(player())}.`);
        } else if (action.kind === "orb") {
          progress.orbs--;
          const chance = .25 + .65 * (1 - enemy.hp / enemy.maxHp);
          if (Math.random() < chance) {
            state.caught = true;
            addLog(`You caught ${label(enemy)} with an Asteria Orb!`);
            finishMatch(true);
            return;
          }
          if (!saveProgress()) {
            progress.orbs++;
            state.waiting = false;
            $("battle-message").textContent = "Could not save your Asteria Orb. Restore browser storage and try again.";
            renderMoves();
            return;
          }
          $("battle-message").textContent = `${label(enemy)} broke free!`;
          addLog(`${label(enemy)} broke free from the Asteria Orb!`);
        } else await useMove("player", playerAtStart, action.move);
      } else {
        if (enemy.hp <= 0) continue;
        enemy.acted = true;
        await useMove("enemy", enemy, enemyMove);
      }
      if (battle !== currentBattle || !resolveFaints()) return;
      syncHealth();
      await new Promise((resolve) => window.setTimeout(resolve, 350));
    }
    if (!state.active || battle !== currentBattle) return;
    endRound();
    if (!resolveFaints()) return;
    battle.turn++;
    state.waiting = false;
    $("match-label").textContent = activeMatchLabel(battle.turn);
    renderMoves();
  }

  playerMove = function (index) {
    if (!battle || !state.active || state.waiting) return;
    const mon = player();
    const noMoves = availableMoves(mon).length === 0;
    const move = noMoves && index === 0 ? { name: "Struggle", type: "Normal", category: "Physical", power: 12, displayPower: 50 } : mon.moves[index];
    if (!move || (!noMoves && !availableMoves(mon).includes(move))) return;
    takeTurn({ kind: "move", move });
  };

  startMatch = function () {
    const wasActive = state.active;
    originalStart();
    if (wasActive || !state.active) return;
    const enemyTeam = state.currentEvent?.enemyTeam
      ? state.currentEvent.enemyTeam.map((id) => {
        const creature = creatures.find((entry) => entry.id === id);
        if (!creature) throw new Error(`Unknown gym team creature: ${id}`);
        return makeCombatant(creature, state.enemyLevel, true);
      })
      : [makeCombatant(state.enemy, state.enemyLevel, true)];
    battle = {
      party: state.team.map((creature) => makeCombatant(creature, currentLevel(creature))),
      enemyTeam, enemyIndex: 0, enemy: enemyTeam[0],
      sides: {
        player: { rocks: false, toxicSpikes: 0, tailwind: 0, fog: 0, mist: 0, veil: 0, wish: null },
        enemy: { rocks: false, toxicSpikes: 0, tailwind: 0, fog: 0, mist: 0, veil: 0, wish: null }
      },
      weather: null, misty: 0, turn: 1, switchChoice: null
    };
    if (gameMode === "adventure" && state.currentEvent?.terrain?.weather) {
      setWeather(state.currentEvent.terrain.weather);
    }
    enter("player", player());
    enter("enemy", battle.enemy);
    syncHealth();
    renderMoves();
  };

  finishMatch = function (won) {
    if (!state.active) return;
    let pickedUp = 0;
    if (won && gameMode === "adventure" && battle) {
      battle.party.forEach((mon) => {
        const pickupChance = mon.ability === "Pickup" ? (mon.heldItem === "luckyClover" ? .25 : .1) :
          mon.heldItem === "luckyClover" ? .1 : 0;
        if (pickupChance && Math.random() < pickupChance) pickedUp++;
        if (mon.heldItem === "trailCharm") {
          const bonus = Math.floor((50 + state.enemyLevel * 10) * .5);
          progress.coins = Math.min(Number.MAX_SAFE_INTEGER, progress.coins + bonus);
          mon.heldItem = null;
          const saved = creatureProgress(mon.creature);
          if (saved) saved.heldItem = null;
        }
      });
      progress.tonics += pickedUp;
    }
    originalFinish(won);
    if (pickedUp) {
      addLog(`Pickup found ${pickedUp} Healing Sprout${pickedUp === 1 ? "" : "s"}!`);
      $("battle-message").textContent += ` Pickup found ${pickedUp} Healing Sprout${pickedUp === 1 ? "" : "s"}!`;
    }
    battle = null;
    renderBattleControls();
  };

  resetBattle = function () {
    if (battle?.switchChoice) battle.switchChoice(null);
    battle = null;
    originalReset();
    renderBattleControls();
  };

  $("use-tonic").addEventListener("click", () => {
    if (battle && state.active && !state.waiting && gameMode === "adventure" && progress.tonics > 0 && player().hp < player().maxHp) {
      takeTurn({ kind: "tonic" });
    }
  });
  $("use-orb").addEventListener("click", () => {
    if (battle && state.active && !state.waiting && !battle.switchChoice && gameMode === "adventure" &&
        state.currentEvent?.type === "wild" && progress.orbs > 0 &&
        !progress.campaign.unlockedCreatureIds.includes(state.enemy.id)) {
      takeTurn({ kind: "orb" });
    }
  });
}
