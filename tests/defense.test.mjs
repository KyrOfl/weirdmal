import test from "node:test";
import assert from "node:assert/strict";
import {
  Battle,
  cannonDamageMultiplier,
  enemyHealth,
  enemySpeed,
  monsters,
  stats,
  experience,
  refund,
  cell,
  items,
  killReward,
  maps,
  size,
  sprinting,
  squidPeriod,
  threshold,
  wavePlan,
  xOf,
  yOf,
} from "../app/td/game.ts";

function clearWave(game) {
  game.start();
  for (let i = 0; i < 60 * 90 && game.running && !game.end; i++) game.step(1 / 60);
  assert.ok(!game.running || game.end, "wave must terminate");
}

test("Void Bend has a single buildable tile inside the turn, separate from enemy paths", () => {
  const b = new Battle(2);
  const pad = cell(6, 13);
  for (let x = 5; x <= 7; x++) {
    for (let y = 12; y <= 14; y++) {
      assert.equal(b.map.road.has(cell(x, y)), cell(x, y) !== pad);
    }
  }
  assert.ok(b.build(1, pad));
  assert.equal(b.flow[pad], Infinity);
  assert.ok(b.map.entries.every((p) => Number.isFinite(b.flow[p])));
});

test("BOB leaves every gate and the road tile directly in front of it clear", () => {
  for (const [index, map] of maps.entries()) {
    for (const [gates, step] of [[map.entries, size], [map.exits, -1]]) {
      for (const gate of gates) {
        const b = new Battle(index);
        b.gold = 450;
        assert.ok(b.build(5, 0));
        assert.equal(b.placeBlock(gate), false);
        assert.equal(b.placeBlock(gate + step), false);
        assert.equal(b.blocks.size, 0);
        assert.equal(b.blockWait, 0);
        assert.ok(b.placeBlock(gate + 2 * step), map.name + " gate " + gate);
      }
    }
  }
});

test("BOB uses one building, keeps earlier blocks and recharges after three clears", () => {
  const b = new Battle(0);
  assert.equal(b.placeBlock(cell(15, 2)), false);
  assert.equal(b.build(5, 0), undefined);
  b.gold = 2450;
  assert.ok(b.build(5, 0));
  assert.equal(b.gold, 2000);
  assert.equal(b.build(5, cell(2, 0)), undefined);
  assert.equal(b.build(0, cell(1, 1)), undefined);
  assert.equal(b.placeBlock(cell(15, 2)), true);
  assert.equal(b.blockWait, 3);
  b.sell(b.towers[0]);
  assert.equal(b.gold, 2270);
  assert.equal(b.placeBlock(cell(16, 2)), false);
  assert.ok(b.build(5, cell(2, 0)));
  assert.equal(b.gold, 1820);
  assert.equal(b.placeBlock(cell(16, 2)), false);
  assert.equal(b.blocks.size, 1);
  for (let x = 6; x < 9; x++) b.build(3, cell(x, 5));
  clearWave(b);
  assert.equal(b.blockWait, 2);
  clearWave(b);
  assert.equal(b.blockWait, 1);
  b.start();
  assert.equal(b.blockWait, 1);
  assert.equal(b.placeBlock(cell(15, 3)), false);
  while (b.running && !b.end) b.step(1 / 60);
  assert.equal(b.blockWait, 0);
  assert.equal(b.placeBlock(cell(16, 2)), false, "cannot wall off the entrance");
  assert.equal(b.placeBlock(cell(15, 3)), true);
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

test("a Consumer costs 850 and tracks only its own bonus gold from kills", () => {
  const b = new Battle(0);
  b.gold = 2200;
  const consumer = b.build(6, 0);
  assert.equal(b.gold, 1350);
  assert.equal(consumer.bonusGold, 0);
  assert.equal(b.build(6, 3), undefined);
  b.build(3, cell(9, 5));
  b.build(3, cell(10, 5));
  const balance = b.gold;
  clearWave(b);
  assert.equal(b.gold, balance + 7 * 12.5);
  assert.equal(consumer.bonusGold, 7 * 2.5);
  clearWave(b);
  assert.equal(consumer.bonusGold, (7 + 8) * 2.5);
  b.sell(consumer);
  assert.equal(b.gold, balance + (7 + 8) * 12.5 + 510);
  clearWave(b);
  clearWave(b);
  const replacement = b.build(6, 0);
  assert.equal(replacement.bonusGold, 0);
  clearWave(b);
  assert.equal(replacement.bonusGold, 41.25); // Wave 5 drops 165 base gold.
  assert.equal(consumer.bonusGold, 37.5);
});

test("the 200 gold cap clips the last bonus, survives rebuilding and resets next wave", () => {
  const b = new Battle(0);
  b.gold = 3000;
  const consumer = b.build(6, 0);
  const archer = b.build(0, 3);
  b.wave = 38;
  b.start();
  const balance = b.gold;
  let baseGold = 0;
  let replacement;
  for (let frame = 0; frame < 60 * 30 && b.running; frame++) {
    for (const mob of b.mobs.splice(0)) {
      baseGold += killReward(mob.kind, b.wave, false);
      b.hit(archer, mob, mob.max, 100);
      assert.equal(b.waveBonus, Math.min(200, baseGold / 4));
      if (!replacement && b.waveBonus === 200) {
        assert.ok(baseGold > 800); // Only part of this kill's bonus fits.
        b.sell(consumer);
        replacement = b.build(6, 0);
      }
    }
    b.step(1 / 60);
  }
  assert.equal(b.remaining, 0);
  assert.equal(consumer.bonusGold, 200);
  assert.equal(replacement.bonusGold, 0);
  assert.equal(b.gold, balance + baseGold + 200 + 510 - 850);
  b.start();
  assert.equal(b.waveBonus, 0);
  b.hit(archer, b.mobs[0], b.mobs[0].max, 100);
  assert.equal(replacement.bonusGold, 32.5);
});

test("waves 11 and 21 reduce drops before the Consumer bonus", () => {
  for (const [waves, rewards] of [
    [[1, 10], [10, 20, 15, 35, 35, 43, 43, 140, 140, 140]],
    [[11, 20], [5, 15, 10, 28, 28, 38, 38, 135, 135, 135]],
    [[21, 40], [0, 10, 5, 21, 21, 33, 33, 130, 130, 130]],
  ]) {
    for (const wave of waves) {
      rewards.forEach((base, kind) => {
        assert.equal(killReward(kind, wave, false), base);
        assert.equal(killReward(kind, wave, true), base * 1.25);
      });
    }
  }
});

test("BOB blocks support towers while keeping their roads closed", () => {
  const b = new Battle(0);
  b.gold = 2000;
  const bob = b.build(5, 0);
  const p = cell(15, 2);
  assert.equal(b.build(0, p), undefined);
  assert.ok(b.placeBlock(p));
  const tower = b.build(0, p);
  assert.ok(tower);
  assert.equal(b.towerAt(p), tower);
  assert.equal(b.build(0, p), undefined);
  b.sell(bob);
  assert.equal(b.towerAt(p), tower);
  b.sell(tower);
  assert.equal(b.flow[p], Infinity);
  assert.ok(b.build(1, p));
});

test("upgrade and specialization prices for every tower", () => {
  assert.deepEqual(items.slice(0, 5).map((item) => item.upgrades), [
    [150, 250], [150, 300], [200, 400], [300, 500], [600],
  ]);
});

test("upgrades require shots, enough gold and only allow one specialization", () => {
  const b = new Battle(2);
  const t = b.build(0, 0);
  b.upgrade(t, 1);
  assert.equal(t.level, 0);
  t.shots = 24;
  assert.equal(b.canUpgrade(t), false);
  t.shots = 25;
  b.upgrade(t, 1);
  assert.equal(t.shots, 0);
  assert.equal(threshold(t), 50);
  t.kills = 4;
  assert.equal(experience(t), 3);
  t.shots = 46;
  assert.equal(b.canUpgrade(t), false);
  t.shots = 47;
  assert.equal(b.gold, 100);
  assert.equal(b.canUpgrade(t), false);
  b.gold = 250;
  b.upgrade(t, 3);
  b.upgrade(t, 2);
  assert.equal(t.level, 3);
  assert.equal(b.gold, 0);
});

test("only elves are fast and a slow effect temporarily lowers movement by one tier", () => {
  for (const [kind, monster] of monsters.entries()) {
    const fast = monster.name.endsWith("Elf");
    const base = fast ? 3.2 : 2;
    assert.equal(monster.speed, base, monster.name);
    const b = new Battle(0);
    b.start();
    const mob = b.mobs[0];
    mob.kind = kind;
    b.step(0.1);
    assert.ok(Math.abs(mob.frac - base * 0.1) < 1e-8);
    mob.slow = 0.15;
    b.step(0.1);
    const distance = base * 0.1 + (fast ? 2 : 1.35) * 0.1;
    assert.ok(Math.abs(mob.frac - distance) < 1e-8);
    b.step(0.1);
    assert.ok(Math.abs(mob.frac - distance - base * 0.1) < 1e-8);
  }
});

test("the first three bosses arrive half a second after the last escort, even on an empty road", () => {
  for (const w of [10, 20, 30]) {
    const plan = wavePlan(w);
    assert.ok(plan.escorts.length > wavePlan(w - 1).escorts.length);
    assert.deepEqual(plan.bosses, [6 + w / 10]);
    const b = new Battle(0);
    b.wave = w - 1;
    b.start();
    assert.equal(b.remaining, plan.escorts.length + 1);
    const arrivals = [];
    for (let i = 0; i < 60 * 30 && arrivals.length < plan.order.length; i++) {
      for (const m of b.mobs) arrivals.push({ kind: m.kind, time: b.time });
      b.mobs.length = 0;
      if (arrivals.length === plan.escorts.length) {
        assert.ok(b.running);
        assert.equal(b.remaining, 1);
      }
      b.step(1 / 60);
    }
    assert.deepEqual(arrivals.map(m => m.kind), [...plan.escorts, ...plan.bosses]);
    assert.ok(Math.abs(arrivals.at(-1).time - arrivals.at(-2).time - 0.5) < 0.02);
    assert.equal(b.running, false);
  }
});

test("the finale sends three trios of empowered bosses immune to freeze and frost arrows", () => {
  // Keep the ice towers alive by directing each Dragon at the last two decoys.
  const b = new Battle(0, false, () => 0.999);
  b.gold = 2000;
  const freezer = b.build(4, cell(14, 1));
  const archer = b.build(0, cell(14, 2));
  archer.level = 3;
  for (let p = 0; p < 6; p++) assert.ok(b.build(0, p));
  b.wave = 39;
  b.start();
  assert.equal(b.plan.escorts.length, 0);
  assert.equal(b.remaining, 9);
  const trio = [7, 8, 9];
  assert.deepEqual(b.mobs.map(m => m.kind), trio);
  for (let i = 1; i <= 240; i++) {
    b.step(1 / 60);
    if (i === 119) assert.equal(b.mobs.length, 3);
    if (i === 121 || i === 239) assert.equal(b.mobs.length, 6);
  }
  b.step(1 / 60);
  assert.deepEqual(b.mobs.map(m => m.kind), [...trio, ...trio, ...trio]);
  for (const m of b.mobs) {
    const previousHp = Math.round(monsters[m.kind].hp * b.plan.scale) * 8;
    assert.equal(m.max, Math.round(previousHp * 1.1));
    assert.equal(m.immune, true);
  }
  assert.equal(freezer.shots, 0);
  assert.deepEqual(b.towers, [freezer, archer]);
  assert.ok(archer.shots > 0);
  assert.ok(b.mobs.every(m => !m.freeze && !m.slow));
});

test("only wave 40 bosses get 15% extra base speed in both modes", () => {
  for (const kind of [7, 8, 9]) {
    assert.equal(enemySpeed(kind, (kind - 6) * 10), 2);
    assert.equal(enemySpeed(kind, 40), 2.3);
    assert.equal(enemySpeed(kind, 80), 2);
  }
  assert.equal(enemySpeed(0, 40), 2);
  for (const endless of [false, true]) {
    const b = new Battle(0, endless);
    b.wave = 39;
    b.start();
    b.step(0.1);
    for (const m of b.mobs) {
      const distance = m.kind === 7 ? 0.46 : 0.23;
      assert.ok(Math.abs(m.frac - distance) < 1e-8, monsters[m.kind].name);
    }
  }
});

test("Squid sprints last one second on spawn and every seven simulation seconds", () => {
  const b = new Battle(0);
  b.wave = 39;
  b.start();
  const squid = b.mobs[0];
  const left = () => squid.route[squid.p] - squid.frac;
  const advance = (n) => {
    for (let i = 0; i < n; i++) b.step(1 / 60);
  };
  assert.equal(squidPeriod, 7);
  assert.ok(sprinting(squid));
  const start = squid.route[squid.p];
  advance(60);
  assert.ok(Math.abs(start - left() - 4.6) < 1e-8);
  assert.equal(sprinting(squid), false);
  b.setPaused(true);
  advance(60);
  b.setPaused(false);
  advance(360);
  assert.ok(Math.abs(start - left() - 18.4) < 1e-8);
  assert.ok(sprinting(squid));
  assert.equal(sprinting(b.mobs[3]), false, "later spawns have their own clocks");
  advance(60);
  assert.ok(Math.abs(start - left() - 23) < 1e-8);
  assert.equal(sprinting(squid), false);
});

test("Big Giant shields absorb overflow once at each threshold and credit effective damage", () => {
  const b = new Battle(0);
  b.wave = 39;
  b.start();
  const t = b.build(0, 0);
  const giant = b.mobs[1];
  giant.max = giant.hp = 1000;
  b.hit(t, giant, 340, 100);
  assert.equal(giant.shield, 0, "exactly 66% is not below the threshold");
  b.hit(t, giant, 50, 0); // 60% armor
  assert.deepEqual([giant.hp, giant.shield], [660, 280]);
  b.hit(t, giant, 620, 100);
  assert.deepEqual([giant.hp, giant.shield], [330, 290]);
  b.hit(t, giant, 1000, 100);
  assert.equal(giant.shieldsUsed, 2);
  assert.equal(t.damage, 1600);
  assert.equal(t.kills, 1);
  const next = { ...giant, hp: 1000, shield: 0, shieldsUsed: 0 };
  b.hit(t, next, 1300, 100);
  assert.equal(next.hp, 300, "a single hit cannot bypass either shield");
});

test("Dragon fire removes two distinct towers, preserves buildings and frees the tiles without refunds", () => {
  const b = new Battle(0, false, () => 0.5);
  b.gold = 5000;
  const bob = b.build(5, 0);
  const consumer = b.build(6, 2);
  const archer = b.build(0, 4);
  const laser = b.build(1, 5);
  const freeze = b.build(4, 6);
  const before = b.gold;
  b.wave = 39;
  b.start();
  assert.deepEqual(b.towers, [bob, consumer, archer]);
  assert.equal(b.effects.filter(e => e.kind === 11).length, 2);
  for (const t of [laser, freeze]) {
    assert.ok(t.burned);
    assert.equal(b.towerAt(t.p), undefined);
    b.sell(t);
  }
  assert.equal(b.gold, before);
  for (let i = 0; i < 121; i++) b.step(1 / 60);
  assert.ok(archer.burned);
  assert.deepEqual(b.towers, [bob, consumer]);
  assert.ok(b.build(1, laser.p));
});

test("Endless continues past wave 40, rotates bosses and adds a trio every cycle", () => {
  const b = new Battle(0, true);
  b.wave = 39;
  b.start();
  while (b.running && !b.end) {
    b.mobs.length = 0;
    b.step(1 / 60);
  }
  assert.equal(b.end, null);
  assert.equal(b.cleared, 40);
  assert.equal(b.nextWave, 41);
  assert.ok(wavePlan(41).scale > wavePlan(39).scale);
  assert.ok(wavePlan(41).interval < wavePlan(39).interval);
  b.toggleAuto();
  for (let i = 0; i < 241; i++) b.step(1 / 60);
  assert.equal(b.wave, 41);
  assert.equal(b.cleared, 40);
  for (let i = 0; i < 2500 && !b.end; i++) b.step(1 / 60);
  assert.equal(b.end, "lost");
  assert.equal(b.cleared, 40);
  for (const wave of [50, 60, 70, 90, 100, 110]) {
    assert.deepEqual(wavePlan(wave).bosses, [6 + wave % 40 / 10]);
  }
  for (const wave of [80, 120]) {
    const game = new Battle(1, true);
    game.wave = wave - 1;
    game.start();
    assert.equal(game.remaining, (2 + wave / 40) * 3);
    assert.deepEqual(game.mobs.map(m => m.kind), [7, 8, 9]);
    assert.ok(game.mobs.every(m => m.immune));
  }
});

test("clearing a boss trio early does not end the finale while reinforcements are queued", () => {
  const b = new Battle(0);
  b.wave = 39;
  b.start();
  for (const remaining of [6, 3, 0]) {
    assert.equal(b.mobs.length, 3);
    b.mobs.length = 0;
    b.step(1 / 60);
    assert.equal(b.remaining, remaining);
    assert.equal(b.end, remaining ? null : "won");
    if (remaining) {
      for (let i = 0; i < 120; i++) b.step(1 / 60);
    }
  }
});

test("balance changes cover all enemies, waves and laser paths", () => {
  assert.deepEqual(
    monsters.map((m) => m.gold),
    [10, 20, 15, 35, 35, 43, 43, 140, 140, 140],
  );
  for (let w = 1; w < 40; w++) {
    const old = 7 + Math.floor(w * 1.35) + (w % 10 === 0 ? 8 : 0);
    assert.ok([1, 2].includes(old - wavePlan(w).escorts.length));
  }
  assert.deepEqual(
    [0, 1, 2, 3].map((level) => stats(1, level).damage),
    [25, 35, 35, 70],
  );
  assert.deepEqual([0, 1, 2, 3].map((level) => stats(0, level).damage), [30, 45, 45, 55]);
  assert.deepEqual([0, 1, 2, 3].map((level) => stats(3, level).damage), [45, 70, 150, 100]);
  assert.deepEqual(monsters.slice(7).map((boss) => [boss.hp, boss.armor]), [
    [1500, 50], [2750, 60], [4000, 75],
  ]);
});

test("one of each limited structure at once, with replacements allowed", () => {
  const b = new Battle(0);
  b.gold = 10000;
  for (const kind of [4, 5, 6]) {
    const p = cell(2 * kind - 8, 0);
    const t = b.build(kind, p);
    assert.ok(t);
    assert.equal(b.build(kind, cell(7, 0)), undefined);
    b.sell(t);
    assert.ok(b.build(kind, p));
  }
  assert.equal(b.towers.length, 3);
});

test("selling returns 60% of the total once for all levels and branches", () => {
  for (const [kind, item] of items.entries()) {
    const levels = kind < 4 ? [0, 1, 2, 3] : kind === 4 ? [0, 1] : [0];
    for (const level of levels) {
      const b = new Battle(0);
      b.gold = 5000;
      const t = b.build(kind, 0);
      if (level) {
        t.shots = 25;
        b.upgrade(t, 1);
      }
      if (level > 1) {
        t.shots = 50;
        b.upgrade(t, level);
      }
      assert.equal(t.level, level);
      const paid = item.cost + (level ? item.upgrades[0] : 0) + (level > 1 ? item.upgrades[1] : 0);
      assert.equal(refund(t), paid * 0.6);
      b.sell(t);
      b.sell(t);
      assert.equal(b.gold, 5000 - paid * 0.4);
      assert.equal(b.towerAt(0), undefined);
    }
  }
});

test("cannon accuracy is 57.2% except for Siege at 35.75%", () => {
  for (const [level, accuracy] of [0.572, 0.572, 0.3575, 0.572].entries()) {
    for (const offset of [-0.00001, 0.00001]) {
      const b = new Battle(0);
      b.build(2, cell(12, 1)).level = level;
      b.random = () => accuracy + offset;
      b.start();
      const target = b.mobs[0];
      target.freeze = 5;
      b.step(1 / 60);
      const shell = b.shells[0];
      const scatter = Math.hypot(shell.tx - target.x, shell.ty - target.y);
      assert.ok(Math.abs(scatter - (offset > 0 ? 2 : 0)) < 1e-8);
    }
  }
});

test("cannon splash deals half damage outside the center through the edge of the blast", () => {
  assert.deepEqual(
    [0, 0.45, 0.45001, 1, 1.5, 1.50001].map(cannonDamageMultiplier),
    [1, 1, 0.5, 0.5, 0.5, 0],
  );
});

test("cannon shells travel, pause, and splash only on landing", () => {
  const b = new Battle(0);
  b.build(2, cell(12, 1));
  b.start();
  const target = b.mobs[0];
  target.freeze = 5;
  const nearby = { ...target, x: target.x + 1, p: target.p + 1, next: target.p + 1 };
  const distant = { ...target, x: target.x - 3, p: target.p - 3, next: target.p - 3, frac: 0 };
  b.mobs.push(nearby, distant);
  b.step(1 / 60);
  assert.equal(b.shells.length, 1);
  assert.equal(target.hp, target.max);
  b.setPaused(true);
  b.step(1 / 60);
  assert.equal(b.shells[0].elapsed, 0);
  b.setPaused(false);
  for (let i = 0; i < 30; i++) b.step(1 / 60);
  assert.equal(target.hp, target.max);
  for (let i = 0; i < 30; i++) b.step(1 / 60);
  assert.equal(target.hp, target.max - target.max * 0.75 * 0.95);
  assert.equal(nearby.hp, nearby.max - nearby.max * 0.75 * 0.95 * 0.5);
  assert.equal(distant.hp, distant.max);
});

test("boss resistance reduces normal and siege cannon damage at the center and splash edge", () => {
  for (const siege of [false, true]) {
    for (const offset of [0, 1]) {
      const b = new Battle(0);
      const source = b.build(2, 0);
      b.wave = 39;
      b.start();
      const { x, y, p } = b.mobs[0];
      for (const m of b.mobs) Object.assign(m, { x, y, p, next: p, frac: 0 });
      b.shells.push({ source, siege, tx: x + offset, ty: y, duration: 0.01, elapsed: 0 });
      b.step(1 / 60);
      const base = (siege ? 0.2375 : 0.095) * (offset ? 0.5 : 1);
      for (const m of b.mobs) {
        const expected = base * (m.kind === 9 ? 0.9 : 0.95);
        assert.ok(Math.abs(1 - m.hp / m.max - expected) < 1e-8);
      }
    }
  }
});

test("Burst shows one main beam, one impact and three fragments", () => {
  const b = new Battle(0);
  b.gold = 1000;
  const t = b.build(3, cell(12, 1));
  t.level = 2;
  b.start();
  b.step(1 / 60);
  assert.deepEqual(
    b.effects.filter((e) => e.kind !== 7).map((e) => e.kind),
    [3, 8, 9, 9, 9],
  );
});

test("damage excludes armor and overkill, and lifetime kills survive XP resets", () => {
  const b = new Battle(0);
  b.gold = 1000;
  const archer = b.build(0, 0);
  const laser = b.build(1, 1);
  b.start();
  const m = b.mobs[0];
  m.kind = 3; // 50% armor
  m.hp = 50;
  b.hit(laser, m, 25, 30);
  assert.equal(laser.damage, 16.25);
  b.hit(archer, m, 100, 0);
  b.hit(laser, m, 25, 30);
  assert.equal(archer.damage, 33.75);
  assert.equal(laser.kills, 0);
  assert.equal(b.damage, 50);
  assert.equal(b.kills, 1);
  archer.shots = 25;
  b.upgrade(archer, 1);
  assert.equal(archer.kills, 1);
  assert.equal(experience(archer), 0);
  b.hit(archer, { ...m, hp: 10 }, 45, 0);
  assert.equal(experience(archer), 3);
  archer.shots = 47;
  b.upgrade(archer, 2);
  assert.equal(archer.level, 2);
  assert.equal(archer.kills, 2);
  assert.equal(archer.damage, 43.75);
});

test("a sold cannon keeps credit for shells in flight after a same-tile replacement", () => {
  const b = new Battle(0);
  b.gold = 1000;
  const cannon = b.build(2, cell(12, 1));
  b.start();
  const m = b.mobs[0];
  m.freeze = 5;
  m.hp = 20;
  b.step(1 / 60);
  assert.equal(b.shells.length, 1);
  b.sell(cannon);
  const replacement = b.build(2, cannon.p);
  b.step(1 / 60);
  for (let i = 0; i < 60 && !b.kills; i++) b.step(1 / 60);
  assert.deepEqual(b.towerHistory.map(t => [t.id, t.damage, t.kills]), [[1, 20, 1], [2, 0, 0]]);
  assert.equal(b.towerAt(cannon.p), replacement);
  assert.equal(b.damage, 20);
  assert.equal(b.kills, 1);
  const fresh = new Battle(0);
  assert.equal(fresh.towerHistory.length, 0);
  assert.equal(fresh.damage, 0);
  assert.equal(fresh.kills, 0);
});

test("a defeat retains damage but awards no kills for enemies that escaped", () => {
  const b = new Battle(2);
  const archer = b.build(0, 0);
  b.start();
  b.hit(archer, b.mobs[0], 30, 0);
  for (let i = 0; i < 2000 && !b.end; i++) b.step(1 / 60);
  assert.equal(b.end, "lost");
  assert.equal(b.damage, 30);
  assert.equal(b.kills, 0);
});

test("target priorities respect range, live speed and distance to the exit", () => {
  const b = new Battle(0);
  const archer = b.build(0, cell(14, 1));
  const laser = b.build(1, cell(14, 2));
  b.start();
  const front = b.mobs[0];
  front.p = cell(15, 2);
  front.y = 2.5;
  const big = { ...front, p: cell(15, 1), y: 1.5, hp: 125, kind: 1 };
  const elf = { ...front, p: cell(15, 0), y: 0.5, hp: 80, kind: 2 };
  const far = { ...front, x: 2, hp: 500, kind: 5 };
  b.mobs = [far, elf, big, front];
  b.attack(archer, 1 / 60);
  assert.equal(front.hp, 55);
  b.setPriority(archer, "Strong");
  assert.equal(laser.priority, "First");
  b.attack(archer, 0.85);
  assert.equal(big.hp, 95);
  assert.equal(far.hp, 500);
  b.setPriority(archer, "Fast");
  b.attack(archer, 0.85);
  assert.equal(elf.hp, 50);
  elf.slow = 1;
  b.attack(archer, 0.85);
  assert.equal(front.hp, 25, "all three now move at the same speed");
  b.setPaused(true);
  b.setPriority(archer, "Strong");
  assert.equal(archer.priority, "Fast");
});

test("twin arrows retarget a lethal first hit without double rewards or XP", () => {
  const b = new Battle(0);
  const t = b.build(0, cell(14, 1));
  t.level = 2;
  b.start();
  const first = b.mobs[0];
  first.hp = 30;
  const second = { ...first, hp: 85 };
  b.mobs.push(second);
  b.attack(t, 1 / 60);
  assert.equal(second.hp, 40);
  assert.equal(t.kills, 1);
  assert.equal(t.shots, 1);
  assert.equal(b.gold, 260);
  assert.equal(b.effects.filter(e => e.kind === 0).length, 2);
});

test("cannons save a shot when the target would escape before impact", () => {
  const b = new Battle(0);
  const cannon = b.build(2, cell(18, 17));
  b.start();
  const m = b.mobs[0];
  Object.assign(m, { p: cell(18, 15), next: cell(19, 15), x: 19, y: 15.5, frac: 0.5 });
  b.attack(cannon, 1 / 60);
  assert.equal(cannon.shots, 0);
  m.freeze = 0.05;
  b.attack(cannon, 1 / 60);
  assert.equal(cannon.shots, 0, "a freeze ending before impact won't hold the enemy long enough");
  m.freeze = 2;
  b.attack(cannon, 1 / 60);
  assert.equal(cannon.shots, 1);
});

test("laser paths sustain advertised fire rates and favor different armor classes", () => {
  function damage(level, kind) {
    const b = new Battle(0);
    const t = b.build(1, cell(14, 1));
    t.level = level;
    b.start();
    const m = b.mobs[0];
    m.kind = kind;
    m.hp = 100000;
    for (let i = 0; i < 51 * 60; i++) b.attack(t, 1 / 60);
    assert.equal(t.shots, 51 / stats(1, level).delay);
    return 100000 - m.hp;
  }
  assert.ok(damage(2, 0) > damage(3, 0));
  assert.ok(damage(2, 9) < damage(3, 9));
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
    // Make each Dragon's random tower losses reproducible.
    let seed = 1;
    const b = new Battle(i, false, () => (seed = seed * 16807 % 2147483647) / 2147483647);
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
    // Prioritize two early cannons to handle the giants on Void Bend.
    const mix = [1, 0, 2, 2, 3, 2, 3, 2, 2, 2, 3, 2];
    while (!b.end) {
      for (const t of b.towers) b.upgrade(t, t.level ? (t.kind < 2 ? 2 : 3) : 1);
      while (b.gold >= 100) {
        // Spend the last build break on splash damage for the three boss groups.
        const k = b.nextWave === 40 ? 2 : mix[b.towers.length % mix.length];
        const spot = ranks[k].find(([p]) => !b.invalid(k, p));
        if (!spot) break;
        assert.ok(b.build(k, spot[0]));
      }
      // Prioritize sprinting Squids before they pull away from the group.
      const priority = b.nextWave === 40 ? "Fast" : b.nextWave % 10 === 0 ? "Strong" : "First";
      for (const t of b.towers) {
        if (t.kind === 2) b.setPriority(t, priority);
      }
      clearWave(b);
    }
    assert.equal(b.end, "won", "wave " + b.wave);
    assert.equal(b.wave, 40);
    let spawned = 0, hp = 0;
    for (let wave = 1; wave <= 40; wave++) {
      const plan = wavePlan(wave);
      spawned += plan.order.length;
      for (const kind of plan.order) hp += enemyHealth(kind, wave, plan.scale) * (kind === 8 ? 1.6 : 1);
    }
    assert.equal(b.kills, spawned - (3 - b.lives));
    assert.ok(b.damage <= hp + 0.00001);
    if (b.lives === 3) assert.ok(Math.abs(b.damage - hp) < 0.00001);
    assert.equal(b.score, Math.floor((600 * b.lives * b.gold) / b.time));
  }),
);
