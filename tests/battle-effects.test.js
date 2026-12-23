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
  const weatherVisuals = [];
  const enemyTeam = options.enemyTeam || [enemy];
  const saved = new Map([
    [player.id, { level: 50, ability: player.form.abilities[0], ...(options.hp === undefined ? {} : { hp: options.hp }),
      ...(options.heldItem ? { heldItem: options.heldItem } : {}) }],
    [enemy.id, { level: 50, ability: enemy.form.abilities[0], ...(options.enemyHeldItem ? { heldItem: options.enemyHeldItem } : {}) }]
  ]);
  let saves = 0;
  const state = {
    team: [player], playerIndex: 0, enemy, enemyLevel: 50, currentEvent: options.currentEvent || null,
    active: false, waiting: false, match: 0
  };
  const random = Object.create(Math);
  random.random = () => options.random ?? .5;
  const context = {
    state, creatures: enemyTeam, Math: random, gameMode: options.gameMode || "quick",
    battle3d: { setWeather: (kind) => weatherVisuals.push(kind) },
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
      return { damage: enemyTeam.includes(attacker) ? (options.enemyDamage ?? 0) : 40, effectiveness: 2 };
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
    context, state, logs, elements, saved, weatherVisuals,
    get saves() { return saves; },
    async turn(index = 0) {
      context.playerMove(index);
      await new Promise((resolve) => setImmediate(resolve));
    }
  };
}

test("gym leader teams enter in order and award victory only after the last Mon", async () => {
  const player = creature("player", "Keen Eye", [move("Strike", "Normal", "Physical")]);
  const first = creature("first", "Keen Eye", [move("Tackle", "Normal", "Physical")]);
  const second = creature("second", "Snow Warning", [move("Tackle", "Normal", "Physical")]);
  const g = battle(player, first, {
    gameMode: "adventure", enemyDamage: 10, enemyTeam: [first, second],
    currentEvent: { type: "gym", opponentName: "Gym Leader", enemyTeam: ["first", "second"] }
  });
  await g.turn();
  await g.turn();
  await g.turn();
  assert.equal(g.state.active, true);
  assert.equal(g.state.enemy.id, "second");
  assert.equal(g.state.enemyHp, 100);
  assert.equal(g.state.playerHp, 80, "the replacement does not attack on the defeated Mon's turn");
  assert.ok(g.logs.includes("Snow began."), "the replacement's entry ability activates");
  for (let turn = 0; turn < 3; turn++) await g.turn();
  assert.equal(g.state.active, false);
  assert.ok(g.logs.includes("Gym Leader sent out second!"));
});

test("entry hazards can defeat successive gym team members", async () => {
  const player = creature("player", "Keen Eye", [move("Stealth Rock", "Rock"), move("Strike", "Normal", "Physical")]);
  const team = ["first", "second", "third"].map((name) => creature(name, "Keen Eye", [move("Splash")]));
  const g = battle(player, team[0], {
    gameMode: "adventure", enemyTeam: team,
    currentEvent: { type: "gym", opponentName: "Gym Leader", enemyTeam: team.map((mon) => mon.id) }
  });
  await g.turn(0);
  g.context.typeEffectiveness = () => 8;
  for (let turn = 0; turn < 3; turn++) await g.turn(1);
  assert.equal(g.state.active, false);
  assert.ok(g.logs.includes("Stealth Rock dealt 100 damage to second."));
  assert.ok(g.logs.includes("Stealth Rock dealt 100 damage to third."));
});

test("regional weather starts Adventure battles and can be overridden by an entry ability", async () => {
  const water = creature("player", "Keen Eye", [move("Water Gun", "Water", "Special")]);
  const foe = creature("enemy", "Keen Eye", [move("Harden")]);
  const event = { terrain: { weather: "rain" } };
  const rainy = battle(water, foe, { gameMode: "adventure", currentEvent: event });
  assert.ok(rainy.logs.includes("Rain began."));
  assert.equal(rainy.weatherVisuals.at(-1), "rain");
  await rainy.turn();
  assert.equal(rainy.state.enemyHp, 40, "rain boosts Water damage by 50%");

  const snow = battle(water, creature("enemy", "Snow Warning", [move("Harden")]),
    { gameMode: "adventure", currentEvent: event });
  assert.ok(snow.logs.indexOf("Snow began.") > snow.logs.indexOf("Rain began."));
  assert.equal(snow.weatherVisuals.at(-1), "snow", "entry abilities also replace the visual weather");
  await snow.turn();
  assert.equal(snow.state.enemyHp, 60, "the entry ability replaced the rain");

  const quick = battle(water, foe, { currentEvent: event });
  assert.ok(!quick.logs.includes("Rain began."), "Quick Battle does not inherit regional weather");

  const duration = battle(creature("player", "Keen Eye", [move("Harden")]), foe,
    { gameMode: "adventure", currentEvent: event });
  for (let turn = 0; turn < 4; turn++) await duration.turn();
  assert.ok(!duration.logs.includes("The rain ended."));
  await duration.turn();
  assert.ok(duration.logs.includes("The rain ended."), "regional weather lasts five turns");
  assert.equal(duration.weatherVisuals.at(-1), undefined, "expired weather clears its visual effect");
});

test("Luminieve's snow and Wishlight work without refreshing existing snow in local and rival battles", async () => {
  const snowstar = move("Snowstar Promise", "Light", "Special");
  const guide = move("Guiding Gleam", "Light");
  const local = battle(creature("player", "Wishlight", [snowstar, guide]),
    creature("enemy", "Keen Eye", [move("Splash")]), { gameMode: "adventure", hp: 40, currentEvent: { terrain: { weather: "rain" } } });
  await local.turn(0);
  assert.equal(local.state.playerHp, 46);
  assert.ok(local.logs.includes("Snow began."));
  await local.turn(0);
  for (let turn = 0; turn < 3; turn++) await local.turn(1);
  assert.ok(local.logs.includes("The snow ended."), "a second hit does not refresh snow");
  assert.ok(local.logs.some((entry) => entry.includes("accuracy rose")));
  const missed = battle(creature("player", "Wishlight", [snowstar]),
    creature("enemy", "Keen Eye", [move("Splash")]));
  missed.context.calculateDamage = () => ({ damage: 0, effectiveness: 0 });
  await missed.turn();
  assert.ok(!missed.logs.includes("Snow began."));

  const mon = (name, ability, moves) => ({
    name, level: 50, types: ["Normal"], ability, maxHp: 200,
    atk: 50, def: 100, spa: 50, spd: 100, spe: name === "user" ? 100 : 50, moves
  });
  const duel = createDuel(["a", "b"], [[mon("user", "Wishlight", [snowstar, guide])], [mon("foe", "Keen Eye", [move("Splash")])]]);
  duel.teams[0][0].hp = 100;
  duel.weather = "rain";
  duel.weatherTurns = 3;
  for (const index of [0, 0, 1, 1, 1]) {
    duel.submissions.set("a", index);
    duel.submissions.set("b", 0);
    resolveRound(duel, () => .5);
  }
  assert.equal(duel.weather, null);
  assert.equal(duel.teams[0][0].hp, 160);
  assert.equal(duel.teams[0][0].boosts.accuracy, 3);
  assert.equal(duel.log.filter((entry) => entry === "Snow began.").length, 1);
});

test("Radiant Ray lowers Special Attack with its specified chance in local and rival battles", async () => {
  for (const [random, expected] of [[.19, true], [.21, false]]) {
    const ray = move("Radiant Ray", "Light", "Special");
    const local = battle(creature("player", "Keen Eye", [ray]),
      creature("enemy", "Keen Eye", [move("Splash")]), { random });
    await local.turn();
    assert.equal(local.logs.some((entry) => entry.includes("enemy's Special Attack fell")), expected);
    const mon = (name, moves) => ({ name, level: 50, types: ["Normal"], ability: "Keen Eye", maxHp: 200,
      atk: 50, def: 100, spa: 50, spd: 100, spe: 50, moves });
    const duel = createDuel(["a", "b"], [[mon("user", [ray])], [mon("foe", [move("Splash")])]]);
    duel.submissions.set("a", 0);
    duel.submissions.set("b", 0);
    resolveRound(duel, () => random);
    assert.equal(duel.teams[1][0].boosts.spa, expected ? -1 : 0);
  }
});

test("Heartstring Spark protects for the current turn and Heart Circuit heals only after Electric damage", async () => {
  const spark = move("Heartstring Spark", "Electric", "Special");
  const fairy = move("Fairy Wind", "Fairy", "Special");
  const local = battle(creature("player", "Heart Circuit", [spark, fairy]),
    creature("enemy", "Keen Eye", [move("Growl")]), { gameMode: "adventure", hp: 40 });
  await local.turn(0);
  assert.equal(local.state.playerHp, 46);
  assert.ok(local.logs.some((entry) => entry.includes("protected from the stat drop by Heartstring Spark")));
  await local.turn(1);
  assert.equal(local.state.playerHp, 46);
  assert.ok(local.logs.some((entry) => entry.includes("player's Attack fell")));

  const blocked = battle(creature("player", "Heart Circuit", [spark]),
    creature("enemy", "Lightning Rod", [move("Growl")]), { gameMode: "adventure", hp: 40 });
  await blocked.turn();
  assert.equal(blocked.state.playerHp, 40);
  assert.ok(!blocked.logs.some((entry) => entry.includes("protected from the stat drop by Heartstring Spark")));
  const immune = battle(creature("player", "Heart Circuit", [spark]),
    creature("enemy", "Keen Eye", [move("Growl")]), { gameMode: "adventure", hp: 40 });
  immune.context.calculateDamage = () => ({ damage: 0, effectiveness: 0 });
  await immune.turn();
  assert.equal(immune.state.playerHp, 40);
  assert.ok(!immune.logs.some((entry) => entry.includes("protected from the stat drop by Heartstring Spark")));

  const mon = (name, ability, moves, types = ["Normal"]) => ({
    name, level: 50, types, ability, maxHp: 200,
    atk: 50, def: 100, spa: 50, spd: 100, spe: name === "user" ? 100 : 50, moves
  });
  const duel = createDuel(["a", "b"], [[mon("user", "Heart Circuit", [spark, fairy])], [mon("foe", "Keen Eye", [move("Growl")])]]);
  duel.teams[0][0].hp = 100;
  for (const index of [0, 1]) {
    duel.submissions.set("a", index);
    duel.submissions.set("b", 0);
    resolveRound(duel, () => .5);
  }
  assert.equal(duel.teams[0][0].hp, 112);
  assert.equal(duel.teams[0][0].boosts.atk, -1);
  assert.ok(duel.log.some((entry) => entry.includes("protected from the stat drop by Heartstring Spark")));
  const ground = createDuel(["a", "b"], [[mon("user", "Heart Circuit", [spark])], [mon("foe", "Keen Eye", [move("Growl")], ["Ground"])]]);
  ground.teams[0][0].hp = 100;
  ground.submissions.set("a", 0);
  ground.submissions.set("b", 0);
  resolveRound(ground, () => .5);
  assert.equal(ground.teams[0][0].hp, 100);
  assert.equal(ground.teams[0][0].boosts.atk, -1);

  const slow = mon("user", "Heart Circuit", [spark]);
  slow.spe = 10;
  const early = createDuel(["a", "b"], [[slow], [mon("foe", "Keen Eye", [move("Growl")])]]);
  early.submissions.set("a", 0);
  early.submissions.set("b", 0);
  resolveRound(early, () => .5);
  assert.equal(early.teams[0][0].boosts.atk, -1, "earlier stat drops are not reversed");

  const electric = battle(creature("player", "Heart Circuit", [move("Thunder Shock", "Electric", "Special")]),
    creature("enemy", "Keen Eye", [move("Splash")]), { gameMode: "adventure", hp: 40 });
  await electric.turn();
  assert.equal(electric.state.playerHp, 46, "other Electric moves also activate Heart Circuit");
});

function wardenCombatant(name, ability, moves, types = ["Normal"]) {
  return { name, ability, moves, types, level: 50, maxHp: 500,
    atk: 100, def: 100, spa: 100, spd: 100, spe: name === "user" ? 100 : 50 };
}

function wardenRound(duel, a = 0, b = 0, random = .5) {
  duel.submissions.set("a", a);
  duel.submissions.set("b", b);
  resolveRound(duel, () => random);
}

test("Starveil reduces only the first direct hit per entry in local and rival battles", async () => {
  for (const category of ["Physical", "Special"]) {
    const local = battle(creature("player", "Starveil", [move("Splash")]),
      creature("enemy", "Keen Eye", [move("Test", "Normal", category)]), { enemyDamage: 40 });
    await local.turn();
    assert.equal(local.state.playerHp, 70);
    await local.turn();
    assert.equal(local.state.playerHp, 30);
    const immune = battle(creature("player", "Starveil", [move("Splash")]),
      creature("enemy", "Keen Eye", [move("Test", "Normal", category)]));
    await immune.turn();
    assert.ok(!immune.logs.some((entry) => entry.includes("softened the hit with Starveil")));
  }
  const duel = createDuel(["a", "b"], [[
    wardenCombatant("user", "Starveil", [move("Splash")]),
    wardenCombatant("backup", "Keen Eye", [move("Splash")])
  ], [wardenCombatant("foe", "Keen Eye", [
    move("Test", "Normal", "Special"), move("Toxic"), move("Ghost test", "Ghost", "Special")
  ])]]);
  wardenRound(duel, 0, 1);
  assert.equal(duel.teams[0][0].starveilUsed, undefined, "poison damage does not consume Starveil");
  wardenRound(duel, 0, 2);
  assert.equal(duel.teams[0][0].starveilUsed, undefined, "an immunity does not consume Starveil");
  wardenRound(duel);
  assert.equal(duel.teams[0][0].starveilUsed, true);
  wardenRound(duel);
  assert.equal(duel.log.filter((line) => line.includes("softened the hit with Starveil")).length, 1);
  wardenRound(duel, { kind: "switch", index: 1 });
  wardenRound(duel, { kind: "switch", index: 0 });
  assert.equal(duel.log.filter((line) => line.includes("softened the hit with Starveil")).length, 2);
});

test("Astral Requiem clears only its own entry hazards and requires damage", async () => {
  const requiem = move("Astral Requiem", "Ghost", "Special");
  for (const damages of [true, false]) {
    const local = battle(creature("player", "Starveil", [requiem]),
      creature("enemy", "Keen Eye", [move("Splash")]));
    if (!damages) local.context.calculateDamage = () => ({ damage: 0, effectiveness: 0 });
    await local.turn();
    assert.equal(local.logs.some((line) => line.includes("cleared its side's entry hazards")), damages);
    const duel = createDuel(["a", "b"], [[wardenCombatant("user", "Starveil", [requiem])],
      [wardenCombatant("foe", "Keen Eye", [move("Splash")], damages ? ["Ghost"] : ["Normal"])]]);
    Object.assign(duel.sides[0], { spikes: 3, toxicSpikes: 2, rocks: true, stickyWeb: true, veil: 3, safeguard: 3 });
    Object.assign(duel.sides[1], { spikes: 2, toxicSpikes: 1, rocks: true, stickyWeb: true });
    duel.weather = "rain";
    duel.weatherTurns = 3;
    duel.misty = 3;
    wardenRound(duel);
    assert.equal(duel.sides[0].spikes, damages ? 0 : 3);
    assert.equal(duel.sides[0].toxicSpikes, damages ? 0 : 2);
    assert.equal(duel.sides[0].rocks, !damages);
    assert.equal(duel.sides[0].stickyWeb, !damages);
    assert.equal(duel.sides[0].veil, 2);
    assert.equal(duel.sides[0].safeguard, 2);
    assert.equal(duel.sides[1].rocks, true);
    assert.equal(duel.sides[1].spikes, 2);
    assert.equal(duel.sides[1].toxicSpikes, 1);
    assert.equal(duel.sides[1].stickyWeb, true);
    assert.equal(duel.weather, "rain");
    assert.equal(duel.misty, 2);
  }
});

test("Zenith Rampart has a 50% self Defense boost even against Shield Dust and is noncontact", async () => {
  const rampart = move("Zenith Rampart", "Light", "Physical");
  for (const [random, expected] of [[.49, true], [.5, false]]) {
    const local = battle(creature("player", "Horizon Bastion", [rampart]),
      creature("enemy", "Shield Dust", [move("Splash")]), { random });
    await local.turn();
    assert.equal(local.logs.some((line) => line.includes("player's Defense rose")), expected);
    const duel = createDuel(["a", "b"], [[wardenCombatant("user", "Horizon Bastion", [rampart])],
      [wardenCombatant("foe", "Shield Dust", [move("Splash")])]]);
    wardenRound(duel, 0, 0, random);
    assert.equal(duel.teams[0][0].boosts.def, expected ? 1 : 0);
  }
  const local = battle(creature("player", "Horizon Bastion", [rampart]),
    creature("enemy", "Static", [move("Splash")]), { random: .1 });
  await local.turn();
  assert.ok(!local.logs.some((line) => line.includes("was paralyzed")));
  const immune = battle(creature("player", "Horizon Bastion", [rampart]),
    creature("enemy", "Keen Eye", [move("Splash")]), { random: .1 });
  immune.context.calculateDamage = () => ({ damage: 0, effectiveness: 0 });
  await immune.turn();
  assert.ok(!immune.logs.some((line) => line.includes("Defense rose")));
  const single = battle(creature("player", "Horizon Bastion", [move("Splash")]),
    creature("enemy", "Keen Eye", [move("Test", "Normal", "Physical")]), { enemyDamage: 40 });
  await single.turn();
  assert.equal(single.state.playerHp, 60, "Horizon Bastion never protects its user");
});

test("Bloomfire heals a quarter of actual damage without burning or healing on absorption", async () => {
  const bloomfire = move("Bloomfire", "Fire", "Special");
  const local = battle(creature("player", "Rekindling Grace", [bloomfire]),
    creature("enemy", "Keen Eye", [move("Splash")]), { gameMode: "adventure", hp: 40, random: .05 });
  local.context.calculateDamage = () => ({ damage: 400, effectiveness: 1 });
  await local.turn();
  assert.equal(local.state.playerHp, 65, "overkill heals from the target's 100 remaining HP, not 400 damage");
  assert.ok(!local.logs.some((line) => line.includes("was burned")));
  const blocked = battle(creature("player", "Rekindling Grace", [bloomfire]),
    creature("enemy", "Flash Fire", [move("Splash")]), { gameMode: "adventure", hp: 40 });
  await blocked.turn();
  assert.equal(blocked.state.playerHp, 40);
  const duel = createDuel(["a", "b"], [[wardenCombatant("user", "Rekindling Grace", [bloomfire])],
    [wardenCombatant("foe", "Keen Eye", [move("Splash")])]]);
  duel.teams[0][0].hp = 100;
  duel.teams[1][0].hp = 8;
  wardenRound(duel, 0, 0, .05);
  assert.equal(duel.teams[0][0].hp, 102);
  assert.equal(duel.teams[1][0].status, null);
});

test("Rekindling Grace waits for eligible Fire damage and resets only on reentry", async () => {
  const bloomfire = move("Bloomfire", "Fire", "Special");
  const local = battle(creature("player", "Rekindling Grace", [bloomfire]),
    creature("enemy", "Keen Eye", [move("Toxic")]));
  local.context.calculateDamage = () => ({ damage: 8, effectiveness: 1 });
  await local.turn();
  assert.ok(!local.logs.some((line) => line.includes("was cured by Rekindling Grace")));
  await local.turn();
  await local.turn();
  assert.equal(local.logs.filter((line) => line.includes("was cured by Rekindling Grace")).length, 1);
  const duel = createDuel(["a", "b"], [[
    wardenCombatant("user", "Rekindling Grace", [bloomfire, move("Fairy Wind", "Fairy", "Special")]),
    wardenCombatant("backup", "Keen Eye", [move("Splash")])
  ], [wardenCombatant("foe", "Flash Fire", [move("Splash")])]]);
  const user = duel.teams[0][0];
  const foe = duel.teams[1][0];
  wardenRound(duel);
  assert.equal(user.rekindlingGraceUsed, undefined);
  user.status = "toxic";
  user.toxicTurns = 2;
  user.confused = 2;
  user.boosts.spa = -1;
  wardenRound(duel, 1);
  assert.equal(user.status, "toxic", "Fairy damage does not activate the ability");
  assert.equal(user.rekindlingGraceUsed, undefined);
  user.confused = 2;
  wardenRound(duel);
  assert.equal(user.status, "toxic", "absorbed Fire does not activate the ability");
  foe.ability = "Keen Eye";
  user.confused = 2;
  wardenRound(duel);
  assert.equal(user.status, null);
  assert.equal(user.toxicTurns, 0);
  assert.equal(user.sleepTurns, 0);
  assert.equal(user.rekindlingGraceUsed, true);
  assert.ok(user.confused > 0, "confusion is not cured");
  assert.equal(user.boosts.spa, -1, "stat drops are not cured");
  user.status = "poison";
  wardenRound(duel, 1);
  wardenRound(duel);
  assert.equal(user.status, "poison", "a second status remains until reentry");
  wardenRound(duel, { kind: "switch", index: 1 });
  wardenRound(duel, { kind: "switch", index: 0 });
  wardenRound(duel);
  assert.equal(user.status, null);
});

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

test("Light type matchups apply in rival battles", () => {
  const matchupLog = (attackType, defendType) => {
    const combatant = (name, type, moveType) => ({
      name, level: 50, types: [type], ability: "Keen Eye", maxHp: 500,
      atk: 100, def: 100, spa: 100, spd: 100, spe: name === "attacker" ? 100 : 1,
      moves: [move(`${moveType} test`, moveType, "Special")]
    });
    const duel = createDuel(["a", "b"], [[combatant("attacker", attackType, attackType)],
      [combatant("defender", defendType, "Normal")]]);
    duel.submissions.set("a", 0);
    duel.submissions.set("b", 0);
    resolveRound(duel, () => .5);
    return duel.log.find((line) => line.includes("attacker used"));
  };
  assert.match(matchupLog("Light", "Dark"), /super effective/);
  assert.match(matchupLog("Light", "Steel"), /not very effective/);
  assert.match(matchupLog("Light", "Ice"), /not very effective/);
  assert.match(matchupLog("Steel", "Light"), /super effective/);
  assert.match(matchupLog("Ice", "Light"), /super effective/);
});

test("move damage waits for the visual impact and a reset cancels pending battle changes", async () => {
  const g = battle(creature("player", "Refrigerate", [move("Tackle", "Normal", "Physical")]),
    creature("enemy", "Keen Eye", [move("Harden")]));
  const playback = [];
  g.context.animateAttack = (side, selected, options) => new Promise((resolve) => {
    playback.push({ side, selected, options, resolve });
  });
  g.context.playerMove(0);
  assert.equal(g.state.enemyHp, 100);
  assert.equal(playback[0].selected.type, "Ice");
  assert.equal(playback[0].options.missed, false);
  playback[0].resolve();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(g.state.enemyHp, 52);
  assert.equal(playback[1].side, "enemy");
  g.context.resetBattle();
  playback[1].resolve();
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(!g.logs.some((entry) => entry.includes("enemy's Defense rose")));
  assert.equal(g.state.active, false);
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

test("Light signature secondary effects have the drafted thresholds in local and rival battles", async () => {
  for (const [name, category, field, changed, threshold] of [
    ["Suncrest Roar", "Special", "spd", "Special Defense fell", .2],
    ["Aurora Cascade", "Special", "spa", "Special Attack fell", .3],
    ["Cathedral Break", "Physical", "def", "Defense fell", .2],
    ["Sunlace", "Special", "spe", "Speed fell", .3],
    ["Caustic Gleam", "Special", "poison", "was poisoned", .2],
    ["Vigil Flame", "Special", "burn", "was burned", .2]
  ]) {
    for (const [random, expected] of [[threshold - .01, true], [threshold + .01, false]]) {
      const local = battle(creature("player", "Keen Eye", [move(name, "Light", category)]),
        creature("enemy", "Keen Eye", [move("Splash")]), { random });
      await local.turn();
      assert.equal(local.logs.some((entry) => entry.includes(changed)), expected, `${name}: local ${random}`);
      const mon = (label, moves) => ({
        name: label, level: 50, types: ["Normal"], ability: "Keen Eye", maxHp: 500,
        atk: 50, def: 100, spa: 50, spd: 100, spe: label === "user" ? 100 : 50, moves
      });
      const duel = createDuel(["a", "b"], [[mon("user", [move(name, "Light", category)])], [mon("foe", [move("Splash")])]]);
      duel.submissions.set("a", 0);
      duel.submissions.set("b", 0);
      resolveRound(duel, () => random);
      const target = duel.teams[1][0];
      assert.equal(["poison", "burn"].includes(field) ? target.status === field : target.boosts[field] === -1,
        expected, `${name}: rival ${random}`);
    }
  }
});

test("Dawn Mend and Promise Glow heal a quarter, and only Promise Glow removes confusion", async () => {
  for (const name of ["Dawn Mend", "Promise Glow"]) {
    const local = battle(creature("player", "Keen Eye", [move(name, "Light")]),
      creature("enemy", "Keen Eye", [move("Splash")]), { gameMode: "adventure", hp: 40 });
    await local.turn();
    assert.equal(local.state.playerHp, 65, name);
    const mon = (label, moves) => ({
      name: label, level: 50, types: ["Normal"], ability: "Keen Eye", maxHp: 100,
      atk: 50, def: 100, spa: 50, spd: 100, spe: 50, moves
    });
    const duel = createDuel(["a", "b"], [[mon("healer", [move(name, "Light")])], [mon("foe", [move("Splash")])]]);
    duel.teams[0][0].hp = 40;
    duel.teams[0][0].confused = 3;
    duel.submissions.set("a", 0);
    duel.submissions.set("b", 0);
    resolveRound(duel, () => .9);
    assert.equal(duel.teams[0][0].hp, 65, name);
    assert.equal(duel.teams[0][0].confused, name === "Promise Glow" ? 0 : 2);
  }
});

test("Trailflash pivots only after damage and Clear Body blocks its opponent's Light stat drops", () => {
  const mon = (name, ability, moves, types = ["Normal"]) => ({
    name, level: 50, types, ability, maxHp: 500,
    atk: 50, def: 100, spa: 50, spd: 100, spe: name === "runner" ? 100 : 50, moves
  });
  for (const random of [.5, 1]) {
    const duel = createDuel(["a", "b"], [[
      mon("runner", "Keen Eye", [move("Trailflash", "Light", "Special")]),
      mon("backup", "Keen Eye", [move("Splash")])
    ], [mon("foe", "Keen Eye", [move("Splash")])]]);
    duel.submissions.set("a", 0);
    duel.submissions.set("b", 0);
    resolveRound(duel, () => random);
    assert.equal(duel.active[0], random === .5 ? 1 : 0);
  }
  const duel = createDuel(["a", "b"], [[mon("runner", "Keen Eye", [move("Suncrest Roar", "Light", "Special")])],
    [mon("foe", "Clear Body", [move("Splash")])]]);
  duel.submissions.set("a", 0);
  duel.submissions.set("b", 0);
  resolveRound(duel, () => .1);
  assert.equal(duel.teams[1][0].boosts.spd, 0);
  assert.ok(duel.log.some((entry) => entry.includes("Clear Body")));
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

test("held items apply combat boosts, berries, defense, and critical force", async () => {
  const cinder = battle(creature("player", "Keen Eye", [move("Ember", "Fire", "Special")]),
    creature("enemy", "Keen Eye", [move("Harden")]), {
      gameMode: "adventure", hp: 40, heldItem: "cinderBerry", random: .5
    });
  await cinder.turn();
  assert.equal(cinder.state.enemyHp, 52, "the Cinder Berry boosts the Fire move and is consumed");
  assert.equal(cinder.saved.get("player").heldItem, null);

  const prism = battle(creature("player", "Keen Eye", [move("Strike", "Normal", "Physical")]),
    creature("enemy", "Keen Eye", [move("Harden")]), { heldItem: "prismLens", random: .1 });
  await prism.turn();
  assert.equal(prism.state.enemyHp, 40, "Prism Lens grants critical force");

  const bastion = battle(creature("player", "Keen Eye", [move("Strike", "Normal", "Physical")]),
    creature("enemy", "Keen Eye", [move("Harden")]), {
      enemyHeldItem: "bastionBerry", random: .5
    });
  bastion.context.typeEffectiveness = () => 2;
  await bastion.turn();
  assert.equal(bastion.state.enemyHp, 60);

  const feather = battle(creature("player", "Keen Eye", [move("Harden")]),
    creature("enemy", "Keen Eye", [move("Harden")]), { heldItem: "softFeather" });
  await feather.turn();
  assert.equal(feather.state.active, true);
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
