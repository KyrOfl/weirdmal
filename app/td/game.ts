import type { Cue } from "./sound";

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

// Void Bend has a single tower pad inside the turn, surrounded by road.
maps[2].road.delete(cell(6, 13));

export type Sector = (typeof maps)[number];

const normalSpeed = 2;
const fastSpeed = 3.2;
const slowSpeed = 1.35;

export const monsters = [
  { name: "Orc", hp: 85, armor: 0, speed: normalSpeed, gold: 10, tier: 1 },
  { name: "Big Orc", hp: 125, armor: 0, speed: normalSpeed, gold: 20, tier: 1 },
  { name: "Elf", hp: 80, armor: 0, speed: fastSpeed, gold: 15, tier: 1 },
  { name: "Armored Orc", hp: 125, armor: 50, speed: normalSpeed, gold: 35, goldReduction: 7, tier: 2 },
  { name: "Armored Elf", hp: 100, armor: 25, speed: fastSpeed, gold: 35, goldReduction: 7, tier: 2 },
  { name: "Giant", hp: 450, armor: 50, speed: normalSpeed, gold: 43, tier: 3 },
  { name: "Fast Giant", hp: 400, armor: 30, speed: normalSpeed, gold: 43, tier: 3 },
  { name: "Squid", hp: 1500, armor: 50, speed: normalSpeed, gold: 140, tier: 4, cannonResistance: 0.05 },
  { name: "Big Giant", hp: 2750, armor: 60, speed: normalSpeed, gold: 140, tier: 4, cannonResistance: 0.05 },
  { name: "Dragon", hp: 4000, armor: 75, speed: normalSpeed, gold: 140, tier: 4, cannonResistance: 0.10 },
];

const cannonAccuracy = 57.2;
const siegeAccuracy = 35.75;
export const blastRadius = 1.5;
const blastCenter = 0.45;

export function cannonDamageMultiplier(distance: number) {
  if (distance > blastRadius) return 0;
  return distance <= blastCenter ? 1 : 0.5;
}

export const consumerPercent = 25;
export const consumerWaveCap = 200;
const overclockDelay = 0.15;
const longRangeLaserDamage = [45, 70, 150, 100];

export const items = [
  {
    name: "Archer Tower",
    cost: 100,
    range: 3.6,
    info: "Reliable arrows at medium range.",
    upgrades: [150, 250],
    paths: ["+15 damage", "Twin arrows · Retarget on kill", "Frost arrow · +10 damage and slow"],
  },
  {
    name: "Laser Tower",
    cost: 200,
    range: 2.7,
    info: "Rapid, short-range armor piercing.",
    upgrades: [150, 300],
    paths: ["+10 damage", `Overclock · Fire every ${overclockDelay}s`, "Heavy beam · 70 damage, 45% pierce"],
  },
  {
    name: "Long Range Cannon",
    cost: 350,
    range: 6,
    info: `Slow shells, ${cannonAccuracy}% accuracy. Center hits deal 71.25 / 47.5 / 23.75% max HP by tier or 8.55–9.025% to bosses. Full damage within ${blastCenter} tiles, half damage out to ${blastRadius} tiles.`,
    upgrades: [200, 400],
    paths: [
      "Cover the whole map",
      `Siege · 95 / 71.25 / 47.5% HP, ~21–23% vs bosses, ${siegeAccuracy}% accuracy`,
      `Barrage · Double fire rate, ${cannonAccuracy}% accuracy`,
    ],
  },
  {
    name: "Long Range Laser",
    cost: 575,
    range: 6,
    info: "Precise long-range beam with 50% pierce.",
    upgrades: [300, 500],
    paths: [
      "+25 damage and faster fire",
      `Burst · ${longRangeLaserDamage[2]} damage, regular speed, 3 impact fragments`,
      `Phase · ${longRangeLaserDamage[3]} damage, 100% pierce`,
    ],
  },
  {
    name: "Magnetic-X Freeze",
    cost: 1000,
    range: 3.6,
    info: "Freezes enemies for 1.6s after 1s in range. Recharges in 5s. Limit one.",
    upgrades: [600],
    paths: ["Reduce recharge to 3s"],
  },
  {
    name: "BOB",
    cost: 450,
    range: 0,
    info: "2 × 2 building. Place a buildable roadblock between waves. Recharges every 3 cleared waves. Limit one.",
    upgrades: [],
    paths: [],
  },
  {
    name: "Consumer",
    cost: 850,
    range: 0,
    info: `Occupies 2 × 2 tiles. Earns +${consumerPercent}% gold on kills, up to ${consumerWaveCap} bonus gold per wave. Limit one.`,
    upgrades: [],
    paths: [],
  },
];

export const priorities = ["First", "Strong", "Fast"] as const;
export type Priority = (typeof priorities)[number];
export type Tower = {
  id: number;
  burned?: boolean;
  p: number;
  kind: number;
  priority: Priority;
  level: number;
  shots: number;
  damage: number;
  kills: number;
  killsAtUpgrade: number;
  bonusGold: number;
  cooldown: number;
};
export function refund(t: Tower) {
  const item = items[t.kind];
  // Levels 2 and 3 are alternatives at the same price.
  const paid = item.upgrades.slice(0, Math.min(2, t.level)).reduce((sum, price) => sum + price, item.cost);
  return Math.round(paid * 0.6);
}

export function stats(kind: number, level: number) {
  const a = level === 2,
    b = level === 3;
  return {
    range: kind === 2 && level ? 30 : items[kind].range,
    damage: [b ? 55 : level ? 45 : 30, b ? 70 : level ? 35 : 25, 0, longRangeLaserDamage[level], 0][kind],
    pierce: [0, b ? 45 : 30, 100, b ? 100 : 50, 0][kind],
    delay: [0.85, a ? overclockDelay : 0.34, b ? 1.25 : 2.5, !level || a ? 0.85 : 0.4, level ? 3 : 5][kind],
  };
}
export function threshold(t: Tower) {
  return t.level ? 50 : 25;
}
export function experience(t: Tower) {
  return t.shots + (t.level === 1 && t.kills > t.killsAtUpgrade ? 3 : 0);
}

export type Enemy = {
  id: number;
  sprintClock?: number;
  shield: number;
  shieldsUsed: number;
  immune: boolean;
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
function slowedSpeed(speed: number) {
  return speed === fastSpeed ? normalSpeed : slowSpeed;
}

export const squidPeriod = 7;
export const squidBurst = 1;
export const shieldFraction = 0.3;
export const shieldThresholds = [0.66, 0.33];
export const burnDuration = 1.6;

export function sprinting(m: Enemy) {
  return m.sprintClock !== undefined && m.sprintClock < squidBurst;
}

export const wave40SpeedBonus = 15;
export function enemySpeed(kind: number, wave: number) {
  const { speed, tier } = monsters[kind];
  return wave === 40 && tier === 4 ? speed * (1 + wave40SpeedBonus / 100) : speed;
}

function movementSpeed(m: Enemy, wave: number) {
  if (m.freeze) return 0;
  const speed = enemySpeed(m.kind, wave);
  if (sprinting(m)) return speed * 2;
  return m.slow ? slowedSpeed(speed) : speed;
}

function flightTime(x: number, y: number, target: Enemy) {
  return 0.35 + Math.hypot(target.x - x, target.y - y) / 8;
}

// Predict movement through speed changes during a shell's flight.
function travelDistance(m: Enemy, duration: number, wave: number) {
  const speed = enemySpeed(m.kind, wave);
  if (m.sprintClock !== undefined) {
    // Shell flights are shorter than a cycle but can straddle either edge of a burst.
    const clock = m.sprintClock;
    const bonus = Math.min(duration, Math.max(0, squidBurst - clock))
      + Math.min(squidBurst, Math.max(0, clock + duration - squidPeriod));
    return (duration + bonus) * speed;
  }
  const moving = Math.max(0, duration - m.freeze);
  const slowed = Math.min(moving, Math.max(0, m.slow - m.freeze));
  return (moving - slowed) * speed + slowed * slowedSpeed(speed);
}

type Shell = {
  source: Tower;
  siege: boolean;
  x: number;
  y: number;
  tx: number;
  ty: number;
  duration: number;
  elapsed: number;
};

export type Effect = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  kind: number;
  life: number;
  text?: string;
  twin?: boolean;
};

const finalGroup = [7, 8, 9];
export const finalHpMultiplier = 8.8;

export function wavePlan(w: number) {
  const trioWave = w % 40 === 0;
  const bosses = trioWave
    ? Array.from({ length: 2 + w / 40 }, () => finalGroup).flat()
    : w % 10 === 0 ? [6 + (w % 40) / 10] : [];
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
  // Bound regular wave size and spawn density while health continues scaling.
  const baseCount = Math.min(100, (w <= 10 ? 6 : 5) + Math.floor(w * 1.35));
  const count = trioWave ? 0 : baseCount + (bosses.length ? 8 : 0);
  const spawnInterval = w > 40 ? Math.max(0.12, 0.25 - (w - 40) * 0.003) : Math.max(0.25, 0.91 - w * 0.025);
  const escorts = Array.from({ length: count }, (_, i) => pool[(i + w) % pool.length]);
  return {
    bosses, escorts, order: [...escorts, ...bosses], trioWave,
    groupSize: trioWave ? finalGroup.length : 1,
    interval: trioWave ? 2 : spawnInterval,
    scale: 1 + (w - 1) ** 2 / 230,
  };
}

export function killReward(kind: number, wave: number, consumer: boolean, waveBonus = 0) {
  const { gold, goldReduction = 5 } = monsters[kind];
  const reductions = wave > 20 ? 2 : wave > 10 ? 1 : 0;
  const base = gold - reductions * goldReduction;
  if (!consumer) return base;
  return base + Math.min(base * consumerPercent / 100, consumerWaveCap - waveBonus);
}
export function enemyHealth(kind: number, wave: number, scale: number) {
  const hp = Math.round(monsters[kind].hp * scale);
  return wave % 40 === 0 ? Math.round(hp * finalHpMultiplier) : hp;
}
export function iceImmune(kind: number, wave: number) {
  return wave % 40 === 0 || kind === 7 || kind === 9;
}
const adjacent = (p: number) => [p + 1, p + size, p - size, p - 1].filter((n) => distance(p, n) === 1);
const footprint = (kind: number, p: number) => (kind < 5 ? [p] : [p, p + 1, p + size, p + size + 1]);

export class Battle {
  private onSound?: (cue: Cue) => void;
  map: Sector;
  readonly endless: boolean;
  private readonly dragonRoll: () => number;
  gold = 350;
  waveBonus = 0;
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
  // Keep the original objects so shells landing after a sale still credit their source.
  towerHistory: Tower[] = [];
  blocks = new Set<number>();
  blockReady = 0;
  mobs: Enemy[] = [];
  effects: Effect[] = [];
  shells: Shell[] = [];
  flow: number[];
  detour: number[];
  plan = wavePlan(1);
  spawned = 0;
  serial = 0;
  wait = 0;
  private seed = 19;

  constructor(index: number, endless = false, dragonRoll = Math.random) {
    this.map = maps[index];
    this.endless = endless;
    this.dragonRoll = dragonRoll;
    this.flow = this.routes();
    this.detour = this.routes(-1, true);
  }

  get kills() {
    return this.towerHistory.reduce((total, t) => total + t.kills, 0);
  }
  get damage() {
    return this.towerHistory.reduce((total, t) => total + t.damage, 0);
  }
  get score() {
    return this.end === "won" ? Math.floor((600 * this.lives * this.gold) / this.time) : 0;
  }
  get nextWave() {
    return this.wave + (this.running || this.end ? 0 : 1);
  }
  get cleared() {
    return this.wave - Number(this.running);
  }
  get blockWait() {
    return Math.max(0, this.blockReady - this.wave + Number(this.running));
  }
  setSound(handler?: (cue: Cue) => void) {
    this.onSound = handler;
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
    return this.towers.find((t) => footprint(t.kind, t.p).includes(p));
  }

  uniqueTower(kind: number) {
    return kind >= 4 ? this.towers.find((t) => t.kind === kind) : undefined;
  }

  invalid(kind: number, p: number) {
    if (p < 0 || p >= size * size) return "Outside the grid";
    if (kind === 7) {
      if (!this.towers.some((t) => t.kind === 5)) return "Build BOB first";
      if (this.running) return "Place blocks between waves";
      if (this.blockWait) return "BOB is recharging";
      if (!this.map.road.has(p)) return "Choose a road tile";
      const nearGate = (gate: number) => distance(p, gate) <= 1;
      if (this.map.entries.some(nearGate) || this.map.exits.some(nearGate))
        return "Leave one tile clear at each gate";
      if (this.blocks.has(p) || this.towerAt(p)) return "Tile occupied";
      const flow = this.routes(p);
      if (this.map.entries.some((n) => !isFinite(flow[n]))) return "Leave a route from every entrance";
      return "";
    }
    if (this.uniqueTower(kind)) return "One " + items[kind].name + " at a time";
    if (kind >= 5 && (xOf(p) >= size - 1 || yOf(p) >= size - 1)) return "Needs a 2 × 2 space";
    if (footprint(kind, p).some((n) => (this.map.road.has(n) && !this.blocks.has(n)) || this.towerAt(n)))
      return "Choose empty ground or a BOB block";
    return this.gold < items[kind].cost ? "Not enough gold" : "";
  }

  build(kind: number, p: number) {
    if (this.end || this.paused || kind > 6 || this.invalid(kind, p)) return;
    this.gold -= items[kind].cost;
    const t: Tower = {
      id: this.towerHistory.length + 1,
      kind, p, priority: "First", level: 0, shots: 0, damage: 0, kills: 0, killsAtUpgrade: 0,
      bonusGold: 0, cooldown: 0,
    };
    this.towerHistory.push(t);
    this.towers.push(t);
    this.onSound?.(kind === 5 ? "block" : kind === 6 ? "consumer" : "build");
    return t;
  }

  sell(t: Tower) {
    if (this.end || this.paused || !this.towers.includes(t)) return;
    this.removeTower(t);
    this.gold += refund(t);
  }

  private removeTower(t: Tower) {
    this.towers.splice(this.towers.indexOf(t), 1);
    for (const m of this.mobs) m.exposure.delete(t);
  }

  private dragonFire() {
    const targets = this.towers.filter((t) => t.kind < 5);
    if (targets.length) this.onSound?.("fire");
    for (let i = 0; i < 2 && targets.length; i++) {
      const [t] = targets.splice(Math.floor(this.dragonRoll() * targets.length), 1);
      this.removeTower(t);
      t.burned = true;
      const x = xOf(t.p) + 0.5, y = yOf(t.p) + 0.5;
      this.effects.push({ x, y, tx: x, ty: y, kind: 11, life: burnDuration });
    }
  }

  setPriority(t: Tower, priority: Priority) {
    if (this.end || this.paused || t.kind >= 4 || !this.towers.includes(t)) return;
    t.priority = priority;
  }

  placeBlock(p: number) {
    if (this.end || this.paused || this.invalid(7, p)) return false;
    this.blocks.add(p);
    this.onSound?.("block");
    this.blockReady = this.wave + 3;
    this.flow = this.routes();
    this.detour = this.routes(-1, true);
    return true;
  }

  canUpgrade(t: Tower) {
    const price = items[t.kind].upgrades[t.level];
    return (
      !this.end &&
      !this.paused &&
      !!price &&
      this.towers.includes(t) &&
      this.gold >= price &&
      experience(t) >= threshold(t)
    );
  }

  upgrade(t: Tower, level: number) {
    if (!this.canUpgrade(t)) return;
    const price = items[t.kind].upgrades[t.level];
    if (t.level === 0 ? level !== 1 : level !== 2 && level !== 3) return;
    this.gold -= price;
    t.level = level;
    t.shots = 0;
    t.killsAtUpgrade = t.kills;
    this.onSound?.("upgrade");
  }

  start() {
    if (this.end || this.paused || this.running) return;
    this.plan = wavePlan(++this.wave);
    this.waveBonus = 0;
    this.running = true;
    this.wait = this.spawned = 0;
    this.spawnNext();
  }

  get remaining() {
    return this.plan.order.length - this.spawned + this.mobs.length;
  }

  private spawnNext() {
    for (let i = 0; i < this.plan.groupSize; i++) this.spawn(this.plan.order[this.spawned++]);
    const bossNext = this.plan.bosses.length && this.spawned === this.plan.escorts.length;
    this.wait += bossNext ? 0.5 : this.plan.interval;
  }

  private spawn(kind: number) {
    const id = this.serial++;
    const entries = this.map.entries;
    const p = entries[(id % 2) * (entries.length / 2) + (Math.floor(id / 2) % (entries.length / 2))];
    const max = enemyHealth(kind, this.wave, this.plan.scale);
    // Alternate around the islands unless a roadblock forces the short route.
    const route = id % 3 === 0 && isFinite(this.detour[p]) ? this.detour : this.flow;
    this.mobs.push({
      id,
      sprintClock: kind === 7 ? 0 : undefined,
      shield: 0,
      shieldsUsed: 0,
      immune: iceImmune(kind, this.wave),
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
    if (kind === 7) {
      this.onSound?.("squid");
      this.onSound?.("rush");
    } else if (kind === 8) {
      this.onSound?.("giant");
    } else if (kind === 9) {
      this.onSound?.("dragon");
      this.dragonFire();
    }
  }

  private move(m: Enemy, dt: number) {
    m.freeze = Math.max(0, m.freeze - dt);
    m.slow = Math.max(0, m.slow - dt);
    if (m.sprintClock !== undefined) {
      m.frac += travelDistance(m, dt, this.wave);
      m.sprintClock += dt;
      if (m.sprintClock >= squidPeriod - 1e-9) m.sprintClock = Math.max(0, m.sprintClock - squidPeriod);
    } else m.frac += dt * movementSpeed(m, this.wave);
    if (m.frac >= 1) {
      m.frac -= 1;
      m.p = m.next;
      if (this.flow[m.p] === 0) {
        m.hp = 0;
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
    let remaining = damage * (1 - (monsters[m.kind].armor * (100 - pierce)) / 10000);
    // Split a hit at each threshold so a large hit cannot skip a shield.
    while (remaining > 0 && m.hp > 0) {
      if (m.shield > 0) {
        const absorbed = Math.min(m.shield, remaining);
        m.shield -= absorbed;
        remaining -= absorbed;
        t.damage += absorbed;
        continue;
      }
      const threshold = m.kind === 8 ? (shieldThresholds[m.shieldsUsed] ?? 0) * m.max : 0;
      const dealt = Math.min(remaining, Math.max(0, m.hp - threshold));
      t.damage += dealt;
      m.hp -= dealt;
      remaining -= dealt;
      if (remaining > 0 && threshold > 0) {
        m.shieldsUsed++;
        m.shield = m.max * shieldFraction;
        this.onSound?.("shield");
      }
    }
    if (m.hp > 0) return;
    const consumer = this.uniqueTower(6);
    const reward = killReward(m.kind, this.wave, !!consumer, this.waveBonus);
    this.gold += reward;
    t.kills++;
    this.effects.push({ x: m.x, y: m.y, tx: m.x, ty: m.y, life: 0.55, kind: 7, text: "+" + reward });
    if (consumer) {
      const bonus = reward - killReward(m.kind, this.wave, false);
      if (!bonus) return;
      this.waveBonus += bonus;
      consumer.bonusGold += bonus;
      this.effects.push({ x: m.x, y: m.y, tx: xOf(consumer.p) + 1, ty: yOf(consumer.p) + 1, life: 0.35, kind: 6 });
    }
  }

  private fireShell(source: Tower, target: Enemy, x: number, y: number) {
    const siege = source.level === 2;
    const duration = flightTime(x, y, target);
    // Predict the landing point along the actual road. A later freeze can spoil the shot.
    const lead = { ...target };
    for (let remaining = duration; remaining > 0 && lead.hp > 0; remaining -= 1 / 30) {
      this.move(lead, Math.min(remaining, 1 / 30));
    }
    const accuracy = siege ? siegeAccuracy : cannonAccuracy;
    const scatter = this.random() * 100 > accuracy ? 2 : 0;
    const angle = this.random() * Math.PI * 2;
    this.shells.push({
      source,
      siege,
      x,
      y,
      duration,
      elapsed: 0,
      tx: lead.x + scatter * Math.cos(angle),
      ty: lead.y + scatter * Math.sin(angle),
    });
  }

  private advanceShells(dt: number) {
    this.shells = this.shells.filter((shell) => {
      shell.elapsed += dt;
      if (shell.elapsed < shell.duration) return true;
      const { source, siege, tx, ty } = shell;
      const ratios = siege ? [1, 0.75, 0.5, 0.25] : [0.75, 0.5, 0.25, 0.1];
      for (const m of this.mobs) {
        const falloff = cannonDamageMultiplier(Math.hypot(m.x - tx, m.y - ty));
        if (!falloff || m.hp <= 0) continue;
        const monster = monsters[m.kind];
        const ratio = ratios[monster.tier - 1] * (1 - (monster.cannonResistance ?? 0));
        this.hit(source, m, m.max * ratio * 0.95 * falloff, 100);
      }
      this.effects.push({ x: tx, y: ty, tx, ty, kind: 2, life: 0.45 });
      this.onSound?.("blast");
      return false;
    });
  }

  private findTarget(t: Tower, x: number, y: number, range: number) {
    let target: Enemy | undefined;
    let best = -Infinity, nearestExit = Infinity;
    for (const m of this.mobs) {
      if (m.hp <= 0 || (m.x - x) ** 2 + (m.y - y) ** 2 > range ** 2) continue;
      const value = t.priority === "Strong" ? m.hp + m.shield : t.priority === "Fast" ? movementSpeed(m, this.wave) : 0;
      const left = m.route[m.p] - m.frac;
      // Don't spend a long reload aiming beyond the exit.
      if (t.kind === 2 && left <= travelDistance(m, flightTime(x, y, m), this.wave)) continue;
      if (value > best || (value === best && left < nearestExit)) {
        best = value;
        nearestExit = left;
        target = m;
      }
    }
    return target;
  }

  private attack(t: Tower, dt: number) {
    if (t.kind > 4) return;
    // Carry fractional frames into the next shot, but never bank idle time.
    const remaining = t.cooldown > 0 ? t.cooldown - dt : 0;
    t.cooldown = remaining > 1e-9 ? remaining : 0;
    if (t.cooldown && t.kind !== 4) return;
    const { damage, delay, pierce, range } = stats(t.kind, t.level);
    const x = xOf(t.p) + 0.5,
      y = yOf(t.p) + 0.5;
    if (t.kind === 4) {
      let fired = false;
      for (const m of this.mobs) {
        if (m.hp <= 0 || m.immune) continue;
        if ((m.x - x) ** 2 + (m.y - y) ** 2 > range ** 2) {
          m.exposure.delete(t);
          continue;
        }
        const seconds = (m.exposure.get(t) ?? 0) + dt;
        m.exposure.set(t, seconds);
        if (t.cooldown || seconds < 1) continue;
        m.freeze = 1.6;
        fired = true;
      }
      if (!fired) return;
      t.cooldown = delay;
      t.shots++;
      this.effects.push({ x, y, tx: range, ty: 0, life: 0.48, kind: 4 });
      this.onSound?.("freeze");
      return;
    }
    const target = this.findTarget(t, x, y, range);
    if (!target) return;
    t.cooldown = delay + remaining;
    t.shots++;
    this.onSound?.(t.kind === 0 ? "arrow" : t.kind === 1 ? "laser" : t.kind === 2 ? "cannon" : "beam");
    const a = t.level === 2;
    if (t.kind === 2) {
      this.fireShell(t, target, x, y);
      return;
    }
    const { x: tx, y: ty } = target;
    this.effects.push({ x, y, tx, ty, life: 0.16, kind: t.kind });
    this.hit(t, target, damage, pierce);
    if (t.kind === 0 && a) {
      const second = target.hp > 0 ? target : this.findTarget(t, x, y, range);
      if (second) {
        this.effects.push({ x, y, tx: second.x, ty: second.y, life: 0.16, kind: 0, twin: true });
        this.hit(t, second, damage, pierce);
      }
    }
    if (t.kind === 0 && t.level === 3 && !target.immune) target.slow = 2;
    if (t.kind === 3 && a) {
      this.onSound?.("burst");
      this.effects.push({ x: tx, y: ty, tx, ty, life: 0.32, kind: 8 });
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
          life: 0.22,
          kind: 9,
        });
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
    if (this.wait <= 0 && this.spawned < this.plan.order.length) this.spawnNext();
    for (const m of this.mobs) {
      // Cannon prediction also calls move(), but only a real dash should make sound.
      const wasSprinting = sprinting(m);
      this.move(m, dt);
      if (!wasSprinting && sprinting(m)) this.onSound?.("rush");
      if (m.hp <= 0) {
        this.effects.push({ x: m.x, y: m.y, tx: m.x, ty: m.y, kind: 10, life: 1.2 });
        if (--this.lives === 0) {
          this.end = "lost";
          return;
        }
      }
    }
    if (this.shells.length) this.advanceShells(dt);
    for (const t of this.towers) this.attack(t, dt);
    this.mobs = this.mobs.filter((m) => m.hp > 0);
    if (!this.remaining) {
      this.shells.length = 0;
      this.running = false;
      this.countdown = 4;
      if (!this.endless && this.wave === 40) this.end = "won";
    }
  }
}
