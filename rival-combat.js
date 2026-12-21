const typeChart = {
  Normal: { Rock: .5, Steel: .5, Ghost: 0 },
  Fire: { Fire: .5, Water: .5, Grass: 2, Ice: 2, Bug: 2, Rock: .5, Dragon: .5, Steel: 2 },
  Water: { Fire: 2, Water: .5, Grass: .5, Ground: 2, Rock: 2, Dragon: .5 },
  Electric: { Water: 2, Electric: .5, Grass: .5, Ground: 0, Flying: 2, Dragon: .5 },
  Grass: { Fire: .5, Water: 2, Grass: .5, Poison: .5, Ground: 2, Flying: .5, Bug: .5, Rock: 2, Dragon: .5, Steel: .5 },
  Ice: { Fire: .5, Water: .5, Grass: 2, Ice: .5, Ground: 2, Flying: 2, Dragon: 2, Steel: .5 },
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
  Steel: { Fire: .5, Water: .5, Electric: .5, Ice: 2, Rock: 2, Steel: .5, Fairy: 2 },
  Fairy: { Fire: .5, Fighting: 2, Poison: .5, Dragon: 2, Dark: 2, Steel: .5 }
};

const soundMoves = new Set(["Aurora Requiem", "Hyper Voice", "Bug Buzz", "Disarming Voice", "Perish Song", "Growl"]);
const contactMoves = new Set([
  "Tackle", "Scratch", "Peck", "Quick Attack", "Wing Attack", "Aerial Ace", "Brave Bird", "Special Delivery",
  "Dig", "Flame Wheel", "Ice Fang", "Wood Hammer", "Timberfrost Charge", "Astonish", "Vine Whip", "Flame Charge",
  "Metal Claw", "Bug Bite", "Shadow Sneak", "Pound", "Aqua Jet", "Rock Smash", "Brick Break", "Aqua Tail",
  "Drain Punch", "Liquidation", "Wave Crash", "Close Combat", "Drill Peck", "Dune Talon", "Shadow Claw",
  "Midnight Dive", "Phantom Force", "Pursuit Dive", "Double-Edge", "U-turn", "Facade", "Stomping Tantrum",
  "Head Smash", "Body Press", "Horn Leech"
]);
const moveAccuracy = {
  Toxic: .9, "Poison Gas": .9, "Will-O-Wisp": .85, "Leech Seed": .9, "Fire Spin": .85, Whirlpool: .85,
  "Mud Bomb": .85, Smog: .7, "Stone Edge": .8, "Head Smash": .8, Hurricane: .7, Blizzard: .7,
  "Hydro Pump": .8, "Fire Blast": .85, "Draco Meteor": .9, "Icicle Crash": .9, "Rock Slide": .9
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
      ...mon, hp: mon.maxHp, maxHp: mon.maxHp,
      boosts: freshBoosts(), status: null, toxicTurns: 0, sleepTurns: 0, confused: 0,
      flinched: false, disabled: null, trap: null, leechSeed: null, perish: 0, roost: false,
      flashFire: false, lastMoveFailed: false, acted: false
    }))),
    active: [0, 0], turn: 1, submissions: new Map(), winner: null,
    sides: [
      { rocks: false, toxicSpikes: 0, tailwind: 0, fog: 0, mist: 0, veil: 0, wish: null },
      { rocks: false, toxicSpikes: 0, tailwind: 0, fog: 0, mist: 0, veil: 0, wish: null }
    ],
    weather: null, weatherTurns: 0, misty: 0, log: []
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
  const say = (text) => log.push(text);
  const monAt = (side) => duel.teams[side][duel.active[side]];
  const sideOf = (mon) => duel.teams[0].includes(mon) ? 0 : 1;
  const stage = (value, accuracy = false) => {
    const base = accuracy ? 3 : 2;
    return value >= 0 ? (base + value) / base : base / (base - value);
  };
  const boost = (mon, key, amount, source = mon, reflected = false) => {
    const side = sideOf(mon);
    if (amount < 0 && source !== mon && mon.ability === "Mirror Armor" && !reflected) {
      say(`${mon.name} reflected the stat drop with Mirror Armor.`);
      boost(source, key, amount, mon, true);
      return;
    }
    if (amount < 0 && source !== mon && (mon.ability === "White Smoke" || duel.sides[side].mist ||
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
  const setStatus = (mon, status) => {
    if (mon.hp <= 0 || mon.status) return false;
    if (duel.misty && !mon.types.includes("Flying") && mon.ability !== "Levitate") return false;
    if ((status === "burn" && (mon.types.includes("Fire") || mon.ability === "Water Veil")) ||
        (status === "freeze" && mon.types.includes("Ice")) ||
        (status === "paralysis" && mon.types.includes("Electric")) ||
        (["poison", "toxic"].includes(status) &&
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
  const switchMon = (side, index) => {
    const previous = monAt(side);
    const next = duel.teams[side][index];
    if (!next || next.hp <= 0 || index === duel.active[side] || previous?.trap) return false;
    if (previous.ability === "Natural Cure") previous.status = null;
    previous.boosts = freshBoosts();
    previous.disabled = null;
    previous.flashFire = false;
    previous.trap = null;
    previous.confused = 0;
    previous.infatuated = false;
    previous.perish = 0;
    previous.leechSeed = null;
    previous.toxicTurns = 0;
    previous.lastMoveFailed = false;
    previous.roost = false;
    duel.active[side] = index;
    say(`${next.name} entered the battle.`);
    enter(side, next);
    return true;
  };
  const enter = (side, mon) => {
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
    if (mon.ability === "Snow Warning") { duel.weather = "snow"; duel.weatherTurns = 5; say("Snow began."); }
    if (mon.ability === "Sand Stream") { duel.weather = "sand"; duel.weatherTurns = 5; say("A sandstorm began."); }
    if (mon.ability === "Tailwind Sense") { duel.sides[side].tailwind = 2; say(`${mon.name}'s Tailwind Sense started Tailwind.`); }
    if (mon.ability === "Phantom Fog") { duel.sides[1 - side].fog = 5; say(`${mon.name}'s Phantom Fog reduced opposing accuracy.`); }
  };
  const speed = (mon, side) => {
    let value = mon.spe * stage(mon.boosts.spe);
    if (duel.sides[side].tailwind) value *= 2;
    if (mon.ability === "Swift Swim" && duel.weather === "rain") value *= 2;
    if (mon.ability === "Sand Rush" && duel.weather === "sand") value *= 2;
    if (mon.status === "paralysis") value *= .5;
    return value;
  };
  const canAct = (mon) => {
    if (mon.flinched) { say(`${mon.name} flinched.`); return false; }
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
      Agility: { spe: 2 }, "Rock Polish": { spe: 2 }, Harden: { def: 1 }, Withdraw: { def: 1 },
      "Iron Defense": { def: 2 }, "Dragon Dance": { atk: 1, spe: 1 }, "Calm Mind": { spa: 1, spd: 1 },
      "Cosmic Power": { def: 1, spd: 1 }, "Swords Dance": { atk: 2 }
    };
    if (boosts[move.name]) Object.entries(boosts[move.name]).forEach(([key, amount]) => boost(attacker, key, amount));
    else if (["Roost", "Recover", "Slack Off", "Synthesis", "Moonlight"].includes(move.name)) {
      heal(attacker, ["Synthesis", "Moonlight"].includes(move.name) && duel.weather ? .25 : .5, `with ${move.name}`);
      if (move.name === "Roost") attacker.roost = true;
    } else if (move.name === "Mist") { own.mist = 5; say(`${attacker.name} protected its side with Mist.`); }
    else if (move.name === "Tailwind") { own.tailwind = 4; say(`${attacker.name} started Tailwind.`); }
    else if (move.name === "Aurora Veil") {
      if (duel.weather !== "snow") say("Aurora Veil requires snow.");
      else { own.veil = 5; say(`${attacker.name} raised Aurora Veil.`); }
    } else if (move.name === "Misty Terrain") { duel.misty = 5; say("Misty Terrain covered the battlefield."); }
    else if (move.name === "Stealth Rock") { opposing.rocks = true; say("Stealth Rock was set on the opposing side."); }
    else if (move.name === "Toxic Spikes") { opposing.toxicSpikes = Math.min(2, opposing.toxicSpikes + 1); say("Toxic Spikes were scattered on the opposing side."); }
    else if (move.name === "Perish Song") {
      [attacker, defender].forEach((mon) => {
        if (mon.ability === "Soundproof") say(`${mon.name} blocked Perish Song with Soundproof.`);
        else { mon.perish = 3; say(`${mon.name} heard the Perish Song.`); }
      });
    } else if (["Growl", "Feather Dance", "Charm", "Sand Attack"].includes(move.name)) {
      boost(defender, move.name === "Sand Attack" ? "accuracy" : "atk",
        move.name === "Growl" || move.name === "Sand Attack" ? -1 : -2, attacker);
    } else if (["Poison Gas", "Toxic", "Will-O-Wisp"].includes(move.name)) {
      setStatus(defender, move.name === "Will-O-Wisp" ? "burn" : move.name === "Toxic" ? "toxic" : "poison");
    } else if (move.name === "Confuse Ray") { defender.confused = 3; say(`${defender.name} became confused.`); }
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
    attacker.acted = true;
    const selected = { ...move, previousMoveFailed: attacker.lastMoveFailed };
    attacker.lastMoveFailed = false;
    if (attacker.ability === "Refrigerate" && selected.type === "Normal" && selected.category !== "Status") {
      selected.type = "Ice"; selected.refrigerated = true;
    }
    if (["Hail", "Rain Dance", "Sandstorm"].includes(selected.name)) {
      duel.weather = selected.name === "Hail" ? "snow" : selected.name === "Sandstorm" ? "sand" : "rain";
      duel.weatherTurns = 5;
      say(`${duel.weather === "snow" ? "Snow" : duel.weather === "rain" ? "Rain" : "A sandstorm"} began.`);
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
      if (duel.sides[side].fog) chance *= .9;
      if ((defender.ability === "Snow Cloak" && duel.weather === "snow") ||
          (defender.ability === "Sand Veil" && duel.weather === "sand")) chance *= .8;
    }
    if (selected.category === "Status") {
      if (random() >= Math.min(1, chance)) { say(`${attacker.name}'s ${selected.name} missed.`); attacker.lastMoveFailed = true; return; }
      statusMove(side, attacker, defender, selected);
      return;
    }
    if (random() >= Math.min(1, chance)) { say(`${attacker.name}'s ${selected.name} missed.`); attacker.lastMoveFailed = true; return; }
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
    if (!effectiveness) { say(`${defender.name} was unaffected.`); attacker.lastMoveFailed = true; return; }
    const attackKey = selected.category === "Physical" ? (selected.name === "Body Press" ? "def" : "atk") : "spa";
    const defenseKey = selected.category === "Physical" ? "def" : "spd";
    let modifier = effectiveness * stage(attacker.boosts[attackKey]) / stage(defender.boosts[defenseKey]);
    if (selected.name === "Body Press") modifier *= attacker.def / Math.max(1, attacker.atk);
    if (attacker.status === "burn" && selected.category === "Physical" && selected.name !== "Facade") modifier *= .5;
    if (defender.ability === "Marvel Scale" && defender.status) modifier /= 1.5;
    if (duel.weather === "snow" && defender.types.includes("Ice")) modifier /= 1.5;
    if (duel.weather === "sand" && selected.category === "Special" && defender.types.includes("Rock")) modifier /= 1.5;
    if (attacker.ability === "Frost Chorus" && soundMoves.has(selected.name)) modifier *= 1.3;
    if (attacker.ability === "Overgrow" && attacker.hp <= attacker.maxHp / 3 && selected.type === "Grass") modifier *= 1.5;
    if (attacker.ability === "Torrent" && attacker.hp <= attacker.maxHp / 3 && selected.type === "Water") modifier *= 1.5;
    if (attacker.ability === "Ember Bloom" && ["Grass", "Fire"].includes(selected.type)) modifier *= 1.2;
    if (attacker.ability === "Lantern Lure" && selected.type === "Ghost") modifier *= 1.2;
    if (selected.refrigerated) modifier *= 1.2;
    if (attacker.ability === "Flash Fire" && attacker.flashFire && selected.type === "Fire") modifier *= 1.5;
    if (defender.ability === "Seismic Sense" && selected.type === "Ground") modifier *= .75;
    if (defender.ability === "Eerie Armor" && ["Ghost", "Dark"].includes(selected.type)) modifier *= .75;
    if (defender.ability === "Filter" && effectiveness > 1) modifier *= .75;
    if (defender.ability === "Multiscale" && defender.hp === defender.maxHp) modifier *= .5;
    if (duel.sides[1 - side].veil) modifier *= .5;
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
    let damage = selected.name === "Night Shade" ? attacker.level : Math.max(1, Math.floor(selected.power * (.55 + attacker.level / 50) *
      (selected.category === "Physical" ? attacker.atk : attacker.spa) /
      Math.max(1, defender[defenseKey]) * modifier * (.9 + random() * .2)));
    if (defender.ability === "Sturdy" && defender.hp === defender.maxHp && damage >= defender.hp && defender.hp > 1) {
      damage = defender.hp - 1; say(`${defender.name} endured the hit with Sturdy!`);
    }
    const dealt = Math.min(defender.hp, damage);
    defender.hp -= dealt;
    say(`${attacker.name} used ${selected.name} for ${dealt} damage${effectiveness > 1 ? " — super effective!" : effectiveness < 1 ? " — not very effective." : "."}`);
    if (selected.name === "Starfall Wish") heal(attacker, dealt / (4 * attacker.maxHp), "after Starfall Wish");
    if (["Draining Kiss", "Giga Drain", "Drain Punch", "Horn Leech"].includes(selected.name)) {
      heal(attacker, dealt * (selected.name === "Draining Kiss" ? .75 : .5) / attacker.maxHp, "after draining HP");
    }
    if (selected.name === "Tectonic Shift") { duel.sides[1 - side].rocks = true; say("Stealth Rock was set on the opposing side."); }
    if (["Drowned Haunt", "Fire Spin", "Whirlpool", "Infestation", "Sand Tomb"].includes(selected.name) &&
        defender.hp > 0) {
      defender.trap = { turns: 4, source: attacker, name: selected.name };
      say(`${defender.name} was trapped by ${selected.name}.`);
    }
    if (defender.hp > 0 && defender.ability !== "Shield Dust") {
      if (selected.name === "Aurora Requiem" && random() < .2) boost(defender, "spe", -1, attacker);
      if (selected.name === "Timberfrost Charge" && random() < .2) setStatus(defender, "freeze");
      if (selected.name === "Brimstone Belch") {
        const roll = random();
        if (roll < .2) setStatus(defender, "toxic");
        else if (roll < .4) setStatus(defender, "burn");
      }
      if (["Bulldoze", "Rock Tomb", "Icy Wind"].includes(selected.name)) boost(defender, "spe", -1, attacker);
      if (["Rock Smash", "Liquidation"].includes(selected.name) && random() < (selected.name === "Rock Smash" ? .5 : .2)) {
        boost(defender, "def", -1, attacker);
      }
      if (["Struggle Bug", "Moonblast"].includes(selected.name) && (selected.name === "Struggle Bug" || random() < .3)) {
        boost(defender, "spa", -1, attacker);
      }
      if (["Acid", "Shadow Ball", "Earth Power", "Energy Ball"].includes(selected.name) && random() < .1) {
        boost(defender, "spd", -1, attacker);
      }
      if (["Poison Sting", "Sludge", "Sludge Bomb", "Smog"].includes(selected.name) && random() < .3) setStatus(defender, "poison");
      if (["Ember", "Flamethrower", "Fire Blast", "Lava Plume", "Scald", "Flame Wheel"].includes(selected.name) && random() < .1) setStatus(defender, "burn");
      if (["Powder Snow", "Ice Beam", "Blizzard", "Ice Fang", "Freeze-Dry"].includes(selected.name) && random() < .1) setStatus(defender, "freeze");
      if (["Dragon Breath", "Thunder Shock", "Discharge", "Thunderbolt"].includes(selected.name) && random() < .2) setStatus(defender, "paralysis");
      if (["Water Pulse", "Hurricane"].includes(selected.name) && random() < .2) { defender.confused = 3; say(`${defender.name} became confused.`); }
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
          (selected.name === "Astonish" && random() < .3))) {
      defender.flinched = true;
    }
    if (defender.ability === "Cursed Body" && defender.hp > 0 && random() < .3) {
      attacker.disabled = { name: selected.name, turns: 5 };
      say(`${defender.name}'s Cursed Body disabled ${selected.name}.`);
    }
    if (selected.name === "Flame Charge") boost(attacker, "spe", 1);
    if (selected.name === "Charge Beam" && random() < .7) boost(attacker, "spa", 1);
    if (["Draco Meteor", "Leaf Storm", "Overheat"].includes(selected.name)) boost(attacker, "spa", -2);
    if (selected.name === "Close Combat") { boost(attacker, "def", -1); boost(attacker, "spd", -1); }
    if (["Special Delivery", "U-turn"].includes(selected.name) && defender.hp > 0 && attacker.hp > 0 && !attacker.trap) {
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
    : ["Quick Attack", "Ice Shard", "Aqua Jet", "Shadow Sneak"].includes(monAt(side)?.moves[action?.index]?.name) ? 1 : 0;
  const currentSpeed = [0, 1].map((side) => speed(monAt(side), side));
  const order = [0, 1].sort((a, b) => priority(actions[b], b) - priority(actions[a], a) ||
    currentSpeed[b] - currentSpeed[a] || ((duel.turn % 2 ? a - b : b - a)));
  for (const side of order) {
    if (monAt(side)?.hp <= 0) continue;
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
    if (mon.hp > 0 && mon.trap && mon.ability !== "Magic Guard") {
      const damage = Math.min(mon.hp, Math.max(1, Math.floor(mon.maxHp / 8)));
      mon.hp -= damage; say(`${mon.name} took ${damage} damage from ${mon.trap.name}.`);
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
    if (mon.hp > 0 && duel.weather === "snow" && ["Evergreen", "Ice Body"].includes(mon.ability)) {
      heal(mon, mon.ability === "Evergreen" ? 1 / 8 : 1 / 16, `with ${mon.ability}`);
    }
    if (mon.hp > 0 && mon.status && mon.ability === "Shed Skin" && random() < 1 / 3) {
      mon.status = null; say(`${mon.name} shed its status condition.`);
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
  for (const field of duel.sides) ["tailwind", "fog", "mist", "veil"].forEach((name) => { if (field[name]) field[name]--; });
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
}

module.exports = { createDuel, resolveRound };
