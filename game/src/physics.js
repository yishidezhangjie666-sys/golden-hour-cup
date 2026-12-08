import { BALL, MATCH, PITCH, PLAYER } from './config.js';
import { attackDirection, center, clamp, distance, goalX, unit } from './world.js';

const mouth = PITCH.goal / 2;
const maxShotOffset = mouth - PITCH.post - BALL.radius - 2;

export function claimBall(world, player) {
  const { ball } = world;
  Object.assign(ball, {
    owner: player, last: player, kind: 'carry', z: 0, vx: 0, vy: 0, vz: 0,
    protection: 0.28, trail: [], intended: null
  });
  world.receiver = null;
  world.receiverTime = 0;
  if (player.team === 0) world.active = player;
}

function strike(world, player, target, speed, lift, kind) {
  const { ball } = world;
  const heading = unit(target.x - ball.x, target.y - ball.y);
  if (heading.x === 0 && heading.y === 0) return false;
  Object.assign(ball, {
    owner: null, last: player, vx: heading.x * speed, vy: heading.y * speed,
    z: 0, vz: lift, kind, kickLock: 0.27, protection: 0, track: 0,
    trail: [{ x: ball.x, y: ball.y, z: 0 }], intended: null, onTarget: false
  });
  player.fx = heading.x;
  player.fy = heading.y;
  player.kick = kind === 'shot' ? 0.31 : 0.20;
  world.events.push(kind);
  return true;
}

export function leadTarget(world, passer, receiver) {
  const seconds = clamp(distance(passer, receiver) / 390, 0.16, 0.85);
  return {
    x: clamp(receiver.x + receiver.vx * seconds * 0.8 + attackDirection(world, passer.team) * 13, 15, PITCH.width - 15),
    y: clamp(receiver.y + receiver.vy * seconds * 0.8, 15, PITCH.height - 15)
  };
}

export function passBall(world, passer, receiver) {
  if (!receiver || receiver.team !== passer.team || receiver === passer || world.ball.owner !== passer) return false;
  const target = leadTarget(world, passer, receiver);
  const speed = clamp(distance(world.ball, target) * 1.35 + 240, 295, BALL.pass + 105);
  if (!strike(world, passer, target, speed, 0, 'pass')) return false;
  world.ball.intended = receiver;
  if (passer.team === 0) {
    world.receiver = receiver;
    world.receiverTime = 1.55;
  }
  return true;
}

export function shootBall(world, shooter, aimY) {
  if (world.ball.owner !== shooter) return false;
  const direction = attackDirection(world, shooter.team);
  const x = goalX(direction);
  const range = Math.abs(x - shooter.x);
  const keeper = world.players.find(player => player.team !== shooter.team && player.role === 0);
  const openSide = keeper.y >= center.y ? -1 : 1;
  const intended = aimY ?? center.y + openSide * maxShotOffset * 0.78;
  const error = Math.max(0, range - 235) * 0.22 + Math.max(0, 0.45 - shooter.stamina) * 27;
  const y = clamp(intended, center.y - maxShotOffset, center.y + maxShotOffset) + (world.rng() * 2 - 1) * error;
  const speed = BALL.shot - clamp((range - 180) * 0.52, 0, 235);
  if (!strike(world, shooter, { x, y }, speed, clamp(range * 0.31, 116, 151), 'shot')) return false;
  world.ball.onTarget = Math.abs(y - center.y) < maxShotOffset;
  return true;
}

export function startTackle(player) {
  if (player.cooldown > 0 || player.stamina < 0.12) return;
  player.cooldown = PLAYER.tackleCooldown;
  player.tackle = PLAYER.tackleTime;
  player.stamina = Math.max(0, player.stamina - 0.085);
}

export function resolveTackles(world) {
  const owner = world.ball.owner;
  if (!owner || world.ball.protection > 0) return;
  const defenders = world.players.filter(player => player.team !== owner.team && player.tackle > 0);
  for (const defender of defenders) {
    if (distance(defender, owner) > PLAYER.tackle + defender.stamina * 6) continue;
    const heading = unit(owner.x - defender.x, owner.y - defender.y);
    const facing = heading.x * defender.fx + heading.y * defender.fy;
    if (facing < -0.18 && distance(defender, world.ball) > 19) continue;
    claimBall(world, defender);
    world.events.push('tackle');
    break;
  }
}

function countShot(world) {
  if (world.ball.kind === 'shot' && world.ball.onTarget) {
    world.shots[world.ball.last.team]++;
    world.ball.onTarget = false;
  }
}

function scoreGoal(world, line) {
  const { ball } = world;
  const team = attackDirection(world, 0) === line ? 0 : 1;
  const own = ball.last?.team !== team;
  countShot(world);
  world.score[team]++;
  world.goals.push({ team, name: ball.last?.name ?? 'Uncredited', time: MATCH.seconds - world.time, own });
  world.phase = 'goal';
  world.phaseTimer = MATCH.goalBreak;
  world.restartTeam = 1 - team;
  world.cheer = 1;
  ball.owner = null;
  world.events.push('goal');
}

function reboundFrame(ball) {
  for (const x of [0, PITCH.width]) {
    if (Math.abs(ball.x - x) > BALL.radius + PITCH.post) continue;
    for (const y of [center.y - mouth, center.y + mouth]) {
      if (ball.z > PITCH.bar + BALL.radius) continue;
      const gap = distance(ball, { x, y });
      if (gap >= BALL.radius + PITCH.post) continue;
      const normal = unit(ball.x - x || 0.1, ball.y - y);
      const approach = ball.vx * normal.x + ball.vy * normal.y;
      if (approach >= 0) continue;
      ball.vx -= 1.85 * approach * normal.x;
      ball.vy -= 1.85 * approach * normal.y;
      ball.x = x + normal.x * (BALL.radius + PITCH.post);
      ball.y = y + normal.y * (BALL.radius + PITCH.post);
      return true;
    }
  }
  return false;
}

function checkGoalLine(world, previous) {
  const { ball } = world;
  const line = ball.x > PITCH.width ? 1 : ball.x < 0 ? -1 : 0;
  if (!line) return;
  const x = goalX(line);
  const mix = (x - previous.x) / (ball.x - previous.x);
  const y = previous.y + (ball.y - previous.y) * mix;
  const z = previous.z + (ball.z - previous.z) * mix;
  if (Math.abs(y - center.y) < mouth - PITCH.post) {
    if (z < PITCH.bar - BALL.radius) {
      scoreGoal(world, line);
      return;
    }
    if (z < PITCH.bar + BALL.radius) ball.vz = -Math.abs(ball.vz) * 0.75 - 44;
  }
  ball.x = clamp(ball.x, 0, PITCH.width);
  ball.vx *= -0.68;
  ball.onTarget = false;
}

function receiveBall(world) {
  const { ball } = world;
  const speed = Math.hypot(ball.vx, ball.vy);
  const candidates = world.players.filter(player => {
    if (ball.kickLock > 0 && player === ball.last) return false;
    const keeper = player.role === 0;
    const high = keeper ? (player.dive > 0 ? 37 : 24) : 13;
    const reach = keeper ? (player.dive > 0 ? 32 : 21)
      : ball.intended === player ? PLAYER.control + 4 : PLAYER.control;
    if (ball.z > high || distance(ball, player) > reach) return false;
    return !keeper || speed < 420 || player.dive > 0 || distance(ball, player) < 13;
  });
  candidates.sort((a, b) => distance(a, ball) - distance(b, ball));
  const receiver = candidates[0];
  if (!receiver) return;
  if (receiver.role === 0 && receiver.team !== ball.last?.team) {
    countShot(world);
    if (speed > 320) world.events.push('save');
  }
  claimBall(world, receiver);
}

export function stepBall(world, dt) {
  const { ball } = world;
  ball.protection = Math.max(0, ball.protection - dt);
  ball.kickLock = Math.max(0, ball.kickLock - dt);
  if (ball.owner) {
    const p = ball.owner;
    ball.x = clamp(p.x + p.fx * 14, 2, PITCH.width - 2);
    ball.y = clamp(p.y + p.fy * 14, 2, PITCH.height - 2);
    world.possession[p.team] += dt;
    return;
  }

  const previous = { x: ball.x, y: ball.y, z: ball.z };
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z = Math.max(0, ball.z + ball.vz * dt);
    ball.vz = ball.z > 0 ? ball.vz - BALL.gravity * dt : 0;
  }
  const friction = Math.exp(-dt * (ball.z > 0 ? 0.14 : BALL.drag));
  ball.vx *= friction;
  ball.vy *= friction;

  if (world.phase === 'goal') {
    const line = goalX(attackDirection(world, world.goals.at(-1).team));
    ball.x = clamp(ball.x, line - (line > 0 ? 0 : PITCH.depth - 5), line + (line > 0 ? PITCH.depth - 5 : 0));
    ball.y = clamp(ball.y, center.y - mouth + 7, center.y + mouth - 7);
    ball.vx *= Math.exp(-8 * dt);
    ball.vy *= Math.exp(-8 * dt);
  } else {
    if (!reboundFrame(ball)) checkGoalLine(world, previous);
    if (ball.y < 0 || ball.y > PITCH.height) {
      ball.y = clamp(ball.y, 0, PITCH.height);
      ball.vy *= -0.73;
    }
    if (world.phase === 'playing') receiveBall(world);
  }

  ball.track += dt;
  if (ball.track >= 0.022) {
    ball.track = 0;
    if (Math.hypot(ball.vx, ball.vy) > 65) ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    else ball.trail.shift();
    if (ball.trail.length > 10) ball.trail.shift();
  }
}
