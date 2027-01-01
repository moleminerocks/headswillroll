# Heads May Roll: multiplayer handover

## Put it online (GitHub and Render)
1. GitHub: make a new private repository and upload `index.html`, `server.js`, `package.json` and this file to its top level.
2. Render: New, Web Service, pick the repository. Language Node, branch `main`, Root Directory empty, Build Command `npm install`, Start Command `npm start`.
3. Run one instance only: the worlds are held in the server's memory. A restart or a new deploy clears them.

## Run it
1. Install Node 16 or newer.
2. Keep `server.js`, `package.json` and `index.html` (the game) in one folder.
3. `node server.js`
4. Open `http://<that machine's address>:8080`. Everyone who opens it is online together. Choosing Online the first time shows the offering box, and the code is needed to pass.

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
- On your turn the small sphere shows for 10 seconds. If you miss it, it goes to the next player in your sash, then the colour plays itself. The player born to the colour (given it on joining) comes first, then the others in the order they put the sash on. A jailed player is passed over.
- Ranks in a sash: the ruler (shown by their own title), the lieutenant, then captains. Putting on a sash already worn says so at the top, and the Title line on the sphere shows it. If someone above you leaves, or takes their sash off, you move up. A locked Emperor or Empress stays at the top through death and the dungeon.
- The sphere shows a crown over the city of every other player: four prongs for a ruler, three for a lieutenant, two for a captain. The maps show players out in the open as arrows in their sash colour, while you are out there too.
- A whole round of the colours with no player taking a turn pauses the war (not while a raid is being fought). Someone sitting down at a battlesphere starts it again, with the next colour in order. Someone already sitting there just makes a move, which starts it again on their own colour.
- While a player is away raiding, their colour's turn goes to the lieutenant, then the captains. With nobody else in the sash, it takes its levy and the turn passes. If there are others and they all let it pass, it plays itself as usual. (The turn that starts a raid gets its levy as the raid begins.)
- Once at the table you have 20 seconds, started again by every attack. At 0 the turn ends. Pressing Back mid-turn brings the small sphere back until the count runs out.
- Raids: only from a real battlesphere. Orders given from the pop-up are always settled by dice, and never send the attacker to a dungeon.
- Defending: if you are sat at the sphere of a city when a colour nobody is playing attacks it, its knights march in and you fight them in person. The city is red and shut meanwhile, and only changes hands if you lose. Another online player attacking a city you are in is still settled by dice.
- If your colour's turn is already playing itself (you missed the pop-up) and you sit at a sphere, you take over the rest of it.
- Adella between two players: each move has 20 seconds, then it is made for you.
- Dancedog and Adella wagers are a random sum, not chosen.
- Online players are solid to someone on foot (`mpPush`).
- Lit bombs are shared: whoever last held one sends its position and sets it off (`mpBombs`). Others can see, hear, pick up and throw it.
- At a real battlesphere: attack from the city you are sat in. If no player of the holding colour is sat at the target's sphere, you fight it in person as usual. That city is bright red and shut to everyone until the raid ends (10 minutes at most), and the turns go on.
- Player against player: if the target's holder is sat at its sphere, both get up and it is knight against knight (attacker: source dice less one; defender: the city's dice). The first side with no knight standing loses, and its players go to that city's dungeon at once. Everyone else sees them thrown out through a door. Two players of the same colour sat at one sphere fight a raid on it together.
- How a shared fight works: each game draws all the knights; one game is in charge of each side's positions and knight-on-knight blows, any game reports what its own sword fells, and the server keeps count (`openBattle` in `server.js`, `mpBattle` in the HTML). A knight felled elsewhere drops and dies in your game too.
- Outside a shared fight knights are not sent over the network, but the city's strength is: a knight cut down in one game costs the shared city a die, so one drops dead in the other games too (not necessarily the same one). Whoever cuts down the last takes the city for their sash. An emptied city stays theirs while a player wearing that colour stands in it.
- Won world: one colour holds everything, or all colours left are at peace. The table (any table, any sash) then shows 'Join new World', which gives a new board and a new colour. Won worlds take no newcomers.
- One player's game rolls the dice and moves the unplayed colours; the server keeps the order, the timers and the board. Code: `bsMessage` in `server.js`, `mpBs` in the HTML.

## Title, lock and dungeon
- Lock: a colour's leader becomes Emperor or Empress, and is locked to that world, once the war is running, they are alive and wearing the sash, and the colour holds 30 or more joined cities. Pressing X or switching off before the world is decided loses the saved character.
- The lock lifts when the war is decided, if a captive is let go at the end, or if the server restarts.
- Taking a sash off, or changing it, asks 'remove sash and title?'. Yes gives up the title and birth priority, and putting it back on joins at the bottom. The lock stays.
- The next in line is then locked in the same way, if the colour still holds 30 or more joined cities.
- A betrayed faction cannot be rejoined.
- Dungeon: you keep the sash you were taken in and wear a tunic or dress. The rest goes in your sack, which appears on release or ransom. Breaking out early still loses it.

## Immortals
- Solo, in a whole suit of Adamantine (once the supporters' panel allows it): the message shows. At the trunk of the tree in Numantia the world screen opens with the Online globe only, and you start online with all you carry and wear. If the server is not found you are back in the garden.

## Adella
- At the second table the two finish their game after you rise, then stop. Leave the square and it pauses.
- At the highest level the friend and both bench players choose starting tides, half and moorings from the results of past games (`adlOps`, kept in the browser as `hwr_adella_open`).
- The bench players' own games are logged too (last 300, `hwr_adella_npc`) and used at that level. The book shows only the player's games.

## Loading
- City layouts are chosen from six tries each. The winners are listed in `CITY_ATT`. If you change `planTry` or `extraPlace`, that list must be made again.

## Choices to revisit
- Dying takes nothing from you. The dungeon still takes your things (see below).
- When a colour nobody plays attacks a city where you are only standing, or are giving orders from the pop-up, dice settle it and you are not jailed. There are no new alliances online.
- The rules card shown at a first table is skipped online, because the count is running.
- The dance stake is automatic, the same as Adella; there is no choice of amount.
- Players see each other only when in the same place. A new game starts in a random city.
- Apart from the battlesphere, each player's world is their own: who is dead, what has been taken.

## Limits
- A real signal drop, or switching apps for more than 45 seconds mid-game, counts as quitting.
- The server keeps unpaid stakes in memory, so restarting it forgives them.
- The newer translations (Thai, Turkish, Korean, Spanish and the added lines in the other languages) are machine-written and have not been checked by native speakers.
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

## Music
The music is not inside the game file. Upload these files to the GitHub repo, in the same folder as `index.html` and `server.js`:
`M.wav`, `C1.mp3` to `C5.mp3`, `T1.mp3` to `T3.mp3`, `B1.mp3` to `B5.mp3`.
Names are case-sensitive (`M.wav`, not `m.WAV`). GitHub's web upload takes files up to 25 MB each.
