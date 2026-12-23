import { QUESTIONS, type Question } from "./questions";
import { renderScene, type Scene } from "./draw";
import { TILE, type Area, type Hud, type Interact, type Mote, type Puff, type Trigger } from "./types";
import { SPAWN_X, SPAWN_Y, buildAreas } from "./world";

const SAVE_KEY = "cursed-mansion-v1";
const SPEED = 188;
const RADIUS = 12;

type Save = {
  v: 1;
  keys: number[];
  xp: number;
  correct: number;
  wrong: number;
  startTime: number | null;
  escaped: boolean;
};

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i];
    a[i] = a[j]!;
    a[j] = t!;
  }
  return a;
}

function fa(n: number) {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getX?: () => number;
      getY?: () => number;
      setKeys?: (codes: string[]) => void;
    };
  }
}

export class Mansion {
  readonly keysDown = new Set<string>();
  hud: Hud;
  playing = false;
  paused = false;

  onPuzzle?: (room: number, questions: Question[]) => void;
  onBoss?: (questions: Question[]) => void;
  onEscape?: () => void;
  onEnter?: (title: string, subtitle: string) => void;
  onToast?: (message: string) => void;
  onStep?: () => void;

  private readonly areas: Record<string, Area>;
  private area: Area;
  private x = SPAWN_X;
  private y = SPAWN_Y;
  private yaw = Math.PI;
  private vx = 0;
  private vy = 0;
  private dist = 0;
  private stickX = 0;
  private stickY = 0;
  private injected: Set<string> | null = null;
  private dest: { x: number; y: number } | null = null;
  private owned = new Set<number>();
  private xp = 0;
  private correct = 0;
  private wrong = 0;
  private startTime: number | null = null;
  private escaped = false;
  private time = 0;
  private doorCd = 0;
  private fade = 0;
  private fadeDir: -1 | 0 | 1 = 0;
  private pending: { to: string; sx: number; sy: number } | null = null;
  private camX = 0;
  private camY = 0;
  private camReady = false;
  private viewW = 0;
  private viewH = 0;
  private dpr = 1;
  private scale = 1;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private reduce = false;
  private stepAcc = 0;
  private toastAt = 0;
  private lastToast = "";
  private motes: Mote[] = [];
  private puffs: Puff[] = [];
  private readonly light: HTMLCanvasElement;
  private readonly lctx: CanvasRenderingContext2D;
  private readonly scene: Scene;

  constructor() {
    this.areas = buildAreas();
    this.area = this.areas.hall ?? buildAreas().hall!;
    this.reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.light = document.createElement("canvas");
    const lctx = this.light.getContext("2d");
    if (!lctx) throw new Error("canvas");
    this.lctx = lctx;
    this.hud = {
      rev: 0,
      title: this.area.title,
      subtitle: this.area.subtitle,
      keys: 0,
      near: null,
      xp: 0,
      correct: 0,
      wrong: 0,
      minutes: 0,
      escaped: false,
      hasProgress: false,
      areaId: this.area.id,
    };
    this.scene = {
      area: this.area,
      x: this.x,
      y: this.y,
      yaw: 0,
      dist: 0,
      moving: false,
      time: 0,
      camX: 0,
      camY: 0,
      scale: 1,
      viewW: 1,
      viewH: 1,
      dpr: 1,
      fade: 0,
      shakeX: 0,
      shakeY: 0,
      keys: this.owned,
      keyCount: 0,
      motes: this.motes,
      puffs: this.puffs,
      dest: null,
      light: this.light,
      lctx: this.lctx,
    };
    this.load();
    this.seedMotes();
    this.sync(true);
    this.attachProbe();
  }

  dispose() {
    if (typeof window !== "undefined") delete window.__controlsTest;
  }

  resize(w: number, h: number, dpr: number) {
    this.viewW = w;
    this.viewH = h;
    this.dpr = dpr;
    if (w < 10 || h < 10) return;
    this.scale = Math.max(1, Math.min(1.75, Math.min(w / 520, h / 340)));
  }

  setStick(x: number, y: number) {
    this.stickX = x;
    this.stickY = y;
  }

  start() {
    this.playing = true;
    this.paused = false;
    if (!this.startTime) this.startTime = Date.now();
    this.persist();
    this.fade = 1;
    this.fadeDir = -1;
    this.onEnter?.(this.area.title, this.area.subtitle);
    this.sync(true);
  }

  reset() {
    this.owned.clear();
    this.xp = 0;
    this.correct = 0;
    this.wrong = 0;
    this.startTime = null;
    this.escaped = false;
    this.playing = false;
    this.paused = false;
    this.dest = null;
    this.injected = null;
    this.fade = 0;
    this.fadeDir = 0;
    this.pending = null;
    this.yaw = Math.PI;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    this.enter("hall", SPAWN_X, SPAWN_Y, false);
  }

  resume() {
    this.paused = false;
    this.dest = null;
  }

  shake(n: number) {
    if (!this.reduce) this.shakeMag = Math.min(8, this.shakeMag + n);
  }

  grantRoom(room: number, correct: number, total: number) {
    this.owned.add(room);
    this.correct += correct;
    this.wrong += Math.max(0, total - correct);
    this.xp += correct * 10 + 50;
    this.paused = true;
    this.persist();
    this.sync(true);
  }

  finishBoss(correct: number, total: number) {
    this.correct += correct;
    this.wrong += Math.max(0, total - correct);
    this.xp += correct * 10;
    const win = total > 0 && correct / total >= 0.6;
    if (win) {
      this.xp += 200;
      this.escaped = true;
    }
    this.paused = true;
    this.persist();
    this.sync(true);
    return win;
  }

  bossSet() {
    return shuffle(Object.values(QUESTIONS).flat()).slice(0, 15);
  }

  click(sx: number, sy: number) {
    if (!this.playing || this.paused || this.fadeDir !== 0) return;
    const wx = (sx - this.shakeX) / this.scale + this.camX;
    const wy = (sy - this.shakeY) / this.scale + this.camY;
    const hit = this.nearest(36, wx, wy);
    if (hit && Math.hypot(hit.x - this.x, hit.y - this.y) <= hit.r + 6) {
      this.use(hit);
      return;
    }
    if (hit) {
      this.dest = { x: hit.x, y: hit.y + 36 };
      return;
    }
    this.dest = { x: wx, y: wy };
  }

  interact() {
    if (!this.playing || this.paused || this.fadeDir === 1) return;
    const hit = this.nearest(70);
    if (hit) {
      this.use(hit);
      return;
    }
    let best: Trigger | null = null;
    let bestD = 64;
    for (const t of this.area.triggers) {
      const d = Math.hypot(t.x - this.x, t.y - this.y);
      if (d < bestD) {
        best = t;
        bestD = d;
      }
    }
    if (best) this.tryTrigger(best);
  }

  frame(dt: number) {
    this.time += dt;
    if (!this.reduce) {
      this.shakeMag = Math.max(0, this.shakeMag - dt * 22);
      this.shakeX = Math.sin(this.time * 42) * this.shakeMag;
      this.shakeY = Math.cos(this.time * 35) * this.shakeMag;
    }
    if (this.doorCd > 0) this.doorCd -= dt;
    this.stepFade(dt);
    this.stepMotes(dt);
    if (this.playing && !this.paused && this.fadeDir !== 1 && this.viewW > 10) {
      this.stepMove(dt);
    } else {
      this.vx = 0;
      this.vy = 0;
    }
    this.updateCamera(dt);
    this.sync(false);
  }

  draw(ctx: CanvasRenderingContext2D) {
    const moving = Math.hypot(this.vx, this.vy) > 12;
    this.scene.area = this.area;
    this.scene.x = this.x;
    this.scene.y = this.y;
    this.scene.yaw = this.yaw;
    this.scene.dist = this.dist;
    this.scene.moving = moving;
    this.scene.time = this.time;
    this.scene.camX = this.camX;
    this.scene.camY = this.camY;
    this.scene.scale = this.scale;
    this.scene.viewW = this.viewW;
    this.scene.viewH = this.viewH;
    this.scene.dpr = this.dpr;
    this.scene.fade = this.fade;
    this.scene.shakeX = this.shakeX;
    this.scene.shakeY = this.shakeY;
    this.scene.keys = this.owned;
    this.scene.keyCount = this.owned.size;
    this.scene.motes = this.motes;
    this.scene.puffs = this.puffs;
    this.scene.dest = this.playing && !this.paused ? this.dest : null;
    renderScene(this.scene, ctx);
  }

  private attachProbe() {
    if (!import.meta.env.DEV || typeof window === "undefined") return;
    window.__controlsTest = {
      getYaw: () => this.yaw,
      getSpeed: () => Math.hypot(this.vx, this.vy),
      getX: () => this.x,
      getY: () => this.y,
      setKeys: (codes: string[]) => {
        this.injected = new Set(codes);
      },
    };
  }

  private activeKeys() {
    return this.injected ?? this.keysDown;
  }

  private blocked(px: number, py: number) {
    const mapW = this.area.cols * TILE;
    const mapH = this.area.rows * TILE;
    if (px - RADIUS < 0 || py - RADIUS < 0 || px + RADIUS > mapW || py + RADIUS > mapH) return true;
    for (const s of this.area.solids) {
      const cx = Math.max(s.x, Math.min(px, s.x + s.w));
      const cy = Math.max(s.y, Math.min(py, s.y + s.h));
      const dx = px - cx;
      const dy = py - cy;
      if (dx * dx + dy * dy < RADIUS * RADIUS) return true;
    }
    return false;
  }

  private stepMove(dt: number) {
    let ix = this.stickX;
    let iy = this.stickY;
    const keys = this.activeKeys();
    if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    const direct = len > 0.12;
    if (direct) this.dest = null;

    let mx = 0;
    let my = 0;
    if (direct) {
      mx = ix * SPEED;
      my = iy * SPEED;
    } else if (this.dest) {
      const dx = this.dest.x - this.x;
      const dy = this.dest.y - this.y;
      const dl = Math.hypot(dx, dy);
      if (dl < 8) this.dest = null;
      else {
        mx = (dx / dl) * SPEED;
        my = (dy / dl) * SPEED;
      }
    }

    const ox = this.x;
    const oy = this.y;
    if (mx !== 0 && !this.blocked(this.x + mx * dt, this.y)) this.x += mx * dt;
    if (my !== 0 && !this.blocked(this.x, this.y + my * dt)) this.y += my * dt;
    if (dt > 0) {
      this.vx = (this.x - ox) / dt;
      this.vy = (this.y - oy) / dt;
    }
    const sp = Math.hypot(this.vx, this.vy);
    if (sp > 8) {
      this.dist += sp * dt;
      const target = Math.atan2(-this.vx, -this.vy);
      let d = target - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 14);
      this.stepAcc += sp * dt;
      if (this.stepAcc > 46) {
        this.stepAcc = 0;
        this.puffs.push({ x: this.x + (Math.random() - 0.5) * 6, y: this.y, life: 0.35 });
        if (this.puffs.length > 24) this.puffs.shift();
        this.onStep?.();
      }
    }
    if (this.doorCd <= 0) this.checkTriggers();
  }

  private checkTriggers() {
    for (const t of this.area.triggers) {
      const dx = this.x - t.x;
      const dy = this.y - t.y;
      if (dx * dx + dy * dy <= t.r * t.r) {
        this.tryTrigger(t);
        return;
      }
    }
  }

  private tryTrigger(t: Trigger) {
    if (t.kind === "finale" && this.owned.size < 12) {
      this.y = Math.max(this.y, 2.2 * TILE);
      this.toast(`در نهایی قفل است. ${fa(this.owned.size)} از ۱۲ کلید.`);
      return;
    }
    if (this.fadeDir !== 0 || this.doorCd > 0) return;
    this.pending = { to: t.to, sx: t.sx, sy: t.sy };
    this.fadeDir = 1;
    this.dest = null;
  }

  private stepFade(dt: number) {
    if (this.fadeDir === 1) {
      this.fade = Math.min(1, this.fade + dt * 5);
      if (this.fade >= 1 && this.pending) {
        const p = this.pending;
        this.pending = null;
        this.enter(p.to, p.sx, p.sy, true);
        this.fadeDir = -1;
        this.doorCd = 0.72;
      }
    } else if (this.fadeDir === -1) {
      this.fade = Math.max(0, this.fade - dt * 3.2);
      if (this.fade <= 0) this.fadeDir = 0;
    }
  }

  private enter(id: string, x: number, y: number, announce: boolean) {
    const next = this.areas[id];
    if (!next) return;
    this.area = next;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.dest = null;
    this.camReady = false;
    this.seedMotes();
    if (announce && this.playing) this.onEnter?.(next.title, next.subtitle);
    this.sync(true);
  }

  private nearest(max: number, px = this.x, py = this.y) {
    let best: Interact | null = null;
    let bestD = max;
    for (const it of this.area.interacts) {
      const d = Math.hypot(it.x - px, it.y - py);
      if (d < bestD) {
        best = it;
        bestD = d;
      }
    }
    return best;
  }

  private use(it: Interact) {
    this.dest = null;
    if (it.kind === "lectern") {
      if (this.owned.has(it.room)) {
        this.toast("کلید این اتاق پیش توست.");
        return;
      }
      const list = QUESTIONS[it.room];
      if (!list) return;
      this.paused = true;
      this.onPuzzle?.(it.room, shuffle(list));
      return;
    }
    if (this.escaped) {
      this.paused = true;
      this.onEscape?.();
      return;
    }
    if (this.owned.size < 12) {
      this.toast(`مهر نهایی بسته است. ${fa(12 - this.owned.size)} کلید دیگر لازم است.`);
      return;
    }
    this.paused = true;
    this.onBoss?.(this.bossSet());
  }

  private updateCamera(dt: number) {
    if (this.viewW < 10 || this.scale <= 0) return;
    const viewW = this.viewW / this.scale;
    const viewH = this.viewH / this.scale;
    const mapW = this.area.cols * TILE;
    const mapH = this.area.rows * TILE;
    const anchor = this.playing ? 0.48 : 0.3;
    let tx = this.x - viewW / 2;
    let ty = this.y - viewH * anchor;
    if (mapW <= viewW) tx = (mapW - viewW) / 2;
    else tx = Math.max(0, Math.min(mapW - viewW, tx));
    if (mapH <= viewH) ty = (mapH - viewH) / 2;
    else ty = Math.max(0, Math.min(mapH - viewH, ty));
    if (!this.camReady || this.reduce) {
      this.camX = tx;
      this.camY = ty;
      this.camReady = true;
      return;
    }
    const k = Math.min(1, dt * 8);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
  }

  private seedMotes() {
    const list: Mote[] = [];
    const w = this.area.cols * TILE;
    const h = this.area.rows * TILE;
    for (let i = 0; i < 28; i++) {
      list.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 6,
        vy: -4 - Math.random() * 8,
        a: 0.15 + Math.random() * 0.35,
      });
    }
    this.motes = list;
    this.puffs = [];
  }

  private stepMotes(dt: number) {
    const w = this.area.cols * TILE;
    const h = this.area.rows * TILE;
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 0) m.x += w;
      if (m.x > w) m.x -= w;
      if (m.y < 0) m.y += h;
    }
    for (const p of this.puffs) p.life -= dt;
    this.puffs = this.puffs.filter((p) => p.life > 0);
  }

  private toast(message: string) {
    if (message === this.lastToast && this.time < this.toastAt) return;
    this.lastToast = message;
    this.toastAt = this.time + 2.8;
    this.onToast?.(message);
  }

  private sync(force: boolean) {
    const near = this.computeNear();
    const minutes = this.startTime ? Math.floor((Date.now() - this.startTime) / 60000) : 0;
    const h = this.hud;
    if (
      !force &&
      h.near === near &&
      h.keys === this.owned.size &&
      h.title === this.area.title &&
      h.xp === this.xp &&
      h.escaped === this.escaped &&
      h.minutes === minutes &&
      h.correct === this.correct &&
      h.areaId === this.area.id
    ) {
      return;
    }
    this.hud = {
      rev: h.rev + 1,
      title: this.area.title,
      subtitle: this.area.subtitle,
      keys: this.owned.size,
      near,
      xp: this.xp,
      correct: this.correct,
      wrong: this.wrong,
      minutes,
      escaped: this.escaped,
      hasProgress: this.owned.size > 0 || this.escaped || this.xp > 0,
      areaId: this.area.id,
    };
  }

  private computeNear() {
    if (!this.playing || this.paused) return null;
    const hit = this.nearest(72);
    if (hit) {
      if (hit.kind === "lectern" && this.owned.has(hit.room)) return "این اتاق باز شده";
      if (hit.kind === "seal" && this.owned.size < 12) {
        return `مهر نهایی — ${fa(this.owned.size)} از ۱۲`;
      }
      return hit.label;
    }
    const fin = this.area.triggers.find((t) => t.kind === "finale");
    if (fin && this.owned.size < 12 && Math.hypot(this.x - fin.x, this.y - fin.y) < 88) {
      return `در نهایی — ${fa(this.owned.size)} از ۱۲ کلید`;
    }
    return null;
  }

  private load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as Save;
      if (!data || data.v !== 1) return;
      this.owned.clear();
      for (const id of data.keys ?? []) this.owned.add(id);
      this.xp = data.xp ?? 0;
      this.correct = data.correct ?? 0;
      this.wrong = data.wrong ?? 0;
      this.startTime = data.startTime ?? null;
      this.escaped = Boolean(data.escaped);
    } catch {
      /* ignore */
    }
  }

  private persist() {
    const data: Save = {
      v: 1,
      keys: [...this.owned],
      xp: this.xp,
      correct: this.correct,
      wrong: this.wrong,
      startTime: this.startTime,
      escaped: this.escaped,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }
}
