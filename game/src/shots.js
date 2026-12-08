import { PITCH } from './config.js';
import { createWorld } from './world.js';

const COVER = [
  [41, 294], [268, 303], [421, 132], [553, 427], [632, 245],
  [1001, 279], [775, 236], [750, 107], [799, 401], [457, 316]
];
const CHANCE = [
  [31, 283], [235, 376], [492, 162], [666, 411], [848, 252],
  [1006, 265], [809, 315], [742, 120], [892, 410], [545, 292]
];

function playersAt(world, positions) {
  positions.forEach(([x, y], i) => {
    const player = world.players[i];
    Object.assign(player, { x, y, vx: i % 5 ? (i < 5 ? 1 : -1) * (66 + i * 7) : 0, vy: i % 2 ? -24 : 18 });
  });
}

function ballInFlight(world, x, y, z, vx, vy, kind) {
  Object.assign(world.ball, { x, y, z, vx, vy, kind, owner: null,
    trail: Array.from({ length: 10 }, (_, i) => {
      const lag = (10 - i) * 0.017;
      return { x: x - vx * lag, y: y - vy * lag, z: Math.max(0, z * (1 - lag * 3.8)) };
    })
  });
}

export function screenshotWorld(name, seed) {
  if (!['cover', 'start', 'play', 'end'].includes(name)) return null;
  const world = createWorld(seed);
  world.age = 12.4;
  playersAt(world, COVER);
  if (name === 'start') {
    Object.assign(world.ball, { x: 312, y: 356, owner: null });
    return world;
  }
  world.phase = 'playing';
  world.active = world.players[4];
  world.active.stamina = 0.78;
  world.score = [1, 0];
  world.time = 124;
  ballInFlight(world, 598, 350, 1, 466, -234, 'pass');

  if (name === 'play') {
    playersAt(world, CHANCE);
    world.time = 46;
    world.half = 2;
    // Mirror team ownership across the pitch so home is attacking left in the second half.
    for (const player of world.players) {
      player.x = PITCH.width - player.x;
      player.vx *= -1;
      player.fx *= -1;
    }
    const goalie = world.players[5];
    goalie.dive = 0.31;
    goalie.diveSide = -1;
    world.active.stride = 1.4;
    world.active.kick = 0.19;
    world.cheer = 0.58;
    ballInFlight(world, 92, 238, 27, -590, -103, 'shot');
  }
  if (name === 'end') {
    world.phase = 'full-time';
    world.half = 2;
    world.time = 0;
    world.score = [2, 1];
    world.shots = [6, 3];
    world.possession = [101, 79];
    world.goals = [
      { team: 0, name: 'Vega', time: 56 },
      { team: 1, name: 'Silva', time: 109 },
      { team: 0, name: 'Solis', time: 163 }
    ];
    world.cheer = 0.6;
  }
  return world;
}
