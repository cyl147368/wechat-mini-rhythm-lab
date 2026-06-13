"use strict";

var childProcess = require("child_process");
var fs = require("fs");
var path = require("path");

var root = path.resolve(__dirname, "..");
var outputRoot = path.resolve(root, "..");
var releaseDir = path.join(outputRoot, "wechat-mini-rhythm-lab-release");
var releaseZip = path.join(outputRoot, "wechat-mini-rhythm-lab-release.zip");
var fullZip = path.join(outputRoot, "wechat-mini-rhythm-lab.zip");

var expectedReleaseFiles = [
  "app.json",
  "cloudfunctions/playerState/index.js",
  "cloudfunctions/playerState/package.json",
  "game.js",
  "game.json",
  "js/cloud-config.js",
  "js/cloud-state.js",
  "js/logic.js",
  "js/session-ui.js",
  "pages/index/index.js",
  "pages/index/index.json",
  "pages/index/index.wxml",
  "pages/index/index.wxss",
  "project.config.json"
];

function fail(message) {
  throw new Error(message);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function walk(dir, base, files) {
  fs.readdirSync(dir).forEach(function (name) {
    var full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, base, files);
    else files.push(path.relative(base, full).replace(/\\/g, "/"));
  });
}

function assertZip(file) {
  childProcess.execFileSync("unzip", ["-t", file], { stdio: "pipe" });
}

if (!fs.existsSync(releaseDir)) fail("release directory missing");
if (!fs.existsSync(releaseZip)) fail("release zip missing");
if (!fs.existsSync(fullZip)) fail("full zip missing");

var files = [];
walk(releaseDir, releaseDir, files);
files.sort();
if (files.join("\n") !== expectedReleaseFiles.join("\n")) {
  fail("unexpected release files:\n" + files.join("\n"));
}

var project = readJson(path.join(releaseDir, "project.config.json"));
var app = readJson(path.join(releaseDir, "app.json"));
if (project.compileType !== "game") fail("compileType must be game");
if (project.appid !== "touristappid") fail("release appid must be touristappid");
if (project.cloudfunctionRoot !== "cloudfunctions/") fail("cloudfunctionRoot must point at cloudfunctions/");
if (project.setting && project.setting.packNpmManually) fail("release should not require npm packing");
if (!Array.isArray(app.pages) || app.pages[0] !== "pages/index/index") fail("app.json pages must include pages/index/index");

var game = readJson(path.join(releaseDir, "game.json"));
if (app.deviceOrientation !== "portrait") fail("app.json must be portrait");
if (app.showStatusBar !== false) fail("app.json showStatusBar must be false");
if (game.deviceOrientation !== "portrait") fail("game must be portrait");

var source = fs.readFileSync(path.join(releaseDir, "game.js"), "utf8");
var logicSource = fs.readFileSync(path.join(releaseDir, "js", "logic.js"), "utf8");
var cloudSource = fs.readFileSync(path.join(releaseDir, "js", "cloud-state.js"), "utf8");
var functionSource = fs.readFileSync(path.join(releaseDir, "cloudfunctions", "playerState", "index.js"), "utf8");
if (source.indexOf("节奏实验室") === -1) fail("rhythm identity missing");
if (source.indexOf("CloudState") === -1) fail("cloud state sync should be wired into game.js");
if (logicSource.indexOf("tapLane") === -1 || logicSource.indexOf("buildNotes") === -1) fail("rhythm systems missing");
if (cloudSource.indexOf("wxApi.login") === -1) fail("cloud state should call wx.login");
if (cloudSource.indexOf("callFunction") === -1) fail("cloud state should call a cloud function");
if (functionSource.indexOf("OPENID") === -1) fail("cloud function should persist state by WeChat OPENID");
if (source.indexOf("http://") !== -1 || source.indexOf("https://") !== -1) fail("release should not use remote assets");

var logic = require(path.join(releaseDir, "js/logic.js"));
var state = logic.startSong(logic.startGame(0));
var note = state.notes[0];
state = logic.tapLane(state, note.lane, note.timeMs);
if (state.score <= 0 || state.combo <= 0) fail("perfect hit simulation failed");

assertZip(releaseZip);
assertZip(fullZip);

console.log("doctor checks passed");
console.log("release project:", releaseDir);
console.log("release zip:", releaseZip);
console.log("open command:");
console.log("/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project " + releaseDir + " --port 9420 --lang zh");
