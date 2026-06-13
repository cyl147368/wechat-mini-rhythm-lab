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

- Replace `touristappid` in `project.config.json` with the real Mini Game AppID; tourist mode can only run offline and cannot use WeChat Cloud.
- Create a WeChat Cloud environment in DevTools and put the environment ID into `js/cloud-config.js` as `envId`.
- Deploy `cloudfunctions/playerState` with `wx-server-sdk` installed on the cloud side.
- Create the `game_player_state` collection and use owner-only read/write permissions.
- The in-game “微信登录/离线存档” button is a user tap entry for `wx.getUserProfile`; the cloud function uses `getWXContext().OPENID` to isolate player saves. `wx.login` codes are sent with cloud requests and only stored as a digest.
- If AppID, env, or the cloud function is missing, the UI shows offline save mode and progress remains local instead of pretending to be online.
