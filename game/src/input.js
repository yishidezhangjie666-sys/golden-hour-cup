import { unproject } from './render.js';

const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const ACTION = { KeyX: 'pass', Space: 'shoot', KeyS: 'tackle', Tab: 'switch', KeyQ: 'switch' };

export function createInput(canvas, handlers) {
  const keys = new Set();
  const queue = [];
  let aim = null;

  function pointer(event) {
    const box = canvas.getBoundingClientRect();
    return unproject((event.clientX - box.left) * canvas.width / box.width,
      (event.clientY - box.top) * canvas.height / box.height);
  }

  window.addEventListener('keydown', event => {
    const { code, repeat } = event;
    if (!repeat && code === 'KeyM') handlers.mute();
    if (!repeat && (code === 'KeyP' || code === 'Escape')) handlers.pause();
    if (!handlers.playing()) return;
    if (MOVE.has(code) || ACTION[code]) event.preventDefault();
    if (MOVE.has(code)) keys.add(code);
    if (!repeat && ACTION[code]) queue.push({ kind: ACTION[code] });
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    queue.length = 0;
    if (handlers.playing()) handlers.pause();
  });

  canvas.addEventListener('pointermove', event => { aim = pointer(event); });
  canvas.addEventListener('pointerleave', () => { aim = null; });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('pointerdown', event => {
    if (!handlers.playing()) return;
    if (event.button === 0) queue.push({ kind: 'click', point: pointer(event) });
    if (event.button === 2) queue.push({ kind: 'tackle' });
  });

  const any = (...codes) => codes.some(code => keys.has(code));
  return {
    read() {
      return {
        x: Number(any('KeyD', 'ArrowRight')) - Number(any('KeyA', 'ArrowLeft')),
        y: Number(any('KeyS', 'ArrowDown')) - Number(any('KeyW', 'ArrowUp')),
        sprint: any('ShiftLeft', 'ShiftRight'),
        aim, actions: queue.splice(0)
      };
    },
    clear() { keys.clear(); queue.length = 0; }
  };
}
