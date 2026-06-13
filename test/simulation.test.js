"use strict";

var assert = require("assert");
var Logic = require("../js/logic");

function perfectClear(songIndex, best) {
  var state = Logic.startSong(Logic.startGame(songIndex, best));
  assert.strictEqual(state.phase, "playing");
  var notes = state.notes.slice();
  notes.forEach(function (note) {
    state = Logic.tapLane(state, note.lane, note.timeMs);
  });
  state = Logic.tick(state, 1000);
  assert.strictEqual(state.phase, "finished");
  assert.strictEqual(state.miss, 0);
  assert.strictEqual(state.perfect, notes.length);
  assert.ok(state.score > 0);
  assert.strictEqual(state.best[Logic.SONGS[songIndex].id], state.score);
  return state;
}

var pulseClear = perfectClear(0);
assert.strictEqual(pulseClear.unlocked.neon, true, "first clear should unlock the second song");

var neonClear = perfectClear(1, pulseClear.best);
assert.strictEqual(neonClear.unlocked.orbit, true, "strong second clear should unlock the final song");

var orbit = Logic.startSong(Logic.startGame(2, neonClear.best));
assert.strictEqual(orbit.phase, "playing", "final song should start after unlock");
for (var i = 0; i < 40 && orbit.phase === "playing"; i += 1) {
  orbit = Logic.tick(orbit, 1000);
}
assert.strictEqual(orbit.phase, "finished", "song should finish after all notes pass");
assert.ok(orbit.miss > 0, "unplayed notes should miss");
assert.ok(orbit.energy <= 100);

var locked = Logic.startSong(Logic.startGame(2));
assert.strictEqual(locked.phase, "ready");
assert.ok(locked.message.indexOf("分数不足") !== -1);

console.log("simulation tests passed");
