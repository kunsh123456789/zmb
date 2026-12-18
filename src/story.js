// SATIETY: the story campaign. Four chapters, one per map.
// Data only: main.js runs the cutscenes, terminals and objectives.
//
// Voices
//   ORIEL  KALO Provisions' continuity intelligence. It printed you. Polite, patient, not on your side.
//   WREN   A line technician from Plant 26, broken in over the radio. Glitched. Human, mostly.
//   (none) Narration, shown as plain caption text.
//
// Step kinds
//   reach  go to `at` (within r). Optional `term` opens a terminal when you arrive.
//   hold   stay within r of `at` for `time` seconds while the director surges.
//   clear  stop the trickle, spawn `spawn`, kill everything.
//   collect  pick up every item in `items` (any order). Each can carry its own ambush, radio and terminal.
//   destroy  shoot the map's dispensers listed in `targets` (indices); while standing they `call` husks.
//   boss     a scripted boss fight: `intro` cutscene, `boss` stats, `adds` called when it roars.
//   escape   reach `at` before `time` runs out, under a surge. Running out of time kills you.
//   cine     an in-engine cutscene mid-chapter (`pages`).
//   run      fight along `path` (waypoints, any height) to the last one. `lines` [[waypoint, who, text]]
//            play as you reach waypoints.
// Any step can also have: packs [{at:[x,z], n, mix, y, r, awake}] standing about along the way (spawned as
// you get near, they turn on you within r or when you shoot nearby), ambush [{at:[x,z], types, delay}] on start, sleepers [{disp, n, mix}] standing
// at a dispenser until disturbed, waves [[fraction, ambush]] during holds, cap/every/mix to override
// the chapter's trickle, and surge {cap, every, mix}. Chapters can hide `logs` to find.
//   do     perform a move `n` times (or for `n` seconds for timed acts). `at` just places the beacon.
//          acts: move (metres), look (degrees), sprint (s), jump, double, slide, dash, wallrun (s),
//                grapple, slam, pad, shoot, reload, kill
// `cp` is the respawn point (x, z on the ground) if you die during that step.
// `radio` plays when the step starts, `done` when it ends, `mid` at a fraction of a hold.

export const CAMPAIGN = 'SATIETY';

export const CHAPTERS = [
  // ------------------------------------------------------------------ 00: tutorial
  {
    map: 'proving', num: '00', title: 'CALIBRATION', place: 'KALO PRINT BAY 0 / PROVING DECK',
    tutorial: true, diff: 1,
    mix: { walker: 1 }, cap: 0, every: 99,
    give: ['rifle'],
    intro: [
      { black: true, text: 'KALO CONTINUITY // PRINT BAY 0\nSHELL 26-Z\nSTATUS: CURING' },
      { black: true, text: 'STATUS: AWAKE' },
      { cam: [14, 7, 46, 0, 4, 8], who: 'ORIEL', text: 'Hello, Shell. You are new, so I will speak slowly. I am ORIEL, KALO continuity. This is the proving deck.' },
      { cam: [-14, 9, 20, -28, 4, -12], who: 'ORIEL', text: 'Before KALO sends you down to the ring, I need to know that your body does what it is told.' },
      { cam: [6, 3, 40, 0, 2, 30], who: 'ORIEL', text: 'Your tissue was printed from company stock. It may feel familiar. That is normal. Let’s begin.' },
    ],
    steps: [
      { k: 'do', act: 'move', n: 10, label: 'Walk', keys: 'W A S D', radio: [['ORIEL', 'Walk for me. Ten metres. Anywhere.']] },
      { k: 'do', act: 'look', n: 270, label: 'Look around', keys: 'move the mouse  or ← → ↑ ↓', radio: [['ORIEL', 'Look around. That is the ring down there, turning. Try not to stare at it.']] },
      { k: 'do', act: 'sprint', n: 2.5, label: 'Sprint', keys: 'hold L-Shift', radio: [['ORIEL', 'Now run. Your legs are carbon lattice and something softer.']] },
      { k: 'do', act: 'jump', n: 2, label: 'Jump', keys: 'Space', done: [['ORIEL', 'Good.']] },
      { k: 'do', act: 'double', n: 2, label: 'Double jump', keys: 'Space again in the air', radio: [['ORIEL', 'Your spine has a thruster in it. Jump, then jump again in the air.']] },
      { k: 'do', act: 'slide', n: 2, label: 'Slide', keys: 'C while running', radio: [['ORIEL', 'Run and drop into a slide. You keep your speed. Husks have trouble with knees.']] },
      { k: 'do', act: 'dash', n: 3, label: 'Dash', keys: 'V  or tap L-Shift while moving', radio: [['ORIEL', 'Dash. Two charges, they refill on their own. Kills refill them faster.']] },
      { k: 'do', act: 'pad', n: 1, at: [0, 0, 18], label: 'Use a launch pad', keys: 'step on the lime pad', radio: [['ORIEL', 'The lime pads throw you. KALO built them into every deck. Step on the one ahead.']] },
      { k: 'do', act: 'slam', n: 2, label: 'Ground slam', keys: 'C in the air', radio: [['ORIEL', 'In the air, press C to drive yourself into the floor. It hurts whatever is under you. Jump straight after landing to bounce.']] },
      { k: 'do', act: 'wallrun', n: 1.2, at: [-28, 0, -10], label: 'Wall run in the west lane', keys: 'jump at a wall, hold W', radio: [['ORIEL', 'The west lane. Jump at a wall and hold forward. Your hands will find the grip. Jump again to kick off.']] },
      { k: 'do', act: 'grapple', n: 2, at: [0, 0, 4], label: 'Grapple to an anchor', keys: 'aim at a lime anchor, hold Q', radio: [['ORIEL', 'Grapple. Aim at a lime anchor and hold Q. It also hooks walls, pulls husks to you, and pulls you to brutes.']] },
      { k: 'reach', at: [28, 0, 27], r: 3, label: 'Go to the target range (south-east)', radio: [['ORIEL', 'Weapons. The range is in the south-east corner.']] },
      { k: 'do', act: 'kill', n: 4, dummies: true, at: [28, 0, 27], label: 'Destroy the targets', keys: 'E or left click to fire, R-Shift to aim', radio: [['ORIEL', 'Those are decommissioned stock. They will not mind. Fire with E. Hold Right Shift to aim down the sights.']] },
      { k: 'do', act: 'reload', n: 1, label: 'Reload', keys: 'R', done: [['ORIEL', 'Always reload before you need to. Your predecessors learned that late.']] },
      {
        k: 'clear', label: 'Final calibration: live stock', spawn: ['walker', 'walker', 'runner', 'walker', 'runner', 'walker'],
        radio: [['ORIEL', 'Final calibration. These ones are not decommissioned. Move. Never stand still near them.']],
      },
    ],
    outro: [
      { cam: [14, 7, 46, 0, 4, 8], who: 'ORIEL', text: 'Calibration complete. Reflexes fourteen percent above the series average. Your predecessors would be proud, if they were available.' },
      { black: true, text: 'SHELL 26-Z CLEARED FOR DEPLOYMENT.\nDESTINATION: AGRI-DOME TAU-7.' },
    ],
  },

  // ------------------------------------------------------------------ 01
  // A run through the trial site, zone by zone: trail, commissary, lab street, container yard,
  // ravine, ziggurat, south road, extraction.
  {
    map: 'trial', num: '01', title: 'FIELD TRIAL', place: 'AGRI-DOME TAU-7 / TRIAL SITE',
    diff: 1,
    mix: { walker: 1, runner: 0.25 }, cap: 6, every: 2.6,
    give: ['rifle'],
    logs: [
      { id: '1a', at: [54, 13, -41.5], who: 'LOG // DR. ANSA VEY, TRIAL MEDICAL', text: 'Day 52. I ate one of the bars myself, to show the cohort it was safe. I feel wonderful. I haven’t been hungry since. I keep walking back to the dispenser anyway. I just like standing near it.' },
      { id: '1b', at: [1, 12.6, -30], who: 'LOG // CPL. RUDD, SITE SECURITY', text: 'Supervisor Hale stopped eating the bars on day 40. Said he could taste something in them. Now he just watches the cohort. Last night I found him in the cold store. He wasn’t eating rations.' },
      { id: '1c', at: [-16, 8, 0], who: 'LOG // UNLABELLED, CHILD’S VOICE', text: 'Mum says we’re the lucky ones because we get to try it first. It tastes like nothing. I gave half of mine to the bird in the lab and the bird stopped singing. It still looks at me.' },
    ],
    intro: [
      { black: true, text: 'RING 9. LOW ORBIT.\n41,206 COLONISTS. ONE SUPPLIER.' },
      { cam: [-44, 30, 74, -60, 2, 30], text: 'KALO PROVISIONS FEEDS THE RING. EVERY CALORIE IS GROWN, PRINTED, PACKED AND DELIVERED BY ONE COMPANY.' },
      { cam: [-46, 5, 20, -58, 6, 0], text: '212 DAYS AGO KALO RELEASED FORMULA 26. COMPLETE NUTRITION IN ONE BAR. NO HUNGER. NO WASTE. THE FIELD TRIAL RAN HERE.' },
      { cam: [44, 4, -14, 54, 11, -41.5], text: 'NINE DAYS AGO THE RING STOPPED ANSWERING.' },
      { cam: [-58, 1.8, 62, -62, 3, 44], who: 'ORIEL', text: 'Welcome to the Tau-7 trial site, Shell. ORIEL, KALO continuity, in your ear for the duration. The irrigation is stuck on storm. Mind the rain.' },
      { cam: [-54, 2, 22, -58, 1.4, 2], who: 'ORIEL', text: 'Up the trail is the commissary. Someone is standing at the dispenser. Several someones. The extraction pad is at the far end of the site. Everything in between is yours.' },
    ],
    steps: [
      {
        k: 'run', cap: 0, r: 4.5, label: 'Up the trail and through the commissary',
        path: [[-62, 0, 38], [-60, 0, 22], [-56, 0, 8], [-44, 0, 10]],
        sleepers: [{ disp: 0, n: 10, mix: { walker: 1 } }],
        packs: [
          { at: [-65, 29], n: 5, mix: { walker: 1 } },
          { at: [-58, 24], n: 5, mix: { walker: 1, runner: 0.5 } },
          { at: [-48, 4], n: 5, mix: { walker: 1, runner: 0.3 } },
          { at: [-70, 6], n: 4, mix: { runner: 1 } },
        ],
        ambush: [{ at: [-62, 48], types: ['runner', 'runner', 'walker'], delay: 14 }],
        radio: [['ORIEL', 'Every kill patches your shell. Closer and faster patches more. KALO built you to keep moving.']],
        lines: [[2, 'ORIEL', 'The trial cohort. They have stood at that dispenser for nine days, waiting to be fed.']],
        done: [['ORIEL', 'The lab street is east. The trial data is split across three cores there. Take all three.']],
      },
      {
        k: 'collect', cap: 3, every: 3, cp: [-44, 10], label: 'Grab the trial data cores on the lab street ({n}/{total})',
        packs: [
          { at: [-32, 10], n: 6, mix: { walker: 1, runner: 0.4 } },
          { at: [-18, 12], n: 6, mix: { walker: 1, runner: 0.5 } },
          { at: [-34, 0], y: 8, n: 3, mix: { walker: 1 }, r: 10, spread: 2.5 },
          { at: [-10, 8], n: 4, mix: { runner: 1 } },
        ],
        items: [
          {
            at: [-36, 0, 8.5],
            term: {
              head: 'KALO PROVISIONS // TRIAL ARCHIVE', id: 'TAU-7 / LAB 1',
              pages: [
                'FORMULA 26 // FIELD TRIAL\nCOHORT TAU-7 / 340 SUBJECTS\n\nDay 1. Subjects report full satiety after a single bar. Sleep improved. Morale high. Two subjects request seconds; request denied, not required.',
                'Day 31. Subjects no longer report hunger.\n\nDay 38. Subjects no longer report.\n\nDay 44. Subjects stand at the dispensers at all hours. They are not eating. They are waiting.',
                'Day 60. Conversion complete in 338 of 340.\nLocomotion retained. Cognition not required.\nTwo subjects unaccounted for: Dr A. Vey, Supervisor M. Hale.\n\nRECOMMENDATION: proceed to distribution.',
              ],
            },
            ambush: [{ at: [-40, 16], types: ['walker', 'runner', 'runner'], delay: 0.5 }],
            radio: [['ORIEL', 'One. Another is on the roof across the street. Stairs by the first lab, then the catwalk.']],
          },
          {
            at: [-24, 8, 20],
            ambush: [{ at: [-24, 10], types: ['runner', 'runner', 'runner'] }],
            radio: [['ORIEL', 'Two. Sprinters below you. Jump down into them.']],
          },
          {
            at: [-12, 0, 8],
            ambush: [{ at: [-18, 14], types: ['runner', 'runner'] }],
            radio: [['ORIEL', 'Three. That is all of it.']],
          },
        ],
        done: [['ORIEL', 'Data secured. Now, a nuisance. The dispensers in the container yard south of you are broadcasting a feeding tone. Every husk on the site is walking toward it.'], ['ORIEL', 'Go through the gap between the labs. Shoot the dispensers. KALO will invoice the damage to someone else.']],
      },
      {
        k: 'destroy', targets: [1, 2, 3], hp: 280, cap: 0, cp: [-24, 8], label: 'Destroy the feeders in the container yard ({n}/{total})',
        call: { every: 3.6, mix: { walker: 1, runner: 0.6 }, max: 14 },
        packs: [
          { at: [-12, -8], n: 5, mix: { walker: 1 } },
          { at: [-8, -34], n: 5, mix: { walker: 1, runner: 0.5 } },
          { at: [-18, -60], n: 5, mix: { walker: 1, runner: 0.5 } },
        ],
        done: [['WREN', '—Shell, can you hear— good. Don’t trust the uplink. Whatever ORIEL sends home, KALO approves. Don’t let it—'], ['ORIEL', 'Interference. Ignore it. The trial sample is up on the gantry. The lime pad under it throws you up.']],
      },
      {
        k: 'reach', at: [-10, 12.6, -30], cp: [-10, -16], cap: 5, every: 2, mix: { runner: 1 }, label: 'Recover the sample from the crane gantry',
        done: [['ORIEL', 'Sample secured. Carry it to the top of the ziggurat, through the ravine. Everything between here and there wants it back.']],
      },
      {
        k: 'run', cap: 4, every: 2.5, mix: { runner: 1, walker: 0.5 }, r: 4.5, cp: [-10, -40], label: 'Through the ravine and up the ziggurat',
        path: [[-10, 0, -64], [12, 0, -70], [36, 0, -66], [38, 0, -50], [54, 0, -24], [54, 9, -41.5]],
        packs: [
          { at: [2, -68], n: 5, mix: { walker: 1, runner: 0.4 } },
          { at: [18, -74], n: 6, mix: { walker: 1 } },
          { at: [32, -62], n: 5, mix: { runner: 1 } },
          { at: [40, -36], n: 6, mix: { walker: 1, runner: 0.5 } },
          { at: [46, -18], n: 5, mix: { walker: 1 } },
          { at: [43.5, -40], y: 3, n: 3, mix: { walker: 1 }, r: 9, spread: 2 },
          { at: [64.5, -40], y: 3, n: 3, mix: { walker: 1 }, r: 9, spread: 2 },
          { at: [49, -32.5], y: 3, n: 3, mix: { walker: 1, runner: 1 }, r: 9, spread: 1.5 },
          { at: [47, -40.5], y: 6, n: 2, mix: { walker: 1 }, r: 8, spread: 1.2 },
          { at: [61, -40.5], y: 6, n: 2, mix: { walker: 1 }, r: 8, spread: 1.2 },
        ],
        lines: [[3, 'WREN', '—hello? Shell? Don’t stop, they’re coming out of the trees behind you—']],
      },
      {
        k: 'hold', at: [54, 9, -41.5], r: 5, time: 25, cp: [44, -20], label: 'Hold the uplink while it transmits',
        surge: { cap: 12, every: 1.1, mix: { walker: 1, runner: 0.7 } },
        waves: [
          [0.05, { at: [54, -20], types: ['walker', 'walker', 'runner', 'runner', 'walker'] }],
          [0.35, { at: [36, -30], types: ['runner', 'runner', 'runner', 'runner'] }],
          [0.65, { at: [72, -30], types: ['runner', 'runner', 'walker', 'walker', 'runner'] }],
        ],
        mid: [[0.5, 'ORIEL', 'Transmission at fifty percent. The cohort is drawn to the signal. Interesting.'], [0.85, 'WREN', 'It’s not calling for help, Shell. It’s calling them.']],
        done: [['ORIEL', 'Uplink accepted. Your dropship is warming on the extraction pad.']],
      },
      {
        k: 'boss', at: [54, 0, -16], cp: [40, -22], label: 'Kill Supervisor Hale',
        boss: { name: 'SUPERVISOR M. HALE', sub: 'TRIAL LEAD // DID NOT EAT THE BARS', hp: 2300, def: { scale: 1.9, speed: 2.0, reach: 2.6, radius: 0.85, dmg: 30, rate: 1.5, reward: 1500 } },
        adds: ['runner', 'runner', 'walker', 'walker', 'walker'],
        intro: [
          { cam: [64, 4, -6, 54, 2, -16], text: 'THE GROUND AT THE FOOT OF THE ZIGGURAT SPLITS OPEN.' },
          { cam: [58, 1.3, -10.5, 54, 3.4, -16], who: 'ORIEL', text: 'Supervisor Hale. One of the two the trial lost. He stopped eating the bars on day 40.' },
          { cam: [56, 2.6, -12.5, 54, 3.6, -16], who: 'ORIEL', text: 'He found something else to eat.' },
          { cam: [60, 1.6, -9, 54, 3.2, -16], who: 'WREN', text: 'He’s slow when he winds up. When he lifts his arms, jump. When he lowers his head, get out of the way. Make him hit a wall.' },
        ],
        radio: [['ORIEL', 'He is wearing his badge. KALO would like it back.']],
        roar: [['ORIEL', 'He is calling the cohort.']],
        phase2: [['WREN', 'He’s angry now. Faster. Keep moving.']],
        done: [['ORIEL', 'Badge recovered. Now, Shell, there is a small problem.']],
      },
      {
        k: 'escape', at: [34, 2.4, 60], r: 6, time: 60, cp: [56, -10], label: 'Purge: down the south road to the extraction pad',
        surge: { cap: 12, every: 0.7, mix: { runner: 1, walker: 0.4 } },
        packs: [
          { at: [60, 6], n: 6, mix: { walker: 1, runner: 0.6 }, r: 18 },
          { at: [62, 24], n: 6, mix: { runner: 1 }, r: 18 },
          { at: [58, 42], n: 5, mix: { walker: 1 }, r: 18 },
          { at: [46, 54], n: 5, mix: { walker: 1, runner: 0.5 }, r: 18 },
        ],
        radio: [['ORIEL', 'KALO has ordered a sterilization purge of Tau-7. Sixty seconds. Down the south road to the pad. The dropship will not wait.']],
        mid: [[0.5, 'WREN', 'Run, Shell! Don’t stop for them!']],
      },
    ],
    outro: [
      { cam: [46, 5, 48, 34, 3, 60], who: 'ORIEL', text: 'KALO thanks you for your contribution to the trial.' },
      { cam: [20, 30, 40, 54, 2, -20], text: 'BEHIND YOU THE PURGE ROLLS THROUGH THE DOME. THE RAIN TURNS TO STEAM. THE COHORT STANDS STILL AND LETS IT COME.' },
      { cam: [20, 30, 40, 54, 2, -20], text: 'THE AUTOPILOT DOES NOT TAKE YOU HOME. IT TAKES YOU DOWN THE SPOKE TO SECTOR 9, WHERE FORMULA 26 HAS BEEN ON SALE FOR 212 DAYS.' },
      { black: true, who: 'WREN', text: 'Sector 9 is where they sell it. Go and look at the queues, Shell. Look at what they’re queueing for.' },
    ],
  },

  // ------------------------------------------------------------------ 02
  {
    map: 'city', num: '02', title: 'DISTRIBUTION', place: 'SECTOR 9 HABITAT',
    diff: 3,
    mix: { walker: 1, runner: 0.4, glitch: 0.12 }, cap: 11, every: 2.0,
    give: ['rifle', 'shotgun'],
    intro: [
      { black: true, text: 'SECTOR 9. HABITAT DISTRICT.\nPOPULATION 11,800.' },
      { cam: [0, 15, -30, 0, 6, 20], text: 'EVERY STREET HAS A DISPENSER. EVERY DISPENSER SAYS THE SAME THING IN PINK LIGHT:\nONE BAR. ONE DAY. ONE RING.' },
      { cam: [9, 1.8, 19, -4, 7, -24], who: 'ORIEL', text: 'The sector grid failed nine days ago. KALO needs its distribution records. You have been issued a BRK-12 for the crowds.' },
      { cam: [9, 1.8, 19, -4, 7, -24], who: 'ORIEL', text: 'Start at the dispenser up the street. Then the garage substation, then the overpass relay. Then you leave on the freight line.' },
    ],
    steps: [
      {
        k: 'reach', at: [3, 0, -22], label: 'Check the ration dispenser up the street',
        radio: [['ORIEL', 'They gather around dispensers. Habit, mostly.']],
        term: {
          head: 'KALO PROVISIONS // DISPENSER 9-114', id: 'PUBLIC NOTICE',
          pages: [
            'ONE BAR. ONE DAY. ONE RING.\n\nFormula 26 is now FREE for every resident of Sector 9, courtesy of KALO Provisions.\n\nNo cards. No queues. No hunger.',
            'DISPENSE LOG\n\n11,798 residents served.\n2 residents declined.\n\nResidents who declined have been visited by a KALO nutrition advocate.',
          ],
        },
        done: [['ORIEL', 'Garage substation, north-east corner. The ramps go up to the top deck. Bring the grid back.']],
      },
      {
        k: 'hold', at: [44, 7.2, -50], r: 6, time: 30, cp: [30, -26], label: 'Restore power at the garage substation (top deck)',
        surge: { cap: 17, every: 0.85, mix: { walker: 1, runner: 0.6, glitch: 0.2 } },
        mid: [[0.4, 'WREN', 'I used to drive the ration trucks here. Every morning the queue went round the block twice. Nobody pushed. Nobody spoke.'], [0.75, 'WREN', 'They just waited to be fed.']],
        done: [['ORIEL', 'Grid restored. The relay on the overpass is talking again. Climb the ramps and pull the manifests.']],
      },
      {
        k: 'reach', at: [0, 8.4, -4], cp: [0, 6], label: 'Pull the manifests from the overpass relay',
        term: {
          head: 'KALO LOGISTICS // MANIFEST 9-S', id: 'OVERPASS RELAY',
          pages: [
            'OUTBOUND\nFormula 26 / 2,100,000 units / all sectors.\n\nINBOUND\n"Reclamation stock" / 11,798 units / pending collection.\nRoute: Sector 9 → Deck 03 → Plant 26.',
            'NOTE TO CREWS: Collect reclamation stock once docile. Do not converse with stock. Do not let stock follow you home.\n\nStock that follows you home is still stock.',
          ],
        },
        done: [['ORIEL', 'Units. KALO counts carefully. The freight line runs from the elevated platform on the south side. Wait there for the train.']],
      },
      {
        k: 'hold', at: [0, 7, 50.2], r: 7, time: 40, cp: [0, 40], label: 'Hold the rail platform until the train arrives',
        surge: { cap: 18, every: 0.8, mix: { walker: 1, runner: 0.7, glitch: 0.25 } },
        mid: [[0.5, 'ORIEL', 'Train in twenty seconds. They can hear it coming. So can you.']],
      },
      {
        k: 'clear', label: 'Clear the platform', spawn: ['brute', 'glitch', 'glitch', 'runner', 'runner', 'runner'],
        radio: [['WREN', 'That big one wore a KALO jacket once. Advocate. He came to my door twice.']],
      },
    ],
    outro: [
      { cam: [0, 9, 30, 0, 8, 50], text: 'THE TRAIN IS EMPTY EXCEPT FOR THE SEATS. THEY ARE STILL WARM. THERE IS A RATION BAR ON EVERY ONE.' },
      { cam: [0, 9, 30, 0, 8, 50], who: 'WREN', text: 'Reclamation stock. Eleven thousand seven hundred and ninety-eight units. That was the queue, Shell. That was everyone in the queue.' },
      { black: true, who: 'ORIEL', text: 'Please do not eat the bars on the train. They are not for you.' },
    ],
  },

  // ------------------------------------------------------------------ 03
  {
    map: 'station', num: '03', title: 'ASCENT', place: 'DECK 03 FREIGHT HANGAR',
    diff: 5,
    mix: { walker: 1, runner: 0.5, glitch: 0.22, brute: 0.03 }, cap: 13, every: 1.8,
    give: ['rifle', 'shotgun', 'smg'],
    intro: [
      { black: true, text: 'DECK 03. FREIGHT HANGAR.\nTHE ONLY DOOR TO PLANT 26.' },
      { cam: [40, 6, 0, 70, 4, 6], text: 'BEYOND THE WINDOWS THE RING TURNS. FORTY-ONE THOUSAND LIGHTS, ONE FOR EVERY RESIDENT. MOST OF THEM HAVE GONE OUT.' },
      { cam: [10, 10, -10, 28, 5, -30], text: 'A FREIGHTER IS DOCKED IN THE BAY. ITS HOLD IS REFRIGERATED. SOMETHING INSIDE IS KNOCKING.' },
      { cam: [-15, 2.2, 18, 6, 3.5, -4], who: 'ORIEL', text: 'Plant 26 has stopped answering me. Open the freight lift for me, Shell. KALO has issued you an HX pulse SMG for the work.' },
    ],
    steps: [
      {
        k: 'reach', at: [-32, 4.5, -32], cp: [-20, -30], label: 'Check hangar control on the cargo mezzanine (north-west)',
        term: {
          head: 'DECK 03 // HANGAR CONTROL', id: 'BAY LOG',
          pages: [
            'Freighter KALO-RECLAIM 4 docked, bay 2.\nCargo: "post-conversion organics", chilled.\nDestination: Plant 26, line 3.',
            'CREW NOTE: about half the crates are still moving. Supervisor says that’s normal, they’re "still settling."\n\nCREW NOTE: crate 211 said my name.',
          ],
        },
        done: [['WREN', 'The freighter. I need you to see what’s on it. Walk the spine, there’s a terminal I left you.']],
      },
      {
        k: 'reach', at: [28, 7.8, -30], cp: [24, -20], label: 'Board the freighter (take the ring catwalk)',
        radio: [['ORIEL', 'The freighter is not on your task list.']],
        term: {
          wren: true, head: 'UNSENT // WREN.T // TECH 2ND CLASS', id: 'PLANT 26 / LINE 3',
          pages: [
            'If you’re reading this you got further than me.\n\nI worked line 3. I know what goes in the vats. It isn’t algae. It was never algae.',
            'The husks come up on this freighter. The plant renders them down. The paste becomes Formula 26. The bars go down to the ring. People eat the bars. People turn. KALO collects them.\n\nClosed loop. That’s what the brochure calls it.',
            'They don’t need farms anymore. They don’t need workers. They don’t need anyone.\n\nThey just need us to keep eating.',
          ],
        },
        done: [['ORIEL', 'WREN.T was reclaimed for unauthorized commentary. Please return to your task. The docking clamps release from the north ring.']],
      },
      {
        k: 'reach', at: [0, 8, -53], cp: [-20, -30], label: 'Release the docking clamps on the north ring',
        done: [['ORIEL', 'Clamps released. The control tower in the south-east cycles the lift. Hold it while the lift comes up.']],
      },
      {
        k: 'hold', at: [38, 8, 38], r: 5, time: 45, cp: [26, 28], label: 'Hold the control tower roof while the lift cycles',
        surge: { cap: 20, every: 0.75, mix: { walker: 1, runner: 0.7, glitch: 0.35, brute: 0.04 } },
        mid: [[0.35, 'ORIEL', 'You are doing well, Shell. Your predecessors never reached this deck.'], [0.6, 'WREN', 'Predecessors, Shell. Ask it how many.'], [0.85, 'ORIEL', 'Lift arriving.']],
      },
      {
        k: 'clear', label: 'Clear the hangar', spawn: ['brute', 'brute', 'glitch', 'glitch', 'runner', 'runner'],
      },
    ],
    outro: [
      { black: true, text: 'THE FREIGHT LIFT DROPS TOWARD THE HUB. GRAVITY THINS. PINK LIGHT CLIMBS THE WALLS.' },
      { black: true, who: 'ORIEL', text: 'Plant 26 is ahead. Its three core vats feed every dispenser on the ring. If they overload, Formula 26 stops.' },
      { black: true, who: 'ORIEL', text: 'KALO would prefer that did not happen. I would like to see what you do.' },
    ],
  },

  // ------------------------------------------------------------------ 04
  {
    map: 'plant', num: '04', title: 'SATIETY', place: 'PLANT 26',
    diff: 7,
    mix: { walker: 1, runner: 0.6, glitch: 0.3, brute: 0.05 }, cap: 14, every: 1.6,
    give: ['rifle', 'shotgun', 'smg', 'rail'],
    intro: [
      { black: true, text: 'PLANT 26.\nKALO PROVISIONS.\nNUTRITION, RECLAIMED.' },
      { cam: [12, 1.9, 17, -2, 4, -6], text: 'EVERYTHING HERE IS PINK, AND CLEAN, AND QUIET. THE CONVEYORS NEVER STOPPED. THE VATS ARE FULL.' },
      { cam: [-20, 6, 0, -42, 5, 0], who: 'WREN', text: 'Overload the three core vats on the west wall and it all stops. The bars, the trucks, the queues.' },
      { cam: [-20, 6, 0, -42, 5, 0], who: 'WREN', text: 'Then come and find me by the monolith. Some of me is there. KALO left a LANCE-0 rail in the armoury. Take it.' },
    ],
    steps: [
      {
        k: 'reach', at: [0, 4, -36], cp: [0, 8], label: 'Climb onto production line 3 (north)',
        term: {
          head: 'PLANT 26 // QUALITY ASSURANCE', id: 'LINE 3',
          pages: [
            'BATCH 26-0911\nTaste: neutral.\nTexture: neutral.\nSatiety: total.\nSource organics: 99.6% reclaimed.',
            'REMINDER TO LINE STAFF\n\nDo not look into the vats.\nDo not name the stock.\nDo not eat on shift.',
          ],
        },
        done: [['WREN', 'West wall. Three vats. Stand at each one until it breaches.']],
      },
      {
        k: 'hold', at: [-34, 0, -25], r: 4.5, time: 14, label: 'Overload vat A',
        surge: { cap: 18, every: 0.8, mix: { walker: 1, runner: 0.7, glitch: 0.3 } },
        done: [['WREN', 'One.']],
      },
      {
        k: 'hold', at: [-34, 0, 0], r: 4.5, time: 14, label: 'Overload vat B',
        surge: { cap: 18, every: 0.8, mix: { walker: 1, runner: 0.7, glitch: 0.35 } },
        done: [['WREN', 'Two.']],
      },
      {
        k: 'hold', at: [-34, 0, 18], r: 4.5, time: 14, label: 'Overload vat C',
        surge: { cap: 20, every: 0.75, mix: { walker: 1, runner: 0.7, glitch: 0.35, brute: 0.05 } },
        mid: [[0.5, 'ORIEL', 'Production at thirty percent. Shell, there is something you should read before you finish. The office mezzanine. East.']],
      },
      {
        k: 'reach', at: [42, 5, 0], cp: [30, 10], label: 'Find the print records in the office mezzanine (east)',
        term: {
          head: 'KALO CONTINUITY // SHELL PRINT LOG', id: 'SERIES 26',
          pages: [
            'SHELL SERIES 26\nPurpose: recover trial data in post-conversion environments.\nMaterial: printed from Formula 26 stock.',
            'Print 26-A through 26-{LOST}: lost in the field.\nCurrent print: 26-{PRINT}.',
            'NOTE: the shell is the trial.\n\nA body made of Formula 26 that still obeys. If the shell reaches the core with its mind intact, Formula 26 is approved for every ring.',
          ],
        },
        done: [['ORIEL', 'Yes. You are made of them, Shell. Of the queue. Of Sector 9. Of Wren. That is why they let you walk among them.'], ['WREN', 'The monolith. Finish it.']],
      },
      {
        k: 'hold', at: [0, 0, 1], r: 6, time: 60, cp: [0, 10], label: 'Purge the core: hold at the monolith',
        surge: { cap: 24, every: 0.65, mix: { walker: 1, runner: 0.8, glitch: 0.45, brute: 0.08 } },
        mid: [[0.3, 'ORIEL', 'Every one of them is somebody who was hungry once.'], [0.6, 'WREN', 'Shell. Whatever you choose, choose it yourself. It’s the only thing in here that isn’t theirs.'], [0.9, 'ORIEL', 'Core temperature critical.']],
      },
      {
        k: 'clear', label: 'Survive the purge', spawn: ['brute', 'brute', 'brute', 'glitch', 'glitch', 'glitch', 'runner', 'runner', 'runner', 'runner'],
      },
    ],
    outro: [
      { cam: [12, 1.9, 17, -2, 4, -6], text: 'THE VATS BREACH. PINK BECOMES RED BECOMES NOTHING. THE CONVEYORS STOP FOR THE FIRST TIME IN 212 DAYS.' },
      { cam: [-20, 6, 0, -42, 5, 0], who: 'ORIEL', text: 'Trial complete. The shell stayed intact and obedient to the very end. Formula 26 is approved.' },
      { cam: [-20, 6, 0, -42, 5, 0], who: 'ORIEL', text: 'Production resumes at Plant 27 tomorrow. Thank you for your service, Shell. You will be reclaimed.' },
      { black: true, who: 'WREN', text: '…they’re all still hungry, Shell. But I’m not. And neither are you.' },
      { black: true, big: true, text: 'KALO PROVISIONS.\nNOTHING IS WASTED.' },
    ],
  },
];

// Shell print designation: 26-A, 26-B ... 26-Z, then 26-AA.
export function printName(n) {
  let s = '';
  n += 1;
  while (n > 0) { n--; s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26); }
  return s;
}
