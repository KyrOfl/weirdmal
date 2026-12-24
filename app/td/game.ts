export const size = 20;
export const cell = (x: number, y: number) => y * size + x;
export const xOf = (p: number) => p % size;
export const yOf = (p: number) => Math.floor(p / size);
const distance = (a: number, b: number) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));

type Point = [number, number];
function sector(name: string, tint: string, width: number, routes: Point[][], shortcut: number[] = []) {
  const road = new Set<number>();
  const entries = new Set<number>();
  const exits = new Set<number>();
  for (const route of routes) {
    let [x, y] = route[0];
    for (const [tx, ty] of route) {
      while (true) {
        for (let i = 0; i < width; i++)
          for (let j = 0; j < width; j++) {
            const p = cell(x + i, y + j);
            road.add(p);
            if (y + j === 0) entries.add(p);
            if (x + i === size - 1) exits.add(p);
          }
        if (x === tx && y === ty) break;
        if (x !== tx) x += Math.sign(tx - x);
        else y += Math.sign(ty - y);
      }
    }
  }
  return { name, tint, road, entries: [...entries], exits: [...exits], shortcut };
}

export const maps = [
  sector(
    "Frost Coil",
    "#5deaff",
    2,
    [
      [
        [15, 0],
        [15, 3],
        [2, 3],
        [2, 13],
        [5, 13],
        [5, 9],
        [9, 9],
        [9, 8],
        [12, 8],
        [12, 11],
        [15, 11],
        [15, 13],
        [17, 13],
        [17, 15],
        [18, 15],
      ],
      [
        [9, 9],
        [9, 11],
        [12, 11],
      ],
    ],
    [cell(11, 11), cell(11, 12)],
  ),
  sector(
    "Ember Rift",
    "#ff9555",
    2,
    [
      [
        [3, 0],
        [3, 2],
        [5, 2],
        [5, 4],
        [7, 4],
        [7, 6],
        [8, 6],
        [8, 8],
        [2, 8],
        [2, 12],
        [10, 12],
        [10, 13],
        [13, 13],
        [13, 14],
        [15, 14],
        [15, 16],
        [18, 16],
      ],
      [
        [13, 0],
        [13, 2],
        [11, 2],
        [11, 4],
        [9, 4],
        [9, 6],
        [8, 6],
      ],
      [
        [6, 8],
        [6, 12],
      ],
    ],
    [cell(6, 10), cell(7, 10)],
  ),
  sector("Void Bend", "#ce94ff", 4, [
    [
      [4, 0],
      [4, 12],
      [16, 12],
    ],
  ]),
];

export type Sector = (typeof maps)[number];

export const monsters = [
  { name: "Orc", hp: 85, armor: 0, speed: 2, gold: 20, tier: 1 },
  { name: "Big Orc", hp: 125, armor: 0, speed: 2, gold: 30, tier: 1 },
  { name: "Elf", hp: 80, armor: 0, speed: 3, gold: 25, tier: 1 },
  { name: "Armored Orc", hp: 125, armor: 50, speed: 2, gold: 45, tier: 2 },
  { name: "Armored Elf", hp: 100, armor: 25, speed: 3, gold: 45, tier: 2 },
  { name: "Giant", hp: 450, armor: 50, speed: 1.35, gold: 60, tier: 3 },
  { name: "Fast Giant", hp: 400, armor: 30, speed: 2, gold: 60, tier: 3 },
  { name: "Squid", hp: 1000, armor: 50, speed: 2, gold: 150, tier: 4 },
  { name: "Big Giant", hp: 1250, armor: 50, speed: 2, gold: 150, tier: 4 },
  { name: "Dragon", hp: 1750, armor: 65, speed: 2, gold: 150, tier: 4 },
];

export const items = [
  {
    name: "Archer Tower",
    cost: 100,
    range: 3.6,
    info: "Reliable arrows at medium range.",
    upgrades: [75, 125],
    paths: ["+15 damage", "Twin arrows · Two hits per shot", "Frost arrow · +10 damage and slow"],
  },
  {
    name: "Laser Tower",
    cost: 200,
    range: 2.7,
    info: "Rapid, short-range armor piercing.",
    upgrades: [75, 150],
    paths: ["+10 damage", "Overclock · Double fire rate", "Heavy beam · 80 damage, 45% pierce"],
  },
  {
    name: "Long Range Cannon",
    cost: 300,
    range: 6,
    info: "Hits for 75 / 50 / 25 / 10% of max HP by tier. Can miss.",
    upgrades: [100, 200],
    paths: [
      "Cover the whole map",
      "Siege · 100 / 75 / 50 / 25% HP, 55% accuracy",
      "Barrage · Double fire rate",
    ],
  },
  {
    name: "Long Range Laser",
    cost: 525,
    range: 6,
    info: "Precise long-range beam with 50% pierce.",
    upgrades: [150, 250],
    paths: [
      "+25 damage and faster fire",
      "Burst · 160 damage, regular speed, 3 stray shots",
      "Phase · 110 damage, 100% pierce",
    ],
  },
  {
    name: "Magnetic-X Freeze",
    cost: 1000,
    range: 3.6,
    info: "Freezes enemies for 1.6s after 1s in range. Recharges in 5s.",
    upgrades: [300],
    paths: ["Reduce recharge to 3s"],
  },
  {
    name: "BOB",
    cost: 250,
    range: 0,
    info: "2 × 2 building. Add a permanent roadblock between waves. Recharges every 3 cleared waves. Limit one.",
    upgrades: [],
    paths: [],
  },
  {
    name: "Consumer",
    cost: 800,
    range: 0,
    info: "Occupies 2 × 2 tiles. Converts fallen enemies into 30% more gold across the map. Limit one.",
    upgrades: [],
    paths: [],
  },
];

export type Tower = {
  p: number;
  kind: number;
  level: number;
  shots: number;
  kills: number;
  cooldown: number;
};
export function stats(kind: number, level: number) {
  const a = level === 2,
    b = level === 3;
  return {
    range: kind === 2 && level ? 30 : items[kind].range,
    damage: [b ? 55 : level ? 45 : 30, b ? 80 : level ? 40 : 30, 0, a ? 160 : b ? 110 : level ? 80 : 55, 0][
      kind
    ],
    pierce: [0, b ? 45 : 30, 100, b ? 100 : 50, 0][kind],
    delay: [0.85, a ? 0.17 : 0.34, b ? 1.25 : 2.5, !level || a ? 0.85 : 0.4, level ? 3 : 5][kind],
  };
}
export function threshold(t: Tower) {
  return t.level ? 24 - (t.kills ? 3 : 0) : t.kind === 4 ? 6 : 12;
}

export type Enemy = {
  id: number;
  kind: number;
  hp: number;
  max: number;
  p: number;
  next: number;
  frac: number;
  x: number;
  y: number;
  freeze: number;
  slow: number;
  exposure: Map<Tower, number>;
  route: number[];
};
export type Effect = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  kind: number;
  life: number;
  text?: string;
};

export function wavePlan(w: number) {
  const bosses = w === 40 ? [7, 8, 9] : w % 10 === 0 ? [6 + w / 10] : [];
  const pools = [
    [0],
    [0, 0, 1],
    [0, 2, 1, 0],
    [1, 2, 0, 3],
    [3, 1, 4, 2],
    [3, 4, 1, 5, 2],
    [3, 5, 4, 6, 2],
    [5, 4, 6, 3],
    [6, 5, 4, 5, 6],
  ];
  const pool = pools[[2, 4, 6, 9, 13, 16, 21, 28].filter((n) => w > n).length];
  const count = 7 + Math.floor(w * 1.35) + (bosses.length ? 8 : 0);
  const escorts = Array.from({ length: count }, (_, i) => pool[(i + w) % pool.length]);
  return { bosses, escorts, interval: Math.max(0.25, 0.91 - w * 0.025), scale: 1 + (w - 1) ** 2 / 230 };
}

export const income = (w: number) => (w <= 10 ? 100 : w <= 20 ? 200 : w <= 30 ? 350 : 0);
const adjacent = (p: number) => [p + 1, p + size, p - size, p - 1].filter((n) => distance(p, n) === 1);
const footprint = (kind: number, p: number) => (kind < 5 ? [p] : [p, p + 1, p + size, p + size + 1]);

export class Battle {
  map: Sector;
  gold = 350;
  lives = 3;
  wave = 0;
  time = 0;
  running = false;
  paused = false;
  end: "won" | "lost" | null = null;
  speed = 1;
  auto = false;
  countdown = 0;
  towers: Tower[] = [];
  blocks = new Set<number>();
  blockReady = 0;
  mobs: Enemy[] = [];
  effects: Effect[] = [];
  flow: number[];
  detour: number[];
  plan = wavePlan(1);
  spawned = 0;
  serial = 0;
  wait = 0;
  kills = 0;
  private seed = 19;

  constructor(index: number) {
    this.map = maps[index];
    this.flow = this.routes();
    this.detour = this.routes(-1, true);
  }

  get score() {
    return this.end === "won" ? Math.floor((600 * this.lives * this.gold) / this.time) : 0;
  }
  get nextWave() {
    return Math.min(40, this.wave + (this.running ? 0 : 1));
  }
  get blockWait() {
    return Math.max(0, this.blockReady - this.wave + Number(this.running));
  }
  setPaused(value: boolean) {
    this.paused = value;
  }
  toggleAuto() {
    this.auto = !this.auto;
  }
  cycleSpeed() {
    this.speed = (this.speed % 3) + 1;
  }

  // Reverse breadth-first search keeps every gate connected after road edits.
  routes(block = -1, longWay = false) {
    const d: number[] = Array(size * size).fill(Infinity);
    const queue = [...this.map.exits];
    for (const p of queue) d[p] = 0;
    for (const p of queue)
      for (const n of adjacent(p)) {
        if (longWay && this.map.shortcut.includes(n)) continue;
        if (this.map.road.has(n) && n !== block && !this.blocks.has(n) && d[n] === Infinity) {
          d[n] = d[p] + 1;
          queue.push(n);
        }
      }
    return d;
  }

  towerAt(p: number) {
    if (this.blocks.has(p)) return this.towers.find((t) => t.kind === 5);
    return this.towers.find((t) => footprint(t.kind, t.p).includes(p));
  }

  invalid(kind: number, p: number) {
    if (p < 0 || p >= size * size) return "Outside the grid";
    if (kind === 7) {
      if (!this.towers.some((t) => t.kind === 5)) return "Build BOB first";
      if (this.running) return "Place blocks between waves";
      if (this.blockWait) return "BOB is recharging";
      if (!this.map.road.has(p) || this.map.entries.includes(p) || this.map.exits.includes(p))
        return "Choose a road tile away from the gates";
      if (this.towerAt(p)) return "Tile occupied";
      const flow = this.routes(p);
      if (this.map.entries.some((n) => !isFinite(flow[n]))) return "Leave a route from every entrance";
      return "";
    }
    if (kind >= 5 && this.towers.some((t) => t.kind === kind)) return "One " + items[kind].name + " per map";
    if (kind >= 5 && (xOf(p) >= size - 1 || yOf(p) >= size - 1)) return "Needs a 2 × 2 space";
    if (footprint(kind, p).some((n) => this.map.road.has(n) || this.towerAt(n))) return "Choose empty ground";
    return this.gold < items[kind].cost ? "Not enough gold" : "";
  }

  build(kind: number, p: number) {
    if (this.end || this.paused || kind > 6 || this.invalid(kind, p)) return;
    this.gold -= items[kind].cost;
    const t = { kind, p, level: 0, shots: 0, kills: 0, cooldown: 0 };
    this.towers.push(t);
    return t;
  }

  placeBlock(p: number) {
    if (this.end || this.paused || this.invalid(7, p)) return false;
    this.blocks.add(p);
    this.blockReady = this.wave + 3;
    this.flow = this.routes();
    this.detour = this.routes(-1, true);
    return true;
  }

  upgrade(t: Tower, level: number) {
    const price = items[t.kind].upgrades[t.level];
    if (this.end || this.paused || !price || this.gold < price || t.shots < threshold(t)) return;
    if (t.level === 0 ? level !== 1 : level !== 2 && level !== 3) return;
    this.gold -= price;
    t.level = level;
    t.shots = t.kills = 0;
  }

  start() {
    if (this.end || this.paused || this.running) return;
    this.plan = wavePlan(++this.wave);
    this.running = true;
    this.wait = this.spawned = 0;
    for (const kind of this.plan.bosses) this.spawn(kind);
    this.spawnNext();
  }

  private spawnNext() {
    this.spawn(this.plan.escorts[this.spawned++]);
    this.wait += this.plan.interval;
  }

  private spawn(kind: number) {
    const id = this.serial++;
    const entries = this.map.entries;
    const p = entries[(id % 2) * (entries.length / 2) + (Math.floor(id / 2) % (entries.length / 2))];
    const max = Math.round(monsters[kind].hp * this.plan.scale);
    // Alternate around the islands unless a roadblock forces the short route.
    const route = id % 3 === 0 && isFinite(this.detour[p]) ? this.detour : this.flow;
    this.mobs.push({
      id,
      kind,
      hp: max,
      max,
      p,
      next: p,
      frac: 1,
      x: xOf(p) + 0.5,
      y: yOf(p) + 0.5,
      freeze: 0,
      slow: 0,
      exposure: new Map(),
      route,
    });
  }

  private move(m: Enemy, dt: number) {
    m.freeze = Math.max(0, m.freeze - dt);
    m.slow = Math.max(0, m.slow - dt);
    const speed = monsters[m.kind].speed;
    if (!m.freeze) m.frac += dt * (m.slow ? (speed === 3 ? 2 : speed === 2 ? 1.35 : 1.1) : speed);
    if (m.frac >= 1) {
      m.frac -= 1;
      m.p = m.next;
      if (this.flow[m.p] === 0) {
        m.hp = 0;
        this.lives--;
        if (!this.lives) this.end = "lost";
        return;
      }
      const choices = adjacent(m.p).filter((n) => m.route[n] === m.route[m.p] - 1);
      m.next = choices[m.id % choices.length];
    }
    m.x = xOf(m.p) + 0.5 + (xOf(m.next) - xOf(m.p)) * m.frac;
    m.y = yOf(m.p) + 0.5 + (yOf(m.next) - yOf(m.p)) * m.frac;
  }

  private random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private hit(t: Tower, m: Enemy, damage: number, pierce: number) {
    if (m.hp <= 0) return;
    m.hp -= damage * (1 - (monsters[m.kind].armor * (100 - pierce)) / 10000);
    if (m.hp > 0) return;
    const bonus = this.towers.find((tower) => tower.kind === 6);
    const reward = monsters[m.kind].gold * (bonus ? 1.3 : 1);
    this.gold = Math.round((this.gold + reward) * 10) / 10;
    t.kills++;
    this.kills++;
    this.effects.push({ x: m.x, y: m.y, tx: m.x, ty: m.y, life: 0.55, kind: 7, text: "+" + reward });
    if (bonus)
      this.effects.push({ x: m.x, y: m.y, tx: xOf(bonus.p) + 1, ty: yOf(bonus.p) + 1, life: 0.35, kind: 6 });
  }

  private attack(t: Tower, dt: number) {
    if (t.kind > 4) return;
    t.cooldown = Math.max(0, t.cooldown - dt);
    if (t.cooldown && t.kind !== 4) return;
    const { damage, delay, pierce, range } = stats(t.kind, t.level);
    const x = xOf(t.p) + 0.5,
      y = yOf(t.p) + 0.5;
    let target: Enemy | undefined;
    let best = Infinity;
    const frozen: Enemy[] = [];
    for (const m of this.mobs) {
      if (m.hp <= 0) continue;
      if ((m.x - x) ** 2 + (m.y - y) ** 2 > range ** 2) {
        if (t.kind === 4) m.exposure.delete(t);
        continue;
      }
      if (t.kind === 4) {
        if (m.kind === 7 || m.kind === 9) continue;
        const seconds = (m.exposure.get(t) ?? 0) + dt;
        m.exposure.set(t, seconds);
        if (seconds < 1) continue;
        frozen.push(m);
      }
      const left = m.route[m.p] - m.frac;
      if (left < best) {
        best = left;
        target = m;
      }
    }
    if (!target || t.cooldown) return;
    t.cooldown = delay;
    t.shots++;
    if (t.kind === 4) {
      for (const m of frozen) m.freeze = 1.6;
      this.effects.push({ x, y, tx: range, ty: 0, life: 0.48, kind: 4 });
      return;
    }
    const a = t.level === 2;
    const miss = t.kind === 2 && this.random() > (a ? 0.55 : 0.88);
    const { x: tx, y: ty } = target;
    this.effects.push({
      x,
      y,
      tx: tx + (miss ? 1.1 : 0),
      ty,
      life: 0.16,
      kind: t.kind,
      text: miss ? "MISS" : undefined,
    });
    if (miss) return;
    if (t.kind === 2) {
      const ratio = (a ? [1, 0.75, 0.5, 0.25] : [0.75, 0.5, 0.25, 0.1])[monsters[target.kind].tier - 1];
      this.hit(t, target, target.max * ratio, 100);
    } else {
      this.hit(t, target, damage, pierce);
      if (t.kind === 0 && a) this.hit(t, target, damage, pierce);
      if (t.kind === 0 && t.level === 3 && target.kind !== 7 && target.kind !== 9) target.slow = 2;
      if (t.kind === 3 && a) {
        for (let i = 0; i < 3; i++) {
          const angle = ((i + this.random()) * Math.PI * 2) / 3;
          const dx = Math.cos(angle),
            dy = Math.sin(angle);
          const victim = this.mobs.find(
            (m) =>
              m !== target &&
              m.hp > 0 &&
              Math.abs((m.x - tx) * dy - (m.y - ty) * dx) < 0.4 &&
              (m.x - tx) * dx + (m.y - ty) * dy > 0 &&
              Math.hypot(m.x - tx, m.y - ty) < 2.5,
          );
          if (victim) this.hit(t, victim, damage, pierce);
          this.effects.push({
            x: tx,
            y: ty,
            tx: victim?.x ?? tx + dx * 2.5,
            ty: victim?.y ?? ty + dy * 2.5,
            life: 0.16,
            kind: 3,
          });
        }
      }
    }
  }

  step(dt: number) {
    if (this.paused || this.end || !this.wave) return;
    this.time += dt;
    this.effects = this.effects.filter((e) => (e.life -= dt) > 0);
    if (!this.running) {
      if (this.auto && (this.countdown -= dt) <= 0) this.start();
      return;
    }
    this.wait -= dt;
    if (this.wait <= 0 && this.spawned < this.plan.escorts.length) this.spawnNext();
    for (const m of this.mobs) {
      this.move(m, dt);
      if (this.end) return;
    }
    for (const t of this.towers) this.attack(t, dt);
    this.mobs = this.mobs.filter((m) => m.hp > 0);
    if (!this.mobs.length && this.spawned === this.plan.escorts.length) {
      this.running = false;
      this.gold += income(this.wave);
      this.countdown = 4;
      if (this.wave === 40) this.end = "won";
    }
  }
}
