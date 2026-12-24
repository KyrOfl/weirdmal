import test from "node:test";
import assert from "node:assert/strict";
import { Battle, cell, items, income, threshold, wavePlan, xOf, yOf } from "../app/td/game.ts";

function clearWave(game) {
  game.start();
  for (let i = 0; i < 60 * 90 && game.running && !game.end; i++) game.step(1 / 60);
  assert.ok(!game.running || game.end, "wave must terminate");
}

test("BOB uses one building, keeps earlier blocks and recharges after three clears", () => {
  const b = new Battle(0);
  assert.equal(b.placeBlock(cell(15, 1)), false);
  assert.ok(b.build(5, 0));
  b.gold = 2000;
  assert.equal(b.build(5, cell(2, 0)), undefined);
  assert.equal(b.build(0, cell(1, 1)), undefined);
  assert.equal(b.placeBlock(b.map.entries[0]), false);
  assert.equal(b.placeBlock(b.map.exits[0]), false);
  assert.equal(b.placeBlock(cell(15, 1)), true);
  assert.equal(b.blockWait, 3);
  assert.equal(b.placeBlock(cell(16, 2)), false);
  for (let x = 6; x < 9; x++) b.build(3, cell(x, 5));
  clearWave(b);
  assert.equal(b.blockWait, 2);
  clearWave(b);
  assert.equal(b.blockWait, 1);
  b.start();
  assert.equal(b.blockWait, 1);
  assert.equal(b.placeBlock(cell(15, 2)), false);
  while (b.running && !b.end) b.step(1 / 60);
  assert.equal(b.blockWait, 0);
  assert.equal(b.placeBlock(cell(16, 1)), false, "cannot wall off the entrance");
  assert.equal(b.placeBlock(cell(15, 2)), true);
  assert.equal(b.blocks.size, 2);
  assert.equal(b.blockWait, 3);
});

test("pause freezes combat and the third leak ends play", () => {
  const b = new Battle(2);
  b.start();
  b.setPaused(true);
  b.step(1 / 60);
  assert.equal(b.time, 0);
  b.setPaused(false);
  for (let i = 0; i < 2000; i++) b.step(1 / 60);
  assert.equal(b.end, "lost");
  assert.equal(b.lives, 0);
  assert.equal(b.score, 0);
});

test("one Consumer adds 30% to drops and leaves passive income unchanged", () => {
  const b = new Battle(0);
  b.gold = 2200;
  assert.ok(b.build(6, 0));
  assert.equal(b.build(6, 3), undefined);
  b.build(3, cell(9, 5));
  b.build(3, cell(10, 5));
  const balance = b.gold;
  clearWave(b);
  assert.equal(b.gold, balance + 8 * 26 + 100);
  assert.deepEqual([1, 10, 11, 20, 21, 30, 31, 40].map(income), [100, 100, 200, 200, 350, 350, 0, 0]);
});

test("upgrades require shots, one kill discount and one specialization", () => {
  const b = new Battle(2);
  const t = b.build(0, 0);
  b.upgrade(t, 1);
  assert.equal(t.level, 0);
  t.shots = 12;
  b.upgrade(t, 1);
  assert.equal(t.shots, 0);
  assert.equal(threshold(t), 24);
  t.kills = 4;
  assert.equal(threshold(t), 21);
  t.shots = 21;
  b.upgrade(t, 3);
  b.upgrade(t, 2);
  assert.equal(t.level, 3);
  assert.equal(b.gold, 50);
});

test("boss waves have extra escorts and wave 40 starts all three bosses", () => {
  for (const w of [10, 20, 30, 40]) {
    const plan = wavePlan(w);
    assert.ok(plan.escorts.length > wavePlan(w - 1).escorts.length);
    assert.deepEqual(plan.bosses, w === 40 ? [7, 8, 9] : [6 + w / 10]);
  }
});

// Play without extra gold, using a fixed opening followed by range-based placement.
const openings = [
  [
    [4, 5],
    [6, 8],
  ],
  [
    [6, 6],
    [6, 7],
  ],
  [
    [8, 11],
    [8, 10],
  ],
];
openings.forEach(([laser, archer], i) =>
  test("40-wave victory and score on map " + (i + 1), () => {
    const b = new Battle(i);
    b.build(1, cell(...laser));
    b.build(0, cell(...archer));
    const ground = Array.from({ length: 400 }, (_, p) => p).filter((p) => !b.map.road.has(p));
    const ranks = items.map(({ range }) =>
      ground
        .map((p) => [
          p,
          [...b.map.road].filter((q) => Math.hypot(xOf(q) - xOf(p), yOf(q) - yOf(p)) <= range).length,
        ])
        .sort((a, b) => b[1] - a[1]),
    );
    const mix = [1, 0, 1, 0, 3, 2, 3, 4, 3, 3, 3, 2, 3, 3];
    while (!b.end) {
      for (const t of b.towers) b.upgrade(t, t.level ? 3 : 1);
      while (b.gold >= 100) {
        const k = mix[b.towers.length % mix.length];
        const spot = ranks[k].find(([p]) => !b.invalid(k, p));
        if (!spot) break;
        assert.ok(b.build(k, spot[0]));
      }
      clearWave(b);
    }
    assert.equal(b.end, "won", "wave " + b.wave);
    assert.equal(b.wave, 40);
    assert.equal(b.score, Math.floor((600 * b.lives * b.gold) / b.time));
  }),
);
