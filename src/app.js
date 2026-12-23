import "./pwa.js";
import { SIZES, shuffle, dailyPuzzle, slide, slideSegment, tileForDirection,
         isWin, misplaced, serialize, deserialize } from "./engine.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "sliding-puzzle-save", STATS_KEY = "sliding-puzzle-stats", PREF_KEY = "sliding-puzzle-prefs";

// Original SVG scene for picture mode (drawn here, no copied art).
const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#38BDF8"/><stop offset=".55" stop-color="#BAE6FD"/><stop offset="1" stop-color="#FEF3C7"/>
</linearGradient><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#0EA5E9"/><stop offset="1" stop-color="#0369A1"/></linearGradient></defs>
<rect width="400" height="400" fill="url(#sky)"/>
<circle cx="315" cy="78" r="38" fill="#F59E0B"/><circle cx="315" cy="78" r="50" fill="#F59E0B" opacity=".25"/>
<ellipse cx="90" cy="70" rx="52" ry="18" fill="#fff" opacity=".9"/><ellipse cx="200" cy="48" rx="40" ry="14" fill="#fff" opacity=".8"/>
<path d="M0 250 L110 130 L190 215 L265 120 L400 255 L400 400 L0 400 Z" fill="#166534"/>
<path d="M110 130 L140 165 L110 178 L84 160 Z" fill="#F8FAFC"/><path d="M265 120 L292 152 L265 164 L242 148 Z" fill="#F8FAFC"/>
<rect y="262" width="400" height="138" fill="url(#sea)"/>
<path d="M0 292 Q50 280 100 292 T200 292 T300 292 T400 292" stroke="#E0F2FE" stroke-width="5" fill="none" opacity=".8"/>
<path d="M0 335 Q50 323 100 335 T200 335 T300 335 T400 335" stroke="#E0F2FE" stroke-width="5" fill="none" opacity=".6"/>
<g><path d="M150 322 L250 322 L232 350 L168 350 Z" fill="#92400E"/>
<rect x="196" y="262" width="7" height="60" fill="#78350F"/>
<path d="M203 266 L203 318 L248 318 Z" fill="#F8FAFC"/><path d="M196 272 L196 318 L162 318 Z" fill="#F59E0B"/></g>
<path d="M60 110 q10 -10 20 0 q10 -10 20 0" stroke="#0F172A" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M120 140 q8 -8 16 0 q8 -8 16 0" stroke="#0F172A" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;
const SCENE_URL = `url("data:image/svg+xml,${encodeURIComponent(SCENE)}")`;

let prefs = load(PREF_KEY, { theme: "dark", sound: true, mode: "numbers", size: 4 });
let stats = load(STATS_KEY, { played: 0, won: 0, best: {}, dailyStreak: 0, lastDaily: null, dailyDone: 0 });
let game = null, timer = null, peek = false;

function load(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
const todayStr = () => { const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const fmt = (s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;

// --- sound (Web Audio, no assets) ---
let audio = null;
function tone(freq, dur = 0.07, delay = 0, type = "sine", gain = 0.12) {
  if (!prefs.sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
  } catch {}
}
const sndSlide = () => tone(320, 0.05, 0, "triangle", 0.08);
const sndWin = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, i * 0.11));

// --- game lifecycle ---
function newGame({ size = prefs.size, mode = prefs.mode, daily = false } = {}) {
  let tiles;
  if (daily) { const d = dailyPuzzle(todayStr()); size = d.size; tiles = d.tiles; }
  else tiles = shuffle(size);
  game = { size, mode, tiles, moves: 0, seconds: 0, history: [], started: false,
           won: false, daily, date: daily ? todayStr() : null, counted: false };
  stats.played++; save(STATS_KEY, stats);
  persist(); render(); syncControls();
  $("message").textContent = daily ? `Daily ${size}×${size} — same scramble for everyone.` : "";
}
function persist() { if (game) localStorage.setItem(SAVE_KEY, serialize(game)); }
function restore() {
  const s = deserialize(localStorage.getItem(SAVE_KEY) || "");
  if (!s) return false;
  if (s.daily && s.date !== todayStr()) return false; // stale daily discarded
  game = { history: [], seconds: 0, moves: 0, started: false, won: false, ...s };
  return true;
}

function applyMove(result) {
  if (!result || game.won) return;
  game.tiles = result.tiles;
  game.history.push(result.moved);
  game.moves += result.moved.length;
  game.started = true;
  sndSlide();
  render(result.moved);
  persist();
  if (isWin(game.tiles)) onWin();
}
function tapTile(index) { applyMove(slideSegment(game.tiles, game.size, index)); }
function swipe(dir) {
  const idx = tileForDirection(game.tiles, game.size, dir);
  if (idx === null) return;
  const next = slide(game.tiles, game.size, idx);
  if (next) applyMove({ tiles: next, moved: [game.tiles[idx]] });
}
function undo() {
  const last = game.history.pop();
  if (!last || game.won) return;
  for (const value of [...last].reverse()) {
    const idx = game.tiles.indexOf(value);
    game.tiles = slide(game.tiles, game.size, idx);
  }
  game.moves = Math.max(0, game.moves - last.length);
  sndSlide(); render(); persist();
}

function onWin() {
  game.won = true; sndWin(); persist(); render();
  if (!game.counted) {
    game.counted = true; stats.won++;
    const key = `${game.size}-${game.mode}`;
    const b = stats.best[key] ?? {};
    if (!b.moves || game.moves < b.moves) b.moves = game.moves;
    if (!b.seconds || game.seconds < b.seconds) b.seconds = game.seconds;
    stats.best[key] = b;
    if (game.daily && stats.lastDaily !== game.date) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const yStr = `${y.getFullYear()}-${String(y.getMonth()+1).padStart(2,"0")}-${String(y.getDate()).padStart(2,"0")}`;
      stats.dailyStreak = stats.lastDaily === yStr ? stats.dailyStreak + 1 : 1;
      stats.lastDaily = game.date; stats.dailyDone++;
    }
    save(STATS_KEY, stats); persist();
  }
  $("winText").textContent =
    `${game.size}×${game.size} ${game.mode === "picture" ? "picture" : "numbers"} solved in ${game.moves} moves, ${fmt(game.seconds)}.` +
    (game.daily ? ` Daily streak: ${stats.dailyStreak}.` : "");
  setTimeout(() => $("winDialog").showModal(), 450);
}

// --- rendering ---
function render(movedValues = []) {
  const board = $("board");
  board.style.setProperty("--n", game.size);
  board.innerHTML = "";
  game.tiles.forEach((v, i) => {
    const cell = document.createElement("button");
    cell.className = "tile" + (v === 0 ? " blank" : "") +
      (v !== 0 && v === i + 1 ? " home" : "");
    cell.dataset.index = i;
    cell.setAttribute("aria-label", v === 0 ? "Empty space" : `Tile ${v}`);
    if (v !== 0) {
      if (game.mode === "picture") {
        const home = v - 1, hr = Math.floor(home / game.size), hc = home % game.size;
        cell.classList.add("pic");
        cell.style.backgroundImage = SCENE_URL;
        cell.style.backgroundSize = `${game.size * 100}% ${game.size * 100}%`;
        cell.style.backgroundPosition =
          `${game.size === 1 ? 0 : (hc / (game.size - 1)) * 100}% ${game.size === 1 ? 0 : (hr / (game.size - 1)) * 100}%`;
        cell.innerHTML = `<span class="badge">${v}</span>`;
      } else cell.textContent = v;
      if (movedValues.includes(v)) cell.classList.add("just-moved");
    }
    board.appendChild(cell);
  });
  if (peek && game.mode === "picture") {
    const ov = document.createElement("div");
    ov.className = "peek"; ov.style.backgroundImage = SCENE_URL;
    board.appendChild(ov);
  }
  $("moves").textContent = game.moves;
  $("time").textContent = fmt(game.seconds);
  $("placed").textContent = `${game.size * game.size - 1 - misplaced(game.tiles)}/${game.size * game.size - 1}`;
  $("undoBtn").disabled = !game.history.length || game.won;
  renderStats();
}
function renderStats() {
  const rows = SIZES.map((s) => ["numbers", "picture"].map((m) => {
    const b = stats.best[`${s}-${m}`];
    return b ? `<div><span>${s}×${s} ${m}</span><strong>${b.moves} moves · ${fmt(b.seconds)}</strong></div>` : "";
  }).join("")).join("");
  $("statsBox").innerHTML =
    `<div><span>Played / Won</span><strong>${stats.played} / ${stats.won}</strong></div>` +
    `<div><span>Daily streak</span><strong>${stats.dailyStreak} (${stats.dailyDone} done)</strong></div>` + rows;
}
function syncControls() {
  document.querySelectorAll("#sizeSeg button").forEach((b) =>
    b.classList.toggle("active", +b.dataset.size === game.size && !game.daily));
  document.querySelectorAll("#modeSeg button").forEach((b) =>
    b.classList.toggle("active", b.dataset.mode === game.mode));
  $("dailyLabel").textContent = game.daily ? `Daily · ${game.date}` : "Slide the tiles into order";
  $("peekBtn").hidden = game.mode !== "picture";
}

// --- input: unified Pointer Events (mouse/trackpad/touch/pen) + keyboard ---
let down = null;
$("board").addEventListener("pointerdown", (e) => {
  down = { x: e.clientX, y: e.clientY, index: +(e.target.closest(".tile")?.dataset.index ?? -1) };
});
$("board").addEventListener("pointerup", (e) => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y;
  if (Math.hypot(dx, dy) > 24) {
    swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  } else if (down.index >= 0) tapTile(down.index);
  down = null;
});
$("board").addEventListener("pointercancel", () => (down = null));
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea") || $("rulesDialog").open || $("winDialog").open) return;
  const dir = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
                a: "left", d: "right", w: "up", s: "down" }[e.key];
  if (dir) { e.preventDefault(); swipe(dir); }
  if (e.key === "u" || e.key === "z") undo();
});

// --- controls ---
$("sizeSeg").addEventListener("click", (e) => {
  const s = e.target.closest("button")?.dataset.size; if (!s) return;
  prefs.size = +s; save(PREF_KEY, prefs); newGame({ size: +s });
});
$("modeSeg").addEventListener("click", (e) => {
  const m = e.target.closest("button")?.dataset.mode; if (!m) return;
  prefs.mode = m; save(PREF_KEY, prefs);
  game.mode = m; peek = false; persist(); render(); syncControls();
});
$("newBtn").addEventListener("click", () => newGame({ daily: game.daily }));
$("dailyBtn").addEventListener("click", () => newGame({ daily: true }));
$("undoBtn").addEventListener("click", undo);
$("peekBtn").addEventListener("click", () => { peek = !peek; render(); });
$("rulesBtn").addEventListener("click", () => $("rulesDialog").showModal());
$("closeRules").addEventListener("click", () => $("rulesDialog").close());
$("againBtn").addEventListener("click", () => { $("winDialog").close(); newGame({ daily: false }); });
$("closeWin").addEventListener("click", () => $("winDialog").close());
$("shareBtn").addEventListener("click", async () => {
  const text = `Sliding Puzzle ${game.size}×${game.size} solved in ${game.moves} moves, ${fmt(game.seconds)}!`;
  try { if (navigator.share) await navigator.share({ text }); else await navigator.clipboard.writeText(text); } catch {}
});
$("soundBtn").addEventListener("click", () => {
  prefs.sound = !prefs.sound; save(PREF_KEY, prefs); syncPrefs(); if (prefs.sound) sndSlide();
});
$("themeBtn").addEventListener("click", () => {
  prefs.theme = { dark: "felt", felt: "light", light: "dark" }[prefs.theme];
  save(PREF_KEY, prefs); syncPrefs();
});
function syncPrefs() {
  document.documentElement.dataset.theme = prefs.theme;
  $("soundBtn").textContent = prefs.sound ? "♪" : "∅";
  $("soundBtn").setAttribute("aria-label", prefs.sound ? "Mute sound" : "Unmute sound");
}

timer = setInterval(() => {
  if (game?.started && !game.won) { game.seconds++; $("time").textContent = fmt(game.seconds); }
}, 1000);
window.addEventListener("beforeunload", persist);

syncPrefs();
if (restore()) { render(); syncControls(); $("message").textContent = "Resumed your saved game."; }
else newGame();
