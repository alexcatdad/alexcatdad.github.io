import type { PlayerArchetype } from './types';

export type NyxPose =
  | 'idle'
  | 'walk'
  | 'attack'
  | 'guard'
  | 'hurt'
  | 'jump'
  | 'reach'
  | 'sleep'
  | 'celebrate';

const cutouts = {
  body: 'M -10 -67 Q -1 -72 8 -64 C 12 -52 13 -39 13 -27 L 10 -16 Q 0 -12 -13 -18 C -18 -27 -16 -37 -14 -49 Z',
  head: 'M -20 -84 Q -23 -91 -20 -100 Q -14 -97 -6 -90 Q 1 -93 5 -91 Q 8 -97 12 -100 Q 18 -96 20 -85 C 24 -81 26 -75 24 -70 Q 21 -62 12 -60 Q -3 -55 -15 -63 L -23 -64 L -19 -67 L -26 -69 L -21 -72 L -26 -75 L -21 -77 Z',
  leftEar: 'M -19 -96 Q -15 -94 -10 -89 L -19 -85 Q -21 -91 -19 -96 Z',
  rightEar: 'M 12 -97 Q 16 -93 18 -87 L 8 -90 Z',
  headEdge: 'M 12 -99 Q 17 -96 20 -85 C 24 -81 26 -75 24 -70 Q 22 -64 16 -62',
  jawEdge: 'M -18 -68 Q -13 -60 -1 -60',
  faceGrain:
    'M -16 -88 l2.2 .6 M -13 -84 l1.6 .8 M -17 -80 l2 -.4 M -8 -88 l1.5 .4 M -4 -86 l1 .3 M 0 -89 l1.8 .2 M 5 -86 l2 -.3 M 10 -91 l1.2 .6 M 14 -94 l1.3 1 M 15 -85 l1.6 .5 M -15 -73 l2 -.4 M -10 -78 l1.4 .3 M -8 -69 l1.4 .3 M -4 -65 l2 .3 M 2 -63 l1.4 .1 M 9 -67 l1.6 -.4 M 17 -71 l1.4 -.3',
  leatherGrain:
    'M -16 -30 l3 -.4 M -12 -32 l2.2 .5 M -8 -31 l1.3 .3 M -6 -27 l2.5 .4 M -16 -23 l1.3 .3 M -17 -20 l1.2 .4 M -14 -18 l1.4 .3 M -10 -17 l3 .7 M -7 -19 l2.2 .4 M -4 -16 l1.2 .1 M -2 -23 l1.4 .5',
  chest: 'M 10 -61 Q 14 -49 13 -39 Q 14 -36 13 -32',
  collar:
    'M -18 -66 Q -10 -62 7 -65 Q 15 -67 17 -65 Q 19 -62 15 -58 Q 9 -55 -5 -57 Q -14 -59 -18 -61 Z',
  collarFold: 'M -16 -64 Q -7 -59 5 -61 Q 12 -62 16 -64',
  strap: 'M 11 -60 L 14 -57 Q 9 -42 -4 -24 L -8 -27 Q 5 -43 11 -60 Z',
  strapEdge: 'M 12 -58 Q 7 -43 -6 -26',
  satchel: 'M -17 -35 Q -9 -34 4 -29 L 4 -18 Q 3 -12 -4 -12 L -18 -15 Q -22 -16 -21 -22 Z',
  flap: 'M -17 -36 Q -7 -36 4 -30 L 2 -25 Q -1 -20 -8 -22 L -18 -25 Q -21 -26 -20 -29 Z',
  stitches: 'M -17 -33 Q -10 -33 1 -29 L 0 -26 Q -2 -23 -9 -25 L -17 -27',
  hook: 'M 0 0 C -5 -1 -5 -7 0 -7 C 5 -7 5 -1 0 0 Z',
  lanternTop: 'M -11 10 L -10 8 L -6 7 Q -5 3 -2 2 L -2 0 L 2 0 L 3 3 Q 6 4 7 7 L 11 8 L 12 10 Z',
  glass: 'M -9 10 Q -11 15 -10 21 L -8 26 L 8 26 Q 12 21 10 14 L 9 10 Z',
  lanternBottom:
    'M -9 25 L 9 25 Q 12 26 10 28 L 7 29 L 7 31 Q 0 33 -7 31 L -7 29 L -10 28 Q -12 26 -9 25 Z',
  cage: 'M -9 10 Q -13 18 -8 26 M -4 10 Q -6 18 -3 26 M 5 10 Q 7 18 4 26 M 9 10 Q 13 18 8 26',
  lanternLips: 'M -9 9 Q 1 8 10 9 M -9 27 Q 0 28 9 27 M -6 30 Q 1 31 6 30',
  flame: 'M 0 24 C -5 24 -6 19 -3 16 Q -1 14 0 11 Q 1 15 3 17 C 7 22 4 24 0 24 Z',
  flameCore: 'M 0 25 C -3 24 -3 22 0 18 Q 4 23 0 25 Z',
  pauldronStrap: 'M 2 3 L 1 7 L -9 14 L -11 11 L -3 3 Z',
  pauldron: 'M -7 0 Q -5 -6 1 -7 Q 6 -7 9 -3 L 8 4 Q 4 9 0 8 L -6 5 Z',
  pauldronRidge: 'M -5 0 Q 1 -5 7 -3 M -5 4 Q 1 4 7 0 M 0 7 Q 4 7 7 3',
  bracer: 'M -7 -3 Q -3 -5 1 -5 L 5 -4 L 4 2 L 1 4 Q -4 5 -7 3 Z',
  bracerBinding: 'M -5 -3 L -4 4 M -2 -4 L -1 4',
  bracerClaws: 'M -1 -4 Q 4 -6 8 -4 L 10 -2 Q 5 -3 2 -1 Z M 0 0 Q 4 -1 8 0 L 10 2 L 3 2 Z',
  pouch: 'M -4 -6 L 3 -6 L 5 -3 Q 10 0 8 6 Q 6 10 0 9 Q -7 9 -8 5 Q -9 0 -4 -4 Z',
  pouchTie: 'M -5 -5 Q 0 -3 4 -5 M -4 -3 Q 1 -1 5 -4 M 1 -4 Q 9 -7 7 -2 L 5 1',
  pouchSeam: 'M -5 -1 Q -8 1 -6 5 Q -5 8 -2 8 M 6 0 Q 8 4 5 6',
  tonic: 'M -2 -6 L 2 -6 L 2 -2 Q 6 0 5 4 Q 5 8 0 9 Q -5 8 -5 4 Q -6 0 -2 -2 Z',
  tonicLiquid: 'M -4 1 Q -1 2 4 1 L 4 4 Q 4 7 0 8 Q -4 7 -4 4 Z',
  tonicCork: 'M -3 -8 L 2 -8 L 3 -5 L -3 -5 Z',
  tonicShine: 'M -2 -2 Q -4 -1 -4 1 M -3 3 L -3 5 M 1 -6 L 2 -6',
  sleepingBody:
    'M -38 -11 C -44 -25 -32 -37 -18 -39 C -7 -41 5 -37 11 -28 Q 18 -23 18 -13 Q 19 -3 7 -2 L -24 -2 Q -36 -3 -38 -11 Z',
  sleepingBack: 'M -37 -17 C -37 -27 -27 -36 -16 -37 C -6 -39 3 -35 7 -29',
  sleepingShoulder: 'M -21 -26 C -11 -27 -6 -17 -11 -11 Q -14 -7 -21 -7',
  sleepingPaws: 'M 12 -7 C 12 -12 23 -10 28 -8 Q 36 -6 33 -3 Q 29 0 19 -1 Q 13 -1 12 -7 Z',
  sleepingToes: 'M 29 -6 Q 29 -4 30 -3 M 25 -6 Q 25 -5 26 -3',
  sleepingTail:
    'M -32 -24 C -48 -19 -45 -6 -35 -3 C -25 1 -12 0 -3 0 Q 9 0 16 -4 C 21 -7 19 -12 14 -11 C 8 -11 8 -6 -3 -6 C -16 -6 -28 -6 -34 -11 Q -39 -16 -32 -24 Z',
  sleepingTailEdge: 'M -36 -22 C -46 -15 -40 -6 -34 -4 M -22 -2 Q -9 0 -1 -1',
  sleepingScarf:
    'M 3 -20 C -6 -19 -13 -14 -21 -16 L -27 -17 Q -24 -13 -20 -12 Q -12 -9 1 -16 L -9 -6 Q 1 -7 7 -14 Z',
};

type Cutout = keyof typeof cutouts;
const paths = new Map<Cutout, Path2D>();

function path(name: Cutout) {
  let result = paths.get(name);
  if (!result) {
    result = new Path2D(cutouts[name]);
    paths.set(name, result);
  }
  return result;
}

function ink(ctx: CanvasRenderingContext2D, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function paper(ctx: CanvasRenderingContext2D, name: Cutout, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.fill(path(name));
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  tilt = 0
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
}

function leg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  footX: number,
  footY: number,
  front: boolean
) {
  const kneeX = hipX + (footX - hipX) * 0.62 - (front ? 0.5 : 2);
  const kneeY = hipY + (footY - hipY) * 0.52;
  ctx.beginPath();
  ctx.moveTo(hipX - 4.7, hipY);
  ctx.quadraticCurveTo(kneeX - 4.4, kneeY, footX - 3.5, footY - 5);
  ctx.quadraticCurveTo(footX - 5.2, footY - 1.4, footX - 2.4, footY - 0.4);
  ctx.quadraticCurveTo(footX + 2.5, footY + 0.5, footX + 6.4, footY - 0.7);
  ctx.quadraticCurveTo(footX + 8.6, footY - 2.3, footX + 3.6, footY - 4.1);
  ctx.quadraticCurveTo(kneeX + 3.8, kneeY, hipX + 5.2, hipY + 1);
  ctx.closePath();
  ctx.fillStyle = front ? '#141417' : '#0b1115';
  ctx.fill();
  ink(ctx, front ? '#70533e' : '#353138', 0.54);
  ctx.beginPath();
  ctx.moveTo(hipX + 4.2, hipY + 4);
  ctx.quadraticCurveTo(kneeX + 3.2, kneeY, footX + 3.1, footY - 4.6);
  ctx.stroke();
}

function lantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  swing: number,
  t: number,
  light: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);

  const shimmer = 0.9 + 0.06 * Math.sin(t * 14) + 0.05 * Math.sin(t * 23 + 1);
  if (light > 0) {
    ctx.save();
    const glow = ctx.createRadialGradient(0, 18, 1, 0, 18, 46);
    glow.addColorStop(0, 'rgba(255,244,154,.88)');
    glow.addColorStop(0.23, 'rgba(255,204,82,.48)');
    glow.addColorStop(0.52, 'rgba(255,155,42,.16)');
    glow.addColorStop(1, 'rgba(255,142,40,0)');
    ctx.globalAlpha *= shimmer * light;
    ellipse(ctx, 0, 18, 46, 46);
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.restore();
  }

  const metal = ctx.createLinearGradient(-10, 0, 10, 0);
  metal.addColorStop(0, '#512b19');
  metal.addColorStop(0.23, '#b36b31');
  metal.addColorStop(0.49, '#e1a85b');
  metal.addColorStop(0.63, '#9d5929');
  metal.addColorStop(1, '#4d2b19');

  const glass = ctx.createRadialGradient(-1, 18, 1, 0, 18, 11);
  const lit = light > 0;
  glass.addColorStop(0, lit ? '#fffaad' : '#41403a');
  glass.addColorStop(0.5, lit ? '#ffc65a' : '#302f2c');
  glass.addColorStop(0.85, lit ? '#d88735' : '#24262a');
  glass.addColorStop(1, lit ? '#915126' : '#151a21');

  ink(ctx, '#412318', 3.1);
  ctx.stroke(path('hook'));
  ink(ctx, '#be8547', 1.35);
  ctx.stroke(path('hook'));
  paper(ctx, 'glass', glass);

  if (lit) {
    ctx.save();
    ctx.translate(Math.sin(t * 17) * 0.55, (1 - shimmer) * 11);
    ctx.scale(1 + Math.sin(t * 21) * 0.1, shimmer);
    paper(ctx, 'flame', '#fff093');
    paper(ctx, 'flameCore', '#fffbd4');
    ctx.restore();
  }

  ink(ctx, '#5c321e', 1.8);
  ctx.stroke(path('cage'));
  paper(ctx, 'lanternTop', metal);
  paper(ctx, 'lanternBottom', metal);
  ink(ctx, '#e7aa56', 0.6);
  ctx.stroke(path('lanternLips'));
  ellipse(ctx, -5.8, 13.3, 0.8, 1.2, 0.18);
  ctx.fillStyle = lit ? '#fff0aa' : '#7b6b56';
  ctx.fill();
  ctx.restore();
}

function drawHead(ctx: CanvasRenderingContext2D, intensity: number) {
  const fur = ctx.createLinearGradient(-21, -91, 24, -69);
  fur.addColorStop(0, '#19191f');
  fur.addColorStop(0.57, '#111317');
  fur.addColorStop(1, '#26201d');
  paper(ctx, 'head', fur);
  paper(ctx, 'leftEar', '#30232b');
  paper(ctx, 'rightEar', '#3b2929');
  ink(ctx, 'rgba(221,184,148,.14)', 0.38);
  ctx.stroke(path('faceGrain'));
  ctx.save();
  ctx.globalAlpha *= 0.43 + intensity * 0.57;
  ink(ctx, '#d69a58', 0.73);
  ctx.stroke(path('headEdge'));
  ink(ctx, '#80634c', 0.53);
  ctx.stroke(path('jawEdge'));
  ctx.restore();
}

function drawKit(
  ctx: CanvasRenderingContext2D,
  archetype: PlayerArchetype,
  x: number,
  y: number,
  angle: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  switch (archetype) {
    case 'bulwark': {
      paper(ctx, 'pauldronStrap', '#704730');
      ink(ctx, '#a47652', 0.65);
      ctx.stroke(path('pauldronStrap'));
      const iron = ctx.createLinearGradient(-5, -6, 5, 9);
      iron.addColorStop(0, '#d6c6a9');
      iron.addColorStop(0.39, '#8a8e8b');
      iron.addColorStop(1, '#3c4750');
      paper(ctx, 'pauldron', iron);
      ink(ctx, '#303338', 0.88);
      ctx.stroke(path('pauldron'));
      ink(ctx, '#e0cfac', 0.62);
      ctx.stroke(path('pauldronRidge'));
      ellipse(ctx, -3.1, 0.6, 1.15, 1.15);
      ctx.fillStyle = '#e0ad68';
      ctx.fill();
      break;
    }
    case 'blitz':
      paper(ctx, 'bracer', '#4a5759');
      ink(ctx, '#242b30', 0.7);
      ctx.stroke(path('bracer'));
      ink(ctx, '#c19c6e', 0.85);
      ctx.stroke(path('bracerBinding'));
      paper(ctx, 'bracerClaws', '#d2ded7');
      ink(ctx, '#675f57', 0.62);
      ctx.stroke(path('bracerClaws'));
      break;
    case 'scavenger':
      paper(ctx, 'pouch', '#6d8061');
      ink(ctx, '#344133', 0.84);
      ctx.stroke(path('pouch'));
      ink(ctx, '#aab78e', 0.61);
      ctx.stroke(path('pouchSeam'));
      ink(ctx, '#d2b584', 0.82);
      ctx.stroke(path('pouchTie'));
      ellipse(ctx, 3.8, 3, 2.4, 2.8, -0.3);
      ctx.fillStyle = '#dfb76d';
      ctx.fill();
      ink(ctx, '#694a2c', 0.76);
      ctx.stroke();
      break;
    case 'balanced':
      paper(ctx, 'tonic', '#718f78');
      ink(ctx, '#334941', 0.75);
      ctx.stroke(path('tonic'));
      paper(ctx, 'tonicLiquid', '#78b884');
      paper(ctx, 'tonicCork', '#d8a471');
      ink(ctx, '#d4e4ae', 0.65);
      ctx.stroke(path('tonicShine'));
      break;
  }
  ctx.restore();
}

function sleep(
  ctx: CanvasRenderingContext2D,
  t: number,
  light: number,
  archetype: PlayerArchetype
) {
  const breath = Math.sin(t * 1.65);
  ctx.save();
  ctx.scale(1, 1 + breath * 0.045);
  const fur = ctx.createLinearGradient(-25, -39, 3, 0);
  fur.addColorStop(0, '#282326');
  fur.addColorStop(0.48, '#1b191e');
  fur.addColorStop(1, '#101318');
  paper(ctx, 'sleepingBody', fur);
  ink(ctx, 'rgba(219,156,97,.43)', 0.77);
  ctx.stroke(path('sleepingBack'));
  ink(ctx, 'rgba(142,112,95,.38)', 0.72);
  ctx.stroke(path('sleepingShoulder'));
  paper(ctx, 'sleepingScarf', '#9d312d');
  if (archetype === 'bulwark') drawKit(ctx, archetype, -7, -24, 0.51);
  if (archetype === 'scavenger' || archetype === 'balanced') {
    drawKit(ctx, archetype, -24, -12, -0.31);
  }
  ctx.restore();

  paper(ctx, 'sleepingTail', '#141419');
  ink(ctx, 'rgba(188,128,79,.49)', 0.63);
  ctx.stroke(path('sleepingTailEdge'));
  paper(ctx, 'sleepingPaws', '#232024');
  ink(ctx, '#645044', 0.57);
  ctx.stroke(path('sleepingToes'));
  if (archetype === 'blitz') drawKit(ctx, archetype, 21, -6, 0.1);

  ctx.save();
  ctx.translate(9, -10 - breath * 0.6);
  ctx.rotate(0.16 + breath * 0.014);
  ctx.scale(0.76, 0.76);
  ctx.translate(0, 63);
  paper(ctx, 'collar', '#aa372d');
  ink(ctx, '#d76549', 0.57);
  ctx.stroke(path('collarFold'));
  drawHead(ctx, light);

  const twitch = Math.max(0, 1 - Math.abs(((t + 0.24) % 7.3) - 6.5) * 9.5);
  ink(ctx, '#be895d', 1.02);
  ctx.beginPath();
  ctx.moveTo(0, -75);
  ctx.quadraticCurveTo(3.2, -71 + twitch * 1.4, 7.4, -75);
  ctx.moveTo(12, -77);
  ctx.quadraticCurveTo(14.7, -74 + twitch * 1.25, 18, -77);
  ctx.stroke();
  ink(ctx, 'rgba(225,174,130,.4)', 0.44);
  ctx.beginPath();
  ctx.moveTo(18, -69);
  ctx.lineTo(26, -68);
  ctx.moveTo(18, -67);
  ctx.lineTo(24, -65);
  ctx.stroke();
  ctx.restore();

  lantern(ctx, 47, -32, 0, t, 0);
}

/** Draw Nyx with the ground contact at (x, y) and coordinates in canvas pixels. */
export function drawNyx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  t: number,
  pose: NyxPose = 'idle',
  progress = 0,
  light = 1,
  facing: 1 | -1 = 1,
  archetype: PlayerArchetype = 'balanced'
): void {
  if (height <= 0) return;

  const p = Math.min(1, Math.max(0, progress));
  const intensity = Math.min(1, Math.max(0, light));
  if (pose === 'sleep') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((height / 100) * facing, height / 100);
    ctx.setLineDash([]);
    sleep(ctx, t, intensity, archetype);
    ctx.restore();
    return;
  }
  const pulse = Math.sin(p * Math.PI);
  const step = pose === 'walk' ? t * Math.PI * 3.05 : 0;
  const stride = pose === 'walk' ? Math.cos(step) * 10 : 0;
  const lift = pose === 'jump' ? pulse * 17 : pose === 'celebrate' ? pulse * 11 : 0;
  const bob = pose === 'walk' ? -Math.abs(Math.sin(step)) * 2.8 : Math.sin(t * 2.8) * 0.68;
  const crouch = pose === 'guard' ? 8 * pulse : pose === 'hurt' ? 6 * pulse : 0;
  const lean =
    pose === 'attack' ? 9 * pulse : pose === 'hurt' ? -8 * pulse : pose === 'reach' ? 5 * pulse : 0;
  const wind = Math.sin(t * 4.5);
  const tail = Math.sin(t * 3.1 + 0.4) * 3 + (pose === 'hurt' ? -8 * pulse : 0);

  ctx.save();
  ctx.translate(x, y - (lift * height) / 100);
  ctx.scale((height / 100) * facing, height / 100);
  ctx.setLineDash([]);

  // The tail sits behind the figure, with its tapered end curled back toward the body.
  ctx.beginPath();
  ctx.moveTo(-12 + lean * 0.5, -24 + crouch);
  ctx.bezierCurveTo(-27, -13 + tail, -42, -17 + tail, -41, -31 + tail);
  ctx.bezierCurveTo(-40, -44 + tail, -26, -48 + tail, -25, -39 + tail);
  ctx.bezierCurveTo(-24, -35 + tail, -32, -34 + tail, -32, -39 + tail);
  ctx.bezierCurveTo(-37, -37 + tail, -37, -27 + tail, -31, -24 + tail);
  ctx.quadraticCurveTo(-22, -19 + tail, -12 + lean * 0.5, -29 + crouch);
  ctx.closePath();
  ctx.fillStyle = '#131317';
  ctx.fill();
  ink(ctx, '#675041', 0.67);
  ctx.beginPath();
  ctx.moveTo(-29, -43 + tail);
  ctx.bezierCurveTo(-39, -43 + tail, -43, -30 + tail, -39, -24 + tail);
  ctx.stroke();

  const tuck = lift * 0.22;
  const backFoot = Math.max(0, Math.sin(step)) * 6 + tuck;
  const foreFoot = Math.max(0, -Math.sin(step)) * 6 + tuck * 1.8;
  leg(ctx, 5 + lean * 0.65, -23 + bob + crouch, 9 + stride * 0.86 + lean * 0.4, -backFoot, false);
  leg(ctx, -7 + lean * 0.65, -23 + bob + crouch, -10 - stride + lean * 0.4, -foreFoot, true);

  ctx.translate(lean, bob + crouch);
  const cloth = ctx.createLinearGradient(-15, -45, 16, -43);
  cloth.addColorStop(0, '#0f1218');
  cloth.addColorStop(0.57, '#18171b');
  cloth.addColorStop(1, '#282021');
  paper(ctx, 'body', cloth);
  ink(ctx, 'rgba(248,169,86,.49)', 0.66);
  ctx.stroke(path('chest'));

  const handX =
    29 +
    (pose === 'reach' || pose === 'attack' ? 13 * pulse : pose === 'guard' ? -7 * pulse : 0) +
    Math.sin(step) * 1.2;
  const handY =
    -65 + (pose === 'reach' ? -16 * pulse : pose === 'celebrate' ? -19 * pulse : 0) + wind * 0.94;
  ctx.beginPath();
  ctx.moveTo(7, -61);
  ctx.bezierCurveTo(15, -62, handX - 12, handY - 6, handX - 3, handY - 5);
  ctx.bezierCurveTo(handX + 6, handY - 6, handX + 6, handY + 4, handX + 1, handY + 4);
  ctx.quadraticCurveTo(handX - 1, handY + 1, handX - 4, handY + 2);
  ctx.quadraticCurveTo(16, -49, 8, -49);
  ctx.closePath();
  ctx.fillStyle = '#17171a';
  ctx.fill();
  ink(ctx, 'rgba(248,173,92,.64)', 0.68);
  ctx.beginPath();
  ctx.moveTo(12, -60);
  ctx.quadraticCurveTo(handX - 5, handY - 6, handX, handY - 4.7);
  ctx.quadraticCurveTo(handX + 5, handY - 4, handX + 4.5, handY);
  ctx.stroke();

  if (archetype === 'bulwark') {
    drawKit(ctx, archetype, 13, -54, Math.atan2(handY + 53, handX - 10) * 0.36);
  }
  if (archetype === 'blitz') {
    drawKit(ctx, archetype, handX - 6, handY - 0.5, Math.atan2(handY + 53, handX - 10));
  }

  lantern(
    ctx,
    handX + 1,
    handY + 7,
    Math.sin(step + 0.4) * (pose === 'walk' ? 0.18 : 0) + wind * 0.038 - lean * 0.013,
    t,
    intensity
  );

  ctx.save();
  ctx.translate(-5, -29);
  ctx.rotate(Math.sin(step) * 0.09 - lean * 0.009);
  ctx.translate(5, 29);
  paper(ctx, 'strap', '#9d6034');
  ink(ctx, '#c88d50', 0.55);
  ctx.stroke(path('strapEdge'));
  const leather = ctx.createLinearGradient(-20, -35, 3, -13);
  leather.addColorStop(0, '#a8693e');
  leather.addColorStop(0.48, '#81502f');
  leather.addColorStop(1, '#4e3025');
  ink(ctx, '#4a2a20', 1);
  paper(ctx, 'satchel', leather);
  ctx.stroke(path('satchel'));
  paper(ctx, 'flap', '#985d39');
  ctx.stroke(path('flap'));
  ink(ctx, 'rgba(255,208,142,.17)', 0.41);
  ctx.stroke(path('leatherGrain'));
  ctx.setLineDash([0.85, 1.35]);
  ink(ctx, '#d49b69', 0.48);
  ctx.stroke(path('stitches'));
  ctx.setLineDash([]);
  ellipse(ctx, -10, -24, 2.45, 2.45);
  ctx.fillStyle = '#d19649';
  ctx.fill();
  ink(ctx, '#693c20', 0.6);
  ctx.stroke();
  ellipse(ctx, -10.6, -24.8, 0.86, 0.5, -0.5);
  ctx.fillStyle = '#ffe299';
  ctx.fill();
  if (archetype === 'scavenger' || archetype === 'balanced') {
    ink(ctx, '#a47652', 1.1);
    ctx.beginPath();
    ctx.moveTo(2.5, -27);
    ctx.quadraticCurveTo(6, -32, 8, archetype === 'scavenger' ? -24 : -28);
    ctx.stroke();
    drawKit(
      ctx,
      archetype,
      8,
      archetype === 'scavenger' ? -19 : -21,
      Math.sin(step + 0.6) * 0.15 - 0.21
    );
  }
  ctx.restore();

  const scarfWind = wind * 3 + (pose === 'walk' ? -6 : 0);
  const scarf = ctx.createLinearGradient(-33, -73, -22, -52);
  scarf.addColorStop(0, '#e25440');
  scarf.addColorStop(0.52, '#a8322a');
  scarf.addColorStop(1, '#681f24');
  ctx.beginPath();
  ctx.moveTo(-10, -65);
  ctx.bezierCurveTo(-27, -62, -34, -72 + scarfWind, -48, -74 + scarfWind);
  ctx.bezierCurveTo(-59, -76 + scarfWind, -65, -66 - wind * 3, -73, -66 - wind * 3);
  ctx.quadraticCurveTo(-62, -62 - wind * 3, -55, -65 + scarfWind);
  ctx.bezierCurveTo(-37, -69 + scarfWind, -34, -49, -10, -58);
  ctx.closePath();
  ctx.fillStyle = scarf;
  ctx.fill();
  ink(ctx, 'rgba(245,141,96,.63)', 0.55);
  ctx.beginPath();
  ctx.moveTo(-13, -64);
  ctx.bezierCurveTo(-28, -62, -36, -72 + scarfWind, -48, -73 + scarfWind);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-13, -61);
  ctx.bezierCurveTo(-28, -54, -43, -58 + wind * 2, -54, -47 + wind * 3);
  ctx.quadraticCurveTo(-44, -50 + wind * 3, -42, -47 + wind * 3);
  ctx.bezierCurveTo(-32, -52 + wind * 2, -23, -49, -13, -58);
  ctx.closePath();
  ctx.fillStyle = '#962f2a';
  ctx.fill();

  ctx.save();
  ctx.translate(0, -64);
  ctx.rotate((Math.sin(t * 2.15) - 0.4) * 0.031 - lean * 0.008);
  ctx.translate(0, 64);
  drawHead(ctx, intensity);
  const blinkCycle = (t + 0.37) % 4.6;
  const blink = Math.max(0, 1 - Math.abs(blinkCycle - 4.01) * 10.1);
  const squeeze = pose === 'hurt' ? pulse * 0.82 : blink;
  const gazeX = pose === 'reach' ? pulse : 0;
  const gazeY = pose === 'reach' ? -pulse * 2 : 0;

  for (const [eyeX, eyeY, size, angle] of [
    [4, -77, 1, -0.12],
    [16, -79, 0.77, -0.18],
  ]) {
    const eyeHeight = Math.max(0.56, 4.5 * (1 - squeeze));
    ellipse(ctx, eyeX + gazeX, eyeY + gazeY, 2.9 * size, eyeHeight * size, angle);
    ctx.fillStyle = '#ffcb52';
    ctx.fill();
    if (eyeHeight > 1.3) {
      ellipse(
        ctx,
        eyeX + gazeX + 0.32,
        eyeY + gazeY - 0.65,
        1.38 * size,
        eyeHeight * 0.64 * size,
        angle
      );
      ctx.fillStyle = '#ffed91';
      ctx.fill();
    }
  }

  ctx.fillStyle = '#79574b';
  ctx.beginPath();
  ctx.moveTo(21.3, -72);
  ctx.quadraticCurveTo(24, -73, 24.7, -72);
  ctx.lineTo(23.1, -70);
  ctx.closePath();
  ctx.fill();

  ink(ctx, 'rgba(224,167,105,.48)', 0.44);
  ctx.beginPath();
  ctx.moveTo(16.5, -68.5);
  ctx.lineTo(24, -67);
  ctx.moveTo(17, -67);
  ctx.lineTo(21, -65.2);
  ctx.stroke();
  ctx.restore();

  paper(ctx, 'collar', '#b13b2e');
  ink(ctx, '#ed7351', 0.56);
  ctx.stroke(path('collarFold'));
  ellipse(ctx, -15.1, -62.7, 3.3, 2.65, 0.16);
  ctx.fillStyle = '#9b2e27';
  ctx.fill();
  ctx.restore();
}
