import './kajkopay/ui/styles.css';
import { S, init, actions, setField, setRenderer, refresh } from './kajkopay/ui/controller.js';
import { render as view } from './kajkopay/ui/views.js';

const root = document.getElementById('app');
function draw() {
  const active = document.activeElement; const name = active?.name;
  const sel = active?.selectionStart;
  root.innerHTML = view();
  if (name) { const el = root.querySelector(`[name="${name}"]`); if (el && el.type !== 'password') { el.focus(); try { el.setSelectionRange(sel, sel); } catch { /* not text */ } } }
}
setRenderer(draw);

// Delegated events: no inline handlers (CSP friendly).
root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]'); if (!el || el.disabled) return;
  e.preventDefault();
  const fn = actions[el.dataset.action];
  if (fn) fn({ ...el.dataset });
});
root.addEventListener('submit', (e) => {
  e.preventDefault();
  const act = e.target.dataset.submit;
  if (actions[act]) actions[act]({});
});
const store = (e) => {
  if (e.target.type === "file") {
    if (e.type === "change" && e.target.files[0]) actions.scan(e.target.files[0]);
    return;
  }
  const el = e.target; if (!el.name) return;
  const redraw = setField(el.name, el.value);
  // selects that change dependent state re-render immediately
  if (redraw || el.tagName === "SELECT") draw();
};
root.addEventListener('input', store);
root.addEventListener('change', store);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.unlockedKey) refresh().then(draw).catch(() => {}); });

init().catch((e) => { root.innerHTML = `<p class="alert err">${String(e.message).replace(/</g, '&lt;')}</p>`; });

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
}
