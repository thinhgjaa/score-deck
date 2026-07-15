import './styles/main.css';
import { PAGE_TITLES } from './lib/icons.js';
import { subscribeStore } from './lib/storage.js';
import { resetDelegated, showToast } from './lib/ui.js';
import { renderMembers } from './views/members.js';
import { renderScores } from './views/scores.js';
import { renderDebts } from './views/debts.js';
import { renderHistory } from './views/history.js';

const view = /** @type {HTMLElement} */ (document.getElementById('view'));

/** @type {string | null} */
let lastRouteKey = null;

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const route = parts[0] || 'members';
  const param = parts[1] || null;
  if (!['members', 'scores', 'debts', 'history'].includes(route)) {
    return { route: 'members', param: null };
  }
  return { route, param };
}

function setActiveNav(route) {
  document.querySelectorAll('.app-nav a').forEach((a) => {
    const r = a.getAttribute('data-route');
    const active = r === route;
    a.classList.toggle('is-active', active);
    a.setAttribute('aria-current', active ? 'page' : 'false');
  });
}

function navigate(hash) {
  if (location.hash !== hash) location.hash = hash;
  else scheduleRender();
}

let renderQueued = false;

/**
 * Coalesces back-to-back render requests (e.g. store notify + navigate for
 * one action) into a single render per microtask tick.
 */
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  queueMicrotask(() => {
    renderQueued = false;
    render();
  });
}

function render() {
  const { route, param } = parseHash();
  const routeKey = param ? `${route}/${param}` : route;
  const routeChanged = routeKey !== lastRouteKey;
  lastRouteKey = routeKey;

  setActiveNav(route);
  document.title = PAGE_TITLES[route] || 'Score Deck';

  if (routeChanged) {
    window.scrollTo(0, 0);
  }

  const ctx = { onChange: scheduleRender, navigate };

  // Views attach delegated listeners on `view` itself; without this they
  // stack up on every re-render (duplicate confirm() dialogs, leaks).
  resetDelegated(view);

  if (route === 'members') renderMembers(view, ctx);
  else if (route === 'scores') renderScores(view, ctx, param);
  else if (route === 'debts') renderDebts(view, ctx, param);
  else renderHistory(view, ctx);

  if (routeChanged) {
    queueMicrotask(() => {
      const heading = /** @type {HTMLElement | null} */ (view.querySelector('.page-title h2, h2'));
      heading?.focus({ preventScroll: true });
    });
  }
}

window.addEventListener('hashchange', scheduleRender);
subscribeStore(scheduleRender);

window.addEventListener('score-deck:storage-error', (e) => {
  const msg =
    e instanceof CustomEvent && typeof e.detail === 'string'
      ? e.detail
      : 'Không lưu được dữ liệu.';
  showToast(msg, 'err');
});

if (!location.hash) location.hash = '#/members';
else render();
