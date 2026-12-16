# This Is How to Warrior

A Warrior gear tool for **WoW Forever, Phase 1**, laid out like wowsims and built from its simulations:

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

## Run it locally

```
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # node 20+
```

Not affiliated with Blizzard, Wowhead or wowsims. Icons and tooltips load from Wowhead; hover for details, Ctrl+click to open it there.
