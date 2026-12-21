# mon-game

Open `index.html` in a browser to play. In Adventure, meet Professor Narsturk and Chipling, create your character, and explore Asterwild. Focus the map to move with the arrow keys or WASD and interact with Enter or Space; on-screen controls are also available. Visit the lab for your starter, then head east to Route 1.

Routes, towns, the League, and the Heartroot are connected walkable screens. Interact with the west and east exits to travel, and with marked encounters or gym doors to battle. Complete the current challenge to unlock the way forward. Town nurseries restore your party, and completed wild encounters can be revisited. The campaign map below remains available for fast travel to unlocked locations. Progress and your position are saved in browser storage on this device.

Your first party Mon follows you as your partner while you explore. Change the first slot to bring a different Mon; an empty party has no follower. Partners are currently visible only to their own player in multiplayer.

Every town has a Monstore. Walk to its entrance and interact to buy Mon Orbs for 100 coins each. New and existing saves start with 300 coins and three orbs; Adventure victories earn more coins. During a wild battle, use an orb to attempt a catch: lowering the Mon's HP improves your chances. An unsuccessful throw consumes the orb and uses a turn. Captures add the Mon to your collection and count as victory; already-owned Mon cannot be caught again. Defeating a wild Mon normally does not recruit it, though certain story rewards still join automatically.

Exploration presents one interactive isometric map diorama at a time, with a raised, gridded board and compact Asterwild/biome labels. A shared distant panorama links volcanic ridges, snowy peaks, golden dunes, storm clouds and coastal water; local terrain adds lava seams, snow, surf, marsh mist and flower-rich meadows. Aster flowers, the Gloam Accord’s shadowy energy veil and the Heartroot sanctuary keep the landscape rooted in Asterwild. Town buildings, landmarks and interiors remain, as do the 10×6 movement grid, encounters and story interactions; the player, following Mon and multiplayer visitors share projected positions.

## Private rooms (early multiplayer)

With Node.js 20 or newer, run `npm start` and open `http://127.0.0.1:8080/` rather than the file directly. After creating a character, create a room and share its code with a friend, who can join from the same server. You will see each other when both are on the same map. Rooms hold two players. Ordinary rooms expire after a minute without contact; shared-journey participants are kept for up to 24 hours without contact so they can reconnect. Rooms are held in memory and are lost when the server restarts.

After both players choose their starters, either player can select **Sync journey**. Both must accept the invitation and be at the same story milestone, with neither in battle. Teams, XP, and individual battle results remain separate. Each player must win the current story challenge before either story advances. Revisited wild battles remain individual.

Syncing a journey makes friends friendly rivals as well as allies against the Gloam Accord. Either player can offer an optional rival battle from the room controls. Each player uses their current party and levels, can switch Mon, and can use damaging or status moves. Status conditions, stat changes, weather, hazards, and party abilities affect the duel; its battle log and team display update as turns resolve. Rival battles change no adventure HP, XP, or story progress, so you can keep pursuing Director Veyra together.

While waiting, your victory is saved locally. If the room or server becomes unavailable, reconnect from the same browser and address. If reconnection is impossible, choose **End shared journey** to leave the room and apply your own saved victory to your solo adventure. Ending a shared journey does not copy or overwrite either player's team or save. Each player may need to end it on their own device.

Browser saves are tied to the address used to open the game. A save from `file://` (or another server address) will not automatically appear at the multiplayer server address; the original save remains there. Use separate devices or browser profiles for separate players.

The server listens only on this computer by default. For another device on your network, run `HOST=0.0.0.0 npm start` and use the host computer's network address on port 8080. For friends on other networks, deploy this repository to a Node.js host, set `HOST=0.0.0.0`, and start it with `npm start`; the server also honors the host's `PORT` environment variable. Run a single server instance because rooms are not shared across instances. Use HTTPS and access controls provided by the hosting service or reverse proxy. Share room codes privately. The server is an early prototype, not hardened for public use.

Run the game and multiplayer tests with `npm test`.
