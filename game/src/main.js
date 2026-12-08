import { CLUBS, MATCH, PITCH, PLAYER } from './config.js';
import { advanceClock, attackDirection, clockText, createWorld, distance, goalX, kickoff,
  matchSummary, movePlayer, selectPlayer, separatePlayers, unit } from './world.js';
import { passBall, resolveTackles, shootBall, startTackle, stepBall } from './physics.js';
import { choosePass, stepAI } from './ai.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { screenshotWorld } from './shots.js';

export function beginMatch(seed) {
  const world = createWorld(seed);
  kickoff(world, 0);
  return world;
}

function resolveAction(world, action, command) {
  const { active, ball } = world;
  if (action.kind === 'switch') {
    selectPlayer(world, true);
    return true;
  }
  if (action.kind === 'tackle') {
    if (ball.owner?.team !== 0) startTackle(active);
    return true;
  }
  const aim = command.x || command.y ? unit(command.x, command.y) : null;
  let kind = action.kind;
  let target;
  if (action.kind === 'click') {
    const { point } = action;
    target = world.players.find(player => player.team === 0 && player !== (ball.owner ?? active) &&
      Math.hypot(player.x - point.x, player.y - point.y - 16) < 29);
    const line = goalX(attackDirection(world, 0));
    if (target) kind = 'pass';
    else if (Math.abs(point.x - line) < 190 || (ball.owner && Math.abs(point.x - line) < Math.abs(active.x - line) - 65)) kind = 'shoot';
    else return true;
  }
  if (ball.owner?.team !== 0) return false;
  if (kind === 'pass') return passBall(world, ball.owner, target ?? choosePass(world, ball.owner, aim));
  if (kind === 'shoot') return shootBall(world, ball.owner, action.point?.y);
  return true;
}

export function stepMatch(world, command, dt) {
  world.age += dt;
  world.cheer = Math.max(0, world.cheer - dt * 0.29);
  if (world.phase === 'goal' || world.phase === 'half-time') {
    if (world.phase === 'goal') stepBall(world, dt);
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.phase === 'half-time') {
        world.half = 2;
        kickoff(world, 1);
      } else {
        kickoff(world, world.restartTeam);
      }
    }
    return;
  }
  if (world.phase !== 'playing') return;
  world.aim = command.aim;
  world.switchLock -= dt;
  world.receiverTime -= dt;
  selectPlayer(world, false);

  for (const action of command.actions ?? []) {
    if (!resolveAction(world, action, command)) world.buffer = { action, until: world.age + 0.25 };
  }
  const active = world.active;
  const carrying = world.ball.owner === active;
  movePlayer(active, command.x ?? 0, command.y ?? 0,
    PLAYER.speed * (carrying ? PLAYER.carry : 1) * (active.tackle > 0 ? 1.13 : 1), dt, command.sprint);
  stepAI(world, dt);
  separatePlayers(world.players);
  resolveTackles(world);
  stepBall(world, dt);
  if (world.buffer && (world.buffer.until < world.age ||
      (world.phase === 'playing' && world.ball.owner?.team === 0 && resolveAction(world, world.buffer.action, command)))) {
    world.buffer = null;
  }
  if (world.phase === 'playing') advanceClock(world, dt);
}

function bindHUD() {
  const id = name => document.getElementById(name);
  const score = id('score');
  const clock = id('clock');
  const half = id('half');
  const stamina = id('stamina');
  const staminaFill = stamina.firstElementChild;
  const overlay = id('overlay');
  const notice = id('announcement');
  const cards = { title: id('title-card'), paused: id('pause-card'), 'full-time': id('end-card') };
  let lastWorld, lastScore, lastPhase, lastPlayer, lastStamina;
  return function renderHUD(world, paused) {
    const phase = paused ? 'paused' : world.phase;
    if (lastWorld !== world) {
      lastWorld = world;
      lastScore = lastPhase = lastPlayer = lastStamina = undefined;
    }
    const tally = world.score.join('–');
    if (tally !== lastScore) {
      score.innerHTML = `${world.score[0]} <span>–</span> ${world.score[1]}`;
      lastScore = tally;
    }
    const time = clockText(world.time);
    if (clock.textContent !== time) clock.textContent = time;
    const period = world.phase === 'full-time' ? 'FULL TIME' : world.phase === 'half-time' ? 'HALF TIME' :
      world.half === 1 ? '1ST HALF' : '2ND HALF';
    if (half.textContent !== period) half.textContent = period;
    if (world.active !== lastPlayer) {
      lastPlayer = world.active;
      id('player-name').textContent = lastPlayer.name;
      id('shirt-number').textContent = String(lastPlayer.number).padStart(2, '0');
    }
    const energy = Math.round(world.active.stamina * 100);
    if (energy !== lastStamina) {
      lastStamina = energy;
      staminaFill.style.transform = `scaleX(${energy / 100})`;
      stamina.setAttribute('aria-valuenow', energy);
    }
    const arrow = attackDirection(world, 0) > 0 ? '→' : '←';
    if (id('direction').lastElementChild.textContent !== arrow) id('direction').lastElementChild.textContent = arrow;
    if (lastPhase === phase) return;
    lastPhase = phase;
    overlay.hidden = !cards[phase];
    for (const [name, card] of Object.entries(cards)) card.hidden = name !== phase;
    notice.hidden = phase !== 'goal' && phase !== 'half-time';
    id('pause').setAttribute('aria-pressed', String(paused));
    if (phase === 'goal') {
      const goal = world.goals.at(-1);
      id('announcement-side').textContent = CLUBS[goal.team].nick.toUpperCase();
      id('announcement-title').textContent = 'GOAL!';
      id('announcement-detail').textContent = goal.name + (goal.own ? ' · Own goal' : '');
    }
    if (phase === 'half-time') {
      id('announcement-side').textContent = 'GOLDEN HOUR CUP';
      id('announcement-title').textContent = 'HALF TIME';
      id('announcement-detail').textContent = 'Teams switch ends';
    }
    if (phase === 'full-time') {
      const { result, share } = matchSummary(world);
      id('result').textContent = result;
      id('final-score').textContent = `Home ${world.score[0]}–${world.score[1]} Away`;
      id('home-shots').textContent = world.shots[0];
      id('away-shots').textContent = world.shots[1];
      id('home-share').textContent = `${share}%`;
      id('away-share').textContent = `${100 - share}%`;
      id('scorers').textContent = world.goals.map(goal =>
        `${goal.name} ${clockText(goal.time)}${goal.own ? ' (OG)' : ''}`).join('  ·  ') || 'No goals scored';
    }
  };
}

function mount() {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') ?? 1) >>> 0;
  const preset = screenshotWorld(params.get('shot'), seed);
  let world = preset ?? createWorld(seed);
  const canvas = document.getElementById('pitch');
  const render = createRenderer(canvas, seed);
  const hud = bindHUD();
  const audio = createAudio();
  let paused = false, debt = 0, previous = 0;
  const playing = () => !preset && !paused && world.phase === 'playing';
  function pause() {
    if (preset || !['playing', 'goal', 'half-time'].includes(world.phase)) return;
    paused = !paused;
    input.clear();
  }
  function mute() {
    if (preset) return;
    document.getElementById('mute').setAttribute('aria-pressed', String(audio.toggle()));
  }
  const input = createInput(canvas, { playing, pause, mute });
  function begin() {
    if (preset) return;
    audio.unlock();
    world = beginMatch(seed);
    paused = false;
    debt = 0;
    input.clear();
    document.activeElement?.blur();
  }
  for (const id of ['begin', 'again']) document.getElementById(id).addEventListener('click', begin);
  document.getElementById('pause').addEventListener('click', pause);
  document.getElementById('resume').addEventListener('click', () => {
    audio.unlock();
    pause();
    document.activeElement?.blur();
  });
  document.getElementById('mute').addEventListener('click', mute);
  window.addEventListener('keydown', event => {
    if (!event.repeat && event.code === 'Enter' && document.activeElement === document.body &&
        ['title', 'full-time'].includes(world.phase)) begin();
  });

  const draw = () => { render(world); hud(world, paused); };
  if (preset) {
    draw();
    return;
  }
  function frame(now) {
    const elapsed = previous ? Math.min(0.08, (now - previous) / 1000) : 0;
    previous = now;
    if (!paused) {
      debt += elapsed;
      while (debt >= MATCH.step) {
        stepMatch(world, input.read(), MATCH.step);
        debt -= MATCH.step;
      }
      for (const event of world.events.splice(0)) audio.event(event);
    }
    audio.ambience(world.cheer, !paused && world.phase !== 'title' && world.phase !== 'full-time', world.age);
    draw();
    requestAnimationFrame(frame);
  }
  draw();
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') mount();
