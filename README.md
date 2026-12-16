# This Is How to Warrior

A Fury Warrior guide for **WoW Forever, Phase 1**, built from simulations rather than opinion:
talents, rotation, hit cap, gear for three tiers (pre-raid, Phase 1 best in slot, with Rank 14 and Exalted reps),
every enchant, consumables, every raid fight with its mechanics and gear swaps, and gear for each monster type.

**Your gear:** paste your wowsims link (wowsims.com/forever, *Copy Link*) and the page shows your hit, your upgrades,
your missing enchants and a "Try it in wowsims" link for each swap. It all runs in your browser; nothing is sent anywhere.
The page address then includes your gear, so you can share your personalised view.

## How the numbers were made

- [wowsims/forever](https://github.com/wowsims/forever) at `484de46` (the 15 December 2026 hotfix: Spearing Strike gives rage).
- Final results are 20,000 fights on two independent seeds.
- Single target: one level-63 boss for 3 minutes. Multi-target: the same boss with 4 level-62 adds every 30 s, each alive 10 s.
- Raid fights are rebuilt from top Warcraft Logs kills.
- Horde items only for now.

## Run it locally

```
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # node 20+
```

Not affiliated with Blizzard, Wowhead or wowsims. Item links and icons load from Wowhead.
