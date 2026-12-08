import { BALL, CLUBS, PITCH } from './config.js';
import { attackDirection, center, clamp, randomStream } from './world.js';

const WIDTH = 1280, HEIGHT = 800;
const TOP = 178, BOTTOM = 630;
const SKIN = ['#f4c08b', '#cd8b5f', '#985838', '#613c30'];
const LINE = '#fff7c8d9';

export function project(x, y, z = 0) {
  const t = y / PITCH.height;
  const scale = 0.82 + t * 0.185;
  return { x: WIDTH / 2 + (x - center.x) * scale, y: TOP + (BOTTOM - TOP) * t - z * scale, scale };
}

export function unproject(x, y) {
  const t = (y - TOP) / (BOTTOM - TOP);
  return { x: center.x + (x - WIDTH / 2) / (0.82 + 0.185 * t), y: t * PITCH.height };
}

function polygon(ctx, points, fill, stroke, width = 1) {
  ctx.beginPath();
  points.forEach(({ x, y }, index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  if (fill) {
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function fieldRect(ctx, x, y, w, h, fill, stroke, width) {
  const corners = [project(x, y), project(x + w, y), project(x + w, y + h), project(x, y + h)];
  polygon(ctx, [...corners, corners[0]], fill, stroke, width);
}

function pitchArc(ctx, x, y, radius, from, to) {
  const points = Array.from({ length: 41 }, (_, i) => {
    const angle = from + (to - from) * i / 40;
    return project(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  });
  polygon(ctx, points, null, LINE, 2.25);
}

function ellipse(ctx, x, y, rx, ry, fill, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function paintGrass(ctx, rng) {
  const lawn = ctx.createLinearGradient(80, 140, 1140, 670);
  lawn.addColorStop(0, '#a68c49');
  lawn.addColorStop(0.32, '#657e40');
  lawn.addColorStop(0.69, '#3d633d');
  lawn.addColorStop(1, '#2d5237');
  fieldRect(ctx, -90, -34, PITCH.width + 180, PITCH.height + 69, lawn);
  for (let i = 0; i < 12; i++) {
    fieldRect(ctx, i * PITCH.width / 12, 0, PITCH.width / 12, PITCH.height,
      i % 2 ? '#eced9a15' : '#122f1e19');
  }
  const sun = ctx.createLinearGradient(75, 160, 1040, 530);
  sun.addColorStop(0, '#ffda8146');
  sun.addColorStop(0.6, '#ffd48209');
  sun.addColorStop(1, '#00000000');
  fieldRect(ctx, -87, -32, PITCH.width + 174, PITCH.height + 65, sun);
  polygon(ctx, [project(370, -34), project(700, -34), project(1160, 443), project(1160, 575), project(995, 575)], '#ffe8a00c');
  for (let i = 0; i < 11200; i++) {
    const p = project(rng() * 1180 - 70, rng() * 600 - 30);
    ctx.fillStyle = i % 2 ? '#15170920' : '#fff0a824';
    ctx.fillRect(p.x, p.y, 0.5 + rng() * 2.5, 0.5 + rng() * 0.65);
  }
}

function paintMarkings(ctx) {
  const { width, height, boxDepth, boxWidth, spot, circle } = PITCH;
  fieldRect(ctx, 0, 0, width, height, null, LINE, 2.8);
  polygon(ctx, [project(center.x, 0), project(center.x, height)], null, LINE, 2.4);
  pitchArc(ctx, center.x, center.y, circle, 0, 2 * Math.PI);
  for (const x of [0, width]) {
    const side = x === 0 ? 1 : -1;
    fieldRect(ctx, x, center.y - boxWidth / 2, side * boxDepth, boxWidth, null, LINE, 2.3);
    fieldRect(ctx, x, center.y - 99, side * 52, 198, null, LINE, 2.2);
    const arc = Math.acos((boxDepth - spot) / 69);
    const offset = x === 0 ? 0 : Math.PI;
    pitchArc(ctx, x + side * spot, center.y, 69, offset - arc, offset + arc);
    pitchArc(ctx, x, 0, 16, x === 0 ? 0 : Math.PI / 2, x === 0 ? Math.PI / 2 : Math.PI);
    pitchArc(ctx, x, height, 16, x === 0 ? -Math.PI / 2 : Math.PI, x === 0 ? 0 : 3 * Math.PI / 2);
    const p = project(x + side * spot, center.y);
    ellipse(ctx, p.x, p.y, 2.9, 2.25, LINE);
  }
  const p = project(center.x, center.y);
  ellipse(ctx, p.x, p.y, 3.1, 2.5, LINE);
}

function paintGoal(ctx, x, side) {
  const from = center.y - PITCH.goal / 2, to = center.y + PITCH.goal / 2;
  const far = x + side * PITCH.depth;
  const p = (y, z = 0) => project(x, y, z);
  const back = (y, z = 0) => project(far, y, z);
  const roof = PITCH.bar, backRoof = roof * 0.63;
  polygon(ctx, [p(from), p(to), back(to + 9), back(from + 9)], '#14271a73');
  polygon(ctx, [p(from, roof), p(to, roof), back(to, backRoof), back(from, backRoof)], '#f6d6a12e');
  polygon(ctx, [back(from), back(to), back(to, backRoof), back(from, backRoof)], '#18271a37');
  for (let y = from; y <= to; y += 8) {
    polygon(ctx, [p(y, roof), back(y, backRoof), back(y)], null, '#f8ead0a4', 0.85);
  }
  for (let level = 0; level <= 4; level++) {
    const t = level / 4;
    const z = backRoof * t;
    polygon(ctx, [back(from, z), back(to, z)], null, '#fff1d898', 0.95);
    for (const y of [from, to]) polygon(ctx, [p(y, roof * t), back(y, z)], null, '#fff1d8ab', 0.9);
    const xNet = x + (far - x) * t;
    const h = roof + (backRoof - roof) * t;
    polygon(ctx, [project(xNet, from, h), project(xNet, to, h)], null, '#fff1d897', 0.9);
  }
  for (const y of [from, to]) polygon(ctx, [p(y), back(y), back(y, backRoof), p(y, roof)], null, '#e6d3ae', 1.6);
  const frame = [p(from), p(from, roof), p(to, roof), p(to)];
  polygon(ctx, frame, null, '#432f2299', 6.5);
  polygon(ctx, frame, null, '#fff1d1', 4.1);
  polygon(ctx, [p(from, roof), p(to, roof)], null, '#fffdf0', 1.4);
}

function paintCornerFlags(ctx) {
  for (const x of [0, PITCH.width]) {
    for (const y of [0, PITCH.height]) {
      const foot = project(x, y), top = project(x, y, 25);
      polygon(ctx, [foot, top], null, '#ffe1a6', 1.5);
      polygon(ctx, [top, { x: top.x + 13, y: top.y + 3 }, { x: top.x, y: top.y + 9 }], '#f59c52');
    }
  }
}

function stand(ctx, y, rows, step, rng, people) {
  for (let row = 0; row < rows; row++) {
    ctx.fillStyle = row % 2 ? '#4f4432' : '#403b2d';
    ctx.fillRect(0, y + row * step, WIDTH, step - 1);
    const palette = ['#a75a42', '#d18756', '#cbaf70', '#65766a', '#8f453d', '#b1a88c', '#55748e', '#303c3c'];
    for (let x = 4; x < WIDTH; x += 9 + rng() * 6) {
      if ([244, 638, 1034].some(aisle => Math.abs(x - aisle) < 13)) continue;
      const homeBlock = x < 610;
      const colors = homeBlock ? palette : [palette[6], '#506279', '#7e98a3', ...palette.slice(2)];
      people.push({
        x: x + rng() * 4, y: y + row * step + rng() * 3 + 5,
        color: colors[Math.floor(rng() * colors.length)], wave: rng() * 6.28, skin: SKIN[Math.floor(rng() * 4)]
      });
    }
  }
  for (const x of [244, 638, 1034]) {
    ctx.fillStyle = '#655a44';
    ctx.fillRect(x - 10, y, 20, rows * step);
    for (let row = 0; row < rows; row++) {
      ctx.fillStyle = '#a7956c65';
      ctx.fillRect(x - 10, y + row * step, 20, 1);
    }
  }
}

function paintCrowd(ctx, people, age, cheer) {
  for (const fan of people) {
    const { x, color, skin, wave } = fan;
    const jumping = Math.max(0, Math.sin(age * (cheer > 0.2 ? 11 : 2) + wave));
    const y = fan.y - jumping * (1 + cheer * 8);
    ellipse(ctx, x + 1, y + 4, 5.4, 2.6, '#110e0b60');
    ctx.fillStyle = color;
    ctx.fillRect(x - 3.6, y, 7.2, 4.7);
    ellipse(ctx, x, y - 1.65, 1.9, 2.25, skin);
    if (cheer > 0.22 && jumping > 0.56) {
      polygon(ctx, [{ x: x - 5, y: y - 4 }, { x: x - 3, y: y + 1 },
        { x: x + 3, y: y + 1 }, { x: x + 5, y: y - 4 }], null, '#f5c380', 1);
    }
  }
}

function paintRail(ctx, y, lower) {
  ctx.fillStyle = '#212922';
  ctx.fillRect(0, y, WIDTH, 19);
  ctx.fillStyle = '#f0c17f';
  ctx.fillRect(0, y + (lower ? 0 : 18), WIDTH, 1);
  ctx.font = '800 9px system-ui';
  ctx.textAlign = 'center';
  for (let index = 0; index < 10; index++) {
    const x = index * 128;
    ctx.fillStyle = index % 3 === 0 ? '#b66c49' : index % 3 === 1 ? '#39574b' : '#7c6246';
    ctx.fillRect(x + 4, y + 3, 120, 12);
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(['GOLDEN HOUR CUP', 'SUNDOWN FC', 'BLUE COAST'][index % 3], x + 64, y + 12.4);
  }
}

function paintBanners(ctx, age, cheer) {
  const flags = [[129, 111, '#b7533f'], [317, 112, '#dd9a59'], [944, 111, '#496e9e'], [1154, 115, '#527991'],
    [171, 696, '#b7533f'], [1104, 689, '#446892']];
  for (const [x, y, color] of flags) {
    const wave = Math.sin(age * (2.6 + cheer * 5) + x) * (3 + cheer * 5);
    polygon(ctx, [{ x, y: y + 15 }, { x, y: y - 18 }], null, '#d5b886', 1.55);
    polygon(ctx, [{ x, y: y - 18 }, { x: x + 17, y: y - 20 + wave }, { x: x + 33, y: y - 16 + wave },
      { x: x + 33, y: y - 4 + wave }, { x: x + 15, y: y - 7 + wave }, { x, y: y - 5 }], color, '#edc79580', 0.75);
    polygon(ctx, [{ x: x + 4, y: y - 12 }, { x: x + 29, y: y - 11 + wave }], null, '#ffe7b5b0', 1.4);
  }
}

function line(ctx, x1, y1, x2, y2, color, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.stroke();
}

function playerShadow(ctx, p) {
  const a = project(p.x, p.y);
  const b = project(p.x + 49, p.y + 26);
  line(ctx, a.x, a.y, b.x, b.y, '#18241950', 8 * a.scale);
  ellipse(ctx, a.x + 3, a.y + 2, 12 * a.scale, 4.6 * a.scale, '#18201487');
}

function drawPlayer(ctx, player, active) {
  const point = project(player.x, player.y);
  const { scale } = point;
  const kit = CLUBS[player.team];
  const shirt = player.role === 0 ? kit.keeper : kit.shirt;
  const shade = player.role === 0 ? (player.team ? '#2e8177' : '#9f671e') : kit.shade;
  const skin = SKIN[player.skin];
  const gait = Math.sin(player.stride) * Math.min(5.2, Math.hypot(player.vx, player.vy) / 26);
  const facing = player.fx;
  if (active) {
    ellipse(ctx, point.x, point.y, 18 * scale, 9 * scale, '#ffe3a4');
    ellipse(ctx, point.x, point.y, 15.7 * scale, 6.75 * scale, '#315135');
  }
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.scale(scale * 1.16, scale * 1.16);
  if (player.dive > 0) ctx.rotate((player.diveSide || 1) * Math.min(player.dive * 3.6, 1.06));
  const extension = player.kick > 0 ? Math.sin(Math.PI * clamp(player.kick / 0.33, 0, 1)) * 12 : 0;
  const feet = [-4 + gait, 4 - gait + extension * facing];
  for (const [i, foot] of feet.entries()) {
    const hip = i ? 4 : -4;
    const ankle = -3 - Math.max(0, (i ? -gait : gait) * 0.65) - (i ? extension * 0.7 : 0);
    line(ctx, hip, -11, foot, ankle - 2, skin, 4.2);
    line(ctx, foot, ankle - 4, foot, ankle, player.team ? '#30395a' : '#fff0ce', 4.4);
    line(ctx, foot - 1.7, ankle, foot + 2.1 + facing * 1.5, ankle, '#202019', 3);
  }
  polygon(ctx, [{ x: -8, y: -19 }, { x: 8, y: -19 }, { x: 8.4, y: -10 }, { x: 1, y: -10 },
    { x: 0, y: -13 }, { x: -1, y: -10 }, { x: -8.4, y: -10 }], kit.shorts);
  for (const side of [-1, 1]) {
    const hand = side * (player.dive > 0 ? 20 : 10) - gait * side * 0.27;
    const y = player.dive > 0 ? -25 : -16 + side * gait * 0.47;
    line(ctx, side * 8, -24, hand, y, skin, 3.7);
    if (player.role === 0) ellipse(ctx, hand, y, 2.7, 2.5, '#f7f4db');
  }
  polygon(ctx, [{ x: -4, y: -31 }, { x: 4, y: -31 }, { x: 11, y: -27 }, { x: 10, y: -22 },
    { x: 7.3, y: -22 }, { x: 7.7, y: -16 }, { x: -7.7, y: -16 }, { x: -7.3, y: -22 },
    { x: -10, y: -22 }, { x: -11, y: -27 }], shirt, shade, 0.8);
  polygon(ctx, [{ x: 4, y: -30 }, { x: 9, y: -27 }, { x: 7.7, y: -16 }, { x: 4, y: -16 }], shade + '85');
  line(ctx, -8, -26, -4, -29, '#fff1c491', 1.2);
  ctx.fillStyle = player.role === 0 ? '#252a24' : '#fff8e3';
  ctx.font = '900 10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(player.number, 0, -18.3);
  ellipse(ctx, facing * 1.6, -35.1, 5.25, 5.75, skin);
  ellipse(ctx, -0.85 + facing * 1.1, -37.65, 4.4, 3.15, ['#2c241d', '#433127', '#242521', '#30221e'][player.skin]);
  ellipse(ctx, 2.9 * facing, -34.6, 1.6, 1.3, skin);
  ctx.restore();

  if (active) {
    const x = point.x, y = point.y;
    polygon(ctx, [{ x: x - 6, y: y - 53 * scale }, { x: x + 6, y: y - 53 * scale }, { x, y: y - 45 * scale }], '#ffcf74', '#503720', 1);
    ctx.fillStyle = '#1b241b';
    ctx.fillRect(x - 15, y + 11, 30, 5);
    ctx.fillStyle = player.stamina < 0.25 ? '#ff825a' : '#ffd479';
    ctx.fillRect(x - 14, y + 12, 28 * player.stamina, 3);
  }
}

function drawBall(ctx, ball) {
  const ground = project(ball.x, ball.y);
  const point = project(ball.x, ball.y, ball.z);
  const speed = Math.hypot(ball.vx, ball.vy);
  const radius = BALL.radius * point.scale * (1.1 + clamp(ball.z * 0.012, 0, 0.28));
  if (!ball.owner && speed > 85 && ball.trail.length > 1) {
    const points = [...ball.trail.map(p => project(p.x, p.y, p.z)), point];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const t = i / points.length;
      line(ctx, a.x, a.y, b.x, b.y, `rgba(255,229,164,${t * 0.65})`, 0.6 + t * (ball.kind === 'shot' ? 7 : 5));
    }
  }
  ellipse(ctx, ground.x + ball.z * 0.23 + 1, ground.y + 2 + ball.z * 0.08, radius * 1.12, radius * 0.46, '#1b251a91');
  ellipse(ctx, point.x, point.y, radius + 1.1, radius + 1.1, '#292e24');
  ellipse(ctx, point.x, point.y, radius, radius, '#fff9e5');
  const angle = (ball.x + ball.y) * 0.10;
  const panel = Array.from({ length: 5 }, (_, i) => {
    const a = angle + i * Math.PI * 0.4;
    return { x: point.x + Math.cos(a) * radius * 0.41, y: point.y + Math.sin(a) * radius * 0.41 };
  });
  polygon(ctx, panel, '#353a31');
  for (let i = 0; i < 3; i++) {
    const a = angle + i * 2.094;
    ellipse(ctx, point.x + Math.cos(a) * radius * 0.78, point.y + Math.sin(a) * radius * 0.78,
      radius * 0.2, radius * 0.14, '#55594a', a);
  }
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const background = document.createElement('canvas');
  background.width = WIDTH;
  background.height = HEIGHT;
  const bg = background.getContext('2d', { alpha: false });
  const rng = randomStream(seed);
  const people = [];
  bg.fillStyle = '#3e3728';
  bg.fillRect(0, 0, WIDTH, HEIGHT);
  stand(bg, 79, 5, 11, rng, people);
  stand(bg, 674, 6, 9, rng, people);
  paintRail(bg, 132, false);
  paintRail(bg, 656, true);
  paintGrass(bg, rng);
  paintMarkings(bg);
  paintCornerFlags(bg);
  paintGoal(bg, 0, -1);
  paintGoal(bg, PITCH.width, 1);
  const light = bg.createRadialGradient(52, 123, 19, 52, 123, 660);
  light.addColorStop(0, '#ffcb7662');
  light.addColorStop(0.62, '#f9b85b10');
  light.addColorStop(1, '#ffb45700');
  bg.fillStyle = light;
  bg.fillRect(0, 78, WIDTH, 650);

  return function render(world) {
    ctx.drawImage(background, 0, 0);
    paintCrowd(ctx, people, world.age, world.cheer);
    paintBanners(ctx, world.age, world.cheer);
    const sorted = [...world.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) playerShadow(ctx, p);
    for (const p of sorted) drawPlayer(ctx, p, p === world.active && world.phase === 'playing');
    drawBall(ctx, world.ball);
    if (world.phase === 'playing' && world.ball.owner === world.active && world.aim) {
      const dir = attackDirection(world, 0);
      const x = dir > 0 ? PITCH.width : 0;
      if ((world.aim.x - world.active.x) * dir > 85 && Math.abs(world.aim.x - x) < 160) {
        const marker = project(x, clamp(world.aim.y, center.y - 59, center.y + 59), 15);
        ctx.beginPath();
        ctx.arc(marker.x, marker.y, 7, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffd881';
        ctx.lineWidth = 1.55;
        ctx.stroke();
      }
    }
  };
}
