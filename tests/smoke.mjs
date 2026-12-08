import assert from 'node:assert/strict';
import { MATCH } from '../game/src/config.js';
import { beginMatch, stepMatch } from '../game/src/main.js';
import { claimBall, passBall, shootBall, startTackle, resolveTackles, stepBall } from '../game/src/physics.js';
import { attackDirection, clockText, matchSummary, movePlayer } from '../game/src/world.js';
import { screenshotWorld } from '../game/src/shots.js';

const dt = MATCH.step;
const world = beginMatch(1);
assert.equal(world.phase, 'playing');
assert.equal(clockText(world.time), '03:00');
assert.equal(world.ball.owner, world.players[4]);
assert.deepEqual(world.events, ['whistle']);

const passer = world.ball.owner;
const receiver = world.players[3];
Object.assign(passer, { x: 430, y: 350 });
Object.assign(receiver, { x: 590, y: 390, vx: 48 });
Object.assign(world.ball, { x: 444, y: 350 });
assert.equal(passBall(world, passer, receiver), true);
assert.equal(world.ball.owner, null);
assert.ok(world.ball.vx > 300);
for (let i = 0; i < 180 && world.ball.owner === null; i++) {
  receiver.x += receiver.vx * dt;
  stepBall(world, dt);
}
assert.equal(world.ball.owner, receiver);
assert.equal(world.active, receiver);

const keeper = world.players[5];
Object.assign(keeper, { x: 1020, y: 334 });
Object.assign(receiver, { x: 844, y: 273, fx: 1, fy: 0 });
stepBall(world, dt);
assert.equal(shootBall(world, receiver, 227), true);
let height = 0;
for (let i = 0; i < 180 && world.phase === 'playing'; i++) {
  stepBall(world, dt);
  height = Math.max(height, world.ball.z);
}
assert.ok(height > 12);
assert.equal(world.phase, 'goal');
assert.deepEqual(world.score, [1, 0]);
assert.deepEqual(world.shots, [1, 0]);
assert.equal(world.goals[0].name, receiver.name);
for (let i = 0; i < 320 && world.phase === 'goal'; i++) stepMatch(world, {}, dt);
assert.equal(world.phase, 'playing');
assert.equal(world.ball.owner.team, 1);

const defender = world.players[1];
const opponent = world.ball.owner;
Object.assign(defender, { x: opponent.x - 23, y: opponent.y, fx: 1, fy: 0 });
world.ball.protection = 0;
startTackle(defender);
resolveTackles(world);
assert.equal(world.ball.owner, defender);

defender.stamina = 1;
for (let i = 0; i < 160; i++) movePlayer(defender, 0, 1, 149, dt, true);
assert.ok(defender.stamina < 0.65);
const drained = defender.stamina;
for (let i = 0; i < 120; i++) movePlayer(defender, 0, 0, 149, dt);
assert.ok(defender.stamina > drained + 0.18);

world.time = 90 + dt / 2;
stepMatch(world, {}, dt);
assert.equal(world.phase, 'half-time');
assert.equal(clockText(world.time), '01:30');
for (let i = 0; i < 415 && world.phase !== 'playing'; i++) stepMatch(world, {}, dt);
assert.equal(world.half, 2);
assert.equal(attackDirection(world, 0), -1);
world.time = dt / 2;
claimBall(world, world.players[4]);
stepMatch(world, {}, dt);
assert.equal(world.phase, 'full-time');
assert.equal(clockText(world.time), '00:00');
assert.equal(matchSummary(world).result, 'YOU WIN');
assert.equal(screenshotWorld('end', 1).phase, 'full-time');
assert.deepEqual(beginMatch(1).score, [0, 0]);

console.log('PASS — kickoff, lead pass, rising goal, restart, tackle, stamina, halftime, full time, replay');
