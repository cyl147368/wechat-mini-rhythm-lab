"use strict";

var LANES = 4;
var HIT_LINE_MS = 1800;
var PERFECT_MS = 46;
var GOOD_MS = 96;
var OK_MS = 150;

var SONGS = [
  { id: "pulse", title: "脉冲练习", bpm: 104, bars: 12, difficulty: 1, unlockScore: 0 },
  { id: "neon", title: "霓虹切分", bpm: 128, bars: 14, difficulty: 2, unlockScore: 4200 },
  { id: "orbit", title: "轨道过载", bpm: 150, bars: 16, difficulty: 3, unlockScore: 7600 }
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function number(value, fallback) {
  value = Number(value);
  if (isFinite(value)) return value;
  fallback = Number(fallback);
  return isFinite(fallback) ? fallback : 0;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function noteLane(song, index) {
  var lane = (index * (song.difficulty + 1) + Math.floor(index / 3)) % LANES;
  if (song.id === "orbit" && index % 5 === 0) lane = LANES - 1 - lane;
  return lane;
}

function buildNotes(songIndex) {
  var song = SONGS[(songIndex || 0) % SONGS.length];
  var beat = 60000 / song.bpm;
  var count = song.bars * 4;
  var notes = [];
  for (var i = 0; i < count; i += 1) {
    if (song.difficulty === 1 && i % 8 === 7) continue;
    notes.push({
      id: i,
      lane: noteLane(song, i),
      timeMs: Math.floor(beat * (i + 2)),
      hit: false,
      result: ""
    });
    if (song.difficulty >= 2 && i % 8 === 3) {
      notes.push({
        id: i + 1000,
        lane: (noteLane(song, i) + 2) % LANES,
        timeMs: Math.floor(beat * (i + 2)),
        hit: false,
        result: ""
      });
    }
  }
  notes.sort(function (a, b) { return a.timeMs - b.timeMs || a.lane - b.lane; });
  return notes;
}

function makeBest() {
  var best = {};
  for (var i = 0; i < SONGS.length; i += 1) best[songId(i)] = 0;
  return best;
}

function songId(index) {
  return SONGS[index].id;
}

function unlockedFromBest(best) {
  var unlocked = {};
  var totalBest = 0;
  for (var i = 0; i < SONGS.length; i += 1) {
    totalBest = Math.max(totalBest, Math.floor(number(best[SONGS[i].id], 0)));
  }
  for (var j = 0; j < SONGS.length; j += 1) {
    unlocked[SONGS[j].id] = SONGS[j].unlockScore <= totalBest;
  }
  unlocked[SONGS[0].id] = true;
  return unlocked;
}

function startGame(songIndex, best) {
  songIndex = clamp(Math.floor(number(songIndex, 0)), 0, SONGS.length - 1);
  best = sanitizeBest(best);
  return {
    songIndex: songIndex,
    phase: "ready",
    timeMs: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfect: 0,
    good: 0,
    miss: 0,
    energy: 100,
    message: "点击开始",
    notes: buildNotes(songIndex),
    best: best,
    unlocked: unlockedFromBest(best),
    lastResult: ""
  };
}

function sanitizeBest(input) {
  var best = makeBest();
  input = input || {};
  for (var i = 0; i < SONGS.length; i += 1) {
    best[SONGS[i].id] = Math.max(0, Math.floor(number(input[SONGS[i].id], 0)));
  }
  return best;
}

function sanitizeNote(note) {
  return {
    id: Math.floor(number(note && note.id, 0)),
    lane: clamp(Math.floor(number(note && note.lane, 0)), 0, LANES - 1),
    timeMs: Math.max(0, Math.floor(number(note && note.timeMs, 0))),
    hit: !!(note && note.hit),
    result: note && typeof note.result === "string" ? note.result.slice(0, 12) : ""
  };
}

function sanitizeState(input) {
  if (!input || typeof input !== "object") return startGame(0);
  var best = sanitizeBest(input.best);
  var state = startGame(input.songIndex, best);
  state.phase = input.phase === "playing" || input.phase === "finished" ? input.phase : "ready";
  state.timeMs = Math.max(0, Math.floor(number(input.timeMs, 0)));
  state.score = Math.max(0, Math.floor(number(input.score, 0)));
  state.combo = Math.max(0, Math.floor(number(input.combo, 0)));
  state.maxCombo = Math.max(state.combo, Math.floor(number(input.maxCombo, 0)));
  state.perfect = Math.max(0, Math.floor(number(input.perfect, 0)));
  state.good = Math.max(0, Math.floor(number(input.good, 0)));
  state.miss = Math.max(0, Math.floor(number(input.miss, 0)));
  state.energy = clamp(Math.floor(number(input.energy, 100)), 0, 100);
  state.message = typeof input.message === "string" ? input.message.slice(0, 32) : state.message;
  state.lastResult = typeof input.lastResult === "string" ? input.lastResult.slice(0, 16) : "";
  if (Array.isArray(input.notes) && input.notes.length === state.notes.length) {
    state.notes = input.notes.map(sanitizeNote);
  }
  state.unlocked = unlockedFromBest(state.best);
  return state;
}

function startSong(state) {
  state = sanitizeState(state);
  if (!state.unlocked[SONGS[state.songIndex].id]) {
    state.message = "分数不足，先挑战已解锁曲目";
    return state;
  }
  state.phase = "playing";
  state.timeMs = 0;
  state.score = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.perfect = 0;
  state.good = 0;
  state.miss = 0;
  state.energy = 100;
  state.notes = buildNotes(state.songIndex);
  state.message = "跟上节拍";
  state.lastResult = "";
  return state;
}

function finish(state) {
  var songId = SONGS[state.songIndex].id;
  if (state.score > state.best[songId]) state.best[songId] = state.score;
  state.unlocked = unlockedFromBest(state.best);
  state.phase = "finished";
  state.message = "完成 " + state.score;
  return state;
}

function scoreHit(state, delta) {
  var abs = Math.abs(delta);
  var label = "MISS";
  var score = 0;
  if (abs <= PERFECT_MS) {
    label = "PERFECT";
    score = 900;
    state.perfect += 1;
  } else if (abs <= GOOD_MS) {
    label = "GOOD";
    score = 560;
    state.good += 1;
  } else if (abs <= OK_MS) {
    label = "OK";
    score = 260;
    state.good += 1;
  } else {
    state.miss += 1;
    state.combo = 0;
    state.energy = Math.max(0, state.energy - 8);
    state.lastResult = label;
    state.message = "错过节拍";
    return state;
  }
  state.combo += 1;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  state.score += score + state.combo * 16;
  state.energy = Math.min(100, state.energy + 1);
  state.lastResult = label;
  state.message = label + " +" + score;
  return state;
}

function findCandidate(state, lane, inputTimeMs) {
  var best = null;
  var bestAbs = OK_MS + 1;
  for (var i = 0; i < state.notes.length; i += 1) {
    var note = state.notes[i];
    if (note.hit || note.lane !== lane) continue;
    var delta = inputTimeMs - note.timeMs;
    var abs = Math.abs(delta);
    if (abs < bestAbs) {
      best = note;
      bestAbs = abs;
    }
  }
  return best;
}

function tapLane(state, lane, inputTimeMs) {
  state = sanitizeState(state);
  if (state.phase !== "playing") return state;
  lane = clamp(Math.floor(number(lane, 0)), 0, LANES - 1);
  inputTimeMs = Math.floor(number(inputTimeMs, state.timeMs));
  var note = findCandidate(state, lane, inputTimeMs);
  if (!note) return scoreHit(state, OK_MS + 10);
  note.hit = true;
  return scoreHit(state, inputTimeMs - note.timeMs);
}

function tick(state, dtMs) {
  state = sanitizeState(state);
  if (state.phase !== "playing") return state;
  state.timeMs += clamp(Math.floor(number(dtMs, 16)), 0, 1000);
  for (var i = 0; i < state.notes.length; i += 1) {
    var note = state.notes[i];
    if (!note.hit && state.timeMs - note.timeMs > OK_MS) {
      note.hit = true;
      note.result = "MISS";
      state.miss += 1;
      state.combo = 0;
      state.energy = Math.max(0, state.energy - 6);
      state.lastResult = "MISS";
    }
  }
  var done = true;
  for (var j = 0; j < state.notes.length; j += 1) {
    if (!state.notes[j].hit) {
      done = false;
      break;
    }
  }
  if (done || state.energy <= 0) finish(state);
  return state;
}

function selectSong(state, direction) {
  state = sanitizeState(state);
  var next = (state.songIndex + (direction || 1) + SONGS.length) % SONGS.length;
  return startGame(next, state.best);
}

function accuracy(state) {
  state = sanitizeState(state);
  var total = state.perfect + state.good + state.miss;
  if (!total) return 100;
  return Math.round((state.perfect * 100 + state.good * 72) / total);
}

module.exports = {
  LANES: LANES,
  HIT_LINE_MS: HIT_LINE_MS,
  PERFECT_MS: PERFECT_MS,
  GOOD_MS: GOOD_MS,
  OK_MS: OK_MS,
  SONGS: SONGS,
  buildNotes: buildNotes,
  startGame: startGame,
  startSong: startSong,
  sanitizeState: sanitizeState,
  sanitizeBest: sanitizeBest,
  tapLane: tapLane,
  tick: tick,
  selectSong: selectSong,
  accuracy: accuracy,
  clone: clone
};
