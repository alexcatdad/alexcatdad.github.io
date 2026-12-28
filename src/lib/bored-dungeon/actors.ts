import { drawProp } from './props';
import type { ActionId, RoomType } from './types';

type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

function shape(ctx: Ctx, data: string, fill: Paint, stroke = '#1e141a', width = 1.5) {
  const path = new Path2D(data);
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function line(ctx: Ctx, data: string, color: string, width = 1.5) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(new Path2D(data));
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: Paint, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function shade(ctx: Ctx, top: number, bottom: number, light: string, dark: string) {
  const paint = ctx.createLinearGradient(-18, top, 24, bottom);
  paint.addColorStop(0, light);
  paint.addColorStop(1, dark);
  return paint;
}

function raider(ctx: Ctx, t: number, swing: number, stagger: number) {
  const breath = Math.sin(t * 3);
  const cloth = Math.sin(t * 4.1);
  ctx.save();
  ctx.translate(stagger * 11 - swing * 11, 0);
  ctx.rotate(stagger * 0.19 - swing * 0.09);

  line(ctx, `M21 -18 Q41 -4 47 -18 Q58 ${-35 + cloth * 3} 70 -25`, '#2c1b29', 5);
  line(ctx, `M21 -18 Q41 -4 47 -18 Q58 ${-35 + cloth * 3} 70 -25`, '#bc7972', 2.8);
  shape(ctx, 'M9 -35 24 -35 21 -20 28 -5 25 -1 11 -1 10 -7 13 -15 5 -25Z', '#45303a');
  shape(
    ctx,
    'M-14 -36 2 -29 -6 -16 -12 -6 -11 -2 -32 -2 -35 -5 -29 -10 -23 -10 -23 -23Z',
    '#6f4a45'
  );
  line(ctx, 'M-32 -5 -29 -6 M-26 -4 -23 -6 M14 -3 15 -6 M20 -3 21 -6', '#d2a187', 1.2);

  ctx.translate(0, breath * 1.2);
  shape(
    ctx,
    `M9 -74 Q28 -77 32 -60 Q42 -41 49 ${-28 + cloth * 5} L37 -33 42 -21
      27 -29 25 -18 13 -28 6 -20 3 -33 -11 -28 -6 -63Z`,
    shade(ctx, -70, -26, '#b43e3b', '#4b1b2e')
  );
  line(ctx, `M22 -61 Q24 -45 39 ${-29 + cloth * 3} M17 -52 Q15 -39 21 -29`, '#b75148', 1.15);
  shape(
    ctx,
    'M-9 -68 9 -67 22 -52 13 -37 3 -32 -16 -35 -22 -43 -21 -56Z',
    shade(ctx, -64, -35, '#746151', '#332732')
  );
  shape(ctx, 'M-20 -44 Q-6 -40 17 -45 L17 -39 Q-1 -34 -19 -38Z', '#30232b');
  shape(ctx, 'M-7 -43 1 -42 1 -36 -7 -36Z', '#cb8d50', '#3b2724', 1);
  shape(ctx, 'M-5 -41 -1 -41 -1 -38 -5 -38Z', '#49322a', '');
  line(ctx, 'M-22 -49 -16 -47 M-20 -53 -13 -50 M9 -50 14 -47', '#a28a69', 1.2);

  ctx.save();
  ctx.translate(-14, -52);
  ctx.rotate(swing * 0.96 - stagger * 0.48);
  shape(ctx, 'M5 -4 Q11 3 2 11 L-10 14 -19 6 -15 1 -8 3Z', '#6c4d48');
  shape(ctx, 'M-15 2 Q-19 -3 -23 0 L-26 5 -21 10 -15 8Z', '#bd8b79');
  shape(
    ctx,
    'M-21 4 -29 0 -43 -9 -50 -25 Q-35 -19 -27 -8 L-22 -1Z',
    shade(ctx, -25, 4, '#fae5b3', '#849d9c'),
    '#302d39'
  );
  line(ctx, 'M-48 -22 Q-40 -12 -24 0 M-28 3 -21 -5', '#e7bf80', 1.3);
  ctx.restore();

  ctx.save();
  ctx.translate(0, -72);
  ctx.rotate(stagger * 0.19 + breath * 0.03);
  shape(
    ctx,
    'M-26 3 Q-24 -19 -5 -24 Q12 -29 24 -9 L22 8 11 15 10 5 -2 -3 -20 5Z',
    shade(ctx, -25, 13, '#ae494d', '#5a2738')
  );
  shape(
    ctx,
    'M-22 -1 Q-15 -13 1 -13 Q13 -4 12 4 L1 13 -13 11 -21 15 -35 8 -31 4Z',
    shade(ctx, -10, 13, '#8e7463', '#594144')
  );
  shape(ctx, 'M-15 8 Q-9 12 -3 11 L-13 15 -20 14Z', '#c09784', '');
  oval(ctx, -33, 7, 3.5, 2.8, '#31202a');
  line(ctx, 'M-27 8 -39 9 M-26 10 -38 14 M-23 11 -31 16', '#cda78e', 0.85);
  oval(ctx, 14, -12, 8, 10.5, '#b67a72', 0.55);
  oval(ctx, 15, -12, 4.6, 6.7, '#755059', 0.55);
  line(ctx, 'M-24 -3 Q-17 -12 -5 -15', '#d65e53', 1.45);
  shape(ctx, 'M-20 -1 Q-14 -7 -8 -2 Q-13 4 -19 3Z', '#2a2126', '');
  oval(ctx, -15.7, 0.4, stagger > 0.35 ? 2.5 : 3.1, stagger > 0.35 ? 0.8 : 2.3, '#ffe381');
  oval(ctx, -16.8, 0.3, 0.9, 1.8, '#312022');
  ctx.restore();
  ctx.restore();
}

function merchant(ctx: Ctx, t: number, gesture: number, action: ActionId | null) {
  const flutter = Math.sin(t * 2.7);
  const handoff = action === 'merchant_tonic' || action === 'merchant_blade' ? gesture : 0;
  ctx.save();
  ctx.translate(0, flutter * 1.15);
  ctx.rotate(-handoff * 0.09);
  shape(
    ctx,
    'M-6 -67 Q10 -70 23 -56 Q32 -44 30 -26 L-15 -24 -20 -37Z',
    shade(ctx, -75, -24, '#42455f', '#151927')
  );
  shape(
    ctx,
    `M-8 -52 Q8 -49 22 -57 Q23 -43 40 ${-42 + flutter * 4}
    L35 -33 43 -28 24 -30 16 -41 -3 -40 -16 -39Z`,
    shade(ctx, -57, -31, '#9468a6', '#422849')
  );
  line(ctx, 'M-13 -44 Q4 -43 19 -52 M17 -45 Q27 -35 38 -37', '#b989c0', 1.3);
  oval(ctx, 8, -42, 4.8, 5.2, '#c69859');
  oval(ctx, 8, -42, 2.7, 2.9, '#67464d');

  ctx.save();
  ctx.translate(-6, -63);
  ctx.rotate(Math.sin(t * 1.25) * 0.045 - handoff * 0.16);
  shape(
    ctx,
    'M-20 1 Q-19 -22 -4 -27 L-7 -32 3 -28 10 -29 9 -25 Q24 -20 25 -3 L15 12 0 15 -12 9Z',
    shade(ctx, -32, 13, '#414760', '#151924')
  );
  line(ctx, 'M-13 -16 Q-6 -23 6 -22 M18 -12 20 -5', '#74708a', 1.35);
  shape(
    ctx,
    'M-14 -8 Q-27 -12 -40 -1 Q-42 2 -42 6 Q-25 -1 -13 4 L-6 -2Z',
    shade(ctx, -10, 8, '#ffd08a', '#8e512f')
  );
  shape(ctx, 'M-42 6 Q-29 5 -21 10 L-10 6 -13 4 Q-27 1 -42 6Z', '#ab6a3d', '#30252c', 1);
  line(ctx, 'M-38 2 Q-27 -4 -18 -3', '#ffe8af', 1.05);
  const blink = Math.cos(t * 1.48) > 0.986;
  oval(ctx, -8, -9, 4.3, blink ? 0.9 : 3.8, '#3a2634');
  oval(ctx, -8.7, -9.3, 2.8, blink ? 0.55 : 2.9, '#ffd57b');
  if (!blink) {
    oval(ctx, -9.5 + handoff * 0.75, -9.1 + handoff, 1, 1.8, '#302127');
    oval(ctx, -10.2, -10.6, 0.8, 0.7, '#fff3ba');
  }
  ctx.restore();

  ctx.save();
  const reach = action === 'merchant_tonic' ? -11 : 4;
  ctx.translate(12 + handoff * reach, -38 + handoff * 6);
  ctx.rotate(handoff * 0.24 + flutter * 0.055);
  shape(
    ctx,
    'M3 -9 Q10 -4 3 5 L-18 17 -31 15 -35 10 -30 8 -38 7 -39 3 -29 3 -37 0 -34 -4 -24 -2 -17 -7Z',
    shade(ctx, -10, 17, '#49506b', '#1d2232')
  );
  line(ctx, 'M-28 0 -15 5 M-28 6 -18 9 M-26 12 -17 12', '#696982', 1.3);
  ctx.restore();
  ctx.restore();

  shape(ctx, 'M-42 -23 43 -23 40 -1 -39 -1Z', shade(ctx, -23, 0, '#a47149', '#513129'));
  shape(ctx, 'M-42 -21 -34 -21 -32 -1 -39 -1Z M34 -21 43 -21 40 -1 32 -1Z', '#623d32');
  line(ctx, 'M-37 -18 -35 -3 M38 -18 36 -3 M-38 -3 39 -3', '#c68a55', 1.15);
  for (const x of [-32, -19, -6, 8, 22, 35]) {
    line(ctx, `M${x} -21 l1 18 m3 -12 l1 10`, '#583229', 1);
  }
  shape(ctx, 'M-49 -26 -44 -31 43 -31 49 -26 46 -21 -48 -21Z', '#ad7447');
  line(ctx, 'M-46 -25 Q1 -26 46 -25 M-44 -29 42 -29', '#e3b176', 1.1);
  shape(ctx, 'M4 -24 33 -24 32 -7 19 -12 8 -6Z', '#713c59', '#ad7791', 1.4);
  line(ctx, 'M10 -23 12 -12 19 -16 28 -12 29 -23', '#dbb484', 1.25);
  oval(ctx, -40, -23, 1.3, 1.3, '#e8b879');
  oval(ctx, 39, -23, 1.3, 1.3, '#e8b879');
}

export function drawMerchantItem(
  ctx: Ctx,
  x: number,
  y: number,
  height: number,
  item: 'tonic' | 'blade'
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / 100, height / 100);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (item === 'tonic') {
    oval(ctx, 0, 0, 14, 3.2, '#4d302985');
    shape(
      ctx,
      'M-4 -24 5 -24 5 -16 Q14 -12 13 -4 Q13 1 4 1 L-5 1 Q-14 1 -13 -6 Q-12 -13 -4 -16Z',
      shade(ctx, -25, 0, '#ffd5ab', '#a96f83'),
      '#412e43'
    );
    shape(
      ctx,
      'M-11 -9 Q-5 -12 0 -9 Q4 -7 11 -10 L11 -4 Q10 0 4 0 L-5 0 Q-12 0 -11 -9Z',
      shade(ctx, -11, 0, '#ff8170', '#940d2f'),
      ''
    );
    shape(ctx, 'M-5 -28 6 -28 5 -23 -4 -23Z', '#c19667', '#5e4034', 1.3);
    shape(ctx, 'M-5 -22 5 -22 5 -19 -5 -19Z', '#b57263', '#694352', 0.8);
    shape(ctx, 'M-4 -6 -1 -9 3 -8 5 -5 1 -2 -3 -3Z', '#ffe8c099', '');
    line(ctx, 'M-7 -12 Q-11 -8 -9 -5 M-1 -18 -1 -15 M6 -25 4 -25', '#ffedc4', 1.35);
  } else {
    oval(ctx, 1, 0, 17, 2.8, '#4d302985');
    shape(
      ctx,
      'M6 -8 -7 -12 Q-13 -16 -18 -25 Q-9 -24 -2 -22 L11 -15Z',
      shade(ctx, -25, -8, '#fff5ca', '#8eafaf'),
      '#3a3641'
    );
    line(ctx, 'M-16 -23 Q-10 -16 8 -11 M-12 -22 -2 -19', '#fff4d8', 1.2);
    shape(ctx, 'M9 -14 Q14 -14 18 -8 L21 -4 17 0 13 -1 5 -8Z', '#695041', '#392b2c', 1.3);
    line(ctx, 'M12 -10 8 -6 M15 -8 11 -4 M18 -6 15 -2', '#aa7b51', 1.2);
    shape(ctx, 'M11 -16 13 -14 7 -6 4 -7Z', '#d2a062', '#4b3732', 1.25);
    oval(ctx, 17.5, -3.2, 1.2, 1.25, '#eab675');
  }

  ctx.restore();
}

function gear(ctx: Ctx, x: number, y: number, radius: number, angle: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let tooth = 0; tooth < 10; tooth += 1) {
    ctx.rotate(Math.PI / 5);
    ctx.fillStyle = color;
    ctx.fillRect(-radius * 0.16, -radius, radius * 0.32, radius * 0.33);
  }
  oval(ctx, 0, 0, radius * 0.81, radius * 0.81, color);
  oval(ctx, 0, 0, radius * 0.61, radius * 0.61, '#412b29');
  for (let spoke = 0; spoke < 5; spoke += 1) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.fillStyle = color;
    ctx.fillRect(-radius * 0.085, -radius * 0.65, radius * 0.17, radius * 0.5);
  }
  oval(ctx, 0, 0, radius * 0.24, radius * 0.24, color);
  oval(ctx, -radius * 0.08, -radius * 0.08, radius * 0.09, radius * 0.09, '#ffe3a2');
  ctx.restore();
}

function wing(ctx: Ctx, x: number, y: number, angle: number, back: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (back) ctx.scale(-0.88, 0.9);
  shape(
    ctx,
    'M-5 -9 Q16 -13 23 5 L38 43 23 34 29 49 14 41 13 45 -2 30 -8 10Z',
    shade(ctx, -10, 45, back ? '#914c47' : '#b66553', '#47303a'),
    '#2e2026'
  );
  shape(ctx, 'M6 4 Q21 6 23 13 L37 41 Q20 31 16 24Z', shade(ctx, 4, 45, '#e0aa63', '#895132'));
  shape(ctx, 'M0 10 Q12 11 15 23 L24 45 Q11 38 6 29Z', shade(ctx, 8, 44, '#d88c4e', '#744631'));
  shape(ctx, 'M-5 11 Q6 13 7 28 L12 41 Q1 35 -3 26Z', '#a56342');
  line(ctx, 'M9 10 21 22 31 34 M4 17 10 29 19 39 M-3 17 2 30', '#f5bc78', 1.1);
  oval(ctx, 2, 0, 7, 6.5, '#e2a35a', -0.22);
  oval(ctx, 2, 0, 4.6, 4.2, '#6d4933');
  oval(ctx, 1.2, -0.7, 1.7, 1.7, '#ffe69a');
  ctx.restore();
}

function guardian(
  ctx: Ctx,
  t: number,
  swing: number,
  stagger: number,
  opening: number,
  fallen: number
) {
  const breath = Math.sin(t * 2.1);
  const wings = Math.sin(t * 2.6) * 0.08;
  ctx.save();
  ctx.globalAlpha *= 1 - fallen * 0.35;
  ctx.translate(-swing * 9 + stagger * 7 + fallen * 16, fallen * 1.5);
  ctx.rotate(stagger * 0.1 - swing * 0.075 + fallen * 0.88);

  for (const x of [-16, 13]) {
    ctx.save();
    ctx.translate(x, 0);
    shape(
      ctx,
      'M-6 -25 7 -24 9 -15 5 -9 6 -5 11 -4 12 -1 3 -1 1 -5 -1 -1 -8 -1 -8 -4 -6 -8 -9 -13Z',
      shade(ctx, -27, 0, '#d29e58', '#71442f')
    );
    oval(ctx, 0, -16, 4.7, 5.2, '#6d4b37');
    oval(ctx, -1, -17, 2, 2.5, '#d09c57');
    line(ctx, 'M-7 -3 -5 -5 M5 -3 7 -4 M1 -5 3 -10', '#f2cb77', 1.2);
    ctx.restore();
  }

  ctx.translate(0, breath * 0.9);
  wing(
    ctx,
    -24 - opening * 4,
    -61 + opening * 8,
    -wings + swing * 0.75 - stagger * 0.18 - opening * 0.21,
    true
  );
  shape(
    ctx,
    'M-24 -60 Q-28 -44 -19 -28 Q-12 -17 1 -17 Q23 -19 30 -38 L28 -65 3 -73Z',
    shade(ctx, -73, -17, '#b98148', '#51402f')
  );
  shape(ctx, 'M-19 -57 Q-24 -39 -12 -26 Q1 -13 17 -29 Q27 -41 19 -57Z', '#4a3230', '#e2a457', 2);
  line(ctx, 'M-22 -47 Q-21 -31 -10 -24 M20 -33 24 -43 M-6 -22 5 -20 12 -24', '#e9b46b', 1.1);
  if (opening > 0) {
    ctx.save();
    ctx.globalAlpha *= opening * (1 - fallen);
    const bloom = ctx.createRadialGradient(-1, -41, 0, -1, -41, 43);
    bloom.addColorStop(0, '#c6fbffe0');
    bloom.addColorStop(0.39, '#92ddfecb');
    bloom.addColorStop(1, '#65bde900');
    ctx.fillStyle = bloom;
    ctx.fillRect(-44, -84, 86, 86);
    oval(ctx, -1, -41, 21, 21, '#142935');
    ctx.restore();
  }
  ctx.save();
  ctx.shadowColor = '#a4f4ff';
  ctx.shadowBlur = opening * (1 - fallen) * (16 + Math.sin(t * 7) * 4);
  gear(
    ctx,
    -1,
    -41,
    15 + opening * 4,
    t * 1.25 + opening * Math.sin(t * 3) * 0.24 + stagger,
    fallen > 0.55 ? '#81706f' : opening > 0.4 ? '#b7f4ff' : '#e1a95d'
  );
  ctx.restore();
  wing(
    ctx,
    23 + opening * 5,
    -61 + opening * 8,
    wings - swing * 1.3 + stagger * 0.3 + opening * 0.26,
    false
  );

  ctx.save();
  ctx.translate(-5 - swing * 3, -73);
  ctx.rotate(breath * 0.035 - stagger * 0.1);
  shape(
    ctx,
    'M-27 -9 Q-32 -23 -33 -27 L-18 -21 Q-13 -27 -4 -26 L8 -23 27 -29 Q25 -18 20 -12 Q24 -1 15 8 L1 12 -12 10 Q-25 8 -27 -9Z',
    shade(ctx, -27, 12, '#ffc775', '#935636'),
    '#392b2a',
    1.8
  );
  shape(
    ctx,
    'M-29 -21 Q-20 -11 -13 -12 Q-6 -17 -1 -9 Q6 -17 19 -19 L25 -25 Q20 -13 12 -10 L1 -4 -6 -4 -15 -7Z',
    '#f7be69',
    '#9d663b',
    1.15
  );
  oval(ctx, -16, -7, 9.2, 9.9, '#69452f', -0.4);
  oval(ctx, 6, -7, 11.7, 11.3, '#6a4731', 0.32);
  oval(ctx, -16, -7, 7.3, 8.2, '#f4b65b', -0.4);
  oval(ctx, 6, -7, 9.5, 9.1, '#f4b65b', 0.32);
  const glow = (6 + swing * 4 + Math.sin(t * 3.2)) * (1 - fallen);
  ctx.shadowColor = '#ffc65e';
  ctx.shadowBlur = glow;
  oval(
    ctx,
    -17,
    -7,
    4.3,
    5.5,
    fallen > 0.55 ? '#815c41' : stagger > 0.35 ? '#ffad70' : '#fff1ab',
    -0.25
  );
  oval(ctx, 4, -7, 6.4, 6.4, fallen > 0.55 ? '#815c41' : stagger > 0.35 ? '#ffad70' : '#fff1ab');
  ctx.shadowBlur = 0;
  oval(ctx, -18.5, -7.6, 1.4, 2.8, '#fffbe6', -0.25);
  oval(ctx, 2, -7.7, 2.1, 3.7, '#fffbe6');
  shape(ctx, 'M-8 -6 -1 -4 -4 5 -10 8 -11 1Z', '#ffcf72', '#6c452d', 1.15);
  line(ctx, 'M-12 5 -16 4 M1 5 7 6 12 2 M15 -16 20 -19', '#ffe2a0', 1.05);
  ctx.restore();
  ctx.restore();
}

export function drawActor(
  ctx: Ctx,
  x: number,
  y: number,
  height: number,
  t: number,
  type: RoomType,
  action: ActionId | null,
  progress: number,
  hit: boolean,
  opening = 0,
  fallen = 0
): void {
  if (type !== 'battle' && type !== 'merchant' && type !== 'boss') {
    drawProp(ctx, x, y, height, t, type, action, progress, hit);
    return;
  }

  const gesture = action ? Math.sin(Math.PI * progress) : 0;
  const swing = action ? Math.sin(Math.PI * progress) ** 2 : 0;
  const stagger = hit ? Math.max(0.35, swing) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / 100, height / 100);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (type === 'battle') raider(ctx, t, swing, stagger);
  if (type === 'merchant') merchant(ctx, t, gesture, action);
  if (type === 'boss') guardian(ctx, t, swing * (1 - opening), stagger, opening, fallen);
  ctx.restore();
}
