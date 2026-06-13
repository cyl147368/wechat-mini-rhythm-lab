"use strict";

var assert = require("assert");
var Logic = require("../js/logic");
var Game = require("../game.js");

var fillCalls = [];
var textCalls = [];
var pathFills = 0;

function noop() {}

function makeContext() {
  return {
    fillStyle: "",
    textAlign: "left",
    textBaseline: "middle",
    font: "",
    createLinearGradient: function () {
      return { addColorStop: noop };
    },
    measureText: function (value) {
      return { width: String(value).length * 8 };
    },
    fillRect: function (x, y, w, h) {
      fillCalls.push({ type: "rect", color: this.fillStyle, x: x, y: y, w: w, h: h });
    },
    beginPath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    closePath: noop,
    rect: noop,
    fill: function () {
      pathFills += 1;
      fillCalls.push({ type: "path", color: this.fillStyle });
    },
    fillText: function (value, x, y) {
      textCalls.push({ value: String(value), color: this.fillStyle, x: x, y: y });
    },
    setTransform: noop,
    scale: noop
  };
}

function hasText(value) {
  return textCalls.some(function (call) {
    return call.value === value;
  });
}

function hasTextPrefix(prefix) {
  return textCalls.some(function (call) {
    return call.value.indexOf(prefix) === 0;
  });
}

function hasColor(color) {
  return fillCalls.some(function (call) {
    return call.color === color;
  });
}

var layout = Game.computeLayout(390, 720);
assert.strictEqual(Game.laneFromPoint(layout, layout.pad + layout.laneW * 1.5, layout.hitY), 1);
assert.strictEqual(Game.laneFromPoint(layout, 4, layout.hitY), -1);
assert.strictEqual(Game.buttonFromPoint(layout, layout.buttons[0].x + 4, layout.buttons[0].y + 4), "start");

var state = Logic.startGame(0);
Game.render(makeContext(), state, layout);
assert.ok(fillCalls.length > 10, "render should draw filled shapes");
assert.ok(pathFills >= 4, "render should draw rounded controls and notes");
assert.ok(textCalls.length >= 6, "render should draw the HUD");
assert.ok(hasText("节奏实验室"));
assert.ok(hasText("准备判定"));
assert.ok(hasText("同步校准已就绪"));
assert.ok(hasTextPrefix("分 "));
assert.ok(hasColor("#22C55E"), "start button should be drawn");

fillCalls = [];
textCalls = [];
pathFills = 0;
state = Logic.startSong(state);
Game.render(makeContext(), state, layout);
assert.ok(!hasText("准备判定"), "playing state should not draw ready overlay");
assert.ok(hasTextPrefix("准度 "));
assert.ok(hasColor("#7DD3FC") || hasColor("#C4B5FD"), "notes should be visible while playing");

console.log("render contract tests passed");
