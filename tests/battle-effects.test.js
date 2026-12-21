const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createDuel, resolveRound } = require("../rival-combat.js");

const source = fs.readFileSync(path.join(__dirname, "..", "battle-effects.js"), "utf8");

function move(name, type = "Normal", category = "Status") {
  return { name, type, category, power: category === "Status" ? 0 : 20, displayPower: 60 };
}

function creature(name, ability, moves, types = ["Normal"]) {
  return {
    id: name, moves,
    form: { name, abilities: [ability], types, hp: 100, atk: 100, def: 100, spa: 100, spd: 100, spe: name === "player" ? 100 : 50 }
  };
}

function element() {
  const children = new Map();
  const listeners = new Map();
  return {
    textContent: "", disabled: false,
    classList: { add() {}, remove() {} },
    replaceChildren() {}, append() {},
    addEventListener(type, callback) { listeners.set(type, callback); },
    click() { if (!this.disabled) listeners.get("click")?.(); },
    querySelector(selector) {
      if (!children.has(selector)) children.set(selector, element());
      return children.get(selector);
    }
  };
}

function battle(player, enemy, options = {}) {
  const elements = new Map();
  const buttons = Array.from({ length: 4 }, element);
  const logs = [];
  const saved = new Map([
    [player.id, { level: 50, ability: player.form.abilities[0], ...(options.hp === undefined ? {} : { hp: options.hp }) }],
    [enemy.id, { level: 50, ability: enemy.form.abilities[0] }]
  ]);
  let saves = 0;
  const state = {
    team: [player], playerIndex: 0, enemy, enemyLevel: 50, currentEvent: options.currentEvent || null,
    active: false, waiting: false, match: 0
  };
  const random = Object.create(Math);
  random.random = () => options.random ?? .5;
  const context = {
    state, Math: random, gameMode: options.gameMode || "quick",
    progress: { tonics: 0, orbs: options.orbs ?? 0, campaign: { unlockedCreatureIds: options.owned || [] } },
    document: { querySelectorAll: () => buttons, createElement: element },
    window: { setTimeout: (callback) => { callback(); return 1; } },
    $: (id) => {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    },
    creatureProgress: (entry) => saved.get(entry.id),
    currentLevel: (entry) => context.gameMode === "quick" ? 100 : saved.get(entry.id).level,
    creatureStats: (entry) => ({ form: entry.form, maxHp: 100, moves: entry.moves }),
    adventureHp: (entry) => saved.get(entry.id).hp ?? 100,
    typeEffectiveness: () => 1,
    calculateDamage: (attacker, a, defender, d, selectedMove) => {
      context.lastMoveType = selectedMove.type;
      return { damage: attacker === enemy ? (options.enemyDamage ?? 0) : 40, effectiveness: 2 };
    },
    startMatch() { state.active = true; state.waiting = false; },
    finishMatch() { state.active = false; state.waiting = false; },
    resetBattle() { state.active = false; },
    renderMoves() {}, renderSelection() {}, playerMove() {},
    updateHealth() {}, setCreature() {}, animateAttack() {}, saveProgress() { saves++; return true; },
    activeMatchLabel: (turn) => `Turn ${turn}`,
    addLog: (message) => logs.push(message)
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  context.installBattleEffects();
  context.startMatch();
  return {
    context, state, logs, elements, saved,
    get saves() { return saves; },
    async turn(index = 0) {
      context.playerMove(index);
      await new Promise((resolve) => setImmediate(resolve));
    }
  };
}

test("River Sovereign activates only after Water damage, once per entry", async () => {
  const g = battle(creature("player", "River Sovereign", [
    move("Rain Dance", "Water"), move("Water Gun", "Water", "Special")
  ]), creature("enemy", "Water Absorb", [move("Harden")]));
  await g.turn(0);
  await g.turn(1);
  assert.ok(!g.logs.some((entry) => entry.includes("gained momentum")));

  const mon = (name, ability, moves) => ({
    name, level: 50, types: ["Water"], ability, maxHp: 200,
    atk: 50, def: 100, spa: 50, spd: 100, spe: 50, moves
  });
  const duel = createDuel(["a", "b"], [[
    mon("river", "River Sovereign", [move("Water Gun", "Water", "Special")]),
    mon("backup", "Keen Eye", [move("Harden")])
  ], [mon("foe", "Keen Eye", [move("Harden")])]]);
  const turn = (a, b = 0) => {
    duel.submissions.set("a", a);
    duel.submissions.set("b", b);
    resolveRound(duel, () => .5);
  };
  turn(0);
  assert.equal(duel.teams[0][0].boosts.spe, 1);
  turn(0);
  assert.equal(duel.teams[0][0].boosts.spe, 1);
  turn({ kind: "switch", index: 1 });
  turn({ kind: "switch", index: 0 });
  turn(0);
  assert.equal(duel.teams[0][0].boosts.spe, 1);
  assert.equal(duel.log.filter((line) => line.includes("gained momentum")).length, 2);
});

test("new signature moves apply their specified chances without contact", async () => {
  for (const [name, type, stat, threshold] of [
    ["Sovereign Current", "Water", "Defense", .2],
    ["Undertow Thread", "Bug", "Speed", .3]
  ]) {
    for (const [random, expected] of [[threshold - .01, true], [threshold + .01, false]]) {
      const g = battle(creature("player", "Keen Eye", [move(name, type, "Physical")]),
        creature("enemy", "Flame Body", [move("Harden")]), { random });
      await g.turn();
      assert.equal(g.logs.some((entry) => entry.includes(`enemy's ${stat} fell`)), expected);
      assert.ok(!g.logs.some((entry) => entry.includes("player was burned")));
    }
  }
});

test("Water Bubble strengthens Water, resists Fire, and prevents burns", async () => {
  const offense = battle(creature("player", "Water Bubble", [move("Water Gun", "Water", "Special")]),
    creature("enemy", "Keen Eye", [move("Harden")]));
  await offense.turn();
  assert.equal(offense.state.enemyHp, 20);
  const defense = battle(creature("player", "Water Bubble", [move("Harden")]),
    creature("enemy", "Keen Eye", [move("Flamethrower", "Fire", "Special")]), { enemyDamage: 40, random: .05 });
  await defense.turn();
  assert.equal(defense.state.playerHp, 80);
  assert.ok(!defense.logs.some((entry) => entry.includes("player was burned")));
});

test("rival Sticky Web affects grounded switch-ins, Soak resets, and Outrage ends in confusion", () => {
  const mon = (name, types, moves) => ({
    name, level: 50, types, ability: "Keen Eye", maxHp: 200,
    atk: 50, def: 100, spa: 50, spd: 100, spe: 50, moves
  });
  const duel = createDuel(["a", "b"], [[mon("weaver", ["Water", "Bug"], [
    move("Sticky Web", "Bug"), move("Soak", "Water"), move("Outrage", "Dragon", "Physical")
  ])], [mon("foe", ["Normal"], [move("Harden")]), mon("backup", ["Fire"], [move("Harden")])]]);
  const turn = (a, b = 0) => {
    duel.submissions.set("a", a);
    duel.submissions.set("b", b);
    resolveRound(duel, () => 0);
  };
  turn(0);
  turn(1);
  assert.deepEqual(duel.teams[1][0].types, ["Water"]);
  turn(2, { kind: "switch", index: 1 });
  assert.equal(duel.teams[1][1].boosts.spe, -1);
  assert.deepEqual(duel.teams[1][0].types, ["Normal"]);
  assert.equal(duel.teams[0][0].outrageTurns, 1);
  turn(2);
  assert.equal(duel.teams[0][0].outrageTurns, 0);
  assert.ok(duel.teams[0][0].confused > 0);
});

test("Lilywake drains a quarter of damage and signature attacks can lower stats", async () => {
  const lily = battle(creature("player", "Rain Dish", [move("Lilywake", "Grass", "Special")]),
    creature("enemy", "Keen Eye", [move("Harden")]), { gameMode: "adventure", hp: 50, random: .2 });
  await lily.turn();
  assert.equal(lily.state.enemyHp, 60);
  assert.equal(lily.state.playerHp, 60);
  for (const [name, type, stat] of [["Mourning Current", "Ghost", "Special Attack"], ["Glacier Press", "Ice", "Speed"]]) {
    const g = battle(creature("player", "Keen Eye", [move(name, type, "Special")]),
      creature("enemy", "Keen Eye", [move("Harden")]), { random: .2 });
    await g.turn();
    assert.ok(g.logs.some((entry) => entry.includes(`enemy's ${stat} fell`)));
    const noDrop = battle(creature("player", "Keen Eye", [move(name, type, "Special")]),
      creature("enemy", "Keen Eye", [move("Harden")]), { random: .4 });
    await noDrop.turn();
    assert.ok(!noDrop.logs.some((entry) => entry.includes(`enemy's ${stat} fell`)));
  }
});

test("the new weather and defensive abilities affect battle", async () => {
  const thickFat = battle(creature("player", "Keen Eye", [move("Powder Snow", "Ice", "Special")]),
    creature("enemy", "Thick Fat", [move("Harden")]));
  await thickFat.turn();
  assert.equal(thickFat.state.enemyHp, 80);

  const rain = battle(creature("player", "Rain Dish", [move("Rain Dance", "Water")]),
    creature("enemy", "Keen Eye", [move("Harden")]), { gameMode: "adventure", hp: 50 });
  await rain.turn();
  assert.equal(rain.state.playerHp, 56);

  const hydration = battle(creature("player", "Hydration", [move("Rain Dance", "Water")]),
    creature("enemy", "Keen Eye", [move("Will-O-Wisp", "Fire")]), { random: .5 });
  await hydration.turn();
  assert.ok(hydration.logs.some((entry) => entry.includes("cured by Hydration")));

  const swift = creature("player", "Slush Rush", [move("Tackle", "Normal", "Physical")]);
  swift.form.spe = 40;
  const snow = battle(swift, creature("enemy", "Snow Warning", [move("Harden")]));
  await snow.turn();
  assert.ok(snow.logs.findIndex((entry) => entry.includes("player used Tackle")) <
    snow.logs.findIndex((entry) => entry.includes("enemy's Defense rose")));
});

test("rival Wishfoam heals and clears confusion without curing status, and Lilywake drains", () => {
  const mon = (name, selected, speed) => ({
    name, level: 50, types: ["Water"], ability: "Water Veil", maxHp: 100,
    atk: 100, def: 100, spa: 100, spd: 100, spe: speed, moves: [selected]
  });
  const passive = move("Harden");
  const duel = createDuel(["a", "b"], [[mon("A", move("Wishfoam", "Fairy"), 100)], [mon("B", passive, 50)]]);
  const user = duel.teams[0][0];
  user.hp = 50;
  user.status = "poison";
  user.confused = 1;
  duel.submissions.set("a", 0);
  duel.submissions.set("b", 0);
  resolveRound(duel, () => .5);
  assert.equal(user.hp, 63);
  assert.equal(user.confused, 0);
  assert.equal(user.status, "poison");
  user.moves = [move("Lilywake", "Grass", "Special")];
  user.status = null;
  user.hp = 50;
  const target = duel.teams[1][0];
  const before = target.hp;
  duel.submissions.set("a", 0);
  duel.submissions.set("b", 0);
  resolveRound(duel, () => .5);
  assert.equal(user.hp, 50 + Math.floor((before - target.hp) / 4));
});

test("orb catch chance increases with lower wild HP and failed throws use a turn", async () => {
  const g = battle(creature("player", "Keen Eye", [move("Tackle", "Normal", "Physical")]),
    creature("enemy", "Keen Eye", [move("Growl")]),
    { gameMode: "adventure", currentEvent: { type: "wild" }, orbs: 2, random: .4 });
  g.elements.get("use-orb").click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(g.state.active, true);
  assert.equal(g.context.progress.orbs, 1);
  assert.ok(g.logs.some((entry) => entry.includes("broke free")));
  assert.ok(g.logs.some((entry) => entry.includes("player's Attack fell")));
  await g.turn();
  assert.ok(g.state.enemyHp < 77);
  g.elements.get("use-orb").click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(g.state.active, false);
  assert.equal(g.state.caught, true);
  assert.equal(g.context.progress.orbs, 0);
});

test("orbs are unavailable in trainer battles, quick battles, and for owned Mon", () => {
  for (const options of [
    { gameMode: "adventure", currentEvent: { type: "trainer" }, orbs: 3 },
    { gameMode: "quick", currentEvent: { type: "wild" }, orbs: 3 },
    { gameMode: "adventure", currentEvent: { type: "wild" }, orbs: 3, owned: ["enemy"] },
    { gameMode: "adventure", currentEvent: { type: "wild" }, orbs: 0 }
  ]) {
    const g = battle(creature("player", "Keen Eye", [move("Tackle", "Normal", "Physical")]),
      creature("enemy", "Keen Eye", [move("Growl")]), options);
    assert.equal(g.elements.get("use-orb").disabled, true);
    g.elements.get("use-orb").click();
    assert.equal(g.context.progress.orbs, options.orbs);
  }
});

test("Refrigerate changes Normal attacks to Ice and boosts damage", async () => {
  const game = battle(creature("player", "Refrigerate", [move("Tackle", "Normal", "Physical")]),
    creature("enemy", "Keen Eye", [move("Harden")]));
  await game.turn();
  assert.equal(game.context.lastMoveType, "Ice");
  assert.equal(game.state.enemyHp, 52);
});

test("Filter reduces super-effective damage", async () => {
  const game = battle(creature("player", "Keen Eye", [move("Shadow Ball", "Ghost", "Special")]),
    creature("enemy", "Filter", [move("Harden")]));
  await game.turn();
  assert.equal(game.state.enemyHp, 70);
});

test("Levitate blocks Ground attacks", async () => {
  const game = battle(creature("player", "Keen Eye", [move("Earthquake", "Ground", "Physical")]),
    creature("enemy", "Levitate", [move("Harden")]));
  await game.turn();
  assert.equal(game.state.enemyHp, 100);
  assert.ok(game.logs.some((entry) => entry.includes("blocked Earthquake with Levitate")));
});

test("Soundproof blocks sound attacks", async () => {
  const game = battle(creature("player", "Keen Eye", [move("Aurora Requiem", "Ice", "Special")]),
    creature("enemy", "Soundproof", [move("Harden")]));
  await game.turn();
  assert.equal(game.state.enemyHp, 100);
  assert.ok(game.logs.some((entry) => entry.includes("blocked Aurora Requiem with Soundproof")));
});

test("Mirror Armor reflects an opposing stat drop", async () => {
  const game = battle(creature("player", "Keen Eye", [move("Growl")]),
    creature("enemy", "Mirror Armor", [move("Harden")]));
  await game.turn();
  assert.ok(game.logs.some((entry) => entry.includes("player's Attack fell")));
  assert.ok(game.logs.some((entry) => entry.includes("reflected the stat drop")));
});

test("White Smoke prevents a reflected stat drop", async () => {
  const game = battle(creature("player", "White Smoke", [move("Growl")]),
    creature("enemy", "Mirror Armor", [move("Harden")]));
  await game.turn();
  assert.ok(game.logs.some((entry) => entry.includes("White Smoke prevented")));
  assert.ok(!game.logs.some((entry) => entry.includes("player's Attack fell")));
});

test("provisional offensive abilities boost their move types", async () => {
  for (const [ability, name, type] of [
    ["Ember Bloom", "Flamethrower", "Fire"],
    ["Lantern Lure", "Shadow Ball", "Ghost"]
  ]) {
    const game = battle(creature("player", ability, [move(name, type, "Special")]),
      creature("enemy", "Keen Eye", [move("Harden")]));
    await game.turn();
    assert.equal(game.state.enemyHp, 52);
  }
});

test("Eerie Armor reduces Ghost damage", async () => {
  const game = battle(creature("player", "Keen Eye", [move("Shadow Ball", "Ghost", "Special")]),
    creature("enemy", "Eerie Armor", [move("Harden")]));
  await game.turn();
  assert.equal(game.state.enemyHp, 70);
});

test("Poison Heal can receive poison despite Poison typing", async () => {
  const game = battle(creature("player", "Poison Heal", [move("Harden")], ["Poison", "Fairy"]),
    creature("enemy", "Keen Eye", [move("Toxic", "Poison")]));
  await game.turn();
  assert.ok(game.logs.some((entry) => entry.includes("was badly poisoned")));
  assert.ok(game.logs.some((entry) => entry.includes("with Poison Heal")));
  assert.match(game.elements.get("player-element").textContent, /toxic/);
});

test("Magic Guard prevents binding residual damage", async () => {
  const game = battle(creature("player", "Magic Guard", [move("Harden")]),
    creature("enemy", "Keen Eye", [move("Whirlpool", "Water", "Special")]),
    { enemyDamage: 10, random: 0 });
  await game.turn();
  assert.equal(game.state.playerHp, 90);
  assert.ok(game.logs.some((entry) => entry.includes("was trapped by Whirlpool")));
  assert.ok(!game.logs.some((entry) => entry.includes("damage from Whirlpool")));
});

test("priority moves act before a faster opponent", async () => {
  const player = creature("player", "Keen Eye", [move("Ice Shard", "Ice", "Physical")]);
  const enemy = creature("enemy", "Keen Eye", [move("Tackle", "Normal", "Physical")]);
  player.form.spe = 10;
  enemy.form.spe = 200;
  const game = battle(player, enemy);
  await game.turn();
  const attacks = game.logs.filter((entry) => entry.includes(" used "));
  assert.match(attacks[0], /player used Ice Shard/);
});

test("recoil moves damage their user", async () => {
  const game = battle(creature("player", "Keen Eye", [move("Wood Hammer", "Grass", "Physical")]),
    creature("enemy", "Keen Eye", [move("Harden")]));
  await game.turn();
  assert.equal(game.state.playerHp, 87);
});

test("Toxic Spikes are shown on the opposing side", async () => {
  const game = battle(creature("player", "Keen Eye", [move("Toxic Spikes", "Poison")]),
    creature("enemy", "Keen Eye", [move("Harden")]));
  await game.turn();
  assert.match(game.elements.get("battle-conditions").textContent, /enemy Toxic Spikes \(1\)/);
});

test("adventure health carries into battle and is saved before reset", async () => {
  const player = creature("player", "Keen Eye", [move("Agility")]);
  const game = battle(player, creature("enemy", "Keen Eye", [move("Tackle", "Normal", "Physical")]),
    { gameMode: "adventure", hp: 40, enemyDamage: 10 });
  assert.equal(game.state.playerHp, 40);
  await game.turn();
  assert.equal(game.saved.get(player.id).hp, 30);
  assert.ok(game.saves > 0);
  game.context.resetBattle();
  assert.equal(game.saved.get(player.id).hp, 30);
});

test("quick battle neither uses nor changes adventure health", async () => {
  const player = creature("player", "Keen Eye", [move("Harden")]);
  const game = battle(player, creature("enemy", "Keen Eye", [move("Tackle", "Normal", "Physical")]),
    { hp: 10, enemyDamage: 10 });
  assert.equal(game.state.playerHp, 100);
  await game.turn();
  assert.equal(game.saved.get(player.id).hp, 10);
  assert.equal(game.saves, 0);
});

test("the fourteen new lines include their requested regular moves", () => {
  const data = fs.readFileSync(path.join(__dirname, "..", "new-mons.js"), "utf8");
  const lines = vm.runInNewContext(`${data}\nnewCreatures`);
  const expected = {
    "wind-courier": "Tackle|Growl|Gust|Quick Attack|Peck|Wing Attack|Pursuit Dive|Feather Dance|Agility|Aerial Ace|Brave Bird|Double-Edge|U-turn|Roost|Tailwind|Facade",
    "frost-swan": "Powder Snow|Growl|Peck|Icy Wind|Mist|Air Cutter|Aurora Beam|Feather Dance|Ice Shard|Air Slash|Hurricane|Blizzard|Ice Beam|Freeze-Dry|Roost|Aurora Veil|Perish Song",
    "deep-miner": "Scratch|Mud-Slap|Sand Attack|Rock Throw|Dig|Rock Tomb|Bulldoze|Sandstorm|Rock Slide|Harden|Stomping Tantrum|Earthquake|Stone Edge|Stealth Rock|Head Smash|Rock Polish|Body Press|Iron Defense",
    "wishing-star": "Tackle|Twister|Fairy Wind|Charm|Dragon Breath|Dragon Pulse|Draining Kiss|Wish|Moonlight|Dazzling Gleam|Dragon Dance|Moonblast|Draco Meteor|Calm Mind|Flamethrower|Thunderbolt|Cosmic Power",
    "sulfur-spring": "Poison Gas|Ember|Bubble|Smog|Poison Sting|Flame Wheel|Sludge|Clear Smog|Toxic|Mud Bomb|Fire Spin|Sludge Bomb|Flamethrower|Fire Blast|Earth Power|Toxic Spikes|Will-O-Wisp|Slack Off|Venoshock",
    "winter-grove": "Tackle|Leafage|Growl|Powder Snow|Leech Seed|Razor Leaf|Ice Shard|Ice Fang|Seed Bomb|Hail|Synthesis|Wood Hammer|Icicle Crash|Horn Leech|Swords Dance|Earthquake|Aurora Veil",
    "sunken-voyage": "Astonish|Water Gun|Withdraw|Bubble|Night Shade|Hex|Water Pulse|Shadow Sneak|Whirlpool|Confuse Ray|Brine|Shadow Ball|Hydro Pump|Scald|Hurricane|Rain Dance|Will-O-Wisp|Recover|Ice Beam",
    "terrasteel-line": "Scratch|Defense Curl|Mud-Slap|Metal Claw|Rollout|Dig|Bulldoze|Slash|Iron Defense|Iron Head|Faultbreaker|Earthquake|Body Press|Heavy Slam|Rock Slide|Knock Off",
    "orraculon-line": "Confusion|Growl|Reflect|Swift|Psybeam|Hypnosis|Psyshock|Light Screen|Cosmic Power|Extrasensory|Future Sight|Psychic|Orbital Alignment|Gravity|Calm Mind|Stored Power|Recover|Healing Wish",
    "havenna-line": "Confusion|Growl|Baby-Doll Eyes|Disarming Voice|Helping Hand|Psybeam|Reflect|Light Screen|Life Dew|Psyshock|Heal Pulse|Psychic|Safeguard|Calm Mind|Stored Power|Healing Wish|Haven Veil",
    "eclipse-lynx": "Astonish|Growl|Confusion|Quick Attack|Confuse Ray|Shadow Sneak|Psybeam|Hex|Psyshock|Will-O-Wisp|Shadow Ball|Agility|Eclipse Passage|Psychic|Calm Mind|Phantom Force|Future Sight|Destiny Bond|Moonlight",
    "masked-raven": "Peck|Leer|Confusion|Thief|Fake Tears|Assurance|Psybeam|Taunt|Torment|Psyshock|Foul Play|Masquerade Mind|Dark Pulse|Psychic|Trick|Nasty Plot|Future Sight|Roost|Memento",
    "mindfang-serpent": "Poison Sting|Leer|Confusion|Wrap|Acid|Glare|Psybeam|Venoshock|Poison Fang|Hypnosis|Acid Spray|Psyshock|Gastro Acid|Delirium Venom|Psychic|Sludge Bomb|Coil|Calm Mind|Future Sight|Sludge Wave",
    "falseleaf-line": "Struggle Bug|Leer|Bite|Sand Attack|Assurance|Bug Bite|Scary Face|Feint Attack|Taunt|Slash|Knock Off|Leech Life|Sucker Punch|Falseleaf Rend|Night Slash|X-Scissor|Agility|Lunge|Swords Dance|Throat Chop|Guillotine"
  };
  for (const [id, names] of Object.entries(expected)) {
    const line = lines.find((entry) => entry.id === id);
    for (const name of names.split("|")) {
      assert.ok(line.moves.some((entry) => entry[1] === name), `${id} is missing ${name}`);
    }
  }
});
