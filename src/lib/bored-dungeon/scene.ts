import { drawActor, drawMerchantItem } from './actors';
import { isSafeRoom } from './catalog';
import { drawNyx } from './nyx';
import type { ActionId, EnemyIntent, PlayerArchetype, RoomType, RunState } from './types';

interface RoomView {
  type: RoomType;
  intent: EnemyIntent;
  ground: ActionId[];
  guardianOpening: boolean;
  archetype: PlayerArchetype;
  backdropTile?: number;
  light: number;
}

interface ActionDelta {
  hp: number;
  gold: number;
  time: number;
  attack: number;
  guardianOpening?: boolean;
  relicSecured?: boolean;
}

type GroundItem = 'shield' | 'hammer' | 'dagger' | 'boot' | 'gear';

type Style = 'strike' | 'guard' | 'dash' | 'reach' | 'rest' | 'magic' | 'leave';
type NyxPose = NonNullable<Parameters<typeof drawNyx>[5]>;

interface Performance {
  id: ActionId;
  style: Style;
  delta: ActionDelta;
  room: RoomView;
  start: number;
  fromX: number;
  fromY: number;
  done: () => void;
}

const MOVE_DURATION = 730;
const COMBAT_DURATION = 1450;
const IDLE_FRAME_MS = 31;
const REDUCED_DURATION = 540;
const FLOOR = 0.77;
const NYX_X = 0.26;
const ACTOR_X = 0.72;
const groundSlots = [
  { x: 0.46, y: 0.78 },
  { x: 0.58, y: 0.88 },
];
const groundItems: Partial<Record<ActionId, GroundItem>> = {
  battle_guard: 'shield',
  boss_guard: 'shield',
  battle_feint: 'dagger',
  cache_smash: 'hammer',
  trap_dash: 'boot',
  trap_salvage: 'gear',
};
const cues: Record<Exclude<EnemyIntent, 'none'>, string> = {
  fast: '187, 232, 247',
  heavy: '253, 143, 111',
  debuff: '221, 175, 250',
};

const atmospheres = [
  { sky: '#0c252c', floor: '#21302b', glow: '93, 182, 170', specks: '#a3ded4' },
  { sky: '#132642', floor: '#1e3549', glow: '116, 167, 229', specks: '#c4e7fc' },
  { sky: '#132d2b', floor: '#283c2b', glow: '137, 202, 120', specks: '#eaf2a3' },
  { sky: '#30263d', floor: '#3c293a', glow: '232, 136, 99', specks: '#ffd0a1' },
] as const;

const encounterTiles: Partial<Record<RoomType, number>> = {
  merchant: 0,
  cache: 1,
  trap: 2,
  mimic: 3,
};

const actionStyles: Record<ActionId, Style> = {
  battle_rush: 'strike',
  battle_guard: 'guard',
  battle_feint: 'strike',
  boss_strike: 'strike',
  boss_guard: 'guard',
  cache_rummage: 'reach',
  cache_smash: 'strike',
  shrine_bless: 'magic',
  shrine_pray: 'magic',
  merchant_tonic: 'reach',
  merchant_blade: 'reach',
  merchant_leave: 'leave',
  rest_breathe: 'rest',
  rest_scout: 'reach',
  trap_disarm: 'reach',
  trap_dash: 'dash',
  trap_salvage: 'reach',
  lore_study: 'reach',
  lore_pledge: 'magic',
  use_tonic: 'magic',
  use_smoke: 'guard',
  idle_whistle: 'rest',
};

function tileFor(type: RoomType): number {
  if (type === 'boss') return 3;
  if (type === 'shrine' || type === 'rest') return 2;
  if (type === 'merchant' || type === 'lore') return 1;
  return 0;
}

const clamp = (x: number): number => Math.min(1, Math.max(0, x));
const ease = (x: number): number => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

function atlasReady(image: HTMLImageElement): boolean {
  return image.complete && image.naturalWidth > 8 && image.naturalHeight > 8;
}

function background(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  w: number,
  h: number,
  tile: number,
  fallbackTile: number
): void {
  if (atlasReady(image)) {
    const tileW = Math.floor(image.naturalWidth / 2);
    const tileH = Math.floor(image.naturalHeight / 2);
    const scale = Math.max(w / (tileW - 4), h / (tileH - 4));
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(
      image,
      (tile % 2) * tileW + (tileW - sw) / 2,
      Math.floor(tile / 2) * tileH + (tileH - sh) * 0.57,
      sw,
      sh,
      0,
      0,
      w,
      h
    );
    return;
  }

  const theme = atmospheres[fallbackTile];
  const wall = ctx.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#0b1322');
  wall.addColorStop(0.65, theme.sky);
  wall.addColorStop(0.67, theme.floor);
  wall.addColorStop(1, '#080f19');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#01071462';
  ctx.lineWidth = Math.max(4, w * 0.022);
  for (let i = 0; i < 5; i++) {
    const x = (0.08 + i * 0.21) * w;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.06, h * 0.65);
    ctx.lineTo(x - w * 0.06, h * 0.47);
    ctx.bezierCurveTo(x - w * 0.06, h * 0.26, x + w * 0.06, h * 0.26, x + w * 0.06, h * 0.47);
    ctx.lineTo(x + w * 0.06, h * 0.65);
    ctx.stroke();
  }
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgb: string,
  alpha: number
): void {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  halo.addColorStop(0.32, `rgba(${rgb}, ${alpha * 0.46})`);
  halo.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.23);
  glow(ctx, 0, 0, radius, '1, 5, 12', 0.98);
  ctx.restore();
}

function motes(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, tile: number): void {
  ctx.save();
  ctx.fillStyle = atmospheres[tile].specks;
  const count = w < 520 ? 22 : 36;
  for (let i = 0; i < count; i++) {
    const phase = i * 2.39996;
    const x = (((i * 0.38197 + t * (0.003 + (i % 6) * 0.001)) % 1) * 1.12 - 0.06) * w;
    const y = (0.1 + ((i * 0.61803) % 1) * 0.72 + Math.sin(t * 0.5 + phase) * 0.024) * h;
    ctx.globalAlpha = 0.12 + (0.5 + 0.5 * Math.sin(t * 1.3 + phase)) * 0.48;
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + (i % 5) * 0.23, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function actionPose(style: Style, id: ActionId, hp: number, progress: number): NyxPose {
  if (style === 'strike') {
    if (progress < 0.28) return 'walk';
    if (progress > 0.64) return hp < 0 && progress < 0.82 ? 'hurt' : 'walk';
    return 'attack';
  }
  if (style === 'guard') return progress > 0.58 && hp < 0 ? 'hurt' : 'guard';
  if (style === 'dash')
    return progress < 0.19 ? 'walk' : progress > 0.77 ? (hp < 0 ? 'hurt' : 'walk') : 'jump';
  if (style === 'reach') return progress < 0.29 ? 'walk' : 'reach';
  if (style === 'magic') return progress < 0.42 ? 'reach' : 'celebrate';
  if (style === 'leave') return 'walk';
  return id === 'rest_breathe' ? 'sleep' : 'idle';
}

function trail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  progress: number
): void {
  const arc = ease((progress - 0.28) / 0.24);
  const alpha = 1 - ease((progress - 0.47) / 0.26);
  if (!arc || !alpha) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  const end = -1 + arc * 1.56;
  for (const [width, color] of [
    [0.08, '#f7873580'],
    [0.038, '#ffd882df'],
    [0.013, '#fff3c9'],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, size * width);
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.58, size * 0.42, 0.12, end - arc * 1.1, end);
    ctx.stroke();
  }
  ctx.restore();
}

function burst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  progress: number,
  color: string,
  style: Style
): void {
  const amount = (progress - 0.4) / 0.58;
  if (amount < 0 || amount >= 1) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, size * 0.012);
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.39996;
    const travel = (0.32 + (i % 6) * 0.12) * size * amount;
    const px = x + Math.cos(angle) * travel;
    const py = y + Math.sin(angle) * travel * 0.62 - size * amount * 0.19;
    ctx.globalAlpha = (1 - amount) * (0.63 + (i % 3) * 0.16);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(angle) * size * 0.1, py + Math.sin(angle) * size * 0.07);
    ctx.stroke();
    if (style !== 'strike') {
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1, size * (i % 3 === 0 ? 0.026 : 0.014)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function groundItem(
  ctx: CanvasRenderingContext2D,
  item: GroundItem,
  x: number,
  y: number,
  size: number,
  selected: boolean
): void {
  if (selected) glow(ctx, x, y, size * 0.98, '255, 213, 122', 0.53);
  shadow(ctx, x, y + size * 0.44, size * 0.64);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 36, size / 36);
  ctx.lineWidth = 1.65;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#211b22';

  const metal = ctx.createLinearGradient(-14, -15, 13, 14);
  metal.addColorStop(0, '#fff1be');
  metal.addColorStop(0.42, '#bf9358');
  metal.addColorStop(1, '#625256');
  const paint = (d: string, fill: CanvasGradient | string): void => {
    const path = new Path2D(d);
    ctx.fillStyle = fill;
    ctx.fill(path);
    ctx.stroke(path);
  };

  switch (item) {
    case 'shield':
      ctx.rotate(-0.15);
      paint('M-14 -12L-7 -14 0 -18 7 -14 14 -12 13 3Q10 11 0 17Q-10 11 -13 3Z', metal);
      paint('M-10 -9L0 -14 10 -9 9 2Q7 8 0 13Q-7 8 -9 2Z', '#517984');
      paint('M0 -9L2 -3 8 -1 2 1 0 7 -2 1 -8 -1 -2 -3Z', '#ead8a3');
      break;
    case 'hammer':
      ctx.rotate(0.42);
      paint('M-3 -8L3 -8 3 15 0 18 -4 15Z', '#966046');
      paint('M-15 -13L-11 -17 12 -17 16 -13 16 -5 11 -2 -13 -3 -16 -6Z', metal);
      paint('M-9 -16L-6 -16 -6 -3 -10 -3Z M7 -16 L10 -16 10 -3 7 -3Z', '#687e83');
      break;
    case 'dagger':
      ctx.rotate(0.68);
      paint('M0 -18L5 -12 4 5 -4 5 -5 -12Z', '#c4e1df');
      paint('M-8 4L8 4 7 8 2 8 2 16 0 18 -2 16 -2 8 -7 8Z', metal);
      break;
    case 'boot':
      paint('M-7 -17L7 -17 6 -1 10 5 16 6Q19 11 14 14L-12 14 -13 10 -8 4Z', '#aa7051');
      paint('M-13 9L17 9 16 14 -12 15Z M-8 -15 L7 -15 7 -11 -8 -11Z', metal);
      paint('M-3 -9L4 -9 4 -3 -3 -3Z', '#cda475');
      break;
    case 'gear':
      paint(
        'M-5 -17L5 -17 6 -12 10 -10 15 -11 18 -3 14 0 14 4 17 7 12 14 7 12 4 14 3 18 -5 18 -7 13 -10 11 -15 11 -18 4 -14 1 -14 -3 -18 -7 -12 -13 -7 -11 -5 -14Z',
        metal
      );
      paint('M0 -8L8 -4 8 4 0 8 -8 4 -8 -4Z', '#26353c');
      break;
  }
  ctx.restore();
}

function telegraph(
  ctx: CanvasRenderingContext2D,
  intent: Exclude<EnemyIntent, 'none'>,
  x: number,
  feet: number,
  size: number,
  time: number,
  selected: boolean
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * (intent === 'fast' ? 10 : intent === 'heavy' ? 4 : 6));
  const color = cues[intent];
  glow(ctx, x, feet - size * 0.42, size * 0.85, color, 0.15 + pulse * 0.07 + (selected ? 0.18 : 0));
  ctx.save();
  ctx.strokeStyle = `rgba(${color}, ${0.46 + pulse * 0.29})`;
  ctx.lineWidth = Math.max(1, size * 0.016);
  ctx.beginPath();
  const edge = x - size * 0.28;
  if (intent === 'heavy') {
    // A broad descending stroke follows the wind-up of a heavy blow.
    ctx.ellipse(edge, feet - size * 0.58, size * 0.41, size * 0.44, -0.5, 3.45, 4.93);
  } else if (intent === 'fast') {
    for (let i = 0; i < 2; i++) {
      const y = feet - size * (0.53 + i * 0.1);
      ctx.moveTo(edge - size * 0.32 * pulse, y + size * 0.07);
      ctx.lineTo(edge - size * (0.45 + i * 0.05), y);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const y = feet - size * (0.39 + i * 0.15);
      const px = edge - size * (0.11 + i * 0.12 + pulse * 0.07);
      const r = 2 + i * 0.9;
      ctx.moveTo(px - r, y);
      ctx.lineTo(px + r, y);
      ctx.moveTo(px, y - r);
      ctx.lineTo(px, y + r);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function campfire(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  t: number
): void {
  glow(ctx, x, y - size * 0.28, size * 3.65, '255, 158, 66', 0.32 + Math.sin(t * 11) * 0.044);
  shadow(ctx, x, y, size * 0.88);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineWidth = 0.12;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#79523d';
  ctx.beginPath();
  ctx.moveTo(-0.49, 0.03);
  ctx.lineTo(0.39, -0.1);
  ctx.moveTo(-0.33, -0.11);
  ctx.lineTo(0.38, 0.06);
  ctx.stroke();
  for (const [width, height, color, frequency] of [
    [0.35, 0.79, '#f0804e', 7.8],
    [0.25, 0.59, '#ffb657', 10],
    [0.13, 0.33, '#ffe4a3', 12.5],
  ] as const) {
    const bend = Math.sin(t * frequency + width) * 0.09;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-width * 0.74, -0.08);
    ctx.bezierCurveTo(-width * 1.15, -height * 0.56, width * 0.56, -height * 0.49, bend, -height);
    ctx.bezierCurveTo(
      width * 1.28,
      -height * 0.6,
      width * 1.25,
      -height * 0.23,
      width * 0.59,
      -0.08
    );
    ctx.quadraticCurveTo(0, 0, -width * 0.74, -0.08);
    ctx.fill();
  }
  ctx.fillStyle = '#ffcb79';
  for (let i = 0; i < 5; i++) {
    const phase = (t * 0.72 + i * 0.238) % 1;
    ctx.globalAlpha = (1 - phase) * 0.8;
    ctx.beginPath();
    ctx.arc(
      Math.sin(t * 2 + i * 3.6) * phase * 0.6,
      -0.35 - phase * 1.35,
      0.025 + (i % 3) * 0.01,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  ctx.restore();
}

function aimTrail(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  clock: number,
  alpha = 1
): void {
  if (Math.hypot(toX - fromX, toY - fromY) < 12) return;
  ctx.save();
  ctx.fillStyle = '#ffdb95';
  for (let i = 0; i < 10; i++) {
    const p = (i / 10 + clock * 0.68) % 1;
    const envelope = Math.sin(p * Math.PI);
    const x = fromX + (toX - fromX) * p;
    const y = fromY + (toY - fromY) * p - 13 * envelope + Math.sin(i * 2.4 + clock * 7) * 5;
    const radius = 0.8 + (i % 3) * 0.68 * envelope;
    ctx.globalAlpha = envelope * alpha * (i % 2 ? 0.57 : 0.9);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function feedback(
  ctx: CanvasRenderingContext2D,
  { hp, gold, time, attack }: ActionDelta,
  w: number,
  h: number,
  p: number,
  reduced: boolean,
  combat: boolean
): void {
  const rise = reduced ? 1 : clamp((p - 0.37) / 0.6);
  if (!rise) return;
  const values = [
    [hp, ' HP', hp < 0 ? '#ff9c86' : '#acf3b1'],
    [gold, ' gold', '#ffe1a0'],
    [time, 's', '#c4ecff'],
    [attack, ' attack', '#e3d2ff'],
  ] as const;
  const changes = values.filter(([value]) => value !== 0);
  const font = Math.max(13, Math.min(23, w * 0.024));
  ctx.save();
  ctx.globalAlpha = reduced ? 1 : ease(rise * (combat ? 6 : 3));
  ctx.font = `700 ${font}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#101726';
  const y = h * (0.34 - 0.095 * rise);
  for (const [[value, unit, color], index] of changes.map(
    (item, index) => [item, index] as const
  )) {
    const str = `${value > 0 ? '+' : ''}${value}${unit}`;
    ctx.fillStyle = color;
    ctx.strokeText(str, w * 0.49, y + index * (font + 4));
    ctx.fillText(str, w * 0.49, y + index * (font + 4));
  }
  ctx.restore();
}

export function makeScene(canvas: HTMLCanvasElement): {
  show: (run: RunState | null) => void;
  perform: (id: ActionId, delta: ActionDelta, done: () => void) => void;
  destroy: () => void;
} {
  const context = canvas.getContext('2d');
  if (!context)
    return { show: () => {}, perform: (_id, _delta, done) => done(), destroy: () => {} };

  const ctx = context;
  const image = new Image();
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const encounters = new Image();
  let encounterSource: RunState['room'] = null;
  let encounterTile: number | undefined;
  let initialShow = true;
  let refreshInitialBackdrop = false;
  let room: RoomView | null = null;
  let active: Performance | null = null;
  let frame: number | null = null;
  let timer: number | null = null;
  let width = 0;
  let height = 0;
  let destroyed = false;
  const host = canvas.parentElement;
  let aim: { x: number; y: number; choiceId?: ActionId } | null = null;
  let aimX = NYX_X;
  let aimY = FLOOR;
  let lastFrame = 0;
  let onscreen = true;
  let obscured = Boolean(document.querySelector('dialog[open], #recap-panel:not(.hidden)'));

  function paint(now: number): void {
    const view = active?.room ?? room;
    if (!canvas.isConnected || !view || !width || !height) return;
    const w = width;
    const h = height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelW = Math.max(1, Math.round(w * dpr));
    const pixelH = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    ctx.setTransform(pixelW / w, 0, 0, pixelH / h, 0, 0);
    const reduced = preference.matches;
    const t = reduced ? 0 : now * 0.001;
    const frameDelta = Math.min(0.06, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    const tile = tileFor(view.type);
    const theme = atmospheres[tile];
    const safe = isSafeRoom(view.type);
    const camp = view.type === 'rest';
    const market = view.type === 'merchant';
    const backdropTile = view.backdropTile;
    background(
      ctx,
      backdropTile === undefined ? image : encounters,
      w,
      h,
      backdropTile ?? tile,
      tile
    );

    const dim = ctx.createRadialGradient(
      w * 0.47,
      h * 0.56,
      h * 0.12,
      w * 0.47,
      h * 0.56,
      Math.max(w, h) * 0.67
    );
    dim.addColorStop(0, 'rgba(2, 8, 19, 0.08)');
    dim.addColorStop(1, `rgba(2, 8, 19, ${0.49 + (1 - view.light) * 0.23})`);
    ctx.fillStyle = dim;
    ctx.fillRect(0, 0, w, h);
    const mist = ctx.createLinearGradient(0, h * 0.55, 0, h);
    mist.addColorStop(0, `rgba(${theme.glow}, 0)`);
    mist.addColorStop(0.61, `rgba(${theme.glow}, 0.07)`);
    mist.addColorStop(1, '#050e1bc9');
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * 0.55, w, h * 0.45);

    const action = active;
    const elapsed = action ? now - action.start : 0;
    const p = action ? (reduced ? 0.53 : clamp(elapsed / MOVE_DURATION)) : 0;
    const playing = action && p < 1;
    const blend = 1 - Math.exp(-frameDelta * 16);
    const targetX = aim ? NYX_X + Math.min(0.22, Math.max(-0.085, (aim.x - NYX_X) * 0.46)) : NYX_X;
    const targetY = aim ? FLOOR + Math.min(0.027, Math.max(-0.052, (aim.y - FLOOR) * 0.15)) : FLOOR;
    aimX += (targetX - aimX) * blend;
    aimY += (targetY - aimY) * blend;
    const style = action?.style;
    const deflect = style === 'guard' && action?.id !== 'use_smoke';
    const combatStroke = style === 'strike' || deflect;
    const approaching = ease(p / 0.36) * (1 - ease((p - 0.64) / 0.36));
    const feet = h * FLOOR;
    const nyxHeight = Math.min(h * 0.39, w * 0.24);
    const actorHeight = Math.min(h * 0.5, w * 0.32);
    const itemSize = Math.min(actorHeight, 125);
    const stockOffset = Math.max(24, actorHeight * 0.25);
    const counterY = feet - actorHeight * 0.3;
    const disarming = action?.id === 'trap_disarm';
    const salvaging = action?.id === 'trap_salvage';
    const brakeX = w * ACTOR_X - actorHeight * 0.37;
    const brakeY = feet - actorHeight * 0.47;
    const salvageX = w * groundSlots[1].x;
    const salvageY = h * groundSlots[1].y - 22;
    const tradeItem =
      action?.id === 'merchant_tonic' ? 'tonic' : action?.id === 'merchant_blade' ? 'blade' : null;
    const purchased = tradeItem && action && action.delta.gold < 0;
    let nyxX = w * NYX_X;
    let nyxY = feet;
    let actorX = w * ACTOR_X;
    const enemy = view.type === 'battle' || view.type === 'mimic' || view.type === 'boss';
    const boss = view.type === 'boss';
    const bossStrike = action?.id === 'boss_strike';
    const victory = boss && action?.delta.relicSecured === true;
    const blockedStrike = bossStrike && !victory;
    let opening = view.guardianOpening ? 1 : 0;
    if (boss && action && !victory && action.delta.guardianOpening !== undefined) {
      const after = ease((p - 0.52) / 0.28);
      opening = opening * (1 - after) + (action.delta.guardianOpening ? after : 0);
    }
    const fallen = victory ? ease((p - 0.46) / 0.51) : 0;
    const celebrate = victory && p > 0.6 && elapsed < 1010;
    const hit = Boolean(enemy && style === 'strike' && !blockedStrike && p >= 0.43 && p < 0.61);
    const delay = view.intent === 'heavy' ? 0.2 : view.intent === 'fast' ? 0.04 : 0.11;
    const contact = ease((p - delay) / (0.44 - delay)) * (1 - ease((p - 0.49) / 0.35));
    const contactX = actorX - actorHeight * (boss ? (view.guardianOpening ? 0.07 : 0.31) : 0.19);
    if (!reduced) {
      nyxX = (action ? NYX_X + (action.fromX - NYX_X) * (1 - ease(p / 0.32)) : aimX) * w;
      nyxY = (action ? FLOOR + (action.fromY - FLOOR) * (1 - ease(p / 0.27)) : aimY) * h;
      if (style === 'strike' || style === 'reach') {
        const reach = style === 'strike' ? nyxHeight * 0.72 : nyxHeight * 0.5;
        const stopX = disarming
          ? brakeX
          : salvaging
            ? salvageX
            : purchased
              ? actorX - actorHeight * 0.5
              : contactX;
        nyxX += Math.max(0, stopX - reach - nyxX) * approaching;
      }
      if (style === 'dash') {
        nyxX += w * 0.6 * ease((p - 0.07) / 0.86);
        nyxY -= Math.sin(ease((p - 0.19) / 0.63) * Math.PI) * nyxHeight * 0.58;
      }
      if (style === 'guard') nyxX -= nyxHeight * 0.1 * approaching;
      if (deflect && enemy) {
        const blockX = nyxX + nyxHeight * 0.45;
        actorX -= Math.max(0, actorX - blockX - actorHeight * 0.59) * contact;
      }
      if (style === 'leave') nyxX -= nyxHeight * 0.85 * ease(p);
      if (hit) actorX += Math.sin(p * 86) * actorHeight * 0.035;
      if (blockedStrike)
        nyxX -= nyxHeight * 0.22 * ease((p - 0.41) / 0.18) * (1 - ease((p - 0.75) / 0.25));
    }

    const aimMoving = aim && Math.abs(aimX - targetX) > 0.006;
    const direction = style === 'leave' || (aim && aim.x < NYX_X - 0.015) ? -1 : 1;
    const lampX = nyxX + nyxHeight * 0.2 * direction;
    const lampY = nyxY - nyxHeight * 0.31;
    if (aim && !reduced) aimTrail(ctx, lampX, lampY, aim.x * w, aim.y * h, t);
    glow(ctx, w * 0.73, h * 0.54, Math.min(w * 0.4, h * 0.59), theme.glow, 0.16);
    if (!safe)
      glow(
        ctx,
        lampX,
        lampY,
        nyxHeight * (aim ? 1.48 : 1.25),
        '255, 164, 64',
        (0.21 + (aim ? 0.16 : 0) + 0.045 * Math.sin(t * 4.5)) * (0.53 + view.light * 0.47)
      );
    if (camp) {
      campfire(ctx, w * 0.365, feet, nyxHeight * 0.34, t);
    } else if (safe) {
      glow(ctx, nyxX, nyxY - nyxHeight * 0.55, nyxHeight * 1.5, theme.glow, 0.31);
    }
    const primaryAim = aim?.choiceId && !view.ground.includes(aim.choiceId);
    if (aim?.choiceId === 'trap_disarm') {
      glow(ctx, brakeX, brakeY, actorHeight * 0.32, '255, 213, 122', 0.62);
      glow(ctx, actorX, feet - actorHeight * 0.98, actorHeight * 0.32, '255, 224, 150', 0.51);
    } else if (
      enemy &&
      opening < 0.2 &&
      !victory &&
      view.intent !== 'none' &&
      (!action || p < 0.26)
    ) {
      telegraph(ctx, view.intent, actorX, feet, actorHeight, t, Boolean(primaryAim));
    } else if (primaryAim) {
      glow(
        ctx,
        actorX,
        feet - actorHeight * (opening ? 0.41 : 0.3),
        actorHeight * (opening ? 0.5 : 0.76),
        opening ? '163, 235, 255' : '255, 213, 122',
        0.46
      );
    }
    if (salvaging) {
      const scoop = ease((p - 0.33) / 0.32);
      const handX = nyxX + nyxHeight * 0.43;
      const handY = nyxY - nyxHeight * 0.31;
      ctx.save();
      ctx.globalAlpha = 1 - ease((p - 0.73) / 0.2);
      groundItem(
        ctx,
        'gear',
        salvageX + (handX - salvageX) * scoop,
        salvageY + (handY - salvageY) * scoop - Math.sin(Math.PI * scoop) * 10,
        Math.max(22, Math.min(42, w * 0.083)) * (1 - 0.28 * scoop),
        false
      );
      ctx.restore();
    }
    for (const [index, id] of view.ground.entries()) {
      const item = groundItems[id];
      if (!item || action?.id === id) continue;
      const slot = groundSlots[index];
      groundItem(
        ctx,
        item,
        w * slot.x,
        h * slot.y - 22,
        Math.max(29, Math.min(42, w * 0.083)),
        aim?.choiceId === id
      );
    }
    shadow(ctx, actorX, feet, actorHeight * 0.58);
    shadow(ctx, nyxX, style === 'dash' ? feet : nyxY, nyxHeight * 0.47);
    drawActor(
      ctx,
      actorX,
      feet,
      actorHeight,
      t,
      view.type,
      playing ? action.id : null,
      p,
      hit,
      opening,
      fallen
    );
    drawNyx(
      ctx,
      nyxX,
      nyxY,
      nyxHeight,
      t,
      celebrate
        ? 'celebrate'
        : style && playing
          ? actionPose(style, action.id, action.delta.hp, p)
          : aim && !reduced
            ? aimMoving
              ? 'walk'
              : 'reach'
            : camp
              ? 'sleep'
              : 'idle',
      celebrate ? clamp((elapsed - 438) / 572) : aim ? 0.54 : p,
      safe ? 0 : aim ? Math.max(view.light, 0.64) : view.light,
      direction,
      view.archetype
    );
    if (market) {
      for (const [item, sign] of [
        ['tonic', -1],
        ['blade', 1],
      ] as const) {
        const counterX = actorX + sign * stockOffset;
        const handingOver = purchased && item === tradeItem;
        const handoff = handingOver ? ease((p - 0.29) / 0.42) : 0;
        const handX = nyxX + nyxHeight * 0.44;
        const handY = nyxY - nyxHeight * 0.41;
        const x = counterX + (handX - counterX) * handoff;
        const y =
          counterY + (handY - counterY) * handoff - Math.sin(Math.PI * handoff) * itemSize * 0.22;
        ctx.save();
        ctx.globalAlpha = handingOver ? 1 - ease((p - 0.75) / 0.2) : 1;
        glow(
          ctx,
          x,
          y - itemSize * 0.13,
          itemSize * 0.33,
          item === 'tonic' ? '231, 95, 137' : '181, 228, 246',
          0.26
        );
        drawMerchantItem(ctx, x, y, item === 'blade' ? Math.min(104, itemSize) : itemSize, item);
        ctx.restore();
      }
    }

    if (action) {
      const positive = action.delta.hp > 0;
      const sourceX = disarming
        ? brakeX
        : salvaging
          ? nyxX + nyxHeight * 0.43
          : purchased
            ? nyxX + nyxHeight * 0.44
            : style === 'strike' || style === 'reach'
              ? actorX - actorHeight * (boss ? (view.guardianOpening ? 0.04 : 0.31) : 0.19)
              : deflect
                ? nyxX + nyxHeight * 0.42
                : nyxX;
      const sourceY = disarming
        ? brakeY
        : salvaging
          ? nyxY - nyxHeight * 0.31
          : purchased
            ? nyxY - nyxHeight * 0.41
            : bossStrike && view.guardianOpening
              ? feet - actorHeight * 0.41
              : feet - nyxHeight * (style === 'strike' || style === 'guard' ? 0.61 : 0.4);
      if (disarming && p > 0.4 && p < 1) {
        burst(ctx, actorX, feet - actorHeight * 0.95, actorHeight * 0.5, p, '#fff0bd', 'guard');
      }
      if (victory && p > 0.4 && p < 1) {
        glow(
          ctx,
          sourceX,
          sourceY,
          actorHeight * 0.85,
          '200, 247, 255',
          (1 - ease((p - 0.4) / 0.6)) * 0.86
        );
        burst(ctx, sourceX, sourceY, actorHeight * 1.3, p, '#b7eeff', 'magic');
      }
      if (blockedStrike && p > 0.34 && p < 0.65) {
        glow(
          ctx,
          sourceX,
          sourceY,
          nyxHeight * 0.52,
          '255, 142, 113',
          Math.sin((Math.PI * (p - 0.34)) / 0.31) * 0.62
        );
      }
      if (style === 'strike')
        trail(
          ctx,
          reduced ? actorX - actorHeight * 0.32 : nyxX + nyxHeight * 0.34,
          sourceY,
          nyxHeight,
          p
        );
      if (deflect && p >= 0.24 && p <= 0.7) {
        groundItem(
          ctx,
          'shield',
          sourceX - nyxHeight * 0.12,
          feet - nyxHeight * 0.48,
          nyxHeight * 0.52,
          p >= 0.39 && p <= 0.54
        );
        ctx.save();
        ctx.globalAlpha = Math.sin(((p - 0.24) / 0.46) * Math.PI) * 0.9;
        ctx.strokeStyle = '#c9ecff';
        ctx.lineWidth = Math.max(2, h * 0.007);
        ctx.beginPath();
        ctx.ellipse(
          nyxX + nyxHeight * 0.12,
          feet - nyxHeight * 0.51,
          nyxHeight * 0.33,
          nyxHeight * 0.44,
          0.12,
          -1.42,
          1.18
        );
        ctx.stroke();
        ctx.restore();
      }
      if (positive || style === 'magic') {
        glow(
          ctx,
          sourceX,
          sourceY,
          nyxHeight * 0.88,
          positive ? '137, 234, 162' : '187, 153, 241',
          0.56 * Math.sin(p * Math.PI)
        );
      }
      if (style !== 'dash' || action.delta.hp < 0)
        burst(
          ctx,
          sourceX,
          sourceY,
          nyxHeight,
          p,
          positive ? '#b9ffd2' : style === 'guard' ? '#c1e8ff' : '#ffda94',
          action.style
        );
      if (action.delta.gold > 0 && p > 0.44 && p < 1) {
        aimTrail(ctx, sourceX, sourceY, lampX, lampY, (p - 0.44) * 5, 1 - ease((p - 0.87) / 0.13));
      }
      feedback(ctx, action.delta, w, h, p, reduced, combatStroke);
    }
    motes(ctx, w, h, t, tile);
  }

  function cancelFrame(): void {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function requestFrame(): void {
    if (
      destroyed ||
      frame !== null ||
      document.hidden ||
      obscured ||
      !onscreen ||
      !canvas.isConnected ||
      (!room && !active) ||
      !width ||
      !height
    )
      return;
    frame = requestAnimationFrame((now) => {
      frame = null;
      if (preference.matches || active || aim || now - lastFrame >= IDLE_FRAME_MS) paint(now);
      if (!preference.matches) requestFrame();
    });
  }

  function complete(): void {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    const done = active?.done;
    active = null;
    done?.();
    if (!room && !active) ctx.clearRect(0, 0, width, height);
    requestFrame();
  }

  const observer = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    requestFrame();
  });
  const visibility = (): void => {
    if (document.hidden) {
      cancelFrame();
      if (active) complete();
    } else requestFrame();
  };
  const overlaysChanged = (): void => {
    obscured = Boolean(document.querySelector('dialog[open], #recap-panel:not(.hidden)'));
    if (obscured) {
      aim = null;
      cancelFrame();
      if (active) complete();
    } else requestFrame();
  };
  const overlays = new MutationObserver(overlaysChanged);
  overlays.observe(document.body, { subtree: true, attributeFilter: ['open'] });
  const recap = document.getElementById('recap-panel');
  if (recap) overlays.observe(recap, { attributeFilter: ['class'] });
  const intersection = new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    if (onscreen) requestFrame();
    else {
      aim = null;
      cancelFrame();
      if (active) complete();
    }
  });
  intersection.observe(canvas);

  const onAim = (event: Event): void => {
    const {
      active: engaged,
      x,
      y,
      choiceId,
    } = (event as CustomEvent<{ active: boolean; x?: number; y?: number; choiceId?: ActionId }>)
      .detail;
    aim =
      engaged &&
      !active &&
      !obscured &&
      room &&
      !preference.matches &&
      typeof x === 'number' &&
      typeof y === 'number'
        ? { x: clamp(x), y: clamp(y), choiceId }
        : null;
    requestFrame();
  };
  host?.addEventListener('nyx-aim', onAim);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', visibility);
  preference.addEventListener('change', requestFrame);
  const onEncounterLoad = (): void => {
    if (!room || !refreshInitialBackdrop || !atlasReady(encounters)) return;
    refreshInitialBackdrop = false;
    encounterTile = encounterTiles[room.type];
    room = { ...room, backdropTile: encounterTile };
    requestFrame();
  };
  image.addEventListener('load', requestFrame);
  encounters.addEventListener('load', onEncounterLoad);
  image.src = '/nyx-places.webp';
  encounters.decoding = 'async';
  encounters.src = '/nyx-encounters.webp';

  return {
    show(run) {
      const next = run?.active && run.phase === 'room' && run.room ? run.room : null;
      if (next !== encounterSource) {
        encounterSource = next;
        const dedicated = next ? encounterTiles[next.type] : undefined;
        encounterTile = atlasReady(encounters) ? dedicated : undefined;
        // A restored room may be visible before the atlas arrives. Later rooms keep their backdrop.
        refreshInitialBackdrop =
          initialShow && dedicated !== undefined && encounterTile === undefined;
      }
      initialShow = false;
      room = next
        ? {
            type: next.type,
            backdropTile: encounterTile,
            archetype: run?.archetype ?? 'balanced',
            guardianOpening: next.type === 'boss' && run?.guardianOpening === true,
            intent: next.intent,
            ground: next.options.map(({ id }) => id).filter((id) => id in groundItems),
            light: isSafeRoom(next.type) ? 1 : clamp((run?.timeLeft ?? 0) / 60),
          }
        : null;
      if (!room) aim = null;
      if (!active && !room) {
        aimX = NYX_X;
        aimY = FLOOR;
        cancelFrame();
        ctx.clearRect(0, 0, width, height);
      } else requestFrame();
    },
    perform(id, delta, done) {
      if (destroyed || !room || !canvas.isConnected || document.hidden || obscured || !onscreen) {
        done();
        return;
      }
      if (active) complete();
      const style = actionStyles[id];
      const combat =
        (room.type === 'battle' || room.type === 'boss' || room.type === 'mimic') &&
        (style === 'strike' || (style === 'guard' && id !== 'use_smoke'));
      active = { id, style, delta, room, start: performance.now(), fromX: aimX, fromY: aimY, done };
      aim = null;
      aimX = NYX_X;
      aimY = FLOOR;
      timer = window.setTimeout(
        complete,
        preference.matches ? REDUCED_DURATION : combat ? COMBAT_DURATION : MOVE_DURATION
      );
      requestFrame();
    },
    destroy() {
      destroyed = true;
      cancelFrame();
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
      active = null;
      observer.disconnect();
      intersection.disconnect();
      overlays.disconnect();
      host?.removeEventListener('nyx-aim', onAim);
      document.removeEventListener('visibilitychange', visibility);
      preference.removeEventListener('change', requestFrame);
      image.removeEventListener('load', requestFrame);
      encounters.removeEventListener('load', onEncounterLoad);
    },
  };
}
