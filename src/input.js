// Keyboard state: held keys + one-shot presses consumed per frame.
export const keys = new Set();
const pressed = [];
const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter', 'Escape']);
let onAny = null;

export function onAnyKey(fn) { onAny = fn; }

window.addEventListener('keydown', (e) => {
  if (BLOCK.has(e.code)) e.preventDefault();
  if (e.metaKey || e.ctrlKey) return;
  keys.add(e.code);
  pressed.push({ code: e.code, repeat: e.repeat });
  if (onAny) onAny(e);
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => keys.clear());

// Returns the press list for this frame (including key-repeat events) and clears it.
export function takePresses() {
  const out = pressed.slice();
  pressed.length = 0;
  return out;
}
