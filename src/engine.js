// Sliding Puzzle engine — pure, DOM-free, immutable helpers.
// Tiles: array length size*size, values 1..n-1, 0 = blank. Solved = ascending, blank last.

export const SIZES = [3, 4, 5];

export function solved(size) {
  return Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size));
}

export function isWin(tiles) {
  return tiles.every((v, i) => v === (i + 1) % tiles.length);
}

export function inversions(tiles) {
  const seq = tiles.filter((v) => v !== 0);
  let inv = 0;
  for (let i = 0; i < seq.length; i++)
    for (let j = i + 1; j < seq.length; j++) if (seq[i] > seq[j]) inv++;
  return inv;
}

// Classic parity rule: odd width -> inversions even. Even width ->
// inversions + blank row from bottom (1-based) must be odd.
export function isSolvable(tiles, size) {
  const inv = inversions(tiles);
  if (size % 2 === 1) return inv % 2 === 0;
  const blankRowFromTop = Math.floor(tiles.indexOf(0) / size);
  const blankRowFromBottom = size - blankRowFromTop;
  return (inv + blankRowFromBottom) % 2 === 1;
}

export function blankIndex(tiles) { return tiles.indexOf(0); }

export function neighbors(index, size) {
  const r = Math.floor(index / size), c = index % size, out = [];
  if (r > 0) out.push(index - size);
  if (r < size - 1) out.push(index + size);
  if (c > 0) out.push(index - 1);
  if (c < size - 1) out.push(index + 1);
  return out;
}

// Slide a single tile adjacent to the blank. Returns new array or null.
export function slide(tiles, size, index) {
  const b = blankIndex(tiles);
  if (!neighbors(b, size).includes(index)) return null;
  const next = tiles.slice();
  next[b] = next[index]; next[index] = 0;
  return next;
}

// Tap any tile in the blank's row/column: slide the whole segment.
// Returns { tiles, moved: [tileValues in slide order] } or null.
export function slideSegment(tiles, size, index) {
  const b = blankIndex(tiles);
  if (index === b) return null;
  const br = Math.floor(b / size), bc = b % size;
  const r = Math.floor(index / size), c = index % size;
  if (r !== br && c !== bc) return null;
  const step = r === br ? Math.sign(c - bc) : Math.sign(r - br) * size;
  let cur = tiles.slice(), pos = b; const moved = [];
  while (pos !== index) {
    const from = pos + step;
    moved.push(cur[from]);
    cur = slide(cur, size, from);
    pos = from;
  }
  return { tiles: cur, moved };
}

// Swipe/arrow direction: a tile slides INTO the blank moving `dir`
// ('left' means the tile right of the blank moves left). Returns index or null.
export function tileForDirection(tiles, size, dir) {
  const b = blankIndex(tiles);
  const r = Math.floor(b / size), c = b % size;
  const map = { left: c < size - 1 ? b + 1 : null, right: c > 0 ? b - 1 : null,
                up: r < size - 1 ? b + size : null, down: r > 0 ? b - size : null };
  return map[dir] ?? null;
}

export function misplaced(tiles) {
  return tiles.filter((v, i) => v !== 0 && v !== i + 1).length;
}

export function manhattan(tiles, size) {
  let sum = 0;
  tiles.forEach((v, i) => {
    if (!v) return;
    const t = v - 1;
    sum += Math.abs(Math.floor(i / size) - Math.floor(t / size)) + Math.abs((i % size) - (t % size));
  });
  return sum;
}

// Deterministic RNG (mulberry32) seeded from a string.
export function rngFromString(str) {
  let h = 2166136261;
  for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Solvable shuffle: random walk from solved, never immediately undoing,
// so parity is guaranteed. Re-walks if it lands solved/too easy.
export function shuffle(size, rng = Math.random) {
  const steps = { 3: 80, 4: 160, 5: 260 }[size] ?? 120;
  for (let attempt = 0; attempt < 50; attempt++) {
    let tiles = solved(size), prevBlank = -1;
    for (let s = 0; s < steps; s++) {
      const b = blankIndex(tiles);
      const options = neighbors(b, size).filter((i) => i !== prevBlank);
      const pick = options[Math.floor(rng() * options.length)];
      prevBlank = b;
      tiles = slide(tiles, size, pick);
    }
    if (!isWin(tiles) && misplaced(tiles) >= size * size - size) return tiles;
  }
  return tilesFallback(size);
}
function tilesFallback(size) { // last resort: one legal slide from solved
  return slide(solved(size), size, size * size - 2);
}

// Daily: same scramble for everyone. Size rotates by weekday (Sun..Sat).
export const DAILY_SIZES = [4, 3, 4, 3, 4, 5, 4];
export function dailyPuzzle(dateStr) { // 'YYYY-MM-DD'
  const day = new Date(dateStr + "T12:00:00").getDay();
  const size = DAILY_SIZES[day];
  const tiles = shuffle(size, rngFromString("sliding-puzzle-daily-" + dateStr));
  return { size, tiles, date: dateStr };
}

export function serialize(state) { return JSON.stringify(state); }
export function deserialize(json) {
  try {
    const s = JSON.parse(json);
    if (!SIZES.includes(s.size) || !Array.isArray(s.tiles)) return null;
    if (s.tiles.length !== s.size * s.size) return null;
    const sorted = [...s.tiles].sort((a, b) => a - b);
    if (!sorted.every((v, i) => v === i)) return null;
    if (!isSolvable(s.tiles, s.size)) return null;
    return s;
  } catch { return null; }
}
