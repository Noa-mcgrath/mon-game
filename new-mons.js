const newCreatures = [
  {
    id: "wind-courier", unlock: "Woodland routes", description: "An eager sparrow grows into a dependable courier with a weathervane tail.",
    stages: [
      { level: 1, name: "Pipost", types: ["Normal", "Flying"], ability: "Keen Eye / Big Pecks · HA Pickup", abilities: ["Keen Eye", "Big Pecks", "Pickup"], hp: 42, atk: 48, def: 42, spa: 30, spd: 40, spe: 65, emoji: "🐦", tint: "#c79666" },
      { level: 16, name: "Parcelark", types: ["Normal", "Flying"], ability: "Keen Eye / Big Pecks · HA Pickup", abilities: ["Keen Eye", "Big Pecks", "Pickup"], hp: 62, atk: 74, def: 58, spa: 40, spd: 55, spe: 90, emoji: "🐦", tint: "#b7835d" },
      { level: 34, name: "Courivane", types: ["Normal", "Flying"], ability: "Keen Eye / Big Pecks · HA Tailwind Sense", abilities: ["Keen Eye", "Big Pecks", "Tailwind Sense"], hp: 80, atk: 100, def: 75, spa: 50, spd: 70, spe: 115, emoji: "🐦", tint: "#b47d59" }
    ],
    moves: [[1, "Tackle", "Normal", 12, "Physical"], [1, "Gust", "Flying", 14, "Special"], [7, "Quick Attack", "Normal", 15, "Physical"], [12, "Peck", "Flying", 14, "Physical"], [16, "Wing Attack", "Flying", 19, "Physical"], [22, "Aerial Ace", "Flying", 21, "Physical"], [30, "Brave Bird", "Flying", 29, "Physical"], [34, "Special Delivery", "Flying", 20, "Physical", 70]]
  },
  {
    id: "frost-swan", unlock: "Snowy routes", description: "A snowy cygnet becomes an aurora-winged singing swan.",
    stages: [
      { level: 1, name: "Flurrling", types: ["Ice"], ability: "Snow Cloak · HA Ice Body", abilities: ["Snow Cloak", "Ice Body"], hp: 42, atk: 35, def: 42, spa: 60, spd: 55, spe: 55, emoji: "🦢", tint: "#b6ddf7" },
      { level: 18, name: "Rimecygnet", types: ["Flying", "Ice"], ability: "Snow Cloak · HA Ice Body", abilities: ["Snow Cloak", "Ice Body"], hp: 61, atk: 45, def: 58, spa: 84, spd: 75, spe: 74, emoji: "🦢", tint: "#9bcdf2" },
      { level: 38, name: "Borealyre", types: ["Flying", "Ice"], ability: "Snow Cloak / Snow Warning · HA Frost Chorus", abilities: ["Snow Cloak", "Snow Warning", "Frost Chorus"], hp: 80, atk: 60, def: 75, spa: 115, spd: 95, spe: 95, emoji: "🦢", tint: "#b1d5fa" }
    ],
    moves: [[1, "Powder Snow", "Ice", 14, "Special"], [1, "Peck", "Flying", 14, "Physical"], [8, "Icy Wind", "Ice", 16, "Special"], [18, "Air Cutter", "Flying", 19, "Special"], [22, "Aurora Beam", "Ice", 20, "Special"], [27, "Air Slash", "Flying", 22, "Special"], [34, "Ice Beam", "Ice", 24, "Special"], [38, "Aurora Requiem", "Ice", 25, "Special", 90]]
  },
  {
    id: "deep-miner", unlock: "Rocky routes", description: "A pebble-backed mole grows into a living fault line.",
    stages: [
      { level: 1, name: "Pebmole", types: ["Ground"], ability: "Sand Veil · HA Sturdy", abilities: ["Sand Veil", "Sturdy"], hp: 52, atk: 60, def: 68, spa: 28, spd: 38, spe: 25, emoji: "🦔", tint: "#aa9380" },
      { level: 18, name: "Strataclaw", types: ["Rock", "Ground"], ability: "Sand Veil · HA Sturdy", abilities: ["Sand Veil", "Sturdy"], hp: 78, atk: 88, def: 98, spa: 36, spd: 53, spe: 36, emoji: "🦔", tint: "#967e6e" },
      { level: 40, name: "Tectodon", types: ["Rock", "Ground"], ability: "Sturdy / Sand Stream · HA Seismic Sense", abilities: ["Sturdy", "Sand Stream", "Seismic Sense"], hp: 105, atk: 120, def: 130, spa: 45, spd: 70, spe: 50, emoji: "🦔", tint: "#8e796a" }
    ],
    moves: [[1, "Scratch", "Normal", 12, "Physical"], [1, "Mud-Slap", "Ground", 16, "Special"], [8, "Rock Throw", "Rock", 17, "Physical"], [14, "Dig", "Ground", 22, "Physical"], [18, "Rock Tomb", "Rock", 19, "Physical"], [24, "Bulldoze", "Ground", 20, "Physical"], [30, "Rock Slide", "Rock", 21, "Physical"], [36, "Earthquake", "Ground", 28, "Physical"], [40, "Tectonic Shift", "Ground", 27, "Physical", 95]]
  },
  {
    id: "terrasteel-line", unlock: "Mineral caverns", description: "A curious ore-snuffling pup grows into an armored guardian of the underground.",
    stages: [
      { level: 1, name: "Ferrlet", types: ["Ground", "Steel"], ability: "Battle Armor / Sand Force · HA Rough Skin", abilities: ["Battle Armor", "Sand Force", "Rough Skin"], hp: 48, atk: 55, def: 58, spa: 25, spd: 38, spe: 38, emoji: "🦔", tint: "#a79a82" },
      { level: 18, name: "Boreback", types: ["Ground", "Steel"], ability: "Battle Armor / Sand Force · HA Rough Skin", abilities: ["Battle Armor", "Sand Force", "Rough Skin"], hp: 72, atk: 82, def: 92, spa: 32, spd: 55, spe: 48, emoji: "🦔", tint: "#918874" },
      { level: 38, name: "Terrasteel", types: ["Ground", "Steel"], ability: "Battle Armor / Sand Force · HA Rough Skin", abilities: ["Battle Armor", "Sand Force", "Rough Skin"], hp: 95, atk: 115, def: 125, spa: 40, spd: 75, spe: 60, emoji: "🦔", tint: "#7c7a72" }
    ],
    moves: [[1, "Scratch", "Normal", 12, "Physical"], [1, "Defense Curl", "Normal", 0, "Status"], [1, "Mud-Slap", "Ground", 16, "Special"], [8, "Metal Claw", "Steel", 18, "Physical"], [12, "Rollout", "Rock", 18, "Physical"], [18, "Dig", "Ground", 22, "Physical"], [18, "Bulldoze", "Ground", 20, "Physical"], [24, "Slash", "Normal", 21, "Physical"], [28, "Iron Defense", "Steel", 0, "Status"], [32, "Iron Head", "Steel", 25, "Physical"], [38, "Faultbreaker", "Ground", 25, "Physical", 85], [42, "Earthquake", "Ground", 28, "Physical"], [44, "Body Press", "Fighting", 22, "Physical"], [48, "Heavy Slam", "Steel", 24, "Physical"], [52, "Rock Slide", "Rock", 21, "Physical"], [56, "Knock Off", "Dark", 23, "Physical"]]
  },
  {
    id: "wishing-star", unlock: "High meadows", description: "A star-born hatchling becomes a constellation-winged guardian.",
    stages: [
      { level: 1, name: "Glimmlet", types: ["Dragon"], ability: "Natural Cure · HA Marvel Scale", abilities: ["Natural Cure", "Marvel Scale"], hp: 46, atk: 42, def: 48, spa: 60, spd: 55, spe: 42, emoji: "🐉", tint: "#c8b3ee" },
      { level: 30, name: "Wishdrake", types: ["Dragon", "Fairy"], ability: "Natural Cure · HA Marvel Scale", abilities: ["Natural Cure", "Marvel Scale"], hp: 68, atk: 58, def: 66, spa: 85, spd: 80, spe: 60, emoji: "🐉", tint: "#a99ae0" },
      { level: 50, name: "Astraelle", types: ["Dragon", "Fairy"], ability: "Natural Cure / Multiscale · HA Wishgranter", abilities: ["Natural Cure", "Multiscale", "Wishgranter"], hp: 90, atk: 75, def: 85, spa: 115, spd: 105, spe: 80, emoji: "🐉", tint: "#8885d2" }
    ],
    moves: [[1, "Tackle", "Normal", 12, "Physical"], [1, "Twister", "Dragon", 15, "Special"], [7, "Fairy Wind", "Fairy", 16, "Special"], [14, "Dragon Breath", "Dragon", 18, "Special"], [30, "Dragon Pulse", "Dragon", 22, "Special"], [32, "Wish", "Normal", 0, "Status"], [40, "Moonblast", "Fairy", 26, "Special"], [50, "Starfall Wish", "Fairy", 25, "Special", 90]]
  },
  {
    id: "sulfur-spring", unlock: "Volcanic routes", description: "A sulfur-pool frog grows into a steaming volcanic toad.",
    stages: [
      { level: 1, name: "Sulfrog", types: ["Poison"], ability: "Stench · HA Flash Fire", abilities: ["Stench", "Flash Fire"], hp: 52, atk: 38, def: 48, spa: 58, spd: 48, spe: 30, emoji: "🐸", tint: "#aabb50" },
      { level: 17, name: "Smolderoad", types: ["Poison", "Fire"], ability: "Stench · HA Flash Fire", abilities: ["Stench", "Flash Fire"], hp: 75, atk: 53, def: 69, spa: 82, spd: 68, spe: 44, emoji: "🐸", tint: "#97a243" },
      { level: 36, name: "Brimstoad", types: ["Poison", "Fire"], ability: "Stench / Flame Body · HA Brimstone Fumes", abilities: ["Stench", "Flame Body", "Brimstone Fumes"], hp: 100, atk: 70, def: 90, spa: 110, spd: 90, spe: 60, emoji: "🐸", tint: "#879343" }
    ],
    moves: [[1, "Ember", "Fire", 15, "Special"], [1, "Bubble", "Water", 14, "Special"], [7, "Poison Sting", "Poison", 14, "Physical"], [17, "Flame Wheel", "Fire", 19, "Physical"], [20, "Sludge", "Poison", 20, "Special"], [26, "Venoshock", "Poison", 23, "Special"], [32, "Flamethrower", "Fire", 24, "Special"], [36, "Brimstone Belch", "Poison", 25, "Special", 90]]
  },
  {
    id: "winter-grove", unlock: "Snowy forests", description: "A pine-sprouted fawn becomes the guardian of a winter grove.",
    stages: [
      { level: 1, name: "Sproutfawn", types: ["Grass"], ability: "Overgrow · HA Sap Sipper", abilities: ["Overgrow", "Sap Sipper"], hp: 46, atk: 62, def: 46, spa: 38, spd: 45, spe: 50, emoji: "🦌", tint: "#a4bf87" },
      { level: 18, name: "Rimebuck", types: ["Grass", "Ice"], ability: "Overgrow · HA Sap Sipper", abilities: ["Overgrow", "Sap Sipper"], hp: 67, atk: 88, def: 67, spa: 53, spd: 65, spe: 65, emoji: "🦌", tint: "#87a882" },
      { level: 36, name: "Evergrael", types: ["Grass", "Ice"], ability: "Overgrow / Snow Warning · HA Evergreen", abilities: ["Overgrow", "Snow Warning", "Evergreen"], hp: 90, atk: 115, def: 90, spa: 70, spd: 85, spe: 80, emoji: "🦌", tint: "#769f85" }
    ],
    moves: [[1, "Tackle", "Normal", 12, "Physical"], [1, "Leafage", "Grass", 15, "Physical"], [7, "Powder Snow", "Ice", 14, "Special"], [18, "Razor Leaf", "Grass", 19, "Physical"], [22, "Ice Fang", "Ice", 20, "Physical"], [28, "Hail", "Ice", 0, "Status"], [30, "Wood Hammer", "Grass", 28, "Physical"], [34, "Icicle Crash", "Ice", 24, "Physical"], [36, "Timberfrost Charge", "Grass", 27, "Physical", 95]]
  },
  {
    id: "sunken-voyage", unlock: "Foggy waterways", description: "A lost sail-ray becomes a spectral ship of the deep.",
    stages: [
      { level: 1, name: "Wreckling", types: ["Ghost", "Water"], ability: "Cursed Body · HA Swift Swim", abilities: ["Cursed Body", "Swift Swim"], hp: 50, atk: 34, def: 48, spa: 60, spd: 55, spe: 40, emoji: "🦈", tint: "#7cc9bd" },
      { level: 20, name: "Galleray", types: ["Ghost", "Water"], ability: "Cursed Body · HA Swift Swim", abilities: ["Cursed Body", "Swift Swim"], hp: 72, atk: 47, def: 66, spa: 85, spd: 77, spe: 57, emoji: "🦈", tint: "#5eacaa" },
      { level: 38, name: "Phantomast", types: ["Ghost", "Water"], ability: "Cursed Body / Swift Swim · HA Phantom Fog", abilities: ["Cursed Body", "Swift Swim", "Phantom Fog"], hp: 95, atk: 60, def: 85, spa: 115, spd: 100, spe: 75, emoji: "🦈", tint: "#4b9d99" }
    ],
    moves: [[1, "Astonish", "Ghost", 15, "Physical"], [1, "Water Gun", "Water", 16, "Special"], [10, "Bubble", "Water", 14, "Special"], [20, "Hex", "Ghost", 21, "Special"], [24, "Water Pulse", "Water", 19, "Special"], [30, "Rain Dance", "Water", 0, "Status"], [32, "Shadow Ball", "Ghost", 25, "Special"], [36, "Hydro Pump", "Water", 29, "Special"], [38, "Drowned Haunt", "Ghost", 25, "Special", 90]]
  }
];

const additionalMoves = {
  "wind-courier": [
    [3, "Growl", "Normal", 0, "Status"], [19, "Pursuit Dive", "Flying", 20, "Physical", 60],
    [20, "Feather Dance", "Flying", 0, "Status"], [24, "Agility", "Psychic", 0, "Status"],
    [38, "Double-Edge", "Normal", 29, "Physical"], [40, "U-turn", "Bug", 20, "Physical"],
    [42, "Roost", "Flying", 0, "Status"], [44, "Tailwind", "Flying", 0, "Status"], [46, "Facade", "Normal", 20, "Physical"]
  ],
  "frost-swan": [
    [3, "Growl", "Normal", 0, "Status"], [9, "Mist", "Ice", 0, "Status"],
    [20, "Feather Dance", "Flying", 0, "Status"], [24, "Ice Shard", "Ice", 15, "Physical"],
    [40, "Hurricane", "Flying", 25, "Special"], [42, "Blizzard", "Ice", 28, "Special"],
    [44, "Freeze-Dry", "Ice", 25, "Special"], [46, "Roost", "Flying", 0, "Status"],
    [48, "Aurora Veil", "Ice", 0, "Status"], [50, "Perish Song", "Normal", 0, "Status"]
  ],
  "deep-miner": [
    [5, "Sand Attack", "Ground", 0, "Status"], [20, "Sandstorm", "Rock", 0, "Status"],
    [21, "Harden", "Normal", 0, "Status"], [26, "Stomping Tantrum", "Ground", 21, "Physical"],
    [42, "Stone Edge", "Rock", 27, "Physical"], [43, "Stealth Rock", "Rock", 0, "Status"],
    [44, "Head Smash", "Rock", 30, "Physical"], [45, "Rock Polish", "Rock", 0, "Status"],
    [46, "Body Press", "Fighting", 22, "Physical"], [47, "Iron Defense", "Steel", 0, "Status"]
  ],
  "terrasteel-line": [
    [4, "Sand Attack", "Ground", 0, "Status"], [10, "Rollout", "Rock", 18, "Physical"],
    [14, "Metal Claw", "Steel", 18, "Physical"], [20, "Stealth Rock", "Rock", 0, "Status"],
    [26, "Stomping Tantrum", "Ground", 21, "Physical"], [34, "Stone Edge", "Rock", 27, "Physical"],
    [40, "Sandstorm", "Ground", 0, "Status"], [46, "Heavy Slam", "Steel", 24, "Physical"],
    [50, "Earthquake", "Ground", 28, "Physical"], [54, "Knock Off", "Dark", 23, "Physical"]
  ],
  "wishing-star": [
    [10, "Charm", "Fairy", 0, "Status"], [31, "Draining Kiss", "Fairy", 20, "Special"],
    [34, "Moonlight", "Fairy", 0, "Status"], [36, "Dazzling Gleam", "Fairy", 23, "Special"],
    [38, "Dragon Dance", "Dragon", 0, "Status"], [52, "Draco Meteor", "Dragon", 29, "Special"],
    [54, "Calm Mind", "Psychic", 0, "Status"], [56, "Flamethrower", "Fire", 24, "Special"],
    [58, "Thunderbolt", "Electric", 26, "Special"], [60, "Cosmic Power", "Psychic", 0, "Status"]
  ],
  "sulfur-spring": [
    [1, "Poison Gas", "Poison", 0, "Status"], [4, "Smog", "Poison", 15, "Special"],
    [19, "Clear Smog", "Poison", 18, "Special"], [22, "Toxic", "Poison", 0, "Status"],
    [24, "Mud Bomb", "Ground", 20, "Special"], [28, "Fire Spin", "Fire", 16, "Special"],
    [38, "Sludge Bomb", "Poison", 25, "Special"], [40, "Fire Blast", "Fire", 29, "Special"],
    [42, "Earth Power", "Ground", 25, "Special"], [44, "Toxic Spikes", "Poison", 0, "Status"],
    [46, "Will-O-Wisp", "Fire", 0, "Status"], [48, "Slack Off", "Normal", 0, "Status"]
  ],
  "winter-grove": [
    [3, "Growl", "Normal", 0, "Status"], [10, "Leech Seed", "Grass", 0, "Status"],
    [20, "Ice Shard", "Ice", 15, "Physical"], [24, "Seed Bomb", "Grass", 22, "Physical"],
    [26, "Synthesis", "Grass", 0, "Status"], [38, "Horn Leech", "Grass", 22, "Physical"],
    [40, "Swords Dance", "Normal", 0, "Status"], [42, "Earthquake", "Ground", 28, "Physical"],
    [44, "Aurora Veil", "Ice", 0, "Status"]
  ],
  "sunken-voyage": [
    [4, "Withdraw", "Water", 0, "Status"], [12, "Night Shade", "Ghost", 20, "Special"],
    [21, "Shadow Sneak", "Ghost", 18, "Physical"], [22, "Whirlpool", "Water", 16, "Special"],
    [26, "Confuse Ray", "Ghost", 0, "Status"], [28, "Brine", "Water", 20, "Special"],
    [40, "Scald", "Water", 22, "Special"], [42, "Hurricane", "Flying", 25, "Special"],
    [44, "Will-O-Wisp", "Fire", 0, "Status"], [46, "Recover", "Normal", 0, "Status"],
    [48, "Ice Beam", "Ice", 24, "Special"]
  ]
};

newCreatures.forEach((creature) => {
  creature.moves.push(...additionalMoves[creature.id]);
  creature.moves.sort((a, b) => a[0] - b[0]);
});
