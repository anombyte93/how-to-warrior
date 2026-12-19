# This Is How to Warrior

A Warrior simulator and guide for **WoW Forever, Phase 1**: pick Arms, Fury or Protection at the top. The simulator plays Arms and Fury, each with its own talents and rotation; the Protection kits were simmed ahead of time. Everything runs in your browser; nothing is sent anywhere.

- **The sim comes first.** Gear in the middle, Simulate and your stats on the left, kits on the right: the layout
  [wowsims](https://wowsims.com/forever/warrior/dps/) users know, running our own build of it.
- **Every choice shows its DPS.** Consumables and their alternatives, raid buffs, rotation habits, swaps by enemy type, swaps for each boss.
- **Why this is different.** Where our pre-raid list is not the same as Ahlaundoh's or Wowhead's, the item is marked and the evidence opens.
- **What do I press?** Watch a simmed fight press by press, play it yourself, or set up a moment. Rage, both swing timers and every cooldown are shown.
- **Quiz.** Random questions: pull order, rage and swing timer, stance, boss plans. A shared link gives the same questions.
- **Boss guides.** A plan for every Phase 1 raid boss, with your own gear simmed on that boss.
- **Stat weights** from the gear on screen, as a line for Pawn.

*Import my gear* takes a wowsims *Copy Link*.

## How the numbers were made

- [wowsims/forever](https://github.com/wowsims/forever) at `484de46` (the 15 December 2026 hotfix: Spearing Strike gives rage).
- Kit rankings are 20,000 fights on two independent seeds, from a sim with the same off-hand crit fix as the one in the page.
- Gains shown before you press anything (`data/bake.json`) are 5,000 fights each from our own build, made by `tools/bake.mjs` with the page's own code.
  They only show for exactly that kit and those settings. Anything else is simmed in your browser, on request.
- Single target: one level-63 boss for 3 minutes. Multi-target: the same boss with 4 level-62 adds every 30 s, each alive 10 s.
- Raid fights are rebuilt from top Warcraft Logs kills.
- A number marked ≈ is an estimate after a swap: press Simulate for the real one. *Tie* means the gap is smaller than the error.
- Prices: one Horde realm's auction house, 16 December 2026. "Never on AH" means no listing in any scan since 6 November.
- Horde items only for now.

## The simulator in the page

`sim/howto.wasm.gz` is our own build of wowsims/forever `484de46` for the browser, loaded on the first run (about 7 MB).
We changed it where raid logs disagreed: an off-hand crit gives 2.5 times the base rage, not 3 times (two warriors' logs so far).
It also has code for replaying real fights, which the page does not use. The guide's rotation, stats, races and consumables numbers
(`data/study.json`) come from this build: 20,000 fights each, one seed. The kit rankings under Gear come from the same version with the same fix, run by a separate tool.

wowsims is MIT licensed (`sim/LICENSE-wowsims`); `sim/wasm_exec.js` is from Go (`sim/LICENSE-go`).

## Where the rotation rules come from

The words are in `js/rotation_words.js`; the press tool (`js/press.js`) follows the same rules, and a test keeps the two in step.

- **Heroic Strike only with rage to spare.** Keeping enough rage for a strike that is back within 3 seconds simmed the same as or slightly
  better than queueing at a flat 40 rage: +1.2 to +1.4 DPS in pre-raid gear, +0.2 to +0.4 in raid gear (one boss, 20,000 fights, two seeds).
- **Intercept on the pull, usually.** Once the tank has pulled you are in combat and cannot Charge. If you can: starting at 0 rage, Charge,
  Bloodthirst, Berserker Stance, Whirlwind beat Intercept by 36 DPS over the first 30 seconds. Over 3 minutes it is a tie.
- **Death Wish.** It costs a global, so it goes before Execute, not into it. Using it in the pull against the best way of holding it: 1:30 kill
  -24, 2:30 -16, 3:00 -11, 3:20 +11, 3:35 +19, 4:00 +18. Two uses start to fit at about 3:18.
- **The one simple rule** (Overpower lit, 40 rage or less): 89% of the full rotation without it, 93% with it.
- **No stance swap under 20%.** Skipping Overpower there gained 8 DPS on a 1 minute fight and 2 on 3 minutes.
- **Refreshing Rend** while already in Battle Stance with nothing better ready: +1 to +3 DPS on one boss, nothing on five enemies.
- **Execute or Bloodthirst under 20%:** Execute by 29 in pre-raid gear, a tie with 500 more Attack Power, Bloodthirst by 30 with 1,000 more.
- **Whirlwind or Bloodthirst on one boss:** less than 4 DPS apart up to 2,000 more Attack Power.
- **Mobs on you** (30 second trash fights, mob damage is our guess): Enrage and rage from hits gain 126 DPS with 2 mobs, 244 with 5, nothing with 1.
  Retaliation gains 454 with 3 mobs and 720 with 5, and loses about 150 with 1 or 2. 600 more Attack Power does not move the line.
- Mocking Blow and Taunt are worked out from tooltips, not simmed. The macros and the Pawn line are not tested in game yet.
- **The press-by-press fights** (`data/walk.json`) are one simmed 1-minute fight per learning step: the middle result of nine, not the best one.

## Where the layout comes from

The sim window follows wowsims, the boss pages follow the section order of [Method's raid guides](https://www.method.gg/wow-forever/raids/hyjal-summit), and
the guide started from [Ahlaundoh's Fury guide](https://mobalytics.gg/wow-forever/classes/fury-warrior-guide). The words and numbers are our own.

## Run it locally

```
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # node 20+
```

Not affiliated with Blizzard, Wowhead or wowsims. Icons and tooltips load from Wowhead; hover for details, Ctrl+click to open it there.
