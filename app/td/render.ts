import {
  Battle, blastRadius, burnDuration, experience, shieldFraction, size, sprinting,
  stats, threshold, xOf, yOf, type Tower,
} from "./game";
import { weapons, units, pixels, dimensions, type Sprite } from "./sprites";

const tile = 48;
const side = tile * size;
const cache = new Map<Sprite, HTMLCanvasElement>();

function drawArrow(c: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, life: number, twin = false) {
  const dx = tx - x, dy = ty - y;
  // Bend perpendicular to the shot so vertical arrows also follow a shallow arc.
  const bend = (dx < 0 ? 0.1 : -0.1) * (twin ? -1 : 1);
  const bx = -dy * bend, by = dx * bend;
  const t = Math.min(1, (0.16 - life) / 0.11);
  const arc = 4 * t * (1 - t);
  const px = x + dx * t + bx * arc, py = y + dy * t + by * arc;
  c.save();
  const trail = c.createLinearGradient(x, y, tx, ty);
  trail.addColorStop(0, "#367aff20");
  trail.addColorStop(1, twin ? "#cd9fff" : "#51baff");
  c.strokeStyle = trail;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + (dx / 2 + 2 * bx) * t, y + (dy / 2 + 2 * by) * t, px, py);
  c.stroke();

  // Keep the tip aligned with the tangent as the arrow descends.
  const slope = 4 * (1 - 2 * t);
  c.translate(px, py);
  c.rotate(Math.atan2(dy + by * slope, dx + bx * slope));
  c.fillStyle = twin ? "#b075ff" : "#328aff";
  c.fillRect(-21, -2, 15, 4);
  c.fillStyle = "#a4e4ff";
  c.fillRect(-17, -1, 13, 2);
  c.beginPath();
  c.moveTo(2, 0);
  c.lineTo(-9, -6);
  c.lineTo(-6, 0);
  c.lineTo(-9, 6);
  c.fill();
  c.restore();
}

// The shadow tracks the ground while the shell rises and falls above it.
function drawShell(c: CanvasRenderingContext2D, shell: Battle["shells"][number]) {
  const { x, y, tx, ty, elapsed, duration } = shell;
  const f = elapsed / duration;
  const px = (x + (tx - x) * f) * tile;
  const ground = (y + (ty - y) * f) * tile;
  const lift = Math.min(120, duration * 65, Math.min(y, ty) * tile * 0.7);
  const py = ground - lift * 4 * f * (1 - f);
  c.fillStyle = "#03051990";
  c.beginPath();
  c.ellipse(px, ground + 5, 11, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(px, py);
  c.rotate(Math.atan2((ty - y) * tile - lift * 4 * (1 - 2 * f), (tx - x) * tile));
  c.fillStyle = "#ff712b";
  c.fillRect(-21, -4, 16, 8);
  c.fillStyle = "#ffe68d";
  c.fillRect(-15, -3, 10, 6);
  c.fillStyle = "#131426";
  c.beginPath();
  c.arc(0, 0, 9, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#ffb446";
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = "#faf4cf";
  c.fillRect(0, -6, 4, 4);
  c.restore();
}

function impact(c: CanvasRenderingContext2D, x: number, y: number, life: number, plasma: boolean) {
  const f = 1 - life / (plasma ? 0.32 : 0.45);
  const radius = tile * (plasma ? 0.95 : blastRadius);
  const r = radius * Math.sqrt(f);
  c.save();
  c.globalAlpha = 1 - f;
  c.fillStyle = plasma ? "#77ebff" : "#ff792c";
  c.strokeStyle = plasma ? "#d0fcff" : "#ffbc53";
  c.lineWidth = 2 + 6 * (1 - f);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.globalAlpha *= 0.32;
  c.fill();
  c.globalAlpha = 1 - f;
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.4;
    const d = r * (0.65 + (i % 4) * 0.13);
    const side = (plasma ? 8 : 13) * (1 - f);
    c.fillStyle = i % 2 ? (plasma ? "#cf7fff" : "#ff6734") : plasma ? "#8ffbff" : "#ffe384";
    c.fillRect(x + Math.cos(angle) * d - side / 2, y + Math.sin(angle) * d - side / 2, side, side);
  }
  c.fillStyle = plasma ? "#ffffff" : "#fff3ac";
  const core = radius * 0.36 * (1 - f);
  c.fillRect(x - core, y - core / 3, core * 2, (core * 2) / 3);
  c.fillRect(x - core / 3, y - core, (core * 2) / 3, core * 2);
  c.restore();
}

function dragonFire(c: CanvasRenderingContext2D, x: number, y: number, life: number) {
  const age = burnDuration - life;
  const strength = Math.min(1, life * 1.6);
  c.save();
  c.translate(x, y);
  c.globalAlpha = strength;
  const glow = c.createRadialGradient(0, -8, 4, 0, -8, 62);
  glow.addColorStop(0, "#ccff84dc");
  glow.addColorStop(0.45, "#29f65c70");
  glow.addColorStop(1, "#00ff6600");
  c.fillStyle = glow;
  c.fillRect(-62, -70, 124, 124);
  // Snap the flame tongues to the sprite grid. Each tip flickers independently.
  const frame = Math.floor(age * 20);
  for (let i = -5; i <= 5; i++) {
    const height = Math.round((12 - Math.abs(i) * 1.6 + Math.sin(i * 5 + frame) * 3) * strength);
    for (let j = 0; j < height; j++) {
      const drift = Math.round(Math.sin(j * 0.5 - frame * 0.6) * j / 6);
      c.fillStyle = j > height * 0.7 ? "#13ce61" : j > height * 0.3 ? "#78ff36" : "#f1ff9d";
      c.fillRect((i + drift) * 5 - 2, 17 - j * 5, 5, 5);
    }
  }
  for (let i = 0; i < 13; i++) {
    const t = (age * 1.6 + i * 0.31) % 1;
    c.fillStyle = i % 2 ? "#acff43" : "#3effab";
    c.fillRect(Math.round(Math.sin(i * 7 + t * 3) * (18 + t * 14)), -t * 80, 4, 6);
  }
  c.restore();
}

function spriteSheet(s: Sprite) {
  let art = cache.get(s);
  if (!art) {
    art = document.createElement("canvas");
    [art.width, art.height] = dimensions(s);
    const c = art.getContext("2d")!;
    for (const [color, d] of pixels(s)) {
      c.fillStyle = color;
      c.fill(new Path2D(d));
    }
    cache.set(s, art);
  }
  return art;
}

function terrain(b: Battle) {
  const bg = document.createElement("canvas");
  bg.width = bg.height = side;
  const c = bg.getContext("2d")!;
  const { road, tint, entries, exits } = b.map;
  const frost = b.map.name === "Frost Coil";
  const ember = b.map.name === "Ember Rift";
  const ground = c.createLinearGradient(0, 0, side * 0.7, side);
  ground.addColorStop(0, frost ? "#102a45" : ember ? "#391e30" : "#271944");
  ground.addColorStop(0.55, "#080c21");
  ground.addColorStop(1, frost ? "#0e2338" : ember ? "#2e1828" : "#201a3e");
  c.fillStyle = ground;
  c.fillRect(0, 0, side, side);
  for (let p = 0; p < size * size; p++) {
    const x = xOf(p) * tile,
      y = yOf(p) * tile;
    const seed = Math.floor(Math.abs(Math.sin(p * 29 + 17)) * 10003) % 97;
    if (road.has(p)) {
      c.fillStyle = frost ? "#165575" : ember ? "#863d32" : "#573a8c";
      c.fillRect(x, y, tile, tile);
      c.fillStyle = "#ffffff0b";
      c.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      for (const [d, dx, dy, w, h] of [
        [-1, 0, 0, 3, 48],
        [1, 45, 0, 3, 48],
        [-size, 0, 0, 48, 3],
        [size, 0, 45, 48, 3],
      ]) {
        if (road.has(p + d)) continue;
        const sx = d === 1 ? -1 : d === -1 ? 1 : 0;
        const sy = d === size ? -1 : d === -size ? 1 : 0;
        c.fillStyle = "#06071e99";
        c.fillRect(x + dx + 3 * sx, y + dy + 3 * sy, w, h);
        c.fillStyle = tint;
        c.fillRect(x + dx, y + dy, w, h);
        c.fillStyle = "#ffffff99";
        c.fillRect(x + dx + (sy ? 4 : 0), y + dy + (sx ? 4 : 0), sx ? w : 10, sy ? h : 10);
      }
      const gate = entries.includes(p) || exits.includes(p);
      if (gate || ((xOf(p) + yOf(p)) % 4 === 0 && isFinite(b.flow[p]))) {
        const d = entries.includes(p)
          ? size
          : exits.includes(p)
            ? 1
            : [1, size, -size, -1].find((n) => b.flow[p + n] === b.flow[p] - 1);
        if (d && !b.blocks.has(p)) {
          c.save();
          c.translate(x + 24, y + 24);
          c.rotate(d === size ? Math.PI / 2 : d === -size ? -Math.PI / 2 : d === 1 ? 0 : Math.PI);
          c.fillStyle = gate ? (d === 1 ? "#6effac" : "#ff6166") : tint + "99";
          if (gate) {
            c.fillRect(-24, -24, 48, 48);
            c.fillStyle = "#11152b";
          } else c.scale(0.55, 0.55);
          for (let j = -2; j <= 2; j++) c.fillRect(2 - Math.abs(j) * 5, j * 5 - 2, 9, 5);
          c.restore();
        }
      }
    } else {
      c.fillStyle = tint + (seed % 4 === 0 ? "19" : "0d");
      c.fillRect(x + 1, y + 1, 46, 46);
      c.fillStyle = tint + "20";
      c.fillRect(x + 1, y + 1, 46, 2);
      c.fillRect(x + 1, y + 1, 2, 46);
      c.fillStyle = "#03031755";
      c.fillRect(x + 3, y + 44, 44, 3);
      c.fillRect(x + 44, y + 3, 3, 41);
      if (seed < 18) {
        for (let i = 0; i < 5; i++) {
          const u = x + 6 + ((seed * i * 3) % 29),
            v = y + 6 + ((seed + i * 7) % 29);
          c.fillStyle = "#07091c66";
          c.fillRect(u, v, 8, 7);
          c.fillStyle = tint + "20";
          c.fillRect(u, v, 6, 2);
        }
      }
      c.fillStyle = tint + "32";
      c.fillRect(x + 2, y + 2, 3, 3);
      if (seed % 13 !== 0 && seed !== 11) continue;
      if (ember) {
        // Lava cracks below the plates.
        for (let j = 0; j < 11; j++) {
          const u = x + 5 + j * 3, v = y + 29 - j + Math.round(5 * Math.sin(seed + j));
          c.fillStyle = "#ff461b30";
          c.fillRect(u - 3, v - 4, 9, 12);
          c.fillStyle = j % 3 ? "#eb592e" : "#ffb14d";
          c.fillRect(u, v, 3, 5);
        }
      } else if (!frost) {
        for (const [u, v, r] of [[15, 16, 8], [31, 30, 5]]) {
          c.fillStyle = "#a887e055";
          c.fillRect(x + u - r, y + v - 2, 2 * r, 4);
          c.fillRect(x + u - 2, y + v - r, 4, 2 * r);
          c.fillStyle = "#ecd7ffbd";
          c.fillRect(x + u - 2, y + v - 2, 4, 4);
        }
      } else {
        for (const [u, v, h] of [
          [10, 36, 14],
          [26, 33, 20],
          [18, 39, 29],
        ]) {
          for (let j = 0; j < h; j += 3) {
            const w = j < 3 ? 2 : j < 7 ? 4 : 6;
            c.fillStyle = tint + (j < h * 0.45 ? "99" : "55");
            c.fillRect(x + u - w, y + v - h + j, w, 3);
            c.fillStyle = tint + "22";
            c.fillRect(x + u, y + v - h + j, w, 3);
          }
          c.fillStyle = "#dcffff";
          c.fillRect(x + u - 2, y + v - h, 4, 3);
        }
      }
    }
  }
  return bg;
}

export function painter(canvas: HTMLCanvasElement, b: Battle) {
  const c = canvas.getContext("2d")!;
  canvas.width = canvas.height = side;
  c.imageSmoothingEnabled = false;
  c.textAlign = "center";
  let bg = terrain(b),
    blocks = 0;
  function paint(s: Sprite, x: number, y: number, h: number) {
    const art = spriteSheet(s);
    const w = Math.round((h * art.width) / art.height);
    c.drawImage(art, Math.round(x - w / 2), Math.round(y - h / 2), w, Math.round(h));
  }
  function drawBuilding(kind: number, p: number) {
    const n = kind === 5 || kind === 6 ? 2 : 1;
    const x = (xOf(p) + n / 2) * tile,
      y = (yOf(p) + n / 2) * tile;
    c.fillStyle = "#09091dbb";
    c.fillRect(x - 21 * n, y - 19 * n, 43 * n, 42 * n);
    paint(weapons[kind], x, y, 42 * n);
    if (kind === 5) {
      c.fillStyle = "#b6cbdf";
      c.fillRect(x - 32, y - 17, 64, 34);
      c.font = "bold 31px monospace";
      c.fillStyle = "#0a1121";
      c.fillText("BOB", x, y + 11);
    }
  }
  return (hover: number, kind: number, selected?: Tower) => {
    if (blocks !== b.blocks.size) {
      blocks = b.blocks.size;
      bg = terrain(b);
    }
    c.drawImage(bg, 0, 0);
    for (const p of b.blocks) drawBuilding(7, p);
    for (const t of b.towers) {
      drawBuilding(t.kind, t.p);
      const x = xOf(t.p) * tile,
        y = yOf(t.p) * tile;
      c.fillStyle = t.level === 3 ? "#ffab43" : "#55eaff";
      for (let j = 0; j < Math.min(2, t.level); j++) c.fillRect(x + 4 + j * 10, y + 39, 8, 6);
      if (t.kind < 5 && t.shots && experience(t) < threshold(t) && t.level < (t.kind === 4 ? 1 : 2)) {
        c.fillStyle = "#050b21";
        c.fillRect(x + 2, y + 42, 44, 6);
        c.fillStyle = "#91ff87";
        c.fillRect(x + 3, y + 43, Math.ceil(42 * experience(t) / threshold(t)), 4);
      }
      if (
        (t.kind < 5 && t.level < (t.kind === 4 ? 1 : 2) && experience(t) >= threshold(t)) ||
        (t.kind === 5 && !b.blockWait && !b.running)
      ) {
        c.fillStyle = "#13252c";
        c.fillRect(x + 29, y, 19, 19);
        c.fillStyle = "#91ff87";
        c.fillRect(x + 37, y + 3, 4, 13);
        c.fillRect(x + 32, y + 8, 14, 4);
      }
    }
    const p = kind >= 0 ? hover : (selected?.p ?? hover);
    if (p >= 0) {
      const k = kind >= 0 ? kind : selected?.kind;
      const color = kind >= 0 && b.invalid(kind, p) ? "#ff676d" : "#a8ffdf";
      const x = xOf(p) * tile,
        y = yOf(p) * tile,
        n = k === 5 || k === 6 ? 96 : 48;
      if (k !== undefined && k < 5) {
        const r = stats(k, selected?.level ?? 0).range;
        c.fillStyle = color + "15";
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(x + 24, y + 24, r * tile, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        // Mark road tiles whose centers are within firing range.
        c.fillStyle = color + "55";
        for (const q of b.map.road) {
          if (!Number.isFinite(b.flow[q]) || (xOf(q) - xOf(p)) ** 2 + (yOf(q) - yOf(p)) ** 2 > r ** 2) continue;
          c.fillRect(xOf(q) * tile + 5, yOf(q) * tile + 5, tile - 10, tile - 10);
        }
      }
      if (kind >= 0) {
        c.globalAlpha = 0.7;
        drawBuilding(kind, p);
        c.globalAlpha = 1;
      }
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.strokeRect(x + 2, y + 2, n - 4, n - 4);
    }
    for (const m of b.mobs) {
      const h = [40, 48, 40, 48, 40, 57, 54, 62, 70, 80][m.kind];
      const x = Math.min(side - h * 0.45, Math.max(h * 0.45, m.x * tile)),
        y = Math.max(h * 0.5 + 9, m.y * tile);
      const hop = m.freeze ? 0 : Math.sin(b.time * 14 + m.id) * 2;
      c.fillStyle = "#07061d80";
      c.beginPath();
      c.ellipse(x, y + 15, h * 0.4, 8, 0, 0, Math.PI * 2);
      c.fill();
      if (sprinting(m)) {
        const dx = xOf(m.p) - xOf(m.next), dy = yOf(m.p) - yOf(m.next);
        for (let i = 3; i >= 1; i--) {
          c.globalAlpha = (4 - i) * 0.15;
          paint(units[m.kind], x + dx * 14 * i, y + dy * 14 * i, h);
        }
        c.globalAlpha = 1;
      }
      paint(units[m.kind], x, y + hop, h);
      if (m.freeze || m.slow) {
        c.fillStyle = m.freeze ? "#60eaffaa" : "#77ccff55";
        c.fillRect(x - h * 0.45, y - h / 2, h * 0.9, h);
      }
      const top = Math.max(2, y - h / 2 - 9);
      if (m.shield > 0) {
        c.strokeStyle = "#78edff";
        c.fillStyle = "#39caff44";
        c.lineWidth = 4;
        c.beginPath();
        c.arc(x, y, h * 0.61, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        const shieldY = top < 9 ? top + 8 : top - 8;
        c.fillStyle = "#041e48";
        c.fillRect(x - h / 2, shieldY, h, 7);
        c.fillStyle = "#78edff";
        c.fillRect(x - h / 2 + 1, shieldY + 1, (h - 2) * m.shield / (m.max * shieldFraction), 5);
      }
      c.fillStyle = "#210b23";
      c.fillRect(x - h / 2, top, h, 7);
      c.fillStyle = sprinting(m) ? "#ffe768" : m.kind >= 7 ? "#ff6587" : "#8aff86";
      c.fillRect(x - h / 2 + 1, top + 1, ((h - 2) * m.hp) / m.max, 5);
    }
    for (const shell of b.shells) drawShell(c, shell);
    for (const e of b.effects) {
      const x = e.x * tile,
        y = e.y * tile;
      c.globalAlpha = Math.min(1, e.life * 10);
      if (e.kind === 0) {
        drawArrow(c, x, y, e.tx * tile, e.ty * tile, e.life, e.twin);
      } else if (e.kind === 2 || e.kind === 8) {
        impact(c, x, y, e.life, e.kind === 8);
      } else if (e.kind === 9) {
        const f = 1 - (e.life / 0.22) ** 2;
        const px = x + (e.tx * tile - x) * f;
        const py = y + (e.ty * tile - y) * f;
        c.fillStyle = "#6edcff";
        c.fillRect(px - 5, py - 5, 10, 10);
        c.fillStyle = "#fff";
        c.fillRect(px - 3, py - 3, 6, 6);
      } else if (e.kind === 4) {
        c.strokeStyle = "#5dbbff";
        c.beginPath();
        c.arc(x, y, (1 - e.life / 0.48) * tile * e.tx, 0, Math.PI * 2);
        c.lineWidth = 6;
        c.stroke();
      } else if (e.kind === 6) {
        const t = e.life / 0.35;
        c.fillStyle = "#ff74c8";
        c.fillRect(x * t + e.tx * tile * (1 - t), y * t + e.ty * tile * (1 - t), 9, 9);
      } else if (e.kind === 11) {
        dragonFire(c, x, y, e.life);
      } else if (e.kind === 10) {
        const top = y - 45 - (1.2 - e.life) * 55;
        c.globalAlpha = Math.min(1, e.life * 3);
        c.fillStyle = "#47102c";
        c.fillRect(side - 143, top, 138, 42);
        c.fillStyle = "#ff557a";
        c.fillRect(side - 10, top, 5, 42);
        c.font = "bold 28px monospace";
        c.fillStyle = "#ffd1df";
        c.fillText("-1 LIFE", side - 75, top + 31);
      } else if (e.kind !== 7) {
        const color = e.kind === 1 ? "#ff365c" : "#52ecff";
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(e.tx * tile, e.ty * tile);
        c.strokeStyle = color + "55";
        c.lineWidth = 12;
        c.stroke();
        c.strokeStyle = color;
        c.lineWidth = 6;
        c.stroke();
        c.strokeStyle = "#fff";
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = "#fff";
        c.fillRect(e.tx * tile - 4, e.ty * tile - 4, 9, 9);
      }
      if (e.text) {
        const f = 1 - e.life / 0.55;
        c.fillStyle = "#ffd45b";
        for (let i = 0; i < 7; i++) {
          const angle = i * Math.PI * 2 / 7;
          const d = 8 + Math.sqrt(f) * 32;
          const s = 7 * (1 - f);
          c.fillRect(x + d * Math.cos(angle), y + d * Math.sin(angle) + 22 * f * f, s, s);
        }
        c.font = "bold 23px monospace";
        c.strokeStyle = "#0e0e22";
        c.lineWidth = 5;
        const labelY = Math.max(22, y - 14 - f * 36);
        const margin = c.measureText(e.text).width / 2 + 3;
        const labelX = Math.min(side - margin, Math.max(margin, x));
        c.strokeText(e.text, labelX, labelY);
        c.fillStyle = "#ffde6e";
        c.fillText(e.text, labelX, labelY);
      }
      c.globalAlpha = 1;
    }
  };
}
