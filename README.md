# This Is How to Warrior

A Fury Warrior guide for **WoW Forever, Phase 1**, with a simulator that runs in the page:

- **Guide:** overview, talents, rotation in four steps, stats, gear, consumables, races, fights and tips. The section order follows
  [Ahlaundoh's Fury guide](https://mobalytics.gg/wow-forever/classes/fury-warrior-guide); the words and numbers are our own.
- **Simulator:** pick a kit, change one thing, run it, see what it was worth.

- **Gear:** click any slot to swap an item or enchant; the DPS, stats and gold cost follow. Presets for pre-raid, raid and tank.
- **Ranking:** the best complete kits in order, and what each one wears instead of #1.
- **Fights, Rotation, Talents, Consumables:** every boss with a cooldown timeline, kit and video; a "what do I press?" widget.

**Your gear:** *Import my gear* takes a wowsims *Copy Link*. It all runs in your browser; nothing is sent anywhere.
*Simulate in wowsims* opens the kit you built there.

## How the numbers were made

- [wowsims/forever](https://github.com/wowsims/forever) at `484de46` (the 15 December 2026 hotfix: Spearing Strike gives rage).
- Final results are 20,000 fights on two independent seeds.
- Single target: one level-63 boss for 3 minutes. Multi-target: the same boss with 4 level-62 adds every 30 s, each alive 10 s.
- Raid fights are rebuilt from top Warcraft Logs kills.
- A number marked ≈ is an estimate after a swap: simulate it for the real one.
- Prices: one Horde realm's auction house, 16 December 2026. "Never on AH" means no listing in any scan since 6 November.
- Horde items only for now.

## The simulator in the page

`sim/howto.wasm.gz` is our own build of wowsims/forever `484de46` for the browser, loaded on the first run (about 7 MB).
We changed it where raid logs disagreed: an off-hand crit gives 2.5 times the base rage, not 3 times (two warriors' logs so far).
It also has code for replaying real fights, which the page does not use. The guide's rotation, stats, races and consumables numbers
(`data/study.json`) come from this build: 20,000 fights each, one seed. The kit numbers under Gear come from the unchanged sim.

wowsims is MIT licensed (`sim/LICENSE-wowsims`); `sim/wasm_exec.js` is from Go (`sim/LICENSE-go`).

## Where the rotation rules come from

The words are in `js/rotation_words.js`; the press tool (`js/press.js`) follows the same rules, and a test keeps the two in step.

- **Heroic Strike only with rage to spare.** Keeping enough rage for a strike that is back within 3 seconds simmed the same as or slightly
  better than queueing at a flat 40 rage: +1.2 to +1.4 DPS in pre-raid gear, +0.2 to +0.4 in raid gear (one boss, 20,000 fights, two seeds).
- **Charge on the pull.** Starting at 0 rage, Charge, Bloodthirst, Berserker Stance, Whirlwind beat Intercept by 36 DPS over the first
  30 seconds. Over 3 minutes it is a tie.
- **The walkthrough** (`data/walk.json`) is one simmed 1-minute fight per learning step: the middle result of nine, not the best one.

## Run it locally

```
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # node 20+
```

Not affiliated with Blizzard, Wowhead or wowsims. Icons and tooltips load from Wowhead; hover for details, Ctrl+click to open it there.
