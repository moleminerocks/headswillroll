# Heads May Roll: multiplayer handover

## Put it online (GitHub and Render)
1. GitHub: make a new private repository and upload `index.html`, `server.js`, `package.json` and this file to its top level.
2. Render: New, Web Service, pick the repository. Language Node, branch `main`, Root Directory empty, Build Command `npm install`, Start Command `npm start`.
3. Run one instance only: the worlds are held in the server's memory. A restart or a new deploy clears them.

## Run it
1. Install Node 16 or newer.
2. Keep `server.js`, `package.json` and `index.html` (the game) in one folder.
3. `node server.js`
4. Open `http://<that machine's address>:8080`. Everyone who opens it is online together.

To play over the internet, host the folder on anything that runs Node and allows WebSockets. An `https` page needs a `wss` server, which most hosts give you automatically.

If the page is served from somewhere else, set `MP_SERVER` at the top of the multiplayer block in the HTML (or add `?server=wss://your.server` to the address). With no server, the game plays offline as before.

## Where the code is
- `server.js`: worlds of 9 (the 10th player starts a new one), position relay at 10 per second, seating, stakes.
- The HTML: search for `================= multiplayer`. It is one block, plus a few one-line hooks into Adella, the dance and the frame loop (search for `mp` followed by a capital letter, and `.pvp`).

## World screen
- Shown before character selection, and also after LOAD so a saved player can pick either world.
- Two terrain globes, swipe between them: Solo (Practice), which never connects, and Online.
- The count under Online is the world you would join. A full world is not shown; an empty one (0 players) takes its place.

## What works
- Others appear in Adamantine with the mask helm and a sheathed Jingol Wangla. They wear the sash of their colour. Swords only spark off them; bombs and dragon fire kill them. They cannot be looted.
- Only position, facing and riding/seated/fallen flags are sent. Animation is done on the viewer's side.
- On foot, seated, on the Adamantine bike, on a dragon, and ragdolled when they fall or crash.
- Bosuns Locker: with 2 or more online players in the square, its people stand and leave. Two players on facing benches of a table start Adella. Both tables work.
- Dance off: with 2 players in the Disco square, both step onto the mat.
- Stake for both games: a random amount of the poorer player's gold (nothing if one has none). Getting up or leaving mid-game loses it.
- Closing the game or losing connection mid-game also loses it: the other player is paid straight away, and the quitter pays when they next load the game.

## Online battlesphere
- One shared board per world, kept on the server until the last player leaves. Every change goes to everyone, including a city taken by cutting down its knights. Solo keeps its own save.
- A newcomer is given and wears the sash of a colour nobody else has.
- Nothing moves until someone sits at a battlesphere. Their colour goes first, then the colours take turns.
- On your turn the small sphere shows for 10 seconds. If you miss it, it goes to the next player in your sash, then the colour plays itself. The player who was given the colour always comes first, then the others in the order they put the sash on.
- Ranks in a sash: the ruler (shown by their own title), the lieutenant, then captains. Putting on a sash already worn says so at the top, and the Title line on the sphere shows it. If someone above you leaves, you move up.
- The sphere shows a crown over the city of every other player: four prongs for a ruler, three for a lieutenant, two for a captain. The maps show players out in the open as arrows in their sash colour, while you are out there too.
- A whole round of the colours with no player taking a turn pauses the war (not while a raid is being fought). Someone sitting down at a battlesphere starts it again, with the next colour in order. Someone already sitting there just makes a move, which starts it again on their own colour.
- While a player is away raiding, their colour's turn goes to the lieutenant, then the captains. With nobody else in the sash, it takes its levy and the turn passes. If there are others and they all let it pass, it plays itself as usual. (The turn that starts a raid gets its levy as the raid begins.)
- Once at the table you have 10 seconds, started again by every attack. At 0 the turn ends. Pressing Back mid-turn brings the small sphere back until the count runs out.
- Raids: only from a real battlesphere. Orders given from the pop-up are always settled by dice, and never send the attacker to a dungeon.
- At a real battlesphere: attack from the city you are standing in, with no online player in the target, and you fight it in person. That city is bright red and shut to everyone until the raid ends (10 minutes at most), and the turns go on. A raider who disconnects frees the city.
- If an online player is in the target city, dice settle it. The loser goes to that city's dungeon if he was there: a defender standing in it, or an attacker who attacked from the city he stood in. A prisoner's things, his sash too, are in the sack outside the cage; he gets out by ransom or when the city changes hands.
- Won world: one colour holds everything, or all colours left are at peace. The table (any table, any sash) then shows 'Join new World', which gives a new board and a new colour. Won worlds take no newcomers.
- One player's game rolls the dice and moves the unplayed colours; the server keeps the order, the timers and the board. Code: `bsMessage` in `server.js`, `mpBs` in the HTML.

## Immortals
- Solo, in a whole suit of Adamantine (once the supporters' panel allows it): the message shows. At the trunk of the tree in Numantia the world screen opens with the Online globe only, and you start online with all you carry and wear. If the server is not found you are back in the garden.

## Adella
- At the second table the two finish their game after you rise, then stop. Leave the square and it pauses.
- At the highest level the friend and both bench players choose starting tides, half and moorings from the results of past games (`adlOps`, kept in the browser as `hwr_adella_open`).
- The bench players' own games are logged too (last 300, `hwr_adella_npc`) and used at that level. The book shows only the player's games.

## Loading
- City layouts are chosen from six tries each. The winners are listed in `CITY_ATT`. If you change `planTry` or `extraPlace`, that list must be made again.

## Choices to revisit
- Dying takes your sash, as in Solo. You get no turns until you wear one again.
- When a colour nobody plays attacks the city you are in, dice settle it and you are not jailed. There are no new alliances online.
- The rules card shown at a first table is skipped online, because the count is running.
- The dance stake is automatic, the same as Adella; there is no choice of amount.
- A player on a horse is shown on a bike.
- Players see each other only when in the same place. A new game starts in a random city.
- Apart from the battlesphere, each player's world is their own: who is dead, what has been taken.

## Limits
- A real signal drop, or switching apps for more than 45 seconds mid-game, counts as quitting.
- The server keeps unpaid stakes in memory, so restarting it forgives them.
- "Solo", "Online", the turn messages and the player count may not be translated into the game's other languages.
- Gold lives in each player's browser and the server believes what it is told, so it can be cheated. Fine for family, not for strangers.
- Anyone watching a game sees the two players, not the pieces or the dance steps.
- No names, chat or announcements.

## Not yet tested
- A full world of 9 playing the battlesphere, or a whole game to its end.
- Arrows and thrown spears against other players: they pass through, without sparks.
- A raid fought sword in hand to its end online (start and result were tested, the fight was ended by the test).
- Bombs seen and thrown by hand, and fire from a dragon actually being ridden (both were triggered directly).
- Real phones, real internet lag, swiping the globes with a finger.
- A bike or dragon in motion (both were checked standing still, the dragon with a faked riding flag).
