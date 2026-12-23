import { TILE, type Area, type Mote, type Prop, type Puff } from "./types";

export type Scene = {
  area: Area;
  x: number;
  y: number;
  yaw: number;
  dist: number;
  moving: boolean;
  time: number;
  camX: number;
  camY: number;
  scale: number;
  viewW: number;
  viewH: number;
  dpr: number;
  fade: number;
  shakeX: number;
  shakeY: number;
  keys: ReadonlySet<number>;
  keyCount: number;
  motes: Mote[];
  puffs: Puff[];
  dest: { x: number; y: number } | null;
  light: HTMLCanvasElement;
  lctx: CanvasRenderingContext2D;
};

const INK = "#140e0c";
const WOOD = "#3a2c22";
const GOLD = "#e4b15a";
const CREAM = "#f3efe6";
const BLOOD = "#9d2a36";
const SKIN = "#e8b894";

function hash(x: number, y: number) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function faText(s: string) {
  return s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);
}

function tile(area: Area, c: number, r: number) {
  if (c < 0 || r < 0 || c >= area.cols || r >= area.rows) return 1;
  return area.tiles[r * area.cols + c] ?? 1;
}

function solid(ctx: CanvasRenderingContext2D, fill: string, run: () => void, sw = 1.5) {
  ctx.beginPath();
  run();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = sw;
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.stroke();
}

function facing(yaw: number): "up" | "down" | "left" | "right" {
  const a = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  const deg = ((a * 180) / Math.PI + 360) % 360;
  if (deg >= 45 && deg < 135) return "left";
  if (deg >= 135 && deg < 225) return "down";
  if (deg >= 225 && deg < 315) return "right";
  return "up";
}

function lantern(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const f = 0.82 + Math.sin(time * 17) * 0.18;
  ctx.fillStyle = "#8a6a32";
  ctx.fillRect(x - 1, y - 13, 2, 4);
  solid(ctx, GOLD, () => ctx.roundRect(x - 5, y - 9, 10, 12, 2), 1.2);
  ctx.fillStyle = "#fff4d2";
  ctx.fillRect(x - 3.4, y - 7, 6.8, 8);
  ctx.fillStyle = `rgba(255, 206, 110, ${0.95 * f})`;
  ctx.beginPath();
  ctx.ellipse(x, y - 12, 2.2, 3.5 * f, 0, 0, Math.PI * 2);
  ctx.fill();
}

function arm(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 4.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(x2, y2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawFront(ctx: CanvasRenderingContext2D, step: number, time: number) {
  const liftL = Math.max(0, step) * 6;
  const liftR = Math.max(0, -step) * 6;
  const boot = (x: number, lift: number) => {
    solid(ctx, "#241810", () => ctx.roundRect(x - 4, -16 - lift, 8, 13, 3));
    solid(ctx, "#120c0a", () => ctx.ellipse(x, -3.2, 5.4, 2.8, 0, 0, Math.PI * 2), 1.2);
  };
  boot(-5.5, liftL);
  boot(5.5, liftR);
  solid(ctx, WOOD, () => {
    ctx.moveTo(-13, -41);
    ctx.quadraticCurveTo(-16, -24, -12, -16);
    ctx.lineTo(12, -16);
    ctx.quadraticCurveTo(16, -24, 13, -41);
    ctx.closePath();
  });
  ctx.fillStyle = "rgba(243,239,230,0.12)";
  ctx.fillRect(-3, -36, 3, 16);
  solid(ctx, BLOOD, () => ctx.roundRect(-9, -43, 18, 6, 2), 1.2);
  solid(ctx, BLOOD, () => {
    ctx.moveTo(4, -38);
    ctx.quadraticCurveTo(15, -30, 8, -20);
    ctx.quadraticCurveTo(5, -28, 1, -38);
    ctx.closePath();
  }, 1.2);
  const swing = step * 5;
  arm(ctx, -11, -34, -15, -23 + swing);
  arm(ctx, 11, -34, 16, -25 - swing * 0.4);
  lantern(ctx, 16, -25 - swing * 0.4, time);
  solid(ctx, SKIN, () => ctx.arc(0, -53, 10, 0, Math.PI * 2));
  solid(ctx, "#dfb08a", () => ctx.ellipse(-10.2, -52, 2.1, 2.8, 0, 0, Math.PI * 2), 1);
  solid(ctx, "#dfb08a", () => ctx.ellipse(10.2, -52, 2.1, 2.8, 0, 0, Math.PI * 2), 1);
  ctx.fillStyle = "#1b120e";
  ctx.beginPath();
  ctx.arc(0, -57, 10.2, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-9.5, -57, 19, 5);
  ctx.fillRect(-11, -55, 4, 9);
  ctx.fillRect(7, -55, 4, 9);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(-3.5, -52, 1.35, 1.7, 0, 0, Math.PI * 2);
  ctx.ellipse(3.5, -52, 1.35, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.fillRect(-4, -53.1, 1.1, 1.1);
  ctx.fillRect(2.7, -53.1, 1.1, 1.1);
  ctx.strokeStyle = "#1b120e";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(-5.4, -55.4);
  ctx.lineTo(-1.6, -54.8);
  ctx.moveTo(1.6, -54.8);
  ctx.lineTo(5.4, -55.4);
  ctx.moveTo(-2.1, -47.2);
  ctx.quadraticCurveTo(0, -46.1, 2.1, -47.2);
  ctx.stroke();
}

function drawBack(ctx: CanvasRenderingContext2D, step: number, time: number) {
  const liftL = Math.max(0, step) * 6;
  const liftR = Math.max(0, -step) * 6;
  solid(ctx, "#241810", () => ctx.roundRect(-9, -16 - liftL, 8, 13, 3));
  solid(ctx, "#241810", () => ctx.roundRect(1, -16 - liftR, 8, 13, 3));
  solid(ctx, "#120c0a", () => ctx.ellipse(-5, -3, 5.2, 2.7, 0, 0, Math.PI * 2), 1.2);
  solid(ctx, "#120c0a", () => ctx.ellipse(5, -3, 5.2, 2.7, 0, 0, Math.PI * 2), 1.2);
  solid(ctx, "#32261e", () => {
    ctx.moveTo(-13, -41);
    ctx.quadraticCurveTo(-15, -22, -11, -16);
    ctx.lineTo(11, -16);
    ctx.quadraticCurveTo(15, -22, 13, -41);
    ctx.closePath();
  });
  solid(ctx, BLOOD, () => ctx.roundRect(-8, -43, 16, 5, 2), 1.2);
  solid(ctx, "#1b120e", () => ctx.arc(0, -53, 10.4, 0, Math.PI * 2));
  arm(ctx, 11, -34, 15, -24);
  lantern(ctx, 16, -24, time);
}

function drawSide(ctx: CanvasRenderingContext2D, step: number, time: number) {
  const liftB = Math.max(0, -step) * 5;
  const liftF = Math.max(0, step) * 6;
  solid(ctx, "#2a1e16", () => ctx.roundRect(-3, -16 - liftB, 7, 12, 3));
  solid(ctx, "#120c0a", () => ctx.ellipse(1, -3.2, 5, 2.6, 0, 0, Math.PI * 2), 1.1);
  solid(ctx, "#1a120e", () => ctx.roundRect(2, -16 - liftF, 7, 12, 3));
  solid(ctx, "#120c0a", () => ctx.ellipse(8, -3.2 - liftF * 0.15, 5.2, 2.6, 0, 0, Math.PI * 2), 1.1);
  solid(ctx, WOOD, () => {
    ctx.moveTo(-8, -41);
    ctx.quadraticCurveTo(-11, -22, -6, -16);
    ctx.lineTo(8, -16);
    ctx.quadraticCurveTo(12, -24, 9, -41);
    ctx.closePath();
  });
  solid(ctx, BLOOD, () => ctx.roundRect(-5, -43, 13, 5, 2), 1.1);
  solid(ctx, SKIN, () => ctx.arc(1, -53, 9.2, 0, Math.PI * 2));
  solid(ctx, "#dfb08a", () => ctx.ellipse(9, -51, 2.5, 1.8, 0, 0, Math.PI * 2), 1);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(4, -54, 1.25, 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b120e";
  ctx.beginPath();
  ctx.arc(-1, -57, 9.4, Math.PI * 0.85, Math.PI * 1.9);
  ctx.fill();
  arm(ctx, 4, -34, 12, -26);
  lantern(ctx, 13, -26, time);
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  yaw: number,
  dist: number,
  time: number,
  moving: boolean,
) {
  const phase = dist * 0.105;
  const step = moving ? Math.sin(phase) : 0;
  const bob = moving ? Math.sin(phase * 2) * 1.5 : Math.sin(time * 2.3) * 0.7;
  const dir = facing(yaw);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.ellipse(0, 3, 14, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(1.28, 1.28);
  if (dir === "left") ctx.scale(-1, 1);
  if (dir === "up") drawBack(ctx, step, time);
  else if (dir === "down") drawFront(ctx, step, time);
  else drawSide(ctx, step, time);
  ctx.restore();
}

function drawFloor(ctx: CanvasRenderingContext2D, area: Area, c: number, r: number) {
  const x = c * TILE;
  const y = r * TILE;
  const kind = tile(area, c, r);
  if (kind === 1) return;
  if (kind === 3) {
    ctx.fillStyle = "#6e2430";
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = "rgba(228,177,90,0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + TILE / 2, y + 7);
    ctx.lineTo(x + TILE - 8, y + TILE / 2);
    ctx.lineTo(x + TILE / 2, y + TILE - 7);
    ctx.lineTo(x + 8, y + TILE / 2);
    ctx.closePath();
    ctx.stroke();
    return;
  }
  const n = hash(c, r);
  const shade = n > 0.5 ? "#3d2e22" : "#34281e";
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 16, y);
  ctx.lineTo(x + 16, y + TILE);
  ctx.moveTo(x + 32, y);
  ctx.lineTo(x + 32, y + TILE);
  ctx.stroke();
  if (n > 0.82) {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.ellipse(x + 10 + n * 20, y + 20, 2.2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWall(ctx: CanvasRenderingContext2D, area: Area, c: number, r: number) {
  const x = c * TILE;
  const y = r * TILE;
  ctx.fillStyle = "#14121a";
  ctx.fillRect(x, y, TILE, TILE);
  ctx.strokeStyle = "#2c2836";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 3, y + 3, TILE / 2 - 6, TILE / 2 - 6);
  ctx.strokeRect(x + TILE / 2 + 2, y + TILE / 2 + 2, TILE / 2 - 7, TILE / 2 - 7);
  const south = tile(area, c, r + 1);
  if (south === 0 || south === 2 || south === 3) {
    ctx.fillStyle = "#3a2e22";
    ctx.fillRect(x, y + TILE - 7, TILE, 7);
    ctx.fillStyle = GOLD;
    ctx.fillRect(x, y + TILE - 8, TILE, 2);
  }
}

function drawDoor(
  ctx: CanvasRenderingContext2D,
  area: Area,
  c: number,
  r: number,
  keys: ReadonlySet<number>,
) {
  const x = c * TILE;
  const y = r * TILE;
  const mark = area.doors.find((d) => d.c === c && d.r === r);
  const open = mark?.exit || (mark?.room != null && keys.has(mark.room));
  ctx.fillStyle = "#0c0908";
  ctx.fillRect(x + 5, y - 10, TILE - 10, TILE + 8);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4, y - 12, TILE - 8, TILE + 10);
  if (!open) {
    ctx.fillStyle = "#5a3a22";
    ctx.fillRect(x + 8, y - 6, TILE - 16, TILE);
    ctx.strokeStyle = "#2a1a10";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 12, y, TILE - 24, 16);
    ctx.strokeRect(x + 12, y + 20, TILE - 24, 16);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(x + TILE - 14, y + 18, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#5a3a22";
    ctx.fillRect(x + 7, y - 6, 8, TILE);
    ctx.fillRect(x + TILE - 15, y - 6, 8, TILE);
    ctx.fillStyle = "rgba(228,177,90,0.35)";
    ctx.fillRect(x + 16, y - 2, TILE - 32, TILE - 8);
  }
  if (mark) {
    ctx.fillStyle = "#1a120c";
    ctx.fillRect(x + TILE / 2 - 12, y - 8, 24, 13);
    ctx.fillStyle = GOLD;
    ctx.font = "700 11px Vazirmatn, Tahoma, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.direction = "rtl";
    ctx.fillText(faText(mark.label), x + TILE / 2, y - 1);
  }
}

function drawFinaleDoor(ctx: CanvasRenderingContext2D, open: boolean, time: number) {
  const x = 4 * TILE;
  const y = 2;
  const w = 3 * TILE;
  const h = TILE + 20;
  ctx.fillStyle = "#1a0c10";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = BLOOD;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 8, y + 8, w - 16, h - 14);
  if (!open) {
    ctx.fillStyle = "#4a2428";
    ctx.fillRect(x + 14, y + 12, w / 2 - 18, h - 24);
    ctx.fillRect(x + w / 2 + 4, y + 12, w / 2 - 18, h - 24);
    ctx.strokeStyle = GOLD;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h / 2 - 8);
    ctx.lineTo(x + w / 2, y + 16);
    ctx.stroke();
  } else {
    const g = 0.45 + Math.sin(time * 3) * 0.15;
    ctx.fillStyle = `rgba(228,177,90,${g})`;
    ctx.fillRect(x + w / 2 - 8, y + 14, 16, h - 28);
  }
  ctx.fillStyle = CREAM;
  ctx.font = "700 13px Vazirmatn, Tahoma, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.direction = "rtl";
  ctx.fillText("در نهایی", x + w / 2, y + h - 8);
}

function drawProp(ctx: CanvasRenderingContext2D, p: Prop, time: number, pulse: boolean) {
  const { x, y } = p;
  const flick = 0.85 + Math.sin(time * 11 + x) * 0.15;
  switch (p.kind) {
    case "candle": {
      solid(ctx, "#2a2118", () => ctx.roundRect(x - 4, y - 22, 8, 18, 2), 1.2);
      ctx.fillStyle = `rgba(255, 200, 110, ${flick})`;
      ctx.beginPath();
      ctx.ellipse(x, y - 26, 2.4, 4 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "lectern": {
      if (pulse) {
        ctx.strokeStyle = `rgba(228,177,90,${0.35 + Math.sin(time * 3) * 0.35})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y + 4, 18 + Math.sin(time * 3) * 3, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      solid(ctx, "#4a3424", () => {
        ctx.moveTo(x - 16, y - 6);
        ctx.lineTo(x + 16, y - 6);
        ctx.lineTo(x + 10, y + 2);
        ctx.lineTo(x - 10, y + 2);
        ctx.closePath();
      });
      solid(ctx, "#3a2a1c", () => ctx.roundRect(x - 4, y - 20, 8, 16, 1), 1);
      solid(ctx, CREAM, () => ctx.roundRect(x - 12, y - 28, 24, 12, 2), 1.2);
      ctx.strokeStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(x, y - 26);
      ctx.lineTo(x, y - 18);
      ctx.stroke();
      break;
    }
    case "portrait": {
      solid(ctx, GOLD, () => ctx.roundRect(x - 14, y - 36, 28, 34, 2), 1.4);
      ctx.fillStyle = "#1a1420";
      ctx.fillRect(x - 10, y - 32, 20, 26);
      ctx.fillStyle = "#3a2a28";
      ctx.beginPath();
      ctx.ellipse(x, y - 22, 5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#241c22";
      ctx.fillRect(x - 7, y - 16, 14, 8);
      break;
    }
    case "rug":
      break;
    case "globe": {
      solid(ctx, "#3a2e22", () => ctx.roundRect(x - 10, y - 8, 20, 8, 2), 1);
      solid(ctx, "#d7c4a4", () => ctx.arc(x, y - 20, 12, 0, Math.PI * 2));
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y - 20, 5, 12, 0, 0, Math.PI * 2);
      ctx.moveTo(x - 12, y - 20);
      ctx.lineTo(x + 12, y - 20);
      ctx.stroke();
      break;
    }
    case "clock": {
      solid(ctx, "#3a2a1c", () => ctx.roundRect(x - 10, y - 40, 20, 36, 3));
      solid(ctx, CREAM, () => ctx.arc(x, y - 28, 7, 0, Math.PI * 2), 1);
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(x, y - 28);
      ctx.lineTo(x, y - 33);
      ctx.moveTo(x, y - 28);
      ctx.lineTo(x + 4, y - 26);
      ctx.stroke();
      break;
    }
    case "stones": {
      solid(ctx, "#3a343c", () => ctx.ellipse(x - 6, y - 8, 10, 7, -0.3, 0, Math.PI * 2));
      solid(ctx, "#2a262e", () => ctx.ellipse(x + 7, y - 6, 8, 6, 0.4, 0, Math.PI * 2));
      solid(ctx, "#4a4450", () => ctx.ellipse(x, y - 14, 7, 6, 0, 0, Math.PI * 2));
      break;
    }
    case "barrel": {
      solid(ctx, "#5a3e28", () => ctx.roundRect(x - 11, y - 22, 22, 20, 4));
      ctx.strokeStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(x - 11, y - 16);
      ctx.lineTo(x + 11, y - 16);
      ctx.moveTo(x - 11, y - 8);
      ctx.lineTo(x + 11, y - 8);
      ctx.stroke();
      solid(ctx, "#6a4c30", () => ctx.ellipse(x, y - 22, 11, 4, 0, 0, Math.PI * 2), 1);
      break;
    }
    case "plant": {
      solid(ctx, GOLD, () => {
        ctx.moveTo(x - 8, y - 4);
        ctx.lineTo(x + 8, y - 4);
        ctx.lineTo(x + 6, y + 2);
        ctx.lineTo(x - 6, y + 2);
        ctx.closePath();
      }, 1);
      solid(ctx, "#243028", () => ctx.ellipse(x, y - 16, 10, 12, 0, 0, Math.PI * 2));
      solid(ctx, "#1c2820", () => ctx.ellipse(x - 8, y - 12, 6, 8, -0.5, 0, Math.PI * 2), 1);
      break;
    }
    case "owl": {
      solid(ctx, "#3a342c", () => ctx.ellipse(x, y - 16, 10, 14, 0, 0, Math.PI * 2));
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(x - 4, y - 18, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 18, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x - 4, y - 18, 1, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 18, 1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "board": {
      solid(ctx, "#3a2e22", () => ctx.roundRect(x - 14, y - 32, 28, 26, 2));
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 14);
      ctx.lineTo(x - 8, y - 24);
      ctx.lineTo(x - 2, y - 18);
      ctx.lineTo(x + 4, y - 26);
      ctx.lineTo(x + 8, y - 16);
      ctx.stroke();
      break;
    }
    case "scales": {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x, y - 28);
      ctx.moveTo(x - 14, y - 24);
      ctx.lineTo(x + 14, y - 24);
      ctx.stroke();
      solid(ctx, "#c4a35a", () => ctx.ellipse(x - 14, y - 16, 6, 3, 0, 0, Math.PI * 2), 1);
      solid(ctx, "#c4a35a", () => ctx.ellipse(x + 14, y - 16, 6, 3, 0, 0, Math.PI * 2), 1);
      break;
    }
    case "throne": {
      solid(ctx, BLOOD, () => ctx.roundRect(x - 12, y - 34, 24, 28, 4));
      solid(ctx, GOLD, () => ctx.roundRect(x - 14, y - 8, 28, 8, 2), 1.2);
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(x, y - 28, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "easel": {
      ctx.strokeStyle = "#4a3828";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x - 10, y);
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x + 10, y);
      ctx.moveTo(x, y - 18);
      ctx.lineTo(x + 6, y - 4);
      ctx.stroke();
      solid(ctx, CREAM, () => ctx.roundRect(x - 10, y - 36, 20, 16, 1), 1);
      ctx.fillStyle = BLOOD;
      ctx.fillRect(x - 4, y - 32, 8, 8);
      break;
    }
    case "swords": {
      ctx.strokeStyle = "#c8ccd4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 4);
      ctx.lineTo(x + 8, y - 30);
      ctx.moveTo(x + 10, y - 4);
      ctx.lineTo(x - 8, y - 30);
      ctx.stroke();
      ctx.strokeStyle = GOLD;
      ctx.strokeRect(x - 12, y - 8, 24, 6);
      break;
    }
    case "papers": {
      solid(ctx, "#e7dcc8", () => ctx.roundRect(x - 12, y - 8, 22, 8, 1), 1);
      solid(ctx, CREAM, () => ctx.roundRect(x - 14, y - 16, 24, 10, 1), 1);
      solid(ctx, "#f6efe2", () => ctx.roundRect(x - 11, y - 24, 22, 10, 1), 1);
      ctx.fillStyle = BLOOD;
      ctx.beginPath();
      ctx.arc(x + 4, y - 19, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "seal": {
      if (pulse) {
        ctx.strokeStyle = `rgba(228,177,90,${0.4 + Math.sin(time * 2.5) * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 26, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      solid(ctx, "#2a2630", () => ctx.roundRect(x - 16, y - 10, 32, 12, 3));
      solid(ctx, GOLD, () => ctx.arc(x, y - 22, 10, 0, Math.PI * 2), 1.4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y - 24, 3, Math.PI, 0);
      ctx.lineTo(x + 3, y - 18);
      ctx.lineTo(x - 3, y - 18);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    default:
      break;
  }
}

export function renderScene(s: Scene, ctx: CanvasRenderingContext2D) {
  const { area, viewW: w, viewH: h, dpr, scale } = s;
  if (w < 2 || h < 2) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#07060a";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(s.shakeX, s.shakeY);
  ctx.scale(scale, scale);
  ctx.translate(-s.camX, -s.camY);
  ctx.lineCap = "round";

  const viewWorldW = w / scale;
  const viewWorldH = h / scale;
  const c0 = Math.max(0, Math.floor(s.camX / TILE) - 1);
  const r0 = Math.max(0, Math.floor(s.camY / TILE) - 1);
  const c1 = Math.min(area.cols - 1, Math.floor((s.camX + viewWorldW) / TILE) + 1);
  const r1 = Math.min(area.rows - 1, Math.floor((s.camY + viewWorldH) / TILE) + 1);

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) drawFloor(ctx, area, c, r);
  }
  for (const p of area.props) {
    if (p.kind !== "rug") continue;
    ctx.fillStyle = "rgba(110,36,48,0.85)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 54, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const k = tile(area, c, r);
      if (k === 1) drawWall(ctx, area, c, r);
    }
  }
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (tile(area, c, r) === 2) drawDoor(ctx, area, c, r, s.keys);
    }
  }
  if (area.id === "hall") drawFinaleDoor(ctx, s.keyCount >= 12, s.time);

  if (s.dest) {
    ctx.strokeStyle = `rgba(228,177,90,${0.45 + Math.sin(s.time * 6) * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(s.dest.x, s.dest.y, 8, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const book = area.interacts.find((i) => i.kind === "lectern");
  const bookPulse = book ? !s.keys.has(book.room) : false;
  const sealPulse = s.keyCount >= 12;

  type Item = { y: number; paint: () => void };
  const items: Item[] = [];
  for (const p of area.props) {
    if (p.kind === "rug") continue;
    const pulse = p.kind === "lectern" ? bookPulse : p.kind === "seal" ? sealPulse : false;
    items.push({ y: p.y, paint: () => drawProp(ctx, p, s.time, pulse) });
  }
  items.push({
    y: s.y,
    paint: () => drawHero(ctx, s.x, s.y, s.yaw, s.dist, s.time, s.moving),
  });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.paint();

  for (const m of s.motes) {
    ctx.fillStyle = `rgba(243,239,230,${m.a})`;
    ctx.fillRect(m.x, m.y, 1.6, 1.6);
  }
  for (const p of s.puffs) {
    ctx.fillStyle = `rgba(80,60,40,${p.life})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  const lights: { x: number; y: number; r: number }[] = [
    { x: s.x + 10, y: s.y - 28, r: 240 },
  ];
  for (const p of area.props) {
    if (p.kind === "candle") lights.push({ x: p.x, y: p.y - 20, r: 150 });
    if (p.kind === "seal") lights.push({ x: p.x, y: p.y - 10, r: 170 });
  }
  for (const d of area.doors) {
    if (d.room != null && s.keys.has(d.room)) {
      lights.push({ x: (d.c + 0.5) * TILE, y: (d.r + 0.5) * TILE, r: 90 });
    }
  }

  const light = s.light;
  const lw = Math.max(1, Math.floor(w));
  const lh = Math.max(1, Math.floor(h));
  if (light.width !== lw || light.height !== lh) {
    light.width = lw;
    light.height = lh;
  }
  const g = s.lctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, lw, lh);
  g.fillStyle = "rgba(5,4,10,0.7)";
  g.fillRect(0, 0, lw, lh);
  g.globalCompositeOperation = "destination-out";
  for (const L of lights) {
    const sx = (L.x - s.camX) * scale + s.shakeX;
    const sy = (L.y - s.camY) * scale + s.shakeY;
    const rad = L.r * scale;
    const grad = g.createRadialGradient(sx, sy, rad * 0.08, sx, sy, rad);
    grad.addColorStop(0, "rgba(0,0,0,0.95)");
    grad.addColorStop(0.5, "rgba(0,0,0,0.55)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(sx, sy, rad, 0, Math.PI * 2);
    g.fill();
  }
  g.globalCompositeOperation = "source-over";

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(light, 0, 0, w, h);

  ctx.globalCompositeOperation = "lighter";
  const px = (s.x - s.camX) * scale + s.shakeX;
  const py = (s.y - 30 - s.camY) * scale + s.shakeY;
  const warm = ctx.createRadialGradient(px, py, 0, px, py, 90 * scale);
  warm.addColorStop(0, "rgba(255, 190, 90, 0.18)");
  warm.addColorStop(1, "rgba(255, 170, 60, 0)");
  ctx.fillStyle = warm;
  ctx.beginPath();
  ctx.arc(px, py, 90 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  if (s.fade > 0.01) {
    ctx.fillStyle = `rgba(0,0,0,${s.fade})`;
    ctx.fillRect(0, 0, w, h);
  }
}
