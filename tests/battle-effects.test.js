const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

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

test("the eight new lines include their requested regular moves", () => {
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
    "terrasteel-line": "Scratch|Defense Curl|Mud-Slap|Metal Claw|Rollout|Dig|Bulldoze|Slash|Iron Defense|Iron Head|Faultbreaker|Earthquake|Body Press|Heavy Slam|Rock Slide|Knock Off"
  };
  for (const [id, names] of Object.entries(expected)) {
    const line = lines.find((entry) => entry.id === id);
    for (const name of names.split("|")) {
      assert.ok(line.moves.some((entry) => entry[1] === name), `${id} is missing ${name}`);
    }
  }
});
