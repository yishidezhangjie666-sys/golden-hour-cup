import { BRAIN, PITCH, PLAYER } from './config.js';
import { attackDirection, center, clamp, closestPlayer, distance, goalX, movePlayer, positionFor, unit } from './world.js';
import { leadTarget, passBall, shootBall, startTackle } from './physics.js';

function corridorClearance(world, passer, target) {
  const dx = target.x - passer.x, dy = target.y - passer.y;
  const length = dx * dx + dy * dy || 1;
  return world.players.reduce((gap, defender) => {
    if (defender.team === passer.team) return gap;
    const along = ((defender.x - passer.x) * dx + (defender.y - passer.y) * dy) / length;
    if (along < 0.06 || along > 1.11) return gap;
    return Math.min(gap, distance(defender, { x: passer.x + along * dx, y: passer.y + along * dy }));
  }, 115);
}

export function choosePass(world, passer, aim = null) {
  const dir = attackDirection(world, passer.team);
  let options = world.players.filter(player => player !== passer && player.team === passer.team);
  if (options.some(player => player.role !== 0)) options = options.filter(player => player.role !== 0);
  const rating = player => {
    const lead = leadTarget(world, passer, player);
    const direction = unit(lead.x - passer.x, lead.y - passer.y);
    const angle = aim ? (direction.x * aim.x + direction.y * aim.y) * 150 : 0;
    const forward = (lead.x - passer.x) * dir;
    const length = distance(passer, lead);
    return angle + clamp(forward * 0.24, -54, 62) + corridorClearance(world, passer, lead) * 0.87
      - length * 0.12 - Math.max(0, length - 380) * 0.3 - (length < 32 ? 60 : 0);
  };
  return options.reduce((best, option) => !best || rating(option) > rating(best) ? option : best, null);
}

function runTo(player, target, speed, dt, sprint = false) {
  const range = distance(player, target);
  const { x, y } = target;
  movePlayer(player, range > 3 ? x - player.x : 0, range > 3 ? y - player.y : 0,
    speed * clamp(range / 21, 0.23, 1), dt, sprint);
}

function runKeeper(world, player, dt) {
  const { ball } = world;
  const direction = attackDirection(world, player.team);
  const line = goalX(-direction);
  const depth = Math.abs(ball.x - line);
  let target = { x: line + direction * (19 + clamp((250 - depth) * 0.15, 0, 28)), y: center.y + clamp((ball.y - center.y) * 0.43, -62, 62) };
  const approaching = !ball.owner && ball.vx * direction < -190 && ball.last?.team !== player.team;
  if (approaching && depth < 236) {
    const seconds = (target.x - ball.x) / ball.vx;
    const intercept = ball.y + ball.vy * seconds;
    target.y = clamp(intercept, center.y - 77, center.y + 77);
    if (seconds > 0 && seconds < 0.24 && Math.abs(intercept - player.y) < 49 && Math.abs(intercept - center.y) < 87) {
      player.dive = 0.34;
      player.diveSide = Math.sign(intercept - player.y) || 1;
    }
  }
  if (!ball.owner && ball.z < 10 && depth < 94 && Math.hypot(ball.vx, ball.vy) < 130 &&
      Math.abs(ball.y - center.y) < 110) target = ball;
  runTo(player, target, player.dive > 0 ? BRAIN.keeper * 1.28 : BRAIN.keeper, dt);
}

function supportTarget(world, player, attacking) {
  const base = positionFor(world, player);
  const { ball } = world;
  const dir = attackDirection(world, player.team);
  const shift = (ball.x - center.x) * (attacking ? 0.54 : 0.34);
  const gap = player.role === 4 ? 108 : player.role === 1 ? -118 : 72;
  const preferred = ball.x + dir * gap;
  const x = base.x + shift;
  const marker = world.players.find(other => other.team !== player.team && other.role === player.role);
  if (!attacking && marker && (marker.x - center.x) * dir < 95) {
    return {
      x: clamp(marker.x - dir * 49, 45, PITCH.width - 45),
      y: clamp(marker.y + (ball.y - marker.y) * 0.19, 35, PITCH.height - 35)
    };
  }
  const bias = attacking ? 0.53 : 0.14;
  const wave = Math.sin(world.age * 1.4 + player.role * 2) * 18;
  return {
    x: clamp(x + (preferred - x) * bias, 48, PITCH.width - 48),
    y: clamp(base.y + (ball.y - center.y) * 0.23 + wave, 40, PITCH.height - 40)
  };
}

function runCarrier(world, player, dt) {
  const dir = attackDirection(world, player.team);
  const x = goalX(dir);
  const range = Math.abs(player.x - x);
  const defender = closestPlayer(world.players.filter(other => other.team !== player.team), player);
  const pressure = distance(defender, player);
  if (world.aiWait <= 0 && world.ball.protection < 0.13) {
    world.aiWait = BRAIN.scan;
    if (player.role === 0 || (pressure < 61 && range > 180)) {
      const target = choosePass(world, player);
      if (target && (player.role === 0 || corridorClearance(world, player, target) > 21)) {
        passBall(world, player, target);
        world.aiWait = 0.55;
        return;
      }
    }
    if (range < 220 && Math.abs(player.y - center.y) < 146 && (pressure < 70 || range < 135 || world.rng() < 0.29)) {
      shootBall(world, player);
      world.aiWait = 0.58;
      return;
    }
  }
  const sidestep = pressure < 100 && (defender.x - player.x) * dir > 0
    ? (defender.y > player.y ? -1 : 1) * 82 : 0;
  runTo(player, { x: x - dir * 64, y: clamp(center.y + sidestep, 68, PITCH.height - 68) },
    BRAIN.pace * PLAYER.carry, dt, pressure < 77 && player.stamina > 0.4);
}

export function stepAI(world, dt) {
  const { ball, players, active } = world;
  world.aiWait -= dt;
  const free = !ball.owner;
  const pursuit = [0, 1].map(team => closestPlayer(players.filter(p => p.team === team && p.role !== 0),
    free ? { x: ball.x + ball.vx * 0.17, y: ball.y + ball.vy * 0.17 } : ball.owner));
  for (const player of players) {
    if (player === active) continue;
    if (ball.owner === player) {
      runCarrier(world, player, dt);
    } else if (player.role === 0) {
      runKeeper(world, player, dt);
    } else if (ball.intended === player || (pursuit[player.team] === player && ball.owner?.team !== player.team)) {
      const lead = ball.intended === player ? clamp(distance(player, ball) / 460, 0.035, 0.36) : 0.16;
      const target = ball.owner ?? { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead };
      runTo(player, target, BRAIN.press, dt, distance(player, target) > 70 && player.stamina > 0.35);
      if (ball.owner && distance(player, ball.owner) < PLAYER.tackle + 7) startTackle(player);
    } else {
      runTo(player, supportTarget(world, player, ball.last?.team === player.team), BRAIN.pace, dt);
    }
  }
}
