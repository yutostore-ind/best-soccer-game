# Golazo — Street Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yutostore-ind/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yutostore-ind/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An entry for [make.fun's "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600?ref=y9cqn7n6): a complete 5-a-side street soccer game, Merah vs Biru, that plays offline in a desktop browser from static files — no network, no libraries, no build step.

## The game

- **Two minutes, winner takes it:** a full match with a running clock, a scoreboard, kickoff after every goal, and a full-time whistle with the result.
- **You play Merah:** WASD or arrow keys to move, Space to shoot, X/F to pass, Shift to sprint, P or Esc to pause, Enter or click to start. Aim your shots with the mouse — a placed shot beats the keeper, a rushed one sails wide.
- **A team that plays with you:** control auto-switches to the home player nearest the ball, teammates make runs into space, and the away side chases, tackles, and shoots on sight.
- **A keeper who earns his keep:** he tracks the ball, rushes loose balls, catches shots he can reach, and plays the ball out to a teammate instead of standing on it.
- **Real match flow:** tackles can win the ball clean or knock it loose, passes find the open man, shots aim for the corners with human-sized error, and the ball bounces off the posts and the frame.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` straight from the files — the game needs nothing else. Node 22 and a desktop browser such as Chrome are the only prerequisites.

## Entry

- Proposed repository: `yutostore-ind/best-soccer-game`
- Entry title: "Golazo — Street Cup"

## License

MIT. See [LICENSE](LICENSE).
