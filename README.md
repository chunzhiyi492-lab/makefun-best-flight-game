# makefun-best-flight-game

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/chunzhiyi492-lab/makefun-best-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/chunzhiyi492-lab/makefun-best-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

CLOUDBREAK — Sky Courier: a complete, original chase-view flight game that runs in a desktop browser from static files, with no network request. Fly a twin-prop courier plane down a golden-hour valley: thread golden rings, mind your fuel, and bring her home on Runway 27. Three sorties with different goals (Ring Run, Runway Landing, Storm Courier), keyboard and mouse controls, a live instrument panel (attitude indicator, compass, altitude, airspeed, heading, fuel, throttle), synthesised engine and wind sound, and landings and crashes that read as what happened.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome. Arrow keys / WASD pitch and bank, mouse steers, mouse wheel or Shift trims the throttle, P pauses, R restarts.

## Layout

- `game/` — the playable game as static files (`index.html`, `css/`, `js/`)
- `screenshots/` — real renders of the game's own code
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?ref=1xkk96y5&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
