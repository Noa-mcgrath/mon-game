const typeChart = {
  Normal: { Rock: .5, Steel: .5, Ghost: 0 },
  Fire: { Fire: .5, Water: .5, Grass: 2, Ice: 2, Bug: 2, Rock: .5, Dragon: .5, Steel: 2 },
  Water: { Fire: 2, Water: .5, Grass: .5, Ground: 2, Rock: 2, Dragon: .5 },
  Electric: { Water: 2, Electric: .5, Grass: .5, Ground: 0, Flying: 2, Dragon: .5 },
  Grass: { Fire: .5, Water: 2, Grass: .5, Poison: .5, Ground: 2, Flying: .5, Bug: .5, Rock: 2, Dragon: .5, Steel: .5 },
  Ice: { Fire: .5, Water: .5, Grass: 2, Ice: .5, Ground: 2, Flying: 2, Dragon: 2, Steel: .5, Light: 2 },
  Fighting: { Normal: 2, Ice: 2, Poison: .5, Flying: .5, Psychic: .5, Bug: .5, Rock: 2, Ghost: 0, Dark: 2, Steel: 2, Fairy: .5 },
  Poison: { Grass: 2, Poison: .5, Ground: .5, Rock: .5, Ghost: .5, Steel: 0, Fairy: 2 },
  Ground: { Fire: 2, Electric: 2, Grass: .5, Poison: 2, Flying: 0, Bug: .5, Rock: 2, Steel: 2 },
  Flying: { Electric: .5, Grass: 2, Fighting: 2, Bug: 2, Rock: .5, Steel: .5 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: .5, Steel: .5, Dark: 0 },
  Bug: { Fire: .5, Grass: 2, Fighting: .5, Poison: .5, Flying: .5, Psychic: 2, Ghost: .5, Dark: 2, Steel: .5, Fairy: .5 },
  Rock: { Fire: 2, Ice: 2, Fighting: .5, Ground: .5, Flying: 2, Bug: 2, Steel: .5 },
  Ghost: { Normal: 0, Psychic: 2, Ghost: 2, Dark: .5 },
  Dragon: { Dragon: 2, Steel: .5, Fairy: 0 },
  Dark: { Fighting: .5, Psychic: 2, Ghost: 2, Dark: .5, Fairy: .5 },
  Steel: { Fire: .5, Water: .5, Electric: .5, Ice: 2, Rock: 2, Steel: .5, Fairy: 2, Light: 2 },
  Fairy: { Fire: .5, Fighting: 2, Poison: .5, Dragon: 2, Dark: 2, Steel: .5 },
  Light: { Ice: .5, Fighting: 2, Ghost: 2, Dark: 2, Steel: .5 }
};

const soundMoves = new Set(["Aurora Requiem", "Hyper Voice", "Bug Buzz", "Disarming Voice", "Perish Song", "Growl", "Suncrest Roar"]);
const contactMoves = new Set([
  "Tackle", "Scratch", "Peck", "Quick Attack", "Wing Attack", "Aerial Ace", "Brave Bird", "Special Delivery",
  "Dig", "Flame Wheel", "Ice Fang", "Wood Hammer", "Timberfrost Charge", "Astonish", "Vine Whip", "Flame Charge",
  "Metal Claw", "Bug Bite", "Shadow Sneak", "Pound", "Aqua Jet", "Rock Smash", "Brick Break", "Aqua Tail",
  "Drain Punch", "Liquidation", "Wave Crash", "Close Combat", "Drill Peck", "Dune Talon", "Shadow Claw",
  "Midnight Dive", "Phantom Force", "Pursuit Dive", "Double-Edge", "U-turn", "Facade", "Stomping Tantrum",
  "Head Smash", "Body Press", "Horn Leech", "Glacier Press", "Wrap", "Dragon Tail", "Dragon Rush", "Outrage",
  "Skitter Smack", "Razor Shell", "Lunge", "Leech Life", "Prism Lance", "Eclipse Feint", "Cathedral Break", "Nuzzle", "Spark"
]);
const moveAccuracy = {
  Toxic: .9, "Poison Gas": .9, "Will-O-Wisp": .85, "Leech Seed": .9, "Fire Spin": .85, Whirlpool: .85,
  "Mud Bomb": .85, Smog: .7, "Stone Edge": .8, "Head Smash": .8, Hurricane: .7, Blizzard: .7,
  "Hydro Pump": .8, "Fire Blast": .85, "Draco Meteor": .9, "Icicle Crash": .9, "Rock Slide": .9, "Sweet Kiss": .75,
  Wrap: .9, "Dragon Tail": .9, "Dragon Rush": .75, "String Shot": .95, "Skitter Smack": .9, "Razor Shell": .95
};

function freshBoosts() {
  return { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, accuracy: 0 };
}

function typeEffectiveness(type, defendingTypes, moveName = null) {
  if (moveName === "Autumn Blaze" && defendingTypes.includes("Ice") && defendingTypes.includes("Dragon")) return 2;
  return defendingTypes.reduce((result, defendingType) => {
    let multiplier = moveName === "Freeze-Dry" && defendingType === "Water" ? 2 : typeChart[type]?.[defendingType] ?? 1;
    if (moveName === "Rime Decree" && ["Poison", "Fairy"].includes(defendingType)) multiplier *= 2;
    return result * multiplier;
  }, 1);
}

function createDuel(players, teams) {
  const duel = {
    players, phase: "active",
    teams: teams.map((team) => team.map((mon) => ({
      ...mon, hp: mon.maxHp, maxHp: mon.maxHp, originalTypes: [...mon.types],
      boosts: freshBoosts(), status: null, toxicTurns: 0, sleepTurns: 0, confused: 0,
      flinched: false, disabled: null, trap: null, leechSeed: null, perish: 0, roost: false,
      flashFire: false, lastMoveFailed: false, acted: false
    }))),
    active: [0, 0], turn: 1, submissions: new Map(), winner: null,
    sides: [
      { rocks: false, toxicSpikes: 0, tailwind: 0, fog: 0, mist: 0, veil: 0, wish: null },
      { rocks: false, toxicSpikes: 0, tailwind: 0, fog: 0, mist: 0, veil: 0, wish: null }
    ],
    weather: null, weatherTurns: 0, misty: 0, log: [], lastMoves: []
  };
  duel.teams.forEach((team, side) => {
    const active = team[0];
    if (active.ability === "Snow Warning") { duel.weather = "snow"; duel.weatherTurns = 5; duel.log.push("Snow began."); }
    if (active.ability === "Sand Stream") { duel.weather = "sand"; duel.weatherTurns = 5; duel.log.push("A sandstorm began."); }
    if (active.ability === "Tailwind Sense") {
      duel.sides[side].tailwind = 2;
      duel.log.push(`${active.name}'s Tailwind Sense started Tailwind.`);
    }
    if (active.ability === "Phantom Fog") {
      duel.sides[1 - side].fog = 5;
      duel.log.push(`${active.name}'s Phantom Fog reduced opposing accuracy.`);
    }
  });
  return duel;
}

function resolveRound(duel, random = Math.random) {
  const log = [];
  const lastMoves = [];
  const say = (text) => log.push(text);
  const monAt = (side) => duel.teams[side][duel.active[side]];
  const sideOf = (mon) => duel.teams[0].includes(mon) ? 0 : 1;
  const stage = (value, accuracy = false) => {
    const base = accuracy ? 3 : 2;
    return value >= 0 ? (base + value) / base : base / (base - value);
  };
  const boost = (mon, key, amount, source = mon, reflected = false) => {
    const side = sideOf(mon);
    if (amount < 0 && source !== mon && duel.sides[side].heartstring) {
      say(`${mon.name} was protected from the stat drop by Heartstring Spark.`);
      return;
    }
    if (amount < 0 && source !== mon && mon.ability === "Mirror Armor" && !reflected) {
      say(`${mon.name} reflected the stat drop with Mirror Armor.`);
      boost(source, key, amount, mon, true);
      return;
    }
    if (amount < 0 && source !== mon && (["White Smoke", "Clear Body"].includes(mon.ability) || (duel.sides[side].mist && source.ability !== "Infiltrator") ||
        (key === "def" && mon.ability === "Big Pecks") || (key === "accuracy" && mon.ability === "Keen Eye"))) {
      say(`${mon.name}'s ${duel.sides[side].mist ? "Mist" : mon.ability} prevented the stat drop.`);
      return;
    }
    const before = mon.boosts[key];
    mon.boosts[key] = Math.max(-6, Math.min(6, before + amount));
    if (before !== mon.boosts[key]) say(`${mon.name}'s ${key.toUpperCase()} ${amount > 0 ? "rose" : "fell"}.`);
  };
  const heal = (mon, fraction, reason) => {
    const amount = Math.min(mon.maxHp - mon.hp, Math.max(1, Math.floor(mon.maxHp * fraction)));
    if (amount) {
      mon.hp += amount;
      say(`${mon.name} restored ${amount} HP${reason ? ` ${reason}` : ""}.`);
    }
  };
  const setStatus = (mon, status, source = null) => {
    if (mon.hp <= 0 || mon.status) return false;
    if (source && source.ability !== "Infiltrator" && duel.sides[sideOf(mon)].safeguard) return false;
    if (duel.misty && !mon.types.includes("Flying") && mon.ability !== "Levitate") return false;
    if ((status === "burn" && (mon.types.includes("Fire") || ["Water Veil", "Water Bubble"].includes(mon.ability))) ||
        (status === "freeze" && mon.types.includes("Ice")) ||
        (status === "paralysis" && mon.types.includes("Electric")) ||
        (["poison", "toxic"].includes(status) && source?.ability !== "Corrosion" &&
          (mon.types.includes("Steel") || (mon.types.includes("Poison") && mon.ability !== "Poison Heal")))) return false;
    mon.status = status;
    mon.toxicTurns = 0;
    if (status === "sleep") mon.sleepTurns = 2;
    say(`${mon.name} ${({ burn: "was burned", freeze: "was frozen", poison: "was poisoned",
      toxic: "was badly poisoned", paralysis: "was paralyzed", sleep: "fell asleep" })[status]}!`);
    return true;
  };
  const nextLiving = (side) => {
    const next = duel.teams[side].findIndex((mon) => mon.hp > 0);
    duel.active[side] = next;
    if (next >= 0) enter(side, monAt(side));
  };
  const switchMon = (side, index, forced = false) => {
    const previous = monAt(side);
    const next = duel.teams[side][index];
    if (!next || next.hp <= 0 || index === duel.active[side] || (previous?.trap && !forced)) return false;
    if (previous.ability === "Natural Cure") previous.status = null;
    previous.boosts = freshBoosts();
    previous.disabled = null;
    previous.flashFire = false;
    previous.trap = null;
    previous.confused = 0;
    previous.aquaRing = false;
    previous.outrageTurns = 0;
    previous.types = [...previous.originalTypes];
    previous.infatuated = false;
    previous.perish = 0;
    previous.leechSeed = null;
    previous.toxicTurns = 0;
    previous.lastMoveFailed = false;
    previous.roost = false;
    if (monAt(1 - side)?.trap?.source === previous) monAt(1 - side).trap = null;
    duel.active[side] = index;
    say(`${next.name} entered the battle.`);
    enter(side, next);
    return true;
  };
  const enter = (side, mon) => {
    mon.riverSovereignUsed = false;
    mon.starveilUsed = false;
    mon.rekindlingGraceUsed = false;
    if (duel.sides[side].rocks && mon.ability !== "Magic Guard") {
      const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp * typeEffectiveness("Rock", mon.types) / 8)));
      mon.hp -= damage;
      say(`Stealth Rock dealt ${damage} damage to ${mon.name}.`);
    }
    if (mon.hp <= 0) return nextLiving(side);
    if (duel.sides[side].toxicSpikes && !mon.types.includes("Flying") && mon.ability !== "Levitate") {
      if (mon.types.includes("Poison")) duel.sides[side].toxicSpikes = 0;
      else setStatus(mon, duel.sides[side].toxicSpikes > 1 ? "toxic" : "poison");
    }
    if (duel.sides[side].stickyWeb && !mon.types.includes("Flying") && mon.ability !== "Levitate") boost(mon, "spe", -1, monAt(1 - side));
    if (mon.ability === "Snow Warning") { duel.weather = "snow"; duel.weatherTurns = 5; say("Snow began."); }
    if (mon.ability === "Sand Stream") { duel.weather = "sand"; duel.weatherTurns = 5; say("A sandstorm began."); }
    if (mon.ability === "Tailwind Sense") { duel.sides[side].tailwind = 2; say(`${mon.name}'s Tailwind Sense started Tailwind.`); }
    if (mon.ability === "Phantom Fog") { duel.sides[1 - side].fog = 5; say(`${mon.name}'s Phantom Fog reduced opposing accuracy.`); }
  };
  const speed = (mon, side) => {
    let value = mon.spe * stage(mon.boosts.spe);
    if (duel.sides[side].tailwind) value *= 2;
    if (mon.heldItem === "softFeather") value *= 1.1;
    if (mon.ability === "Swift Swim" && duel.weather === "rain") value *= 2;
    if (mon.ability === "Slush Rush" && duel.weather === "snow") value *= 2;
    if (mon.ability === "Sand Rush" && duel.weather === "sand") value *= 2;
    if (mon.status === "paralysis") value *= .5;
    return value;
  };
  const canAct = (mon) => {
    if (mon.flinched) {
      if (mon.heldItem === "shellCharm") {
        mon.flinched = false;
        say(`${mon.name} resisted the flinch with Shell Charm.`);
      } else { say(`${mon.name} flinched.`); return false; }
    }
    if (mon.status === "sleep") {
      if (--mon.sleepTurns > 0) { say(`${mon.name} is asleep.`); return false; }
      mon.status = null;
      say(`${mon.name} woke up.`);
    }
    if (mon.status === "paralysis" && random() < .25) { say(`${mon.name} is fully paralyzed.`); return false; }
    if (mon.infatuated && random() < .5) { say(`${mon.name} is immobilized by infatuation.`); return false; }
    if (mon.confused > 0) {
      mon.confused--;
      if (random() < 1 / 3) {
        const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
        mon.hp -= damage;
        say(`${mon.name} hurt itself in confusion for ${damage} damage.`);
        return false;
      }
    }
    if (mon.status === "freeze") {
      if (random() >= .2) { say(`${mon.name} is frozen solid.`); return false; }
      mon.status = null;
      say(`${mon.name} thawed out.`);
    }
    return true;
  };
  const statusMove = (side, attacker, defender, move) => {
    const own = duel.sides[side], opposing = duel.sides[1 - side];
    const boosts = {
      Agility: { spe: 2 }, "Rock Polish": { spe: 2 }, Harden: { def: 1 }, Withdraw: { def: 1 }, "Defense Curl": { def: 1 },
      "Iron Defense": { def: 2 }, "Dragon Dance": { atk: 1, spe: 1 }, "Calm Mind": { spa: 1, spd: 1 },
      "Cosmic Power": { def: 1, spd: 1 }, "Swords Dance": { atk: 2 }, Coil: { atk: 1, def: 1, accuracy: 1 },
      "Quiver Dance": { spa: 1, spd: 1, spe: 1 }, "Hone Claws": { atk: 1, accuracy: 1 }, Howl: { atk: 1 }, Charge: { spd: 1 },
      "Guiding Gleam": { accuracy: 1 }
    };
    if (boosts[move.name]) Object.entries(boosts[move.name]).forEach(([key, amount]) => boost(attacker, key, amount));
    else if (["Roost", "Recover", "Slack Off", "Synthesis", "Moonlight", "Morning Sun"].includes(move.name)) {
      heal(attacker, ["Synthesis", "Moonlight", "Morning Sun"].includes(move.name) && duel.weather
        ? duel.weather === "sun" ? 2 / 3 : .25 : .5, `with ${move.name}`);
      if (move.name === "Roost") attacker.roost = true;
    } else if (["Life Dew", "Heal Pulse", "Haven Veil", "Wishfoam", "Healing Wish", "Dawn Mend", "Promise Glow"].includes(move.name)) {
      const fraction = ["Life Dew", "Haven Veil", "Wishfoam", "Dawn Mend", "Promise Glow"].includes(move.name) ? .25 : move.name === "Heal Pulse" ? .5 : 1;
      heal(attacker, fraction, `with ${move.name}`);
      if (["Haven Veil", "Wishfoam", "Promise Glow"].includes(move.name)) attacker.confused = 0;
    } else if (move.name === "Aqua Ring") { attacker.aquaRing = true; say(`${attacker.name} surrounded itself with an Aqua Ring.`); }
    else if (move.name === "Safeguard") { own.safeguard = 5; say(`${attacker.name} protected its side with Safeguard.`); }
    else if (move.name === "Rest") {
      if (attacker.hp === attacker.maxHp) say("Rest failed.");
      else { attacker.hp = attacker.maxHp; attacker.status = "sleep"; attacker.sleepTurns = 2; say(`${attacker.name} rested and fell asleep.`); }
    } else if (move.name === "Helping Hand") { say("Helping Hand requires an ally in battle.");
    } else if (move.name === "Mist") { own.mist = 5; say(`${attacker.name} protected its side with Mist.`); }
    else if (move.name === "Tailwind") { own.tailwind = 4; say(`${attacker.name} started Tailwind.`); }
    else if (move.name === "Aurora Veil") {
      if (duel.weather !== "snow") say("Aurora Veil requires snow.");
      else { own.veil = 5; say(`${attacker.name} raised Aurora Veil.`); }
    } else if (move.name === "Misty Terrain") { duel.misty = 5; say("Misty Terrain covered the battlefield."); }
    else if (move.name === "Stealth Rock") { opposing.rocks = true; say("Stealth Rock was set on the opposing side."); }
    else if (move.name === "Toxic Spikes") { opposing.toxicSpikes = Math.min(2, opposing.toxicSpikes + 1); say("Toxic Spikes were scattered on the opposing side."); }
    else if (move.name === "Sticky Web") { opposing.stickyWeb = true; say("Sticky Web was spread on the opposing side."); }
    else if (move.name === "Perish Song") {
      [attacker, defender].forEach((mon) => {
        if (mon.ability === "Soundproof") say(`${mon.name} blocked Perish Song with Soundproof.`);
        else { mon.perish = 3; say(`${mon.name} heard the Perish Song.`); }
      });
    } else if (["Growl", "Play Nice", "Feather Dance", "Charm", "Sand Attack", "Tail Whip"].includes(move.name)) {
      boost(defender, move.name === "Sand Attack" ? "accuracy" : move.name === "Tail Whip" ? "def" : "atk",
        ["Growl", "Play Nice", "Sand Attack", "Tail Whip"].includes(move.name) ? -1 : -2, attacker);
    } else if (move.name === "Strength Sap") {
      heal(attacker, defender.atk * stage(defender.boosts.atk) / attacker.maxHp, "with Strength Sap");
      boost(defender, "atk", -1, attacker);
    } else if (move.name === "String Shot") {
      boost(defender, "spe", -2, attacker);
    } else if (move.name === "Soak") {
      if (defender.ability === "Water Absorb") heal(defender, .25, "with Water Absorb");
      else { defender.types = ["Water"]; say(`${defender.name} became Water-type.`); }
    } else if (["Poison Gas", "Toxic", "Will-O-Wisp"].includes(move.name)) {
      setStatus(defender, move.name === "Will-O-Wisp" ? "burn" : move.name === "Toxic" ? "toxic" : "poison", attacker);
    } else if (["Confuse Ray", "Sweet Kiss"].includes(move.name)) {
      if (opposing.safeguard && attacker.ability !== "Infiltrator") say("Safeguard prevented confusion.");
      else { defender.confused = 3; say(`${defender.name} became confused.`); }
    }
    else if (move.name === "Leech Seed") {
      if (defender.types.includes("Grass") || defender.leechSeed !== null) say(`Leech Seed failed against ${defender.name}.`);
      else { defender.leechSeed = side; say(`${defender.name} was seeded.`); }
    } else say(`${move.name} has no implemented effect.`);
  };
  const useMove = (side, moveIndex) => {
    const attacker = monAt(side), defender = monAt(1 - side);
    const move = attacker?.moves[moveIndex] ||
      (moveIndex === -1 ? { name: "Struggle", type: "Normal", category: "Physical", power: 12 } : null);
    if (!attacker || !defender || attacker.hp <= 0 || defender.hp <= 0 || !move) return;
    if (attacker.disabled?.name === move.name) { say(`${attacker.name} cannot use ${move.name} while disabled.`); return; }
    if (!canAct(attacker)) return;
    if (move.name === "Outrage" && !attacker.outrageTurns) attacker.outrageTurns = 2 + Math.floor(random() * 2);
    attacker.acted = true;
    const selected = { ...move, previousMoveFailed: attacker.lastMoveFailed };
    attacker.lastMoveFailed = false;
    if (attacker.ability === "Refrigerate" && selected.type === "Normal" && selected.category !== "Status") {
      selected.type = "Ice"; selected.refrigerated = true;
    }
    const playback = { side, id: attacker.id, name: attacker.name,
      move: { name: selected.name, type: selected.type, category: selected.category }, missed: false };
    lastMoves.push(playback);
    if (["Hail", "Snowscape", "Rain Dance", "Sandstorm", "Sunny Day"].includes(selected.name)) {
      duel.weather = selected.name === "Sunny Day" ? "sun" : ["Hail", "Snowscape"].includes(selected.name) ? "snow" : selected.name === "Sandstorm" ? "sand" : "rain";
      duel.weatherTurns = 5;
      say(`${duel.weather === "sun" ? "Harsh sunlight" : duel.weather === "snow" ? "Snow" : duel.weather === "rain" ? "Rain" : "A sandstorm"} began.`);
      return;
    }
    if (selected.name === "Wish") {
      duel.sides[side].wish = { turns: 2, heal: Math.max(1, Math.floor(attacker.maxHp / 2)), cure: attacker.ability === "Wishgranter" };
      say(`${attacker.name} made a wish.`);
      return;
    }
    let chance = moveAccuracy[selected.name] ?? 1;
    const alwaysHits = attacker.ability === "Seismic Sense" || (selected.name === "Timberfrost Charge" && duel.weather === "snow") ||
        ["Aerial Ace", "Disarming Voice", "Shock Wave"].includes(selected.name) ||
        (selected.name === "Blizzard" && duel.weather === "snow") ||
        (selected.name === "Hurricane" && duel.weather === "rain");
    if (alwaysHits) chance = 1;
    else {
      chance *= stage(attacker.boosts.accuracy, true);
      if (attacker.ability === "Compound Eyes") chance *= 1.3;
      if (duel.sides[side].fog) chance *= .9;
      if ((defender.ability === "Snow Cloak" && duel.weather === "snow") ||
          (defender.ability === "Sand Veil" && duel.weather === "sand")) chance *= .8;
    }
    if (selected.category === "Status") {
      if (!["Wishfoam", "Dawn Mend", "Promise Glow", "Guiding Gleam"].includes(selected.name) && random() >= Math.min(1, chance)) { playback.missed = true; say(`${attacker.name}'s ${selected.name} missed.`); attacker.lastMoveFailed = true; return; }
      statusMove(side, attacker, defender, selected);
      return;
    }
    if (random() >= Math.min(1, chance)) { playback.missed = true; if (selected.name === "Outrage") attacker.outrageTurns = 0; say(`${attacker.name}'s ${selected.name} missed.`); attacker.lastMoveFailed = true; return; }
    if ((defender.ability === "Levitate" && selected.type === "Ground") ||
        (defender.ability === "Soundproof" && soundMoves.has(selected.name))) {
      say(`${defender.name} blocked ${selected.name} with ${defender.ability}.`); attacker.lastMoveFailed = true; return;
    }
    if (defender.ability === "Lightning Rod" && selected.type === "Electric") {
      boost(defender, "spa", 1); say(`${defender.name} absorbed the Electric move with Lightning Rod.`); return;
    }
    if (defender.ability === "Water Absorb" && selected.type === "Water") { heal(defender, .25, "with Water Absorb"); return; }
    if (defender.ability === "Flash Fire" && selected.type === "Fire") {
      defender.flashFire = true; say(`${defender.name} absorbed the Fire move with Flash Fire.`); return;
    }
    if (defender.ability === "Sap Sipper" && selected.type === "Grass") {
      boost(defender, "atk", 1); say(`${defender.name} absorbed the Grass move with Sap Sipper.`); return;
    }
    const effectiveness = typeEffectiveness(selected.type, defender.roost
      ? defender.types.filter((type) => type !== "Flying") : defender.types, selected.name);
    if (!effectiveness) { if (selected.name === "Outrage") attacker.outrageTurns = 0; say(`${defender.name} was unaffected.`); attacker.lastMoveFailed = true; return; }
    const attackKey = selected.category === "Physical" ? (selected.name === "Body Press" ? "def" : "atk") : "spa";
    const defenseKey = selected.category === "Physical" ? "def" : "spd";
    let modifier = effectiveness * stage(attacker.boosts[attackKey]) / stage(defender.boosts[defenseKey]);
    const heldTypeBoosts = {
      cinderBerry: "Fire", rippleBerry: "Water", rootBerry: "Grass",
      boltBerry: "Electric", gloomBerry: "Dark", tidePearl: "Water",
      stoneNacre: "Rock", galeRibbon: "Flying", ironSeed: "Steel"
    };
    if (heldTypeBoosts[attacker.heldItem] === selected.type) {
      const isBerry = ["cinderBerry", "rippleBerry", "rootBerry", "boltBerry", "gloomBerry"].includes(attacker.heldItem);
      if (!isBerry || attacker.hp <= attacker.maxHp / 2) {
        modifier *= 1.2;
        if (isBerry) {
          say(`${attacker.name}'s held berry empowered ${selected.name}.`);
          attacker.heldItem = null;
        }
      }
    }
    if (attacker.heldItem === "suncrest" && selected.type === "Light") modifier *= 1.2;
    if (attacker.heldItem === "echoCharm" && soundMoves.has(selected.name)) modifier *= 1.2;
    if (defender.heldItem === "bastionBerry" && effectiveness > 1) {
      modifier *= .75;
      say(`${defender.name} softened the super-effective hit with Bastion Berry.`);
      defender.heldItem = null;
    }
    if (selected.name === "Body Press") modifier *= attacker.def / Math.max(1, attacker.atk);
    if (attacker.status === "burn" && selected.category === "Physical" && selected.name !== "Facade") modifier *= .5;
    if (defender.ability === "Marvel Scale" && defender.status) modifier /= 1.5;
    if (duel.weather === "snow" && defender.types.includes("Ice")) modifier /= 1.5;
    if (duel.weather === "sand" && selected.category === "Special" && defender.types.includes("Rock")) modifier /= 1.5;
    if (attacker.ability === "Frost Chorus" && soundMoves.has(selected.name)) modifier *= 1.3;
    if (attacker.ability === "Overgrow" && attacker.hp <= attacker.maxHp / 3 && selected.type === "Grass") modifier *= 1.5;
    if (attacker.ability === "Torrent" && attacker.hp <= attacker.maxHp / 3 && selected.type === "Water") modifier *= 1.5;
    if (attacker.ability === "Swarm" && attacker.hp <= attacker.maxHp / 3 && selected.type === "Bug") modifier *= 1.5;
    if (attacker.ability === "Water Bubble" && selected.type === "Water") modifier *= 2;
    if (attacker.ability === "Tinted Lens" && effectiveness > 0 && effectiveness < 1) modifier *= 2;
    if (attacker.ability === "Solar Power" && duel.weather === "sun" && selected.category === "Special") modifier *= 1.5;
    if (attacker.ability === "Ember Bloom" && ["Grass", "Fire"].includes(selected.type)) modifier *= 1.2;
    if (attacker.ability === "Lantern Lure" && selected.type === "Ghost") modifier *= 1.2;
    if (selected.refrigerated) modifier *= 1.2;
    if (attacker.ability === "Flash Fire" && attacker.flashFire && selected.type === "Fire") modifier *= 1.5;
    if (defender.ability === "Seismic Sense" && selected.type === "Ground") modifier *= .75;
    if (defender.ability === "Eerie Armor" && ["Ghost", "Dark"].includes(selected.type)) modifier *= .75;
    if (defender.ability === "Filter" && effectiveness > 1) modifier *= .75;
    if (defender.ability === "Multiscale" && defender.hp === defender.maxHp) modifier *= .5;
    if (defender.ability === "Thick Fat" && ["Fire", "Ice"].includes(selected.type)) modifier *= .5;
    if (defender.ability === "Water Bubble" && selected.type === "Fire") modifier *= .5;
    if (duel.sides[1 - side].veil && attacker.ability !== "Infiltrator") modifier *= .5;
    if (duel.misty && selected.type === "Dragon" && !defender.types.includes("Flying") && defender.ability !== "Levitate") modifier *= .5;
    if (selected.name === "Facade" && attacker.status) modifier *= 2;
    if (selected.name === "Venoshock" && ["poison", "toxic"].includes(defender.status)) modifier *= 2;
    if (selected.name === "Hex" && defender.status) modifier *= 2;
    if (selected.name === "Brine" && defender.hp <= defender.maxHp / 2) modifier *= 2;
    if (selected.name === "Stomping Tantrum" && selected.previousMoveFailed) modifier *= 2;
    if (duel.weather === "rain") {
      if (selected.type === "Water") modifier *= 1.5;
      if (selected.type === "Fire") modifier *= .5;
      if (selected.name === "Drowned Haunt") modifier *= 1.3;
    }
    if (duel.weather === "sun") {
      if (selected.type === "Fire") modifier *= 1.5;
      if (selected.type === "Water") modifier *= .5;
    }
    let damage = selected.name === "Night Shade" ? attacker.level : Math.max(1, Math.floor(selected.power * (.55 + attacker.level / 50) *
      (selected.category === "Physical" ? attacker.atk : attacker.spa) /
      Math.max(1, defender[defenseKey]) * modifier * (.9 + random() * .2)));
    if (defender.ability === "Starveil" && !defender.starveilUsed) {
      defender.starveilUsed = true;
      damage = Math.max(1, Math.floor(damage * .75));
      say(`${defender.name} softened the hit with Starveil.`);
    }
    if (defender.ability === "Sturdy" && defender.hp === defender.maxHp && damage >= defender.hp && defender.hp > 1) {
      damage = defender.hp - 1; say(`${defender.name} endured the hit with Sturdy!`);
    }
    if (attacker.heldItem === "prismLens" && random() < .2) {
      damage = Math.max(1, Math.floor(damage * 1.5));
      say(`${attacker.name} struck with Prism Lens critical force!`);
    }
    const dealt = Math.min(defender.hp, damage);
    defender.hp -= dealt;
    say(`${attacker.name} used ${selected.name} for ${dealt} damage${effectiveness > 1 ? " — super effective!" : effectiveness < 1 ? " — not very effective." : "."}`);
    if (dealt > 0 && selected.name === "Heartstring Spark") {
      duel.sides[side].heartstring = true;
      say(`${attacker.name} protected its side with Heartstring Spark.`);
    }
    if (dealt > 0 && selected.name === "Snowstar Promise" && duel.weather !== "snow") {
      duel.weather = "snow";
      duel.weatherTurns = 5;
      say("Snow began.");
    }
    if (dealt > 0 && selected.name === "Astral Requiem") {
      Object.assign(duel.sides[side], { spikes: 0, toxicSpikes: 0, rocks: false, stickyWeb: false });
      say(`${attacker.name} cleared its side's entry hazards with Astral Requiem.`);
    }
    if (["Starfall Wish", "Lilywake", "Bloomfire"].includes(selected.name) && dealt >= 4) heal(attacker, Math.floor(dealt / 4) / attacker.maxHp, `after ${selected.name}`);
    if (["Absorb", "Mega Drain", "Draining Kiss", "Giga Drain", "Drain Punch", "Horn Leech", "Leech Life"].includes(selected.name)) {
      heal(attacker, dealt * (selected.name === "Draining Kiss" ? .75 : .5) / attacker.maxHp, "after draining HP");
    }
    if (selected.name === "Tectonic Shift") { duel.sides[1 - side].rocks = true; say("Stealth Rock was set on the opposing side."); }
    if (["Drowned Haunt", "Fire Spin", "Whirlpool", "Infestation", "Sand Tomb", "Wrap"].includes(selected.name) &&
        defender.hp > 0) {
      defender.trap = { turns: 4, source: attacker, name: selected.name };
      say(`${defender.name} was trapped by ${selected.name}.`);
    }
    if (defender.hp > 0 && defender.ability !== "Shield Dust") {
      if (selected.name === "Mystical Fire") boost(defender, "spa", -1, attacker);
      if (selected.name === "Nuzzle" || (selected.name === "Spark" && random() < .3)) setStatus(defender, "paralysis", attacker);
      if (selected.name === "Radiant Ray" && random() < .2) boost(defender, "spa", -1, attacker);
      if (selected.name === "Suncrest Roar" && random() < .2) boost(defender, "spd", -1, attacker);
      if (selected.name === "Aurora Cascade" && random() < .3) boost(defender, "spa", -1, attacker);
      if (selected.name === "Cathedral Break" && random() < .2) boost(defender, "def", -1, attacker);
      if (selected.name === "Sunlace" && random() < .3) boost(defender, "spe", -1, attacker);
      if (selected.name === "Caustic Gleam" && random() < .2) setStatus(defender, "poison", attacker);
      if (selected.name === "Vigil Flame" && random() < .2) setStatus(defender, "burn", attacker);
      if (selected.name === "Acid Spray") boost(defender, "spd", -2, attacker);
      if (selected.name === "Sovereign Current" && random() < .2) boost(defender, "def", -1, attacker);
      if (selected.name === "Undertow Thread" && random() < .3) boost(defender, "spe", -1, attacker);
      if (selected.name === "Skitter Smack") boost(defender, "spa", -1, attacker);
      if (selected.name === "Lunge") boost(defender, "atk", -1, attacker);
      if (selected.name === "Razor Shell" && random() < .5) boost(defender, "def", -1, attacker);
      if (selected.name === "Glacier Press" && random() < .3) boost(defender, "spe", -1, attacker);
      if (selected.name === "Mourning Current" && random() < .3) boost(defender, "spa", -1, attacker);
      if (selected.name === "Aurora Requiem" && random() < .2) boost(defender, "spe", -1, attacker);
      if (selected.name === "Timberfrost Charge" && random() < .2) setStatus(defender, "freeze", attacker);
      if (selected.name === "Brimstone Belch") {
        const roll = random();
        if (roll < .2) setStatus(defender, "toxic", attacker);
        else if (roll < .4) setStatus(defender, "burn", attacker);
      }
      if (["Bulldoze", "Rock Tomb", "Icy Wind"].includes(selected.name)) boost(defender, "spe", -1, attacker);
      if (["Rock Smash", "Liquidation"].includes(selected.name) && random() < (selected.name === "Rock Smash" ? .5 : .2)) {
        boost(defender, "def", -1, attacker);
      }
      if (selected.name === "Orbital Alignment" && random() < .3) boost(defender, "spd", -1, attacker);
      if (selected.name === "Eclipse Passage" && random() < .2) boost(defender, "spd", -1, attacker);
      if (selected.name === "Masquerade Mind" && random() < .3) boost(defender, "spa", -1, attacker);
      if (["Struggle Bug", "Moonblast"].includes(selected.name) && (selected.name === "Struggle Bug" || random() < .3)) {
        boost(defender, "spa", -1, attacker);
      }
      if (["Acid", "Shadow Ball", "Earth Power", "Energy Ball"].includes(selected.name) && random() < .1) {
        boost(defender, "spd", -1, attacker);
      }
      if (["Poison Sting", "Sludge", "Sludge Bomb", "Smog"].includes(selected.name) && random() < .3) setStatus(defender, "poison", attacker);
      if (["Ember", "Flamethrower", "Fire Blast", "Lava Plume", "Scald", "Flame Wheel"].includes(selected.name) && random() < .1) setStatus(defender, "burn", attacker);
      if (["Powder Snow", "Ice Beam", "Blizzard", "Ice Fang", "Freeze-Dry"].includes(selected.name) && random() < .1) setStatus(defender, "freeze", attacker);
      if (["Dragon Breath", "Thunder Shock", "Discharge", "Thunderbolt"].includes(selected.name) && random() < .2) setStatus(defender, "paralysis", attacker);
      if ((!duel.sides[1 - side].safeguard || attacker.ability === "Infiltrator") && ["Water Pulse", "Hurricane"].includes(selected.name) && random() < .2) { defender.confused = 3; say(`${defender.name} became confused.`); }
      if (selected.name === "Clear Smog") { defender.boosts = freshBoosts(); say(`${defender.name}'s stat changes were cleared.`); }
    }
    if (contactMoves.has(selected.name) && attacker.hp > 0) {
      if (defender.ability === "Flame Body" && random() < .3) setStatus(attacker, "burn");
      if (defender.ability === "Brimstone Fumes" && random() < .3) setStatus(attacker, random() < .5 ? "poison" : "burn");
      if (defender.ability === "Static" && random() < .3) setStatus(attacker, "paralysis");
      if (defender.ability === "Cute Charm" && random() < .3) {
        attacker.infatuated = true;
        say(`${attacker.name} became infatuated.`);
      }
      if (defender.ability === "Effect Spore" && !attacker.types.includes("Grass") && random() < .3) {
        setStatus(attacker, ["poison", "paralysis", "sleep"][Math.floor(random() * 3)]);
      }
    }
    if (["Brave Bird", "Double-Edge", "Wood Hammer", "Wave Crash", "Head Smash"].includes(selected.name) &&
        attacker.ability !== "Magic Guard") attacker.hp = Math.max(0, attacker.hp - Math.max(1,
      Math.floor(dealt / (selected.name === "Head Smash" ? 2 : 3))));
    if (defender.hp > 0 && !defender.acted &&
        ((attacker.ability === "Stench" && random() < .1) ||
          (["Air Slash", "Rock Slide", "Icicle Crash"].includes(selected.name) && random() < .3) ||
          (selected.name === "Astonish" && random() < .3) ||
          (["Twister", "Dragon Rush"].includes(selected.name) && random() < .2))) {
      defender.flinched = true;
    }
    if (defender.ability === "Cursed Body" && defender.hp > 0 && random() < .3) {
      attacker.disabled = { name: selected.name, turns: 5 };
      if (selected.name === "Outrage") attacker.outrageTurns = 0;
      say(`${defender.name}'s Cursed Body disabled ${selected.name}.`);
    }
    if (selected.name === "Flame Charge") boost(attacker, "spe", 1);
    if (dealt > 0 && selected.name === "Zenith Rampart" && random() < .5) boost(attacker, "def", 1);
    if (selected.name === "Charge Beam" && random() < .7) boost(attacker, "spa", 1);
    if (["Draco Meteor", "Leaf Storm", "Overheat"].includes(selected.name)) boost(attacker, "spa", -2);
    if (selected.name === "Close Combat") { boost(attacker, "def", -1); boost(attacker, "spd", -1); }
    if (attacker.ability === "River Sovereign" && !attacker.riverSovereignUsed && selected.type === "Water") {
      attacker.riverSovereignUsed = true;
      boost(attacker, "spe", 1);
      say(`${attacker.name} gained momentum with River Sovereign.`);
    }
    if (attacker.hp > 0 && attacker.ability === "Heart Circuit" && selected.type === "Electric" && attacker.heartCircuitTurn !== duel.turn) {
      attacker.heartCircuitTurn = duel.turn;
      heal(attacker, 1 / 16, "with Heart Circuit");
    }
    if (dealt > 0 && attacker.hp > 0 && attacker.ability === "Rekindling Grace" && !attacker.rekindlingGraceUsed && selected.type === "Fire" && attacker.status) {
      attacker.rekindlingGraceUsed = true;
      attacker.status = null;
      attacker.toxicTurns = 0;
      attacker.sleepTurns = 0;
      say(`${attacker.name} was cured by Rekindling Grace.`);
    }
    if (selected.name === "Outrage" && attacker.outrageTurns && --attacker.outrageTurns === 0) {
      attacker.confused = 2 + Math.floor(random() * 4);
      say(`${attacker.name} became confused after Outrage.`);
    }
    if (selected.name === "Dragon Tail" && defender.hp > 0) {
      const candidates = duel.teams[1 - side].map((mon, index) => ({ mon, index }))
        .filter(({ mon, index }) => index !== duel.active[1 - side] && mon.hp > 0);
      if (candidates.length) switchMon(1 - side, candidates[Math.floor(random() * candidates.length)].index, true);
    }
    if (["Special Delivery", "U-turn", "Trailflash", "Volt Switch"].includes(selected.name) &&
        (defender.hp > 0 || ["Trailflash", "Volt Switch"].includes(selected.name)) && attacker.hp > 0 && !attacker.trap) {
      const next = duel.teams[side].findIndex((mon, index) => index !== duel.active[side] && mon.hp > 0);
      if (next >= 0) {
        switchMon(side, next);
        if (selected.name === "Special Delivery") boost(monAt(side), "spe", 1);
      }
    }
    if (defender.hp <= 0) nextLiving(1 - side);
    if (attacker.hp <= 0) nextLiving(side);
  };

  const actions = [0, 1].map((side) => {
    const submitted = duel.submissions.get(duel.players[side]);
    return typeof submitted === "number" ? { kind: "move", index: submitted } : submitted;
  });
  const priority = (action, side) => action?.kind === "switch" ? 2
    : ["Quick Attack", "Ice Shard", "Aqua Jet", "Shadow Sneak"].includes(monAt(side)?.moves[action?.index]?.name) ? 1
      : monAt(side)?.moves[action?.index]?.name === "Dragon Tail" ? -6 : 0;
  const currentSpeed = [0, 1].map((side) => speed(monAt(side), side));
  const actorsAtStart = [monAt(0), monAt(1)];
  const order = [0, 1].sort((a, b) => priority(actions[b], b) - priority(actions[a], a) ||
    currentSpeed[b] - currentSpeed[a] || ((duel.turn % 2 ? a - b : b - a)));
  for (const side of order) {
    if (!monAt(side) || monAt(side).hp <= 0 || monAt(side) !== actorsAtStart[side]) continue;
    if (actions[side]?.kind === "switch") switchMon(side, actions[side].index);
    else useMove(side, actions[side]?.index);
  }
  for (const side of [0, 1]) {
    const mon = monAt(side);
    if (!mon || mon.hp <= 0) continue;
    if (["burn", "poison", "toxic"].includes(mon.status)) {
      if (mon.ability === "Poison Heal" && ["poison", "toxic"].includes(mon.status)) heal(mon, 1 / 8, "with Poison Heal");
      else if (mon.ability !== "Magic Guard") {
        const fraction = mon.status === "burn" ? 1 / 16 : mon.status === "poison" ? 1 / 8 : ++mon.toxicTurns / 16;
        const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp * fraction)));
        mon.hp -= damage; say(`${mon.name} took ${damage} ${mon.status} damage.`);
      }
    }
    if (mon.hp > 0 && mon.trap) {
      if (mon.heldItem === "shellCharm") {
        say(`${mon.name} resisted the binding with Shell Charm.`);
        mon.heldItem = null;
      } else if (mon.ability !== "Magic Guard") {
        const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
        mon.hp -= damage; say(`${mon.name} took ${damage} damage from ${mon.trap.name}.`);
      }
      mon.trap.turns--;
      if (!mon.trap.turns) mon.trap = null;
    }
    if (mon.hp > 0 && mon.leechSeed !== null && mon.ability !== "Magic Guard") {
      const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
      mon.hp -= damage;
      const seededBy = monAt(mon.leechSeed);
      if (seededBy?.hp > 0) heal(seededBy, damage / seededBy.maxHp, "from Leech Seed");
      say(`Leech Seed drained ${damage} HP from ${mon.name}.`);
    }
    if (mon.hp > 0 && duel.weather === "sand" && !["Magic Guard", "Sand Rush", "Sand Veil"].includes(mon.ability) &&
        !mon.types.some((type) => ["Rock", "Ground", "Steel"].includes(type))) {
      const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 16)));
      mon.hp -= damage; say(`${mon.name} took ${damage} sandstorm damage.`);
    }
    if (mon.hp > 0 && duel.weather === "snow" && ["Evergreen", "Ice Body", "Wishlight"].includes(mon.ability)) {
      heal(mon, mon.ability === "Evergreen" ? 1 / 8 : 1 / 16, `with ${mon.ability}`);
    }
    if (mon.hp > 0 && mon.aquaRing) heal(mon, 1 / 16, "with Aqua Ring");
    if (mon.hp > 0 && duel.weather === "rain" && mon.ability === "Rain Dish") heal(mon, 1 / 16, "with Rain Dish");
    if (mon.hp > 0 && mon.status && duel.weather === "rain" && mon.ability === "Hydration") {
      mon.status = null; say(`${mon.name} was cured by Hydration.`);
    }
    if (mon.hp > 0 && mon.status && mon.ability === "Shed Skin" && random() < 1 / 3) {
      mon.status = null; say(`${mon.name} shed its status condition.`);
    }
    if (mon.hp > 0 && mon.ability === "Solar Power" && duel.weather === "sun") {
      const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
      mon.hp -= damage;
      say(`${mon.name} took ${damage} damage from Solar Power.`);
    }
    if (mon.hp > 0 && duel.sides[side].wish && --duel.sides[side].wish.turns <= 0) {
      const wish = duel.sides[side].wish;
      duel.sides[side].wish = null;
      const recovered = Math.min(mon.maxHp - mon.hp, wish.heal);
      mon.hp += recovered;
      if (wish.cure && mon.status) { mon.status = null; mon.toxicTurns = 0; say(`${mon.name}'s status was cured by Wishgranter.`); }
      say(`${mon.name} received ${recovered} HP from Wish.`);
    }
    if (mon.disabled) {
      mon.disabled.turns--;
      if (mon.disabled.turns <= 0) mon.disabled = null;
    }
    if (mon.hp > 0 && mon.perish && --mon.perish === 0) { mon.hp = 0; say(`${mon.name} fainted from Perish Song.`); }
    mon.flinched = false;
    mon.acted = false;
    mon.roost = false;
    if (mon.hp <= 0) nextLiving(side);
  }
  for (const field of duel.sides) ["tailwind", "fog", "mist", "veil", "safeguard"].forEach((name) => { if (field[name]) field[name]--; });
  for (const field of duel.sides) field.heartstring = false;
  if (duel.misty) duel.misty--;
  if (duel.weatherTurns && --duel.weatherTurns <= 0) { duel.weather = null; say("The weather cleared."); }
  duel.submissions.clear();
  duel.turn++;
  const defeated = duel.teams.map((team) => team.every((mon) => mon.hp <= 0));
  if (defeated[0] || defeated[1]) {
    duel.phase = "complete";
    duel.winner = defeated[0] === defeated[1] ? null : duel.players[defeated[0] ? 1 : 0];
  }
  duel.log = [...duel.log, ...log].slice(-30);
  duel.lastMoves = lastMoves;
}

module.exports = { createDuel, resolveRound };
