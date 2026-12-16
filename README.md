# This Is How to Warrior

A Fury Warrior guide for **WoW Forever, Phase 1**, built from simulations rather than opinion, and made to click rather than read:

- **Gear** as a character sheet: tap any slot for its ranked options, with DPS bars and the best enchant.
- **Talents** as the three trees, with the one point that changed highlighted.
- **Rotation** as icons, plus a "what do I press?" widget (rage, target health, targets, what is ready).
- **Fights**: every boss as a tile, with a cooldown timeline, gear swaps, the warnings that matter, and a boss-guide video.
- Monster types, consumables and Rank 14 at a glance.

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
