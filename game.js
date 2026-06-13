"use strict";

var Logic = require("./js/logic");
var CloudState = require("./js/cloud-state");
var CloudConfig = require("./js/cloud-config");
var SessionUI = require("./js/session-ui");

var GAME_ID = "wechat-mini-rhythm-lab";
var STORAGE_KEY = "wechat-mini-rhythm-lab-state-v1";
var PI2 = Math.PI * 2;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getWx() {
  return typeof wx !== "undefined" ? wx : null;
}

function safe(fn, fallback) {
  try {
    return fn();
  } catch (err) {
    return fallback;
  }
}

function getSystemInfo(wxApi) {
  var info = wxApi && wxApi.getSystemInfoSync ? safe(function () { return wxApi.getSystemInfoSync(); }, null) : null;
  info = info || {};
  return {
    width: clamp(Number(info.windowWidth) || 390, 280, 1200),
    height: clamp(Number(info.windowHeight) || 720, 420, 1600),
    dpr: clamp(Number(info.pixelRatio) || 1, 1, 4)
  };
}

function createCanvas(wxApi) {
  if (wxApi && wxApi.createCanvas) return wxApi.createCanvas();
  return { width: 390, height: 720, getContext: function () { return null; } };
}

function call(ctx, name, args) {
  if (ctx && typeof ctx[name] === "function") return ctx[name].apply(ctx, args || []);
  return undefined;
}

function setFont(ctx, size, weight) {
  ctx.font = (weight ? weight + " " : "") + Math.round(size) + "px sans-serif";
}

function measure(ctx, text) {
  if (ctx && typeof ctx.measureText === "function") return ctx.measureText(String(text)).width;
  return String(text).length * 8;
}

function text(ctx, value, x, y, options) {
  options = options || {};
  var size = options.size || 14;
  var min = options.minSize || 9;
  setFont(ctx, size, options.weight || "600");
  while (size > min && measure(ctx, value) > (options.maxWidth || 9999)) {
    size -= 1;
    setFont(ctx, size, options.weight || "600");
  }
  ctx.fillStyle = options.color || "#F8FAFC";
  ctx.textAlign = options.align || "left";
  ctx.textBaseline = options.baseline || "middle";
  call(ctx, "fillText", [String(value), x, y]);
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  call(ctx, "beginPath");
  if (ctx && typeof ctx.moveTo === "function" && typeof ctx.lineTo === "function" && typeof ctx.quadraticCurveTo === "function") {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else {
    call(ctx, "rect", [x, y, w, h]);
  }
  call(ctx, "closePath");
}

function fillRound(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, r);
  call(ctx, "fill");
}

function computeLayout(width, height) {
  var pad = clamp(width * 0.045, 14, 24);
  var headerH = clamp(height * 0.16, 96, 132);
  var footerH = clamp(height * 0.2, 126, 168);
  var laneTop = headerH;
  var laneBottom = height - footerH;
  var laneH = laneBottom - laneTop;
  var laneW = (width - pad * 2) / Logic.LANES;
  var controlsY = laneBottom + 20;
  var gap = 8;
  var buttonW = (width - pad * 2 - gap * 2) / 3;
  return {
    width: width,
    height: height,
    pad: pad,
    headerH: headerH,
    laneTop: laneTop,
    laneBottom: laneBottom,
    laneH: laneH,
    laneW: laneW,
    hitY: laneBottom - 46,
    buttons: [
      { id: "start", label: "开始", x: pad, y: controlsY, w: buttonW, h: 48 },
      { id: "song", label: "换曲", x: pad + buttonW + gap, y: controlsY, w: buttonW, h: 48 },
      { id: "reset", label: "重开", x: pad + (buttonW + gap) * 2, y: controlsY, w: buttonW, h: 48 }
    ]
  };
}

function laneFromPoint(layout, x, y) {
  if (x < layout.pad || x > layout.width - layout.pad || y < layout.laneTop || y > layout.laneBottom) return -1;
  return clamp(Math.floor((x - layout.pad) / layout.laneW), 0, Logic.LANES - 1);
}

function buttonFromPoint(layout, x, y) {
  for (var i = 0; i < layout.buttons.length; i += 1) {
    var button = layout.buttons[i];
    if (x >= button.x && y >= button.y && x <= button.x + button.w && y <= button.y + button.h) return button.id;
  }
  return "";
}

function drawBackground(ctx, layout) {
  var gradient = ctx && typeof ctx.createLinearGradient === "function" ? ctx.createLinearGradient(0, 0, 0, layout.height) : null;
  if (gradient && gradient.addColorStop) {
    gradient.addColorStop(0, "#07111F");
    gradient.addColorStop(0.48, "#14283A");
    gradient.addColorStop(1, "#10151F");
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = "#10151F";
  }
  call(ctx, "fillRect", [0, 0, layout.width, layout.height]);
}

function drawLanes(ctx, layout) {
  var colors = ["#38BDF8", "#A78BFA", "#34D399", "#F97316"];
  for (var lane = 0; lane < Logic.LANES; lane += 1) {
    var x = layout.pad + lane * layout.laneW;
    ctx.fillStyle = lane % 2 ? "rgba(15,23,42,0.62)" : "rgba(15,23,42,0.38)";
    call(ctx, "fillRect", [x, layout.laneTop, layout.laneW - 2, layout.laneH]);
    ctx.fillStyle = colors[lane];
    call(ctx, "fillRect", [x + 8, layout.hitY, layout.laneW - 18, 5]);
  }
}

function noteY(layout, state, note) {
  var lead = Logic.HIT_LINE_MS;
  var delta = note.timeMs - state.timeMs;
  return layout.hitY - delta / lead * layout.laneH;
}

function drawNotes(ctx, state, layout) {
  var colors = ["#7DD3FC", "#C4B5FD", "#86EFAC", "#FDBA74"];
  for (var i = 0; i < state.notes.length; i += 1) {
    var note = state.notes[i];
    if (note.hit) continue;
    var y = noteY(layout, state, note);
    if (y < layout.laneTop - 30 || y > layout.laneBottom + 18) continue;
    var x = layout.pad + note.lane * layout.laneW + 10;
    fillRound(ctx, x, y - 10, layout.laneW - 22, 20, 7, colors[note.lane]);
  }
}

function drawHud(ctx, state, layout) {
  var song = Logic.SONGS[state.songIndex];
  var best = state.best[song.id] || 0;
  text(ctx, "节奏实验室", layout.pad, 30, { size: 24, weight: "800", maxWidth: layout.width * 0.52 });
  text(ctx, song.title + "  Lv." + song.difficulty, layout.width - layout.pad, 30, { size: 14, align: "right", color: "#A7F3D0", maxWidth: layout.width * 0.42 });
  text(ctx, "分 " + state.score + "  连击 " + state.combo + "  最佳 " + best, layout.pad, 62, { size: 14, color: "#BAE6FD", maxWidth: layout.width - layout.pad * 2 });
  text(ctx, "准度 " + Logic.accuracy(state) + "%  能量 " + state.energy + "  " + state.message, layout.pad, 86, { size: 13, color: "#E5E7EB", maxWidth: layout.width - layout.pad * 2 });
  if (state.lastResult) text(ctx, state.lastResult, layout.width / 2, layout.laneTop + 28, { size: 24, weight: "900", align: "center", color: "#FDE68A" });
}

function drawControls(ctx, state, layout) {
  for (var i = 0; i < layout.buttons.length; i += 1) {
    var button = layout.buttons[i];
    var label = button.label;
    if (button.id === "start" && state.phase === "playing") label = "暂停";
    fillRound(ctx, button.x, button.y, button.w, button.h, 8, button.id === "start" ? "#22C55E" : "#E5E7EB");
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2, { size: 15, weight: "800", align: "center", color: button.id === "start" ? "#052E16" : "#111827", maxWidth: button.w - 12 });
  }
}

function drawOverlay(ctx, state, layout) {
  if (state.phase === "playing") return;
  var title = state.phase === "finished" ? "演奏完成" : "准备判定";
  fillRound(ctx, layout.pad, layout.laneTop + 44, layout.width - layout.pad * 2, 92, 8, "rgba(248,250,252,0.92)");
  text(ctx, title, layout.width / 2, layout.laneTop + 78, { size: 22, weight: "900", align: "center", color: "#0F172A", maxWidth: layout.width - layout.pad * 3 });
  text(ctx, state.phase === "finished" ? "分数 " + state.score + " / 准度 " + Logic.accuracy(state) + "%" : "同步校准已就绪", layout.width / 2, layout.laneTop + 112, { size: 13, weight: "700", align: "center", color: "#334155", maxWidth: layout.width - layout.pad * 3 });
}

function render(ctx, state, layout, cloudStatus) {
  drawBackground(ctx, layout);
  drawLanes(ctx, layout);
  drawNotes(ctx, state, layout);
  drawHud(ctx, state, layout);
  drawControls(ctx, state, layout);
  drawOverlay(ctx, state, layout);
  SessionUI.draw(ctx, layout, cloudStatus || {});
}

function extractTouch(event) {
  var touch = event && event.changedTouches && event.changedTouches[0] || event && event.touches && event.touches[0] || event;
  if (!touch) return null;
  var x = Number(touch.clientX);
  var y = Number(touch.clientY);
  if (!isFinite(x) || !isFinite(y)) return null;
  return { x: x, y: y };
}

function saveState(wxApi, state, cloudSync) {
  if (wxApi && wxApi.setStorageSync) safe(function () { wxApi.setStorageSync(STORAGE_KEY, state); }, null);
  if (cloudSync && typeof cloudSync.save === "function") cloudSync.save(state);
}

function loadState(wxApi) {
  if (!wxApi || !wxApi.getStorageSync) return Logic.startGame(0);
  var stored = safe(function () { return wxApi.getStorageSync(STORAGE_KEY); }, null);
  return stored ? Logic.sanitizeState(stored) : Logic.startGame(0);
}

function scheduleFrame(canvas, wxApi, cb) {
  if (canvas && typeof canvas.requestAnimationFrame === "function") return canvas.requestAnimationFrame(cb);
  if (wxApi && typeof wxApi.requestAnimationFrame === "function") return wxApi.requestAnimationFrame(cb);
  if (typeof requestAnimationFrame !== "undefined") return requestAnimationFrame(cb);
  return setTimeout(function () { cb(Date.now()); }, 16);
}

function createRuntime(options) {
  options = options || {};
  var wxApi = options.wx || getWx();
  var canvas = options.canvas || createCanvas(wxApi);
  var ctx = canvas.getContext && canvas.getContext("2d");
  var system = getSystemInfo(wxApi);
  var runtime = {
    wx: wxApi,
    canvas: canvas,
    ctx: ctx,
    state: options.state ? Logic.sanitizeState(options.state) : loadState(wxApi),
    layout: computeLayout(system.width, system.height),
    lastFrame: 0,
    saveTimer: 0,
    stopped: false,
    cloudSync: null
  };
  runtime.cloudSync = CloudState.create({
    wx: wxApi,
    gameId: GAME_ID,
    storageKey: STORAGE_KEY,
    env: CloudConfig.envId,
    sanitize: Logic.sanitizeState
  });

  function resize() {
    system = getSystemInfo(wxApi);
    canvas.width = Math.floor(system.width * system.dpr);
    canvas.height = Math.floor(system.height * system.dpr);
    if (canvas.style) {
      canvas.style.width = system.width + "px";
      canvas.style.height = system.height + "px";
    }
    ctx = canvas.getContext && canvas.getContext("2d");
    runtime.ctx = ctx;
    if (ctx && typeof ctx.setTransform === "function") ctx.setTransform(system.dpr, 0, 0, system.dpr, 0, 0);
    else if (ctx && typeof ctx.scale === "function") ctx.scale(system.dpr, system.dpr);
    runtime.layout = computeLayout(system.width, system.height);
  }

  function redraw() {
    if (runtime.ctx) render(runtime.ctx, runtime.state, runtime.layout, runtime.cloudSync && runtime.cloudSync.getStatus());
  }

  function applyRemoteState(remoteState) {
    if (!remoteState) return;
    runtime.state = Logic.sanitizeState(remoteState);
    saveState(wxApi, runtime.state, null);
    redraw();
  }

  function commit(nextState) {
    runtime.state = Logic.sanitizeState(nextState);
    saveState(wxApi, runtime.state, runtime.cloudSync);
    redraw();
  }

  function handleButton(id) {
    if (id === "start") {
      if (runtime.state.phase === "playing") {
        runtime.state.phase = "ready";
        runtime.state.message = "已暂停";
        saveState(wxApi, runtime.state, runtime.cloudSync);
        redraw();
      } else commit(Logic.startSong(runtime.state));
    } else if (id === "song") {
      commit(Logic.selectSong(runtime.state, 1));
    } else if (id === "reset") {
      commit(Logic.startGame(runtime.state.songIndex, runtime.state.best));
    }
  }

  function tap(point) {
    if (runtime.cloudSync && SessionUI.hit(runtime.layout, point.x, point.y)) {
      runtime.cloudSync.requestUserProfile(CloudConfig.profileDesc, redraw);
      return;
    }

    var button = buttonFromPoint(runtime.layout, point.x, point.y);
    if (button) {
      handleButton(button);
      return;
    }
    var lane = laneFromPoint(runtime.layout, point.x, point.y);
    if (lane >= 0) commit(Logic.tapLane(runtime.state, lane, runtime.state.timeMs));
  }

  function onTouchEnd(event) {
    var point = extractTouch(event);
    if (point) tap(point);
  }

  function loop(now) {
    if (runtime.stopped) return;
    now = Number(now) || Date.now();
    var dt = runtime.lastFrame ? now - runtime.lastFrame : 16;
    runtime.lastFrame = now;
    if (runtime.state.phase === "playing") {
      runtime.state = Logic.tick(runtime.state, dt);
      runtime.saveTimer += dt;
      if (runtime.saveTimer > 1200 || runtime.state.phase !== "playing") {
        runtime.saveTimer = 0;
        saveState(wxApi, runtime.state, runtime.cloudSync);
      }
    }
    redraw();
    scheduleFrame(canvas, wxApi, loop);
  }

  function bind() {
    if (wxApi && wxApi.onTouchEnd) wxApi.onTouchEnd(onTouchEnd);
    else if (canvas && canvas.addEventListener) canvas.addEventListener("pointerup", onTouchEnd);
    if (wxApi && wxApi.onHide) wxApi.onHide(function () { saveState(wxApi, runtime.state, runtime.cloudSync); });
    if (wxApi && wxApi.onShow) wxApi.onShow(function () {
      if (runtime.cloudSync && runtime.cloudSync.load(function (remoteState) {
        if (remoteState) applyRemoteState(remoteState);
        else {
          runtime.state = loadState(wxApi);
          redraw();
        }
      })) return;
      runtime.state = loadState(wxApi);
      redraw();
    });
    if (wxApi && wxApi.onWindowResize) wxApi.onWindowResize(function () { resize(); redraw(); });
  }

  resize();
  bind();
  redraw();
  if (runtime.cloudSync) runtime.cloudSync.start(applyRemoteState);
  if (options.autoLoop !== false) scheduleFrame(canvas, wxApi, loop);
  runtime.tap = tap;
  runtime.redraw = redraw;
  runtime.stop = function () { runtime.stopped = true; };
  return runtime;
}

if (getWx() && getWx().createCanvas) createRuntime();

if (typeof module !== "undefined") {
  module.exports = {
    STORAGE_KEY: STORAGE_KEY,
    computeLayout: computeLayout,
    laneFromPoint: laneFromPoint,
    buttonFromPoint: buttonFromPoint,
    render: render,
    createRuntime: createRuntime
  };
}
