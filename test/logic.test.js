"use strict";

var assert = require("assert");
var Logic = require("../js/logic");

assert.strictEqual(Logic.LANES, 4, "rhythm board should have four lanes");
assert.strictEqual(Logic.SONGS.length, 3, "game should ship with three songs");

var notes = Logic.buildNotes(0);
assert.ok(notes.length > 20, "starter song should have enough notes");
for (var i = 1; i < notes.length; i += 1) {
  assert.ok(notes[i].timeMs >= notes[i - 1].timeMs, "notes should be sorted by time");
}
notes.forEach(function (note) {
  assert.ok(note.lane >= 0 && note.lane < Logic.LANES, "note lane should be valid");
  assert.strictEqual(note.hit, false);
});

var state = Logic.startGame(0);
assert.strictEqual(state.phase, "ready");
assert.deepStrictEqual(state.best, { pulse: 0, neon: 0, orbit: 0 });
assert.strictEqual(state.unlocked.pulse, true);
assert.strictEqual(state.unlocked.neon, false);

state = Logic.startSong(state);
assert.strictEqual(state.phase, "playing");
var first = state.notes[0];
state = Logic.tapLane(state, first.lane, first.timeMs);
assert.strictEqual(state.lastResult, "PERFECT");
assert.ok(state.score > 0, "perfect hit should score");
assert.strictEqual(state.combo, 1, "perfect hit should increase combo");

var missState = Logic.tapLane(state, first.lane, first.timeMs + Logic.OK_MS + 25);
assert.ok(missState.miss >= state.miss + 1, "bad timing should register a miss");
assert.strictEqual(missState.combo, 0, "miss should break combo");

var sanitized = Logic.sanitizeState({
  songIndex: 99,
  phase: "invalid",
  score: "120",
  best: { pulse: 3200, neon: -10, orbit: "900" },
  energy: 500,
  notes: [{ id: 1, lane: 999, timeMs: "12", hit: 1, result: "TOO-LONG-RESULT" }]
});
assert.strictEqual(sanitized.songIndex, 2, "song index should clamp");
assert.strictEqual(sanitized.phase, "ready", "unknown phase should reset to ready");
assert.strictEqual(sanitized.score, 120);
assert.strictEqual(sanitized.energy, 100);
assert.deepStrictEqual(sanitized.best, { pulse: 3200, neon: 0, orbit: 900 });
assert.strictEqual(sanitized.unlocked.pulse, true);

assert.strictEqual(Logic.accuracy({ perfect: 4, good: 1, miss: 1 }), 79);
assert.strictEqual(Logic.accuracy(Logic.startGame(0)), 100);

console.log("logic tests passed");
