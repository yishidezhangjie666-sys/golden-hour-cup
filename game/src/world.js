import { CLUBS, MATCH, PITCH, PLAYER } from './config.js';

const formation = [[27, 270], [250, 270], [395, 118], [395, 422], [492, 270]];
export const center = { x: PITCH.width / 2, y: PITCH.height / 2 };
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function randomStream(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function unit(x, y) {
  const length = Math.hypot(x, y);
  return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

export function attackDirection(world, team) {
  return team === world.half - 1 ? 1 : -1;
}

export function goalX(direction) {
  return direction === 1 ? PITCH.width : 0;
}

export function positionFor(world, player) {
  const [x, y] = formation[player.role];
  return { x: attackDirection(world, player.team) === 1 ? x : PITCH.width - x, y };
}

export function createWorld(seed = 1) {
  const rng = randomStream(seed);
  const players = CLUBS.flatMap((club, team) => club.roster.map(([number, name], role) => ({
    team, role, number, name, x: 0, y: 0, vx: 0, vy: 0, fx: 1, fy: 0,
    stamina: 1, tackle: 0, cooldown: 0, dive: 0, kick: 0, stride: rng() * 6.28, skin: Math.floor(rng() * 4)
  })));
  const world = {
    seed, rng, players, phase: 'title', time: MATCH.seconds, half: 1,
    score: [0, 0], shots: [0, 0], possession: [0, 0], goals: [],
    ball: {}, events: [], age: 0, cheer: 0, phaseTimer: 0,
    switchLock: 0, receiver: null, receiverTime: 0
  };
  kickoff(world, 0);
  world.phase = 'title';
  world.events.length = 0;
  return world;
}

export function kickoff(world, team) {
  for (const player of world.players) {
    Object.assign(player, positionFor(world, player), {
      vx: 0, vy: 0, fx: attackDirection(world, player.team), fy: 0, dive: 0, kick: 0, tackle: 0, cooldown: 0
    });
  }
  const owner = world.players.find(player => player.team === team && player.role === 4);
  const direction = attackDirection(world, team);
  owner.x = center.x - direction * 15;
  world.ball = {
    ...center, z: 0, vx: 0, vy: 0, vz: 0, owner, last: owner,
    protection: 0.7, kickLock: 0, trail: [], track: 0, kind: 'carry'
  };
  world.active = world.players[4];
  world.restartTeam = team;
  world.switchLock = 0;
  world.receiver = null;
  world.receiverTime = 0;
  world.buffer = null;
  world.aiWait = 0.48;
  world.phase = 'playing';
  world.events.push('whistle');
}

export function closestPlayer(players, target) {
  return players.reduce((best, player) => !best || distance(player, target) < distance(best, target) ? player : best, null);
}

export function selectPlayer(world, manual) {
  const { ball, active } = world;
  if (ball.owner?.team === 0) {
    world.active = ball.owner;
    return;
  }
  const outfield = world.players.filter(player => player.team === 0 && player.role !== 0);
  if (manual) {
    const ranked = outfield.sort((a, b) => distance(a, ball) - distance(b, ball));
    world.active = ranked[(ranked.indexOf(active) + 1) % ranked.length];
    world.switchLock = 1.15;
  } else if (world.receiverTime > 0) {
    world.active = world.receiver;
  } else if (world.switchLock <= 0) {
    const nearest = closestPlayer(outfield, ball);
    if (active.role === 0 || distance(nearest, ball) + 33 < distance(active, ball)) world.active = nearest;
  }
}

export function movePlayer(player, dx, dy, speed, dt, sprint = false) {
  const heading = unit(dx, dy);
  const moving = heading.x !== 0 || heading.y !== 0;
  const boosting = moving && sprint && player.stamina > 0.04 && !player.exhausted;
  if (boosting) player.stamina = Math.max(0, player.stamina - PLAYER.drain * dt);
  else if (!sprint || !moving) player.stamina = Math.min(1, player.stamina + PLAYER.refill * dt);
  if (player.stamina < 0.05) player.exhausted = true;
  if (player.stamina > 0.22) player.exhausted = false;
  const pace = boosting ? speed * PLAYER.sprint / PLAYER.speed : speed;
  const response = Math.min(1, dt * (moving ? 13 : 19));
  player.vx += (heading.x * pace - player.vx) * response;
  player.vy += (heading.y * pace - player.vy) * response;
  player.x = clamp(player.x + player.vx * dt, 8, PITCH.width - 8);
  player.y = clamp(player.y + player.vy * dt, 8, PITCH.height - 8);
  if (moving) [player.fx, player.fy] = [heading.x, heading.y];
  player.stride += Math.hypot(player.vx, player.vy) * dt / 9;
  player.cooldown = Math.max(0, player.cooldown - dt);
  player.tackle = Math.max(0, player.tackle - dt);
  player.dive = Math.max(0, player.dive - dt);
  player.kick = Math.max(0, player.kick - dt);
}

export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const gap = distance(a, b);
      if (gap >= 19) continue;
      const offset = unit(b.x - a.x || 0.001, b.y - a.y);
      const push = (19 - gap) * 0.48;
      a.x = clamp(a.x - offset.x * push, 8, PITCH.width - 8);
      a.y = clamp(a.y - offset.y * push, 8, PITCH.height - 8);
      b.x = clamp(b.x + offset.x * push, 8, PITCH.width - 8);
      b.y = clamp(b.y + offset.y * push, 8, PITCH.height - 8);
    }
  }
}

export function finishMatch(world) {
  world.time = 0;
  world.phase = 'full-time';
  world.events.push('whistle');
}

export function advanceClock(world, dt) {
  const limit = world.half === 1 ? MATCH.half : 0;
  world.time = Math.max(limit, world.time - dt);
  if (world.time > limit) return;
  if (world.half === 1) {
    world.phase = 'half-time';
    world.phaseTimer = MATCH.halfBreak;
    world.events.push('whistle');
  } else {
    finishMatch(world);
  }
}

export function clockText(seconds) {
  const whole = Math.ceil(seconds);
  return [Math.floor(whole / 60), whole % 60].map(part => String(part).padStart(2, '0')).join(':');
}

export function matchSummary(world) {
  const [home, away] = world.score;
  const [ours, theirs] = world.possession;
  const share = ours + theirs > 0 ? Math.round(ours / (ours + theirs) * 100) : 50;
  return { result: home > away ? 'YOU WIN' : home < away ? 'YOU LOSE' : 'DRAW', share };
}
