import test from "node:test";
import assert from "node:assert/strict";
import { solved, isWin, isSolvable, inversions, slide, slideSegment,
         tileForDirection, shuffle, dailyPuzzle, misplaced, manhattan,
         serialize, deserialize, rngFromString } from "../src/engine.js";

test("solved board wins and is solvable at every size", () => {
  for (const s of [3, 4, 5]) {
    assert.equal(isWin(solved(s)), true);
    assert.equal(isSolvable(solved(s), s), true);
    assert.equal(misplaced(solved(s)), 0);
    assert.equal(manhattan(solved(s), s), 0);
  }
});

test("parity: swapping two tiles makes any size unsolvable", () => {
  for (const s of [3, 4, 5]) {
    const t = solved(s); [t[0], t[1]] = [t[1], t[0]];
    assert.equal(isSolvable(t, s), false, `size ${s}`);
  }
});

test("parity: classic 14-15 swap on 4x4 is unsolvable, one slide stays solvable", () => {
  const t = solved(4); [t[13], t[14]] = [t[14], t[13]];
  assert.equal(isSolvable(t, 4), false);
  assert.equal(isSolvable(slide(solved(4), 4, 14), 4), true);
  assert.equal(isSolvable(slide(solved(4), 4, 11), 4), true);
  assert.equal(inversions([2, 1, 3, 0]), 1);
});

test("shuffle is always solvable, never solved, well mixed", () => {
  for (const s of [3, 4, 5]) for (let i = 0; i < 60; i++) {
    const t = shuffle(s, rngFromString(`seed-${s}-${i}`));
    assert.equal(isSolvable(t, s), true);
    assert.equal(isWin(t), false);
    assert.deepEqual([...t].sort((a, b) => a - b), solved(s).slice().sort((a, b) => a - b));
  }
});

test("slide only moves tiles adjacent to blank", () => {
  const t = solved(3); // blank at 8
  assert.equal(slide(t, 3, 0), null);
  assert.equal(slide(t, 3, 8), null);
  const next = slide(t, 3, 7);
  assert.equal(next[8], 8); assert.equal(next[7], 0);
  assert.deepEqual(t, solved(3)); // immutable
});

test("segment slide moves whole row/column segment in order", () => {
  const t = solved(4); // blank 15, row 3
  const r = slideSegment(t, 4, 12);
  assert.deepEqual(r.moved, [15, 14, 13]);
  assert.deepEqual(r.tiles.slice(12), [0, 13, 14, 15]);
  const c = slideSegment(t, 4, 3); // column 3
  assert.deepEqual(c.moved, [12, 8, 4]);
  assert.equal(slideSegment(t, 4, 0), null); // not same row/col
  assert.equal(slideSegment(t, 4, 15), null); // blank itself
});

test("direction mapping for swipe/arrows, edges return null", () => {
  const t = solved(3); // blank bottom-right
  assert.equal(tileForDirection(t, 3, "right"), 7);
  assert.equal(tileForDirection(t, 3, "down"), 5);
  assert.equal(tileForDirection(t, 3, "left"), null);
  assert.equal(tileForDirection(t, 3, "up"), null);
});

test("daily scramble is deterministic, solvable, size rotates", () => {
  const a = dailyPuzzle("2026-12-23"), b = dailyPuzzle("2026-12-23");
  assert.deepEqual(a, b);
  assert.equal(isSolvable(a.tiles, a.size), true);
  assert.equal(isWin(a.tiles), false);
  const sizes = new Set();
  for (let d = 20; d < 27; d++) sizes.add(dailyPuzzle(`2026-12-${d}`).size);
  assert.ok(sizes.size >= 2);
  assert.notDeepEqual(dailyPuzzle("2026-12-23").tiles, dailyPuzzle("2026-12-24").tiles);
});

test("serialize round-trip; corrupt/unsolvable saves rejected", () => {
  const state = { size: 4, tiles: shuffle(4, rngFromString("x")), moves: 3 };
  assert.deepEqual(deserialize(serialize(state)), state);
  assert.equal(deserialize("not json"), null);
  assert.equal(deserialize(JSON.stringify({ size: 4, tiles: [1, 2, 3] })), null);
  const bad = solved(3); [bad[0], bad[1]] = [bad[1], bad[0]];
  assert.equal(deserialize(JSON.stringify({ size: 3, tiles: bad })), null);
});
