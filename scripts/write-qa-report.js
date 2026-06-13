"use strict";

var fs = require("fs");
var path = require("path");

var root = path.resolve(__dirname, "..");
var outputRoot = path.resolve(root, "..");
var report = [
  "# QA Report",
  "",
  "- Project: wechat-mini-rhythm-lab",
  "- Type: rhythm timing game",
  "- Release project: " + path.join(outputRoot, "wechat-mini-rhythm-lab-release"),
  "- Release zip: " + path.join(outputRoot, "wechat-mini-rhythm-lab-release.zip"),
  "- Full zip: " + path.join(outputRoot, "wechat-mini-rhythm-lab.zip"),
  "",
  "## Verification",
  "",
  "- npm test",
  "- npm run qa:report",
  "- scripts/doctor.js validates DevTools manifest, release files, cloud state wiring, and a scoring simulation.",
  "",
  "## Online State",
  "",
  "- Client calls wx.login and wx.cloud.callFunction through js/cloud-state.js.",
  "- cloudfunctions/playerState stores state by WeChat OPENID in game_player_state."
].join("\n");

fs.writeFileSync(path.join(outputRoot, "wechat-mini-rhythm-lab-QA.md"), report + "\n");
console.log("QA report written:", path.join(outputRoot, "wechat-mini-rhythm-lab-QA.md"));
