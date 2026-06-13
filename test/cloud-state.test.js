"use strict";

var assert = require("assert");
var CloudState = require("../js/cloud-state");

var calls = [];
var loginCalled = false;
var initCalled = false;
var remoteState = {
  songIndex: 1,
  phase: "finished",
  score: 8800,
  best: { pulse: 8800, neon: 0, orbit: 0 },
  notes: []
};

var mockWx = {
  login: function (options) {
    loginCalled = true;
    options.success({ code: "login-code" });
  },
  cloud: {
    init: function (options) {
      initCalled = options && options.traceUser === true;
    },
    callFunction: function (options) {
      calls.push(options);
      if (options.data.action === "load") {
        options.success({ result: { ok: true, openid: "openid-rhythm", state: remoteState } });
      } else {
        options.success({ result: { ok: true, openid: "openid-rhythm", saved: true } });
      }
    }
  }
};

var sanitized = 0;
var service = CloudState.create({
  wx: mockWx,
  gameId: "wechat-mini-rhythm-lab",
  storageKey: "rhythm-state",
  sanitize: function (state) {
    sanitized += 1;
    return state;
  }
});

var loaded = null;
assert.strictEqual(service.start(function (state) {
  loaded = state;
}), true);

assert.strictEqual(loginCalled, true, "wx.login should be called");
assert.strictEqual(initCalled, true, "wx.cloud.init should enable traceUser");
assert.deepStrictEqual(loaded, remoteState);
assert.strictEqual(calls[0].name, "playerState");
assert.strictEqual(calls[0].data.action, "load");
assert.strictEqual(calls[0].data.gameId, "wechat-mini-rhythm-lab");
assert.strictEqual(calls[0].data.storageKey, "rhythm-state");

assert.strictEqual(service.save(remoteState), true);
assert.strictEqual(calls[1].data.action, "save");
assert.deepStrictEqual(calls[1].data.payload.state, remoteState);

var status = service.getStatus();
assert.strictEqual(status.mode, "cloud");
assert.strictEqual(status.loggedIn, true);
assert.strictEqual(status.loginCode, "login-code");
assert.strictEqual(status.openid, "openid-rhythm");
assert.ok(status.lastSyncAt >= 0);
assert.ok(sanitized >= 2, "load and save should sanitize state");

var localOnly = CloudState.create({ wx: {}, gameId: "offline" });
assert.strictEqual(localOnly.start(function () {}), false);
assert.strictEqual(localOnly.getStatus().mode, "local");

console.log("cloud state tests passed");
