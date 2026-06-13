# WeChat Mini Rhythm Lab

`wechat-mini-rhythm-lab` is a portrait WeChat Mini Game rhythm prototype with four lanes, timing windows, combo scoring, song unlocks, and WeChat Cloud player state persistence.

## Run

```sh
npm test
npm run build:release
npm run open:devtools
```

The release project is written to `../wechat-mini-rhythm-lab-release`.

## Cloud State

The game initializes `wx.cloud`, calls `wx.login`, and uses the `playerState` cloud function to store progress by WeChat `OPENID`. The cloud function stores documents in the `game_player_state` collection.
