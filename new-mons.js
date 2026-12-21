const newCreatures = [
  {
    id: "river-sovereign", unlock: "Waterways", description: "A playful river wyrm grows into a serpentine guardian of rivers and rainfall.",
    stages: [
      { level: 1, name: "Rillisk", types: ["Water", "Dragon"], ability: "Torrent / River Sovereign · HA Marvel Scale", abilities: ["Torrent", "River Sovereign", "Marvel Scale"], hp: 50, atk: 60, def: 48, spa: 48, spd: 45, spe: 40, emoji: "🐉", tint: "#5aaac1" },
      { level: 24, name: "Torrasil", types: ["Water", "Dragon"], ability: "Torrent / River Sovereign · HA Marvel Scale", abilities: ["Torrent", "River Sovereign", "Marvel Scale"], hp: 72, atk: 85, def: 68, spa: 68, spd: 65, spe: 57, emoji: "🐉", tint: "#398fae" },
      { level: 48, name: "Cataragon", types: ["Water", "Dragon"], ability: "Torrent / River Sovereign · HA Marvel Scale", abilities: ["Torrent", "River Sovereign", "Marvel Scale"], hp: 95, atk: 115, def: 90, spa: 90, spd: 85, spe: 75, emoji: "🐉", tint: "#287f9e" }
    ],
    stageEvolutionMoves: { Torrasil: "Whirlpool", Cataragon: "Sovereign Current" },
    moves: [[1, "Water Gun", "Water", 16, "Special"], [1, "Wrap", "Normal", 12, "Physical"], [5, "Twister", "Dragon", 15, "Special"], [9, "Aqua Ring", "Water", 0, "Status"], [13, "Aqua Jet", "Water", 15, "Physical"], [17, "Dragon Breath", "Dragon", 19, "Special"], [21, "Water Pulse", "Water", 19, "Special"], [24, "Whirlpool", "Water", 16, "Special"], [28, "Dragon Tail", "Dragon", 19, "Physical"], [32, "Aqua Tail", "Water", 23, "Physical"], [36, "Rain Dance", "Water", 0, "Status"], [40, "Dragon Pulse", "Dragon", 24, "Special"], [44, "Dragon Dance", "Dragon", 0, "Status"], [48, "Sovereign Current", "Water", 25, "Physical", 90], [52, "Coil", "Poison", 0, "Status"], [56, "Hydro Pump", "Water", 29, "Special"], [60, "Dragon Rush", "Dragon", 27, "Physical"], [64, "Outrage", "Dragon", 30, "Physical"], [68, "Hurricane", "Flying", 28, "Special"]]
  },
  {
    id: "current-weaver", unlock: "Waterways", description: "A bubble-carrying water skater weaves silk into floating homes and swift currents.",
    stages: [
      { level: 1, name: "Dewskiff", types: ["Water", "Bug"], ability: "Water Bubble / Swarm · HA Swift Swim", abilities: ["Water Bubble", "Swarm", "Swift Swim"], hp: 40, atk: 50, def: 40, spa: 35, spd: 40, spe: 65, emoji: "🪲", tint: "#54aab5" },
      { level: 19, name: "Rillweave", types: ["Water", "Bug"], ability: "Water Bubble / Swarm · HA Swift Swim", abilities: ["Water Bubble", "Swarm", "Swift Swim"], hp: 57, atk: 78, def: 60, spa: 50, spd: 60, spe: 88, emoji: "🪲", tint: "#358f9e" },
      { level: 40, name: "Skimmerach", types: ["Water", "Bug"], ability: "Water Bubble / Swarm · HA Swift Swim", abilities: ["Water Bubble", "Swarm", "Swift Swim"], hp: 75, atk: 105, def: 80, spa: 65, spd: 80, spe: 110, emoji: "🪲", tint: "#287388" }
    ],
    stageEvolutionMoves: { Rillweave: "Bubble Beam", Skimmerach: "Undertow Thread" },
    moves: [[1, "Water Gun", "Water", 16, "Special"], [1, "String Shot", "Bug", 0, "Status"], [4, "Struggle Bug", "Bug", 16, "Special"], [8, "Quick Attack", "Normal", 15, "Physical"], [12, "Aqua Jet", "Water", 15, "Physical"], [16, "Bug Bite", "Bug", 19, "Physical"], [19, "Bubble Beam", "Water", 19, "Special"], [23, "Aqua Ring", "Water", 0, "Status"], [27, "Skitter Smack", "Bug", 21, "Physical"], [31, "Sticky Web", "Bug", 0, "Status"], [35, "Razor Shell", "Water", 22, "Physical"], [39, "U-turn", "Bug", 21, "Physical"], [40, "Undertow Thread", "Bug", 24, "Physical", 80], [44, "Liquidation", "Water", 24, "Physical"], [48, "Lunge", "Bug", 24, "Physical"], [52, "Agility", "Psychic", 0, "Status"], [56, "Leech Life", "Bug", 24, "Physical"], [60, "Soak", "Water", 0, "Status"], [64, "Hydro Pump", "Water", 29, "Special"]]
  },
  {
    id: "drifting-garden", unlock: "Waterways", description: "A playful otter tends floating gardens and can become a wetland guardian or a spectral guide.",
    stages: [
      { level: 1, name: "Sprigpup", types: ["Water", "Grass"], ability: "Torrent / Water Absorb · HA Rain Dish", abilities: ["Torrent", "Water Absorb", "Rain Dish"], hp: 50, atk: 38, def: 50, spa: 55, spd: 55, spe: 40, emoji: "🦦", tint: "#74b9a2" },
      { level: 18, name: "Reedrafter", types: ["Water", "Grass"], ability: "Torrent / Water Absorb · HA Rain Dish", abilities: ["Torrent", "Water Absorb", "Rain Dish"], hp: 75, atk: 52, def: 72, spa: 80, spd: 77, spe: 50, emoji: "🦦", tint: "#5da78f" }
    ],
    branches: {
      leaf: { level: 18, name: "Bloomarsh", types: ["Water", "Grass"], ability: "Torrent / Water Absorb · HA Rain Dish", abilities: ["Torrent", "Water Absorb", "Rain Dish"], hp: 100, atk: 65, def: 95, spa: 105, spd: 100, spe: 60, emoji: "🦦", tint: "#508e72" },
      dusk: { level: 18, name: "Mourndrift", types: ["Water", "Ghost"], ability: "Water Absorb / Cursed Body · HA Infiltrator", abilities: ["Water Absorb", "Cursed Body", "Infiltrator"], hp: 85, atk: 60, def: 80, spa: 115, spd: 110, spe: 75, emoji: "🦦", tint: "#6d9dab" }
    },
    stageEvolutionMoves: { Reedrafter: "Water Pulse" },
    branchMoves: {
      leaf: [[0, "Lilywake", "Grass", 24, "Special", 80], [42, "Energy Ball", "Grass", 25, "Special"], [46, "Synthesis", "Grass", 0, "Status"], [50, "Muddy Water", "Water", 26, "Special"], [54, "Leech Seed", "Grass", 0, "Status"], [58, "Leaf Storm", "Grass", 29, "Special"]],
      dusk: [[0, "Mourning Current", "Ghost", 24, "Special", 80], [42, "Hex", "Ghost", 21, "Special"], [46, "Will-O-Wisp", "Fire", 0, "Status"], [50, "Shadow Ball", "Ghost", 25, "Special"], [54, "Strength Sap", "Grass", 0, "Status"], [58, "Phantom Force", "Ghost", 27, "Physical"]]
    },
    moves: [[1, "Water Gun", "Water", 16, "Special"], [1, "Tail Whip", "Normal", 0, "Status"], [4, "Absorb", "Grass", 12, "Special"], [8, "Quick Attack", "Normal", 15, "Physical"], [12, "Aqua Ring", "Water", 0, "Status"], [16, "Mega Drain", "Grass", 16, "Special"], [18, "Water Pulse", "Water", 19, "Special"], [22, "Grass Knot", "Grass", 20, "Special"], [26, "Life Dew", "Water", 0, "Status"], [30, "Giga Drain", "Grass", 22, "Special"], [34, "Rain Dance", "Water", 0, "Status"], [38, "Surf", "Water", 25, "Special"], [62, "Hydro Pump", "Water", 29, "Special"]]
  },
  {
    id: "glacier-sentinel", unlock: "Snowy pass", description: "A friendly walrus pup grows into a glacier-collared guardian of its group.",
    stages: [
      { level: 1, name: "Chillusk", types: ["Water", "Ice"], ability: "Thick Fat / Ice Body · HA Slush Rush", abilities: ["Thick Fat", "Ice Body", "Slush Rush"], hp: 60, atk: 48, def: 55, spa: 40, spd: 48, spe: 25, emoji: "🦭", tint: "#a9d0e6" },
      { level: 20, name: "Tuskerry", types: ["Water", "Ice"], ability: "Thick Fat / Ice Body · HA Slush Rush", abilities: ["Thick Fat", "Ice Body", "Slush Rush"], hp: 85, atk: 75, def: 80, spa: 52, spd: 68, spe: 35, emoji: "🦭", tint: "#7ea5c3" },
      { level: 42, name: "Borealrus", types: ["Water", "Ice"], ability: "Thick Fat / Ice Body · HA Slush Rush", abilities: ["Thick Fat", "Ice Body", "Slush Rush"], hp: 115, atk: 100, def: 110, spa: 65, spd: 90, spe: 45, emoji: "🦭", tint: "#6886a6" }
    ],
    stageEvolutionMoves: { Tuskerry: "Ice Fang", Borealrus: "Glacier Press" },
    moves: [[1, "Water Gun", "Water", 16, "Special"], [1, "Growl", "Normal", 0, "Status"], [4, "Powder Snow", "Ice", 14, "Special"], [8, "Defense Curl", "Normal", 0, "Status"], [12, "Ice Shard", "Ice", 15, "Physical"], [16, "Brine", "Water", 20, "Special"], [20, "Ice Fang", "Ice", 20, "Physical"], [24, "Aurora Beam", "Ice", 20, "Special"], [28, "Body Slam", "Normal", 24, "Physical"], [32, "Aqua Tail", "Water", 23, "Physical"], [36, "Snowscape", "Ice", 0, "Status"], [40, "Crunch", "Dark", 23, "Physical"], [42, "Glacier Press", "Ice", 25, "Physical", 85], [46, "Liquidation", "Water", 24, "Physical"], [50, "Iron Defense", "Steel", 0, "Status"], [54, "Icicle Crash", "Ice", 24, "Physical"], [58, "Rest", "Psychic", 0, "Status"], [62, "Blizzard", "Ice", 28, "Special"], [66, "Double-Edge", "Normal", 29, "Physical"]]
  },
  {
    id: "tidewish", unlock: "Waterways", description: "A gentle sea slug grows flowing frills and comforting wish-filled bubbles.",
    friendshipEvolution: true, friendshipFinalLevel: 32,
    stages: [
      { level: 1, name: "Bubblush", types: ["Water", "Fairy"], ability: "Water Veil / Hydration · HA Friend Guard", abilities: ["Water Veil", "Hydration", "Friend Guard"], hp: 50, atk: 30, def: 40, spa: 55, spd: 60, spe: 35, emoji: "🐚", tint: "#efbcd4" },
      { level: 17, name: "Frillune", types: ["Water", "Fairy"], ability: "Water Veil / Hydration · HA Friend Guard", abilities: ["Water Veil", "Hydration", "Friend Guard"], hp: 75, atk: 38, def: 60, spa: 78, spd: 90, spe: 48, emoji: "🐚", tint: "#d8bee3" },
      { level: 32, name: "Nudilune", types: ["Water", "Fairy"], ability: "Water Veil / Hydration · HA Friend Guard", abilities: ["Water Veil", "Hydration", "Friend Guard"], hp: 100, atk: 45, def: 80, spa: 105, spd: 120, spe: 60, emoji: "🐚", tint: "#d8c6e8" }
    ],
    evolutionMoves: [[0, "Wishfoam", "Fairy", 0, "Status"]],
    stageEvolutionMoves: { Frillune: "Bubble Beam" },
    moves: [[1, "Water Gun", "Water", 16, "Special"], [1, "Charm", "Fairy", 0, "Status"], [4, "Fairy Wind", "Fairy", 16, "Special"], [8, "Sweet Kiss", "Fairy", 0, "Status"], [12, "Aqua Ring", "Water", 0, "Status"], [16, "Disarming Voice", "Fairy", 18, "Special"], [17, "Bubble Beam", "Water", 19, "Special"], [21, "Life Dew", "Water", 0, "Status"], [25, "Draining Kiss", "Fairy", 20, "Special"], [29, "Mist", "Ice", 0, "Status"], [33, "Water Pulse", "Water", 19, "Special"], [37, "Safeguard", "Normal", 0, "Status"], [41, "Dazzling Gleam", "Fairy", 23, "Special"], [45, "Surf", "Water", 25, "Special"], [49, "Helping Hand", "Normal", 0, "Status"], [53, "Moonblast", "Fairy", 26, "Special"], [57, "Recover", "Normal", 0, "Status"], [61, "Misty Terrain", "Fairy", 0, "Status"]]
  },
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
    id: "orraculon-line", unlock: "Starlight ruins", description: "A distracted stargazer grows from an orbital novice into a calm celestial guide.",
    stages: [
      { level: 1, name: "Glimlet", types: ["Psychic"], ability: "Synchronize · HA Magic Guard", abilities: ["Synchronize", "Magic Guard"], hp: 48, atk: 38, def: 45, spa: 70, spd: 60, spe: 52, emoji: "🔮", tint: "#9e91ce" },
      { level: 20, name: "Orbitelle", types: ["Psychic"], ability: "Synchronize · HA Magic Guard", abilities: ["Synchronize", "Magic Guard"], hp: 62, atk: 42, def: 62, spa: 96, spd: 82, spe: 70, emoji: "🔮", tint: "#897cc2" },
      { level: 42, name: "Orraculon", types: ["Psychic"], ability: "Synchronize · HA Magic Guard", abilities: ["Synchronize", "Magic Guard"], hp: 75, atk: 45, def: 80, spa: 120, spd: 110, spe: 90, emoji: "🔮", tint: "#7168b4" }
    ],
    moves: [[1, "Confusion", "Psychic", 18, "Special"], [1, "Growl", "Normal", 0, "Status"], [4, "Reflect", "Psychic", 0, "Status"], [8, "Swift", "Normal", 18, "Special"], [12, "Psybeam", "Psychic", 20, "Special"], [16, "Hypnosis", "Psychic", 0, "Status"], [20, "Psyshock", "Psychic", 22, "Special"], [24, "Light Screen", "Psychic", 0, "Status"], [28, "Cosmic Power", "Psychic", 0, "Status"], [32, "Extrasensory", "Psychic", 23, "Special"], [36, "Future Sight", "Psychic", 24, "Special"], [40, "Psychic", "Psychic", 26, "Special"], [42, "Orbital Alignment", "Psychic", 27, "Special", 85], [46, "Gravity", "Psychic", 0, "Status"], [50, "Calm Mind", "Psychic", 0, "Status"], [54, "Stored Power", "Psychic", 18, "Special"], [58, "Recover", "Normal", 0, "Status"], [64, "Healing Wish", "Psychic", 0, "Status"]]
  },
  {
    id: "havenna-line", unlock: "Quiet woodland paths", description: "A timid empath grows through trust into a quiet guardian of frightened companions.",
    friendshipEvolution: true,
    stages: [
      { level: 1, name: "Hushkit", types: ["Psychic"], ability: "Synchronize · HA Friend Guard", abilities: ["Synchronize", "Friend Guard"], hp: 58, atk: 32, def: 55, spa: 62, spd: 70, spe: 42, emoji: "🐇", tint: "#a58aab" },
      { level: 2, name: "Havenna", types: ["Psychic"], ability: "Synchronize · HA Friend Guard", abilities: ["Synchronize", "Friend Guard"], hp: 100, atk: 45, def: 85, spa: 90, spd: 115, spe: 55, emoji: "🐇", tint: "#927898" }
    ],
    moves: [[1, "Confusion", "Psychic", 18, "Special"], [1, "Growl", "Normal", 0, "Status"], [4, "Baby-Doll Eyes", "Fairy", 0, "Status"], [8, "Disarming Voice", "Fairy", 18, "Special"], [12, "Helping Hand", "Normal", 0, "Status"], [16, "Psybeam", "Psychic", 20, "Special"], [20, "Reflect", "Psychic", 0, "Status"], [24, "Light Screen", "Psychic", 0, "Status"], [28, "Life Dew", "Water", 0, "Status"], [32, "Psyshock", "Psychic", 22, "Special"], [36, "Heal Pulse", "Psychic", 0, "Status"], [40, "Psychic", "Psychic", 26, "Special"], [44, "Safeguard", "Normal", 0, "Status"], [48, "Calm Mind", "Psychic", 0, "Status"], [52, "Stored Power", "Psychic", 18, "Special"], [56, "Healing Wish", "Psychic", 0, "Status"], [2, "Haven Veil", "Psychic", 0, "Status", 0]]
  },
  {
    id: "eclipse-lynx", unlock: "Moonless woodlands", description: "A spectral kitten follows lost travelers and grows into a guardian of abandoned paths.",
    stages: [
      { level: 1, name: "Wispurr", types: ["Ghost", "Psychic"], ability: "Infiltrator · HA Levitate", abilities: ["Infiltrator", "Levitate"], hp: 48, atk: 40, def: 48, spa: 65, spd: 55, spe: 55, emoji: "🐈", tint: "#666178" },
      { level: 20, name: "Penumbral", types: ["Ghost", "Psychic"], ability: "Infiltrator · HA Levitate", abilities: ["Infiltrator", "Levitate"], hp: 65, atk: 55, def: 68, spa: 92, spd: 75, spe: 82, emoji: "🐈", tint: "#56506f" },
      { level: 42, name: "Eclipsynx", types: ["Ghost", "Psychic"], ability: "Infiltrator · HA Levitate", abilities: ["Infiltrator", "Levitate"], hp: 80, atk: 60, def: 75, spa: 120, spd: 95, spe: 100, emoji: "🐈", tint: "#46445e" }
    ],
    moves: [[1, "Astonish", "Ghost", 15, "Physical"], [1, "Growl", "Normal", 0, "Status"], [4, "Confusion", "Psychic", 18, "Special"], [8, "Quick Attack", "Normal", 15, "Physical"], [12, "Confuse Ray", "Ghost", 0, "Status"], [16, "Shadow Sneak", "Ghost", 18, "Physical"], [20, "Psybeam", "Psychic", 20, "Special"], [24, "Disable", "Normal", 0, "Status"], [28, "Psyshock", "Psychic", 22, "Special"], [32, "Will-O-Wisp", "Fire", 0, "Status"], [36, "Shadow Ball", "Ghost", 25, "Special"], [40, "Agility", "Psychic", 0, "Status"], [42, "Eclipse Passage", "Ghost", 24, "Special", 80], [46, "Psychic", "Psychic", 26, "Special"], [50, "Calm Mind", "Psychic", 0, "Status"], [54, "Phantom Force", "Ghost", 27, "Physical"], [58, "Future Sight", "Psychic", 24, "Special"], [62, "Destiny Bond", "Ghost", 0, "Status"], [66, "Moonlight", "Fairy", 0, "Status"]]
  },
  {
    id: "masked-raven", unlock: "Secret crossroads", description: "A watchful raven chick learns to turn secrets and misdirection into psychic illusions.",
    stages: [
      { level: 1, name: "Rooklet", types: ["Psychic", "Dark"], ability: "Keen Eye · HA Prankster", abilities: ["Keen Eye", "Prankster"], hp: 42, atk: 43, def: 38, spa: 65, spd: 48, spe: 65, emoji: "🐦", tint: "#554b72" },
      { level: 18, name: "Masquill", types: ["Psychic", "Dark"], ability: "Keen Eye · HA Prankster", abilities: ["Keen Eye", "Prankster"], hp: 58, atk: 55, def: 58, spa: 92, spd: 70, spe: 90, emoji: "🐦", tint: "#493f68" },
      { level: 38, name: "Corvoracle", types: ["Psychic", "Dark"], ability: "Keen Eye · HA Prankster", abilities: ["Keen Eye", "Prankster"], hp: 75, atk: 65, def: 75, spa: 115, spd: 90, spe: 105, emoji: "🐦", tint: "#3d365a" }
    ],
    moves: [[1, "Peck", "Flying", 14, "Physical"], [1, "Leer", "Normal", 0, "Status"], [4, "Confusion", "Psychic", 18, "Special"], [8, "Thief", "Dark", 18, "Physical"], [12, "Fake Tears", "Dark", 0, "Status"], [16, "Assurance", "Dark", 18, "Physical"], [18, "Psybeam", "Psychic", 20, "Special"], [22, "Taunt", "Dark", 0, "Status"], [26, "Torment", "Dark", 0, "Status"], [30, "Psyshock", "Psychic", 22, "Special"], [34, "Foul Play", "Dark", 25, "Physical"], [38, "Masquerade Mind", "Psychic", 24, "Special", 80], [42, "Dark Pulse", "Dark", 24, "Special"], [46, "Psychic", "Psychic", 26, "Special"], [50, "Trick", "Psychic", 0, "Status"], [54, "Nasty Plot", "Dark", 0, "Status"], [58, "Future Sight", "Psychic", 24, "Special"], [62, "Roost", "Flying", 0, "Status"], [66, "Memento", "Dark", 0, "Status"]]
  },
  {
    id: "mindfang-serpent", unlock: "Trance caverns", description: "A small venomous snake learns to bend perception with controlled psychic visions.",
    stages: [
      { level: 1, name: "Viplit", types: ["Poison", "Psychic"], ability: "Shed Skin · HA Corrosion", abilities: ["Shed Skin", "Corrosion"], hp: 52, atk: 48, def: 45, spa: 58, spd: 55, spe: 35, emoji: "🐍", tint: "#7e739c" },
      { level: 21, name: "Mesmobra", types: ["Poison", "Psychic"], ability: "Shed Skin · HA Corrosion", abilities: ["Shed Skin", "Corrosion"], hp: 72, atk: 62, def: 68, spa: 82, spd: 78, spe: 48, emoji: "🐍", tint: "#68618d" },
      { level: 43, name: "Oracobra", types: ["Poison", "Psychic"], ability: "Shed Skin · HA Corrosion", abilities: ["Shed Skin", "Corrosion"], hp: 85, atk: 70, def: 80, spa: 115, spd: 105, spe: 65, emoji: "🐍", tint: "#514c79" }
    ],
    moves: [[1, "Poison Sting", "Poison", 14, "Physical"], [1, "Leer", "Normal", 0, "Status"], [4, "Confusion", "Psychic", 18, "Special"], [8, "Wrap", "Normal", 18, "Physical"], [12, "Acid", "Poison", 18, "Special"], [16, "Glare", "Normal", 0, "Status"], [20, "Psybeam", "Psychic", 20, "Special"], [25, "Poison Fang", "Poison", 20, "Physical"], [29, "Hypnosis", "Psychic", 0, "Status"], [33, "Acid Spray", "Poison", 20, "Special"], [37, "Psyshock", "Psychic", 22, "Special"], [41, "Gastro Acid", "Poison", 0, "Status"], [43, "Delirium Venom", "Poison", 25, "Special", 85], [47, "Psychic", "Psychic", 26, "Special"], [51, "Sludge Bomb", "Poison", 25, "Special"], [55, "Coil", "Poison", 0, "Status"], [59, "Calm Mind", "Psychic", 0, "Status"], [63, "Future Sight", "Psychic", 24, "Special"], [67, "Sludge Wave", "Poison", 26, "Special"]]
  },
  {
    id: "falseleaf-line", unlock: "Leaf-strewn forests", description: "A leaf-camouflaged insect becomes a patient mantis that creates a convincing false silhouette.",
    stages: [
      { level: 1, name: "Niphide", types: ["Bug", "Dark"], ability: "Swarm / False Front · HA Tinted Lens", abilities: ["Swarm", "False Front", "Tinted Lens"], hp: 44, atk: 52, def: 48, spa: 28, spd: 38, spe: 50, emoji: "🍂", tint: "#6f5a62" },
      { level: 18, name: "Veilnymph", types: ["Bug", "Dark"], ability: "Swarm / False Front · HA Tinted Lens", abilities: ["Swarm", "False Front", "Tinted Lens"], hp: 61, atk: 86, def: 66, spa: 34, spd: 58, spe: 78, emoji: "🍂", tint: "#5f4c58" },
      { level: 39, name: "Gloamantis", types: ["Bug", "Dark"], ability: "Swarm / False Front · HA Tinted Lens", abilities: ["Swarm", "False Front", "Tinted Lens"], hp: 80, atk: 120, def: 85, spa: 40, spd: 75, spe: 110, emoji: "🍂", tint: "#4b3e4c" }
    ],
    moves: [[1, "Struggle Bug", "Bug", 18, "Special"], [1, "Leer", "Normal", 0, "Status"], [4, "Bite", "Dark", 18, "Physical"], [8, "Sand Attack", "Ground", 0, "Status"], [12, "Assurance", "Dark", 18, "Physical"], [15, "Bug Bite", "Bug", 18, "Physical"], [18, "Scary Face", "Normal", 0, "Status"], [18, "Feint Attack", "Dark", 18, "Physical"], [22, "Taunt", "Dark", 0, "Status"], [26, "Slash", "Normal", 21, "Physical"], [30, "Knock Off", "Dark", 23, "Physical"], [34, "Leech Life", "Bug", 22, "Physical"], [38, "Sucker Punch", "Dark", 20, "Physical"], [39, "Falseleaf Rend", "Bug", 25, "Physical", 85], [43, "Night Slash", "Dark", 22, "Physical"], [47, "X-Scissor", "Bug", 24, "Physical"], [51, "Agility", "Psychic", 0, "Status"], [55, "Lunge", "Bug", 22, "Physical"], [59, "Swords Dance", "Normal", 0, "Status"], [63, "Throat Chop", "Dark", 24, "Physical"], [67, "Guillotine", "Normal", 30, "Physical"]]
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
  "river-sovereign": [],
  "current-weaver": [],
  "drifting-garden": [],
  "glacier-sentinel": [],
  "tidewish": [],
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
  "orraculon-line": [
    [18, "Psych Up", "Normal", 0, "Status"], [22, "Gravity", "Psychic", 0, "Status"],
    [24, "Light Screen", "Psychic", 0, "Status"], [30, "Imprison", "Psychic", 0, "Status"],
    [34, "Shadow Ball", "Ghost", 25, "Special"], [38, "Energy Ball", "Grass", 25, "Special"],
    [44, "Dazzling Gleam", "Fairy", 23, "Special"], [48, "Trick Room", "Psychic", 0, "Status"],
    [52, "Thunderbolt", "Electric", 26, "Special"], [56, "Power Gem", "Rock", 23, "Special"]
  ],
  "havenna-line": [
    [20, "Life Dew", "Water", 0, "Status"], [24, "Safeguard", "Normal", 0, "Status"],
    [30, "Heal Pulse", "Psychic", 0, "Status"], [34, "Follow Me", "Normal", 0, "Status"],
    [38, "Dazzling Gleam", "Fairy", 23, "Special"], [42, "Shadow Ball", "Ghost", 25, "Special"],
    [46, "Draining Kiss", "Fairy", 20, "Special"], [50, "Baton Pass", "Normal", 0, "Status"],
    [54, "Wish", "Normal", 0, "Status"], [58, "Protect", "Normal", 0, "Status"]
  ],
  "eclipse-lynx": [
    [24, "Hex", "Ghost", 20, "Special"], [44, "Stored Power", "Psychic", 18, "Special"],
    [48, "Shadow Claw", "Ghost", 24, "Physical"], [52, "Psychic Noise", "Psychic", 23, "Special"],
    [56, "Dark Pulse", "Dark", 24, "Special"], [60, "Energy Ball", "Grass", 25, "Special"],
    [64, "Protect", "Normal", 0, "Status"], [68, "Rest", "Psychic", 0, "Status"]
  ],
  "masked-raven": [
    [40, "Stored Power", "Psychic", 18, "Special"], [44, "Shadow Ball", "Ghost", 25, "Special"],
    [48, "Air Slash", "Flying", 22, "Special"], [52, "Snarl", "Dark", 22, "Special"],
    [56, "Hyper Voice", "Normal", 25, "Special"], [60, "U-turn", "Bug", 20, "Physical"],
    [64, "Protect", "Normal", 0, "Status"], [68, "Skill Swap", "Psychic", 0, "Status"]
  ],
  "mindfang-serpent": [
    [45, "Venoshock", "Poison", 23, "Special"], [49, "Stored Power", "Psychic", 18, "Special"],
    [53, "Hex", "Ghost", 20, "Special"], [57, "Energy Ball", "Grass", 25, "Special"],
    [61, "Poison Jab", "Poison", 24, "Physical"], [65, "Psychic Fangs", "Psychic", 24, "Physical"],
    [69, "Toxic", "Poison", 0, "Status"], [72, "Protect", "Normal", 0, "Status"]
  ],
  "falseleaf-line": [
    [20, "Pounce", "Bug", 20, "Physical"], [24, "Aerial Ace", "Flying", 21, "Physical"],
    [28, "U-turn", "Bug", 20, "Physical"], [32, "Fury Cutter", "Bug", 16, "Physical"],
    [36, "Lunge", "Bug", 22, "Physical"], [40, "Low Sweep", "Fighting", 20, "Physical"],
    [44, "Thief", "Dark", 18, "Physical"], [48, "Substitute", "Normal", 0, "Status"],
    [52, "Protect", "Normal", 0, "Status"], [56, "Feint", "Normal", 20, "Physical"],
    [60, "Switcheroo", "Dark", 0, "Status"], [64, "Counter", "Fighting", 0, "Physical"]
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

const newStageDescriptions = {
  Rillisk: "A playful serpentine river dragon that practices making whirlpools and racing leaves downstream.",
  Torrasil: "Its flowing whiskers sense changes in the current as it coils around river stones before storms.",
  Cataragon: "A majestic river guardian whose long coils shelter smaller creatures and guide debris away from narrow channels.",
  Dewskiff: "A cheerful water skater that carries air and drinking water in a silk-bound bubble.",
  Rillweave: "It weaves floating platforms among reeds and senses visitors through the vibrations of its silk.",
  Skimmerach: "This swift current weaver builds temporary silk bridges to help its young escape rising water.",
  Sprigpup: "This playful otter carries seeds between ponds on its leaf-covered tail and shelters small creatures in the rain.",
  Reedrafter: "A devoted gardener that tends floating vegetation and protects even abandoned waterways.",
  Bloomarsh: "Its lush lily mantle shelters young creatures as it gently redirects currents and clears channels.",
  Mourndrift: "A gentle guardian of forgotten waterways, it guides lost travelers through mist with luminous flowers.",
  Chillusk: "This affectionate pup freezes droplets into a small ice collar and loves to huddle with its companions.",
  Tuskerry: "It senses footsteps through the ice and warns its group whenever unfamiliar vibrations approach.",
  Borealrus: "A powerful guardian that remembers safe routes through shifting sea ice and calls its group to safety.",
  Bubblush: "This gentle sea slug releases shimmering bubbles and follows them as they drift away.",
  Frillune: "Its flowing frills trail chiming bubbles that help exhausted swimmers relax.",
  Nudilune: "Mistaken for moonlight on the sea, its soothing bubbles gather around those in need."
};

newCreatures.forEach((creature) => {
  [...creature.stages, ...Object.values(creature.branches || {})].forEach((stage) => {
    if (newStageDescriptions[stage.name]) stage.description = newStageDescriptions[stage.name];
  });
  creature.moves.push(...additionalMoves[creature.id]);
  creature.moves.sort((a, b) => a[0] - b[0]);
});
