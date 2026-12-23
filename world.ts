import { ROOM_INFO } from "./questions";
import { TILE, type Area } from "./types";

function make(id: string, cols: number, rows: number, title: string, subtitle: string): Area {
  return {
    id,
    cols,
    rows,
    tiles: new Uint8Array(cols * rows).fill(1),
    solids: [],
    triggers: [],
    interacts: [],
    props: [],
    doors: [],
    title,
    subtitle,
  };
}

function set(a: Area, c: number, r: number, v: number) {
  if (c < 0 || r < 0 || c >= a.cols || r >= a.rows) return;
  a.tiles[r * a.cols + c] = v;
}

function fill(a: Area, c0: number, r0: number, c1: number, r1: number, v: number) {
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) set(a, c, r, v);
  }
}

function walls(a: Area) {
  for (let r = 0; r < a.rows; r++) {
    for (let c = 0; c < a.cols; c++) {
      if (a.tiles[r * a.cols + c] === 1) {
        a.solids.push({ x: c * TILE, y: r * TILE, w: TILE, h: TILE });
      }
    }
  }
}

function prop(a: Area, kind: string, x: number, y: number, solid = false) {
  a.props.push({ kind, x, y });
  if (solid) a.solids.push({ x: x - 17, y: y - 28, w: 34, h: 26 });
}

const THEME = [
  "globe",
  "clock",
  "stones",
  "barrel",
  "plant",
  "owl",
  "board",
  "scales",
  "throne",
  "easel",
  "swords",
  "papers",
];

export const SPAWN_X = 5.5 * TILE;
export const SPAWN_Y = 36.5 * TILE;

export function buildAreas(): Record<string, Area> {
  const areas: Record<string, Area> = {};
  const hall = make(
    "hall",
    11,
    38,
    "تالار اصلی",
    "به درها نزدیک شو. داخل هر اتاق، کتاب معما کلید را آزاد می‌کند.",
  );
  fill(hall, 1, 1, 9, 36, 0);
  fill(hall, 4, 1, 6, 36, 3);

  for (let i = 0; i < 6; i++) {
    const row = 4 + i * 6;
    const left = i * 2 + 1;
    const right = left + 1;
    set(hall, 0, row, 2);
    set(hall, 10, row, 2);
    hall.doors.push({ c: 0, r: row, label: String(left), room: left, exit: false });
    hall.doors.push({ c: 10, r: row, label: String(right), room: right, exit: false });
    const sy = 6.35 * TILE;
    const sx = 5.5 * TILE;
    hall.triggers.push({
      x: 0.5 * TILE,
      y: (row + 0.5) * TILE,
      r: 26,
      to: `room-${left}`,
      sx,
      sy,
      kind: "door",
    });
    hall.triggers.push({
      x: 10.5 * TILE,
      y: (row + 0.5) * TILE,
      r: 26,
      to: `room-${right}`,
      sx,
      sy,
      kind: "door",
    });
  }

  hall.triggers.push({
    x: 5.5 * TILE,
    y: 1.15 * TILE,
    r: 30,
    to: "finale",
    sx: 6.5 * TILE,
    sy: 9.15 * TILE,
    kind: "finale",
  });

  for (const mr of [7, 13, 19, 25, 31]) {
    prop(hall, "portrait", 1.4 * TILE, (mr + 0.15) * TILE);
    prop(hall, "portrait", 9.6 * TILE, (mr + 0.15) * TILE);
    prop(hall, "candle", 2.25 * TILE, (mr + 0.85) * TILE);
    prop(hall, "candle", 8.75 * TILE, (mr + 0.85) * TILE);
  }
  walls(hall);
  areas.hall = hall;

  for (let n = 1; n <= 12; n++) {
    const info = ROOM_INFO[n] ?? { title: `اتاق ${n}`, subtitle: "" };
    const room = make(`room-${n}`, 11, 9, info.title, info.subtitle);
    fill(room, 1, 1, 9, 7, 0);
    set(room, 5, 8, 2);
    room.doors.push({ c: 5, r: 8, label: "خروج", room: null, exit: true });
    const pair = Math.floor((n - 1) / 2);
    const row = 4 + pair * 6;
    const left = n % 2 === 1;
    room.triggers.push({
      x: 5.5 * TILE,
      y: 8.5 * TILE,
      r: 26,
      to: "hall",
      sx: left ? 1.85 * TILE : 8.15 * TILE,
      sy: (row + 0.5) * TILE,
      kind: "door",
    });
    const lx = 5.5 * TILE;
    const ly = 3.35 * TILE;
    prop(room, "rug", lx, ly + 18);
    prop(room, "lectern", lx, ly, true);
    room.interacts.push({
      id: `book-${n}`,
      x: lx,
      y: ly - 6,
      r: 58,
      kind: "lectern",
      room: n,
      label: `معمای ${info.title}`,
    });
    prop(room, THEME[n - 1] ?? "globe", 2.15 * TILE, 2.15 * TILE, true);
    prop(room, n % 2 === 0 ? "portrait" : "barrel", 8.85 * TILE, 2.25 * TILE, true);
    prop(room, "candle", 3.15 * TILE, 5.55 * TILE);
    prop(room, "candle", 7.85 * TILE, 5.55 * TILE);
    walls(room);
    areas[room.id] = room;
  }

  const finale = make(
    "finale",
    13,
    13,
    "اتاق نهایی",
    "پانزده معما از همهٔ درس‌ها. بیشتر را درست حل کن تا در باز شود.",
  );
  fill(finale, 1, 1, 11, 11, 0);
  set(finale, 6, 12, 2);
  finale.doors.push({ c: 6, r: 12, label: "خروج", room: null, exit: true });
  finale.triggers.push({
    x: 6.5 * TILE,
    y: 12.5 * TILE,
    r: 26,
    to: "hall",
    sx: 5.5 * TILE,
    sy: 3.35 * TILE,
    kind: "door",
  });
  const fx = 6.5 * TILE;
  const fy = 6.4 * TILE;
  prop(finale, "rug", fx, fy + 16);
  prop(finale, "seal", fx, fy, true);
  finale.interacts.push({
    id: "seal",
    x: fx,
    y: fy - 8,
    r: 64,
    kind: "seal",
    room: 0,
    label: "مهر نهایی",
  });
  for (const [cx, cy] of [
    [3.2, 3.3],
    [9.8, 3.3],
    [3.2, 9.1],
    [9.8, 9.1],
  ] as const) {
    prop(finale, "candle", cx * TILE, cy * TILE);
  }
  prop(finale, "portrait", 2.3 * TILE, 6.4 * TILE);
  prop(finale, "portrait", 10.7 * TILE, 6.4 * TILE);
  walls(finale);
  areas.finale = finale;
  return areas;
}
