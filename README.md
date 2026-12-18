# NULL//WAVE

A first-person zombie wave survival game, played with mouse and keyboard (or keyboard only), in an acid-lime / cobalt / hot-pink graphic sci-fi style. It's built with Three.js and ships as one self-contained `index.html` that you can double-click to play. It needs no server and no install.

## Play

Open `index.html` in a desktop browser. Chrome or Edge is recommended, and a dedicated GPU helps in ray-traced mode. Click the page once so it receives keyboard input.

| Keys | Action |
| --- | --- |
| W A S D | Move |
| Mouse / touchpad | Look / aim. Click once to capture the pointer, Esc releases it. Arrow keys instead: Settings → Look with |
| E | Shoot (hold for auto). Left click also shoots in mouse mode |
| Right Shift | Aim down sights (hold). Right click also aims in mouse mode |
| R | Reload |
| 1 2 3 4 / Z / mouse wheel | Pick a weapon / next weapon |
| Left Shift | Sprint (hold); you can shoot while sprinting. Tap it while moving to dash that way |
| Space | Jump; again mid-air to double jump; next to a wall to wall jump (3 before landing). X also jumps |
| C | Slide (keeps your speed). In the air: ground slam. Jump right after a slam lands to bounce high |
| W (mid-air, along a wall) | Wall run |
| V | Dash (2 charges, brief invulnerability). Jump during a dash for a long dash-jump. Tapping Left Shift while moving also dashes |
| Q | Grapple (hold). Hooks walls and lime anchors, yanks husks to you, pulls you to brutes |
| F | Flashlight |
| G | Toggle ray tracing |
| Esc / P | Pause |

Movement is momentum based: slides, dashes and wall kicks build speed that bleeds off slowly, a
well-timed jump on landing keeps all of it, tapping Space does a short hop, waist-high ledges are
climbed automatically and small steps are walked up. Firing the shotgun or railgun at the ground
right below you blasts you upward. Kills recharge your dash, and jumping over a husk dodges its swing.
Physics runs at a fixed 120 Hz so the game moves at the same speed at any frame rate.

Look with the mouse or touchpad: click once to capture the pointer (left click also shoots, right
click aims, the wheel switches weapons). To play keyboard-only, switch **Settings → Look with → Arrow
keys** (hold to accelerate). Mouse sensitivity and invert Y are in Settings too.

Gunplay: every gun has real sights (red dot, holo, bead and notch, a scope on the railgun) and zooms
when you aim. Recoil climbs while you hold the trigger and settles when you let go, and hip-fire spread
grows over a burst. Reloads are animated in stages, with the mag dropping out and a bolt pull when
empty; reloading with rounds still in the mag is faster, and the shotgun loads shell by shell (fire to
cut the reload short). Husks flinch where they are hit.

Kills are weapon specific: shotgun blasts at close range burst husks apart, the railgun vaporises
them down the beam, headshots pop heads, body shots tear limbs off, and the pulse SMG dissolves them
into light. Heavy hits can rip an arm off a husk that keeps coming. A ground slam bursts anything nearby.

### Story: SATIETY

**Story** on the main menu starts the campaign. Ring 9, an orbital colony of 41,206 people, is fed by
one company, KALO Provisions. 212 days ago KALO released Formula 26, a ration bar that ends hunger.
Nine days ago the ring stopped answering. You are Shell 26-Z, a body KALO printed to go and find out why,
guided by ORIEL, the company's continuity intelligence, while a line technician called Wren keeps
breaking into the radio.

- **00 Calibration** (proving deck) is the tutorial. ORIEL walks your new shell through walking,
  looking, sprinting, jumping and double jumping, sliding, dashing, launch pads, ground slams, wall
  running, grappling, shooting and reloading, then a few live husks. Each prompt shows its keys.
- **01 Field Trial** (Tau-7 Trial Site) is the first full mission, on its own long linear level: a
  chain of open areas cut through a rainforest canyon, about 340 m from the landing pad to the
  extraction pad. Drop off the dropship, cut through the trial cohort at the ration dispenser in the
  plaza, run the lab street and its rooftop catwalks to grab three data cores, blow up the feeders in
  the container yard, take the gantry across, run the ravine to the ziggurat and fight up its tiers,
  hold the uplink on the shrine, fight Supervisor Hale, then outrun KALO's purge down the south road
  to the dropship. Outpost Tau-7 is still in Endless.
- **02 Distribution** (Sector 9), **03 Ascent** (Deck 03) and **04 Satiety** (Plant 26) still use the
  older objectives (reach a point, hold a zone, clear what's left). They are being rebuilt one at a
  time to match chapter 01, and a fifth chapter is on the way.
- **Run and gun.** Husks stand about in packs along the route and turn on you as you get close (or
  when you shoot nearby). Every kill patches your shell: more for close kills, kills while you're
  moving fast, and headshots. Kills within three seconds of each other build a chain (shown next to
  the crosshair) that heals more from five kills on and pays more credits. Chains and kill healing
  work in Endless too.
- Objective types:
  - **Run**: fight your way along a route of waypoints.
  - **Reach** a point.
  - **Hold** a zone while husks surge and ambushes rise around it (a progress bar fills while you
    stand in the ring).
  - **Clear** what's left.
  - **Collect** items in any order.
  - **Destroy** feeders (shoot the pink dispensers; each one keeps calling husks until it breaks, and
    the blast knocks down whatever was feeding at it).
  - **Boss** fights.
  - **Escape** before a countdown runs out (if time runs out, the purge kills you).
- **Sleepers.** Some husks stand still at dispensers, heads bowed. They wake if you get close, shoot
  near them or hit them, and wake the ones beside them.
- **Bosses** have a health bar and two telegraphed attacks:
  - When the boss raises its arms it slams the ground and sends out a shockwave ring. Jump over it.
  - When it lowers its head it charges in a straight line. Dash aside. If it hits a wall it is
    stunned for two seconds and takes extra damage.

  At two thirds and one third health it roars and calls the cohort.
- **Logs.** Each chapter hides recordings (pink ration packs with a faint pink column) in out of the
  way places, often up high. Walk into one to play it. Found logs are saved, and the chapter-complete
  banner shows how many you have.
- A lime light column, an on-screen diamond with the distance and a lime arrow on the compass point
  to the current objective. Radio messages appear bottom-left.
- **Terminals** open when you reach them and tell the story in pages (Enter for the next page, Esc to
  close). The game waits while you read.
- **Cutscenes** play at the start and end of each chapter. Enter moves to the next line, Esc skips.
- **Dying** reprints you at the last objective you finished, as the next shell in the series
  (26-AA, 26-AB...). Credits, weapons and upgrades carry over.
- Between chapters there's the resupply shop, and each chapter issues a new weapon. Progress is
  saved after every chapter, and finished chapters can be replayed from the chapter list.

**Endless** is the original wave mode: pick a map with the arrow keys and survive as long as you can.

### Test field

**Test field** on the main menu opens the proving ground, a movement sandbox on a platform in orbit:
a wall-run lane, a wall-jump shaft, a pillar forest, floating stairs, a 16 m tower, launch pads, speed
strips, grapple anchors, training dummies and a timed 12-ring course (your best time is saved). Every
weapon is unlocked with infinite ammo and you can't die. H spawns a pack of husks, K clears them, T
resets you and the course.

Menus also use the keyboard: arrow keys to navigate, Enter or Space to confirm, Esc to go back. In the shop, N deploys the next wave (or the next chapter in story mode).

## Content

- **4 large maps** (about 105–125 m across), each built in districts on several levels, with stairs, rooftops, catwalks, launch pads, speed strips and grapple anchors:
  - **OUTPOST TAU-7:** a rainforest compound in rain and lightning. A stepped ruin with a shrine on top, research labs joined by rooftop catwalks, a container yard under a 12 m gantry crane, and a raised helipad with a dropship.
  - **SECTOR 9:** a drowned neon district. Fire escapes up to the rooftops, a walkable overpass with ramps at both ends, an elevated rail line with a station and parked trains, a two-deck parking garage and a wall-run alley.
  - **DECK 03:** a 112 m orbital hangar with a 22 m ceiling. A catwalk ring at 8 m, a bridge across the bay at 14 m, a freighter whose spine you can run along, a cargo mezzanine and a control tower, all in front of a wall of windows to space.
  - **PLANT 26:** a pink ration-processing hall. Raised conveyor lines that carry you along, vats joined by catwalks, an office mezzanine, a racked warehouse, a packaging tower and an overhead crane.
- **Husks follow you up.** They walk on raised surfaces, drop off edges, gather at the foot of whatever you're standing on and leap up after you. Waves spawn out of sight, mostly 15–40 m away.
- **4 zombie types:**
  - Husk: a walker.
  - Sprinter: fast and fragile.
  - Corrupt: glitches and teleports toward you.
  - Brute: armored. Headshots deal extra damage.
- **4 weapons:** VX-9 carbine, BRK-12 shotgun, HX pulse SMG and LANCE-0 piercing railgun.
- **Between waves:** a resupply shop with damage, fire rate, magazine, reload, max HP, armor, speed and repair upgrades. Zombies sometimes drop ration packs that heal you.
- **Sound:** all audio is synthesized at runtime with WebAudio, including gunfire, groans, rain, thunder and a dynamic music loop.

## Graphics modes

- **Standard:** HDR PBR rendering with dynamic shadows (moon and flashlight), image-based lighting, bloom, ACES tone mapping, fog, rain, chromatic aberration and film grain.
- **Ray traced (hybrid):** adds a ray-tracing pass. After rasterization, a half-resolution shader traces real rays against an analytic copy of the level (up to 192 boxes plus the ground plane) and every zombie (spheres). The rays give:
  - reflections on wet or polished floors
  - ray-traced ambient occlusion
  - one bounce of colored light from neon and emissive surfaces
  - ray-marched volumetric light from the flashlight and lamps

  A depth-aware filter denoises the result. This is the same hybrid approach games use for their RTX modes, not full path tracing.

Settings include render scale, look speed, aim assist, volume and music. They're saved in `localStorage`.

## Development

```bash
npm install
npm run build   # writes index.html
npm run watch   # rebuild on change
```

Source lives in `src/`:

- `main.js`: game loop and state, including the story runner (objectives, cutscenes, terminals)
- `story.js`: the campaign script: chapters, objectives, radio lines, terminal pages, cutscenes
- `renderer.js`: pipeline and ray-tracing shaders
- `maps/`: the four maps
- `zombies.js`, `weapons.js`, `player.js`: gameplay
- `audio.js`: synthesized sound
- `textures.js`: all procedural canvas art
- `ui.js` and `style.css`: HUD and menus

## Deploying

`vercel.json` serves the prebuilt `index.html` as a static site (no install or bundling on Vercel; run `npm run build` and commit `index.html` first). `cover.jpg` is the cover poster, used as the page's share image.

The Vercel project `nullwave` is connected to this repository: every push to the default branch
(`claude/wonderful-tesla-38vfwk`) redeploys https://nullwave-taupe.vercel.app automatically.
