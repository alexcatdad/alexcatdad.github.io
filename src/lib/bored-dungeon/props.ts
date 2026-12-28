import type { ActionId, RoomType } from './types';

type Context = CanvasRenderingContext2D;

const shapes = new Map<string, Path2D>();

function paint(ctx: Context, data: string, fill: string | CanvasGradient, edge?: string): void {
  let shape = shapes.get(data);
  if (!shape) {
    shape = new Path2D(data);
    shapes.set(data, shape);
  }
  ctx.fillStyle = fill;
  ctx.fill(shape);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.stroke(shape);
  }
}

function shade(ctx: Context, top: number, bottom: number, light: string, dark: string) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  return gradient;
}

function dot(
  ctx: Context,
  x: number,
  y: number,
  radius: number,
  color: string | CanvasGradient
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
}

function star(ctx: Context, x: number, y: number, radius: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  paint(ctx, 'M0 -1Q .18 -.18 1 0Q .18 .18 0 1Q -.18 .18 -1 0Q -.18 -.18 0 -1Z', color);
  ctx.restore();
}

function chest(ctx: Context, t: number, p: number, mimic: boolean, hit: boolean): void {
  const attack = Math.sin(Math.PI * p);
  const open = mimic ? 0.55 + 0.1 * Math.sin(t * 3) + attack * 0.65 : Math.sin((Math.PI * p) / 2);
  if (mimic) {
    ctx.translate((hit ? 15 : -21) * attack, -10 * attack);
    ctx.rotate((hit ? 0.2 : -0.08) * attack);
  }
  const gold = shade(ctx, -42, -4, '#ffd789', '#985321');
  const red = shade(ctx, -46, 0, '#9d4c38', '#411f28');
  paint(ctx, 'M-42 -42 29 -42 49 -52 47 -13 28 -2 -39 -2Z', red, '#2b171b');
  paint(ctx, 'M29 -42 49 -52 47 -13 28 -2Z', '#4b2630', '#291923');
  paint(ctx, 'M-41 -42 29 -42 49 -52 25 -57 -23 -57Z', '#30131d', '#a96637');

  for (const x of [-32, 19]) {
    ctx.save();
    ctx.translate(x, 0);
    paint(ctx, 'M-4 -46 4 -46 3 -2 -5 -2Z', gold, '#6d391e');
    dot(ctx, 0, -30, 1.4, '#ffe2a3');
    dot(ctx, -1, -8, 1.4, '#ffe2a3');
    ctx.restore();
  }
  paint(ctx, 'M-40 -9 29 -9 47 -18 47 -13 29 -2 -39 -2Z', gold, '#733b23');
  paint(
    ctx,
    'M-19 -18Q-12 -26 -7 -23Q-12 -17 -19 -18ZM4 -16Q10 -28 15 -26Q15 -20 4 -16Z',
    '#d38b4e'
  );

  if (mimic) {
    paint(ctx, 'M-40 -42Q-10 -58 36 -46L31 -33 -38 -35Z', '#270d19');
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate(-34 + i * 10, -38 - (i % 2) * 2);
      paint(ctx, 'M-4 0Q-2 -8 2 -13L5 0Z', '#ffe4ad', '#974b42');
      ctx.restore();
    }
    ctx.save();
    ctx.translate(-19 * attack, -2 * attack);
    paint(
      ctx,
      'M14 -46C-2 -51 -6 -37 -18 -47C-34 -61 -49 -60 -52 -50C-56 -38 -45 -36 -45 -44C-47 -50 -38 -51 -30 -45C-14 -30 -3 -42 14 -42Z',
      shade(ctx, -60, -35, '#fb9aab', '#93375e'),
      '#54203d'
    );
    ctx.restore();
  } else if (p > 0) {
    for (let i = 0; i < 7; i++) {
      const leap = Math.sin(Math.PI * p);
      const x = (i - 3) * (5 + 6 * p);
      const y = -44 - (23 + (i % 3) * 12) * leap + p * 13;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p * (i - 3));
      paint(ctx, 'M-3 -5 3 -5 5 0 3 5 -3 5 -5 0Z', '#f4b655', '#ffeac4');
      ctx.restore();
      star(ctx, x + 5, y - 8, 3 * leap, '#ffefc0');
    }
  }

  ctx.save();
  ctx.translate(4, -48 - 22 * open);
  ctx.rotate(-0.08 - 0.23 * open);
  const lid = shade(ctx, -34, 3, '#ad5843', '#51202b');
  const trim = shade(ctx, -34, 8, '#ffe1a0', '#ae632b');
  paint(ctx, 'M-45 5Q-46 -24 -22 -31L25 -33Q44 -29 45 -7L28 5Z', lid, '#3f2028');
  paint(ctx, 'M26 -30Q42 -24 45 -7L28 5Q31 -18 18 -27Z', '#522633', '#b57b48');
  for (const x of [-32, 13]) {
    ctx.save();
    ctx.translate(x, 0);
    paint(ctx, 'M-5 5Q-6 -15 7 -33L15 -33Q2 -15 4 5Z', trim, '#8e4b26');
    dot(ctx, 1, -6, 1.4, '#fff0b7');
    dot(ctx, 7, -23, 1.4, '#fff0b7');
    ctx.restore();
  }
  paint(ctx, 'M-45 -2 29 -2 45 -13 45 -7 28 5 -45 5Z', trim, '#7b4426');
  if (mimic) {
    for (let i = 0; i < 7; i++) {
      ctx.save();
      ctx.translate(-39 + i * 10, 4);
      paint(ctx, 'M-3 0 5 0Q4 10 0 13Z', '#ffe9bb', '#a7634d');
      ctx.restore();
    }
  }
  paint(ctx, 'M-15 -7Q-8 -11 -1 -7L-1 8Q-8 13 -15 8Z', trim, '#8e4825');
  paint(ctx, 'M-10 3A2 2 0 1 1 -6 3L-5 7 -11 7Z', '#361e22');
  ctx.restore();
}

function log(ctx: Context, angle: number): void {
  ctx.save();
  ctx.rotate(angle);
  paint(
    ctx,
    'M-34 -7Q-38 0 -32 7L31 7Q41 1 34 -7Z',
    shade(ctx, -8, 8, '#a15635', '#3c2227'),
    '#2d1c26'
  );
  paint(ctx, 'M30 -7Q40 -8 40 0Q38 9 29 7Q25 1 30 -7Z', '#d69655', '#613633');
  paint(ctx, 'M32 -3Q37 -4 36 1Q34 5 31 3Q30 0 32 -3Z', '#77472e');
  paint(ctx, 'M-25 -5 -7 -3 -1 -4 16 -1 -23 0Z', '#cb8150');
  ctx.restore();
}

function campfire(ctx: Context, t: number, p: number): void {
  const opacity = ctx.globalAlpha;
  const pulse = Math.sin(p * Math.PI);
  for (let i = 0; i < 7; i++) {
    ctx.save();
    ctx.translate((i - 3) * 11, -5 - (i % 2) * 4);
    paint(
      ctx,
      'M-9 4 -10 -3 -4 -9 4 -10 10 -4 9 3 2 6Z',
      shade(ctx, -10, 5, i % 2 ? '#9a7462' : '#705660', '#332b36'),
      '#2a2431'
    );
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0, -12);
  log(ctx, 0.25);
  log(ctx, -0.25);
  ctx.restore();
  ctx.save();
  ctx.translate(Math.sin(t * 4) * 3, -9);
  ctx.scale(1 + 0.06 * Math.sin(t * 6), 1 + 0.08 * Math.sin(t * 5) + 0.21 * pulse);
  const light = ctx.createRadialGradient(0, -35, 3, 0, -35, 55);
  light.addColorStop(0, '#ff773b54');
  light.addColorStop(1, '#ff773b00');
  dot(ctx, 0, -35, 55, light);
  paint(
    ctx,
    'M-23 -1C-44 -17 -29 -32 -27 -50Q-14 -42 -14 -31C-22 -56 10 -65 0 -89C34 -67 13 -53 23 -43Q32 -46 31 -57C49 -32 37 -9 17 -1Z',
    shade(ctx, -90, 0, '#da412e', '#fc9a46'),
    '#e87147'
  );
  paint(
    ctx,
    'M-17 0C-35 -13 -14 -20 -10 -37Q-4 -30 -6 -21C-14 -40 13 -50 12 -60C28 -39 7 -37 18 -21Q26 -25 28 -34C37 -16 21 -3 13 0Z',
    shade(ctx, -62, 0, '#ffc24c', '#ffe28b')
  );
  paint(ctx, 'M-9 -1C-19 -11 -2 -16 0 -31C14 -21 16 -11 8 -1Z', '#fff1be');
  ctx.restore();
  for (let i = 0; i < 6; i++) {
    const age = (t * 0.82 + i / 6) % 1;
    ctx.globalAlpha = opacity * Math.sin(age * Math.PI);
    dot(ctx, (i - 2.5) * 9 + Math.sin(age * 5 + i) * 7, -24 - 72 * age, 1 + (i % 3) / 2, '#ffc67e');
  }
  ctx.globalAlpha = opacity;
}

function trap(ctx: Context, t: number, p: number, action: ActionId | null): void {
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate((i - 2.5) * 12, 0);
    paint(ctx, 'M-6 0 -1 -15 6 0Z', shade(ctx, -15, 0, '#eab271', '#633833'), '#40262c');
    ctx.restore();
  }
  const disarming = action === 'trap_disarm';
  const dashing = action === 'trap_dash';
  const pin = disarming ? Math.min(1, Math.max(0, (p - 0.32) / 0.24)) : 0;
  const lock = pin * pin * (3 - 2 * pin);
  const patrol = 0.56 * Math.sin(t * 3.1);
  // Fixed brake cable and latch stay still while the axe swings.
  const brace = shade(ctx, -104, -30, '#736678', '#44333c');
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#362832';
  ctx.beginPath();
  ctx.moveTo(-2, -96);
  ctx.quadraticCurveTo(-52, -80, -37, -38);
  ctx.stroke();
  ctx.lineWidth = 0.85;
  ctx.strokeStyle = '#c39161';
  ctx.stroke();
  paint(ctx, 'M-13 -104H13L16 -98 11 -92H-11L-16 -98Z', brace, '#332630');
  paint(ctx, 'M-44 -39Q-44 -47 -37 -47Q-31 -47 -31 -39V-33H-44Z', brace, '#372834');
  ctx.save();
  ctx.translate(-37, -39);
  ctx.rotate(-0.49 + lock * 1.13);
  paint(ctx, 'M-2 2V-16H2V2Z', '#d2a15f', '#533343');
  dot(ctx, 0, -16, 3.9, '#ffe49a');
  dot(ctx, -1.1, -17.5, 1.3, '#fff3c9');
  ctx.restore();

  ctx.save();
  ctx.translate(0, -99);
  const motion = dashing
    ? (0.56 + 0.4 * Math.sin(p * Math.PI)) * Math.sin(t * 3.1 + p * 4)
    : patrol;
  ctx.rotate(motion * (1 - lock) - 0.91 * lock);
  for (let i = 0; i < 6; i++) {
    const y = i * 8;
    ctx.lineWidth = i % 2 ? 2 : 3.5;
    ctx.strokeStyle = i % 2 ? '#e5aa66' : '#9a6344';
    ctx.beginPath();
    ctx.ellipse(0, y, i % 2 ? 2 : 4, 5.75, -0.25, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.translate(0, 50);
  ctx.lineWidth = 1;
  paint(
    ctx,
    'M-5 -7Q-22 -1 -35 -14C-52 3 -39 29 -23 38Q-23 23 -10 18L11 18Q25 22 24 38C40 29 52 3 35 -14Q22 -1 5 -7Z',
    shade(ctx, -14, 38, '#979593', '#44434e'),
    '#38282e'
  );
  const rim = shade(ctx, -14, 38, '#fff0aa', '#b47642');
  paint(
    ctx,
    'M-35 -14C-47 8 -36 24 -23 38C-39 29 -52 3 -35 -14ZM35 -14C47 8 36 24 24 38C40 29 52 3 35 -14Z',
    rim
  );
  paint(ctx, 'M-7 -12 7 -12 9 23 -8 24Z', shade(ctx, -12, 24, '#aa6341', '#58312f'), '#3e2630');
  dot(ctx, 0, 6, 4, '#edb777');
  dot(ctx, -1, 5, 1.3, '#ffe1a2');
  ctx.restore();

  dot(ctx, 0, -98, 7, '#ac815b');
  dot(ctx, 0, -98, 4.1, '#4e3a40');
  if (lock > 0) {
    ctx.save();
    ctx.globalAlpha *= lock;
    ctx.translate(0, -12 * (1 - lock));
    const brakeGlow = ctx.createRadialGradient(2, -93, 0, 2, -93, 15);
    brakeGlow.addColorStop(0, '#ffdc7eba');
    brakeGlow.addColorStop(1, '#ffbf5200');
    dot(ctx, 2, -93, 15, brakeGlow);
    paint(ctx, 'M-10 -98H12L10 -93H-8Z', '#ffcf7e', '#744638');
    paint(ctx, 'M1 -94H6L5 -85H2Z', '#ffc069', '#744638');
    dot(ctx, -7, -96, 1.3, '#fff3bd');
    ctx.restore();
  }
}

function pedestal(ctx: Context, color: string): void {
  const stone = shade(ctx, -36, 0, '#635962', '#292735');
  paint(
    ctx,
    'M-29 -3 -20 -10 -15 -10 -15 -29 -25 -33 -21 -39 21 -39 29 -33 17 -29 17 -10 23 -10 30 -3 28 0 -29 0Z',
    stone,
    '#292330'
  );
  paint(ctx, 'M-25 -33 -21 -39 21 -39 29 -33 18 -30 -17 -30Z', color, '#503943');
  paint(ctx, 'M-27 -3 -18 -9 18 -9 27 -3Z', '#807078');
  paint(ctx, 'M0 -27 8 -20 0 -12 -8 -20Z', color, '#51353e');
  paint(ctx, 'M0 -23 3 -20 0 -16 -3 -20Z', '#fff1be');
}

function shrine(ctx: Context, t: number, p: number): void {
  pedestal(ctx, '#91bdad');
  ctx.save();
  ctx.translate(Math.sin(t * 2.2) * 5, Math.cos(t * 2.2) * 4 - 9 * p);
  const glow = ctx.createRadialGradient(0, -66, 3, 0, -66, 48);
  glow.addColorStop(0, '#7ee8e68c');
  glow.addColorStop(1, '#7ee8e600');
  dot(ctx, 0, -66, 48, glow);
  paint(
    ctx,
    'M3 -36C22 -37 32 -55 18 -64C30 -65 41 -78 32 -82Q30 -74 20 -75C24 -80 29 -91 24 -102Q21 -93 7 -90C-15 -85 -27 -70 -21 -60C-17 -50 -3 -57 0 -48Q1 -41 -8 -44Q-15 -46 -10 -38Q-4 -33 3 -36Z',
    shade(ctx, -103, -36, '#affff0', '#42a9be'),
    '#6adbdf'
  );
  paint(
    ctx,
    'M-17 -66C-10 -59 -3 -63 1 -72C7 -69 12 -74 17 -79Q8 -65 19 -60Q-10 -47 -17 -66Z',
    '#6fdde1'
  );
  dot(ctx, -11, -68, 2.7, '#fff7d4');
  dot(ctx, 0, -72, 2.7, '#fff7d4');
  ctx.strokeStyle = '#144e64';
  ctx.beginPath();
  ctx.arc(-5, -67, 3.2, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 5; i++) {
    const phase = i * 1.26 + t * 1.7;
    star(ctx, Math.cos(phase) * (31 + p * 12), -66 + Math.sin(phase) * 25, 2 + (i % 2), '#c2eee1');
  }
}

function lore(ctx: Context, t: number, p: number): void {
  pedestal(ctx, '#ce984d');
  ctx.save();
  ctx.translate(0, Math.sin(t * 2.4) * 3 - 10 * p);
  ctx.rotate(Math.sin(t * 1.65) * 0.035);
  paint(
    ctx,
    'M-46 -61 -39 -92Q-15 -97 0 -77Q18 -96 43 -93L47 -62Q20 -61 0 -48Q-24 -62 -46 -61Z',
    shade(ctx, -94, -48, '#a74642', '#532b3c'),
    '#452537'
  );
  paint(
    ctx,
    'M-42 -62 -35 -90Q-13 -92 0 -76Q14 -94 40 -90L43 -63Q17 -66 0 -50Q-14 -64 -42 -62Z',
    shade(ctx, -94, -50, '#f7d58a', '#b87843'),
    '#8d4e35'
  );
  paint(
    ctx,
    'M-39 -66 -33 -90Q-13 -94 0 -76Q13 -96 38 -92L39 -67Q13 -69 0 -52Q-16 -68 -39 -66Z',
    shade(ctx, -93, -52, '#fff1bc', '#db9a55'),
    '#c08751'
  );
  ctx.strokeStyle = '#b47847';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-30 - i * 0.8, -85 + i * 5);
    ctx.quadraticCurveTo(-13, -86 + i * 5, -5, -74 + i * 4);
    ctx.moveTo(6, -76 + i * 4);
    ctx.quadraticCurveTo(16, -86 + i * 5, 33, -87 + i * 5);
    ctx.stroke();
  }
  ctx.globalAlpha *= 0.75 + Math.sin(t * 3) * 0.2;
  star(ctx, -13, -78, 7 + 4 * p, '#fff6cb');
  star(ctx, 16, -78, 6 + 4 * p, '#fff6cb');
  ctx.restore();
  for (let i = 0; i < 6; i++) {
    const phase = t * 1.5 + (i * Math.PI) / 3;
    star(
      ctx,
      Math.cos(phase) * (34 + 14 * p),
      -79 + Math.sin(phase) * 12,
      1.5 + (i % 3),
      '#ffe7a4'
    );
  }
}

export function drawProp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  t: number,
  type: RoomType,
  action: ActionId | null,
  progress: number,
  hit: boolean
): void {
  if (height <= 0) return;
  const scale = height / 100;
  const p = action ? Math.max(0, Math.min(1, progress)) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineWidth = 1;
  ctx.lineJoin = 'round';
  switch (type) {
    case 'cache':
    case 'mimic':
      chest(ctx, t, p, type === 'mimic', hit);
      break;
    case 'rest':
      campfire(ctx, t, p);
      break;
    case 'trap':
      trap(ctx, t, p, action);
      break;
    case 'shrine':
      shrine(ctx, t, p);
      break;
    case 'lore':
      lore(ctx, t, p);
      break;
  }
  ctx.restore();
}
