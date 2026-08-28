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

const BASE = import.meta.env.BASE_URL || '/score-deck/';
const getImgPath = (filename) => `${BASE.endsWith('/') ? BASE : BASE + '/'}images/${filename}`;

const GOD_IMAGES = [
  {
    category: 'god',
    src: getImgPath('god_1.jpg'),
    title: 'Thần Tài Phát Lộc',
    caption: '✨ Chúc Mừng Năm Mới — Phát Tài Phát Lộc!',
  },
  {
    category: 'god',
    src: getImgPath('god_2.jpg'),
    title: 'Thần Tài Vào Tiền',
    caption: '💰 Vốn Đầy Túi — Vào Tiền Rất Mượt!',
  },
  {
    category: 'god',
    src: getImgPath('god_3.jpg'),
    title: 'Mèo Thần Tài Trúng Lớn',
    caption: '🐾 Chiêu Tài Tấn Bảo — Thần Tài Gõ Cửa!',
  },
  {
    category: 'chow',
    src: getImgPath('chow_1.jpg'),
    title: 'Châu Nhuận Phát 1',
    caption: '♠️ Thần Bài Châu Nhuận Phát — Đánh Đâu Thắng Đó!',
  },
  {
    category: 'chow',
    src: getImgPath('chow_2.jpg'),
    title: 'Châu Nhuận Phát 4 Ace',
    caption: '♦️ Châu Nhuận Phát Cầm 4 Con Ace — Đại Thắng Ván Bài!',
  },
];
let currentGodIdx = 0;
let currentCategory = 'all';

function triggerGoldBlessingEffect() {
  const container = document.createElement('div');
  container.className = 'gold-confetti-container';
  document.body.appendChild(container);

  const particles = ['🧧', '💰', '✨', '🪙', '💎', '🌟', '🎴', '♠️', '♦️'];
  const count = 45;

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'gold-particle';
    el.textContent = particles[Math.floor(Math.random() * particles.length)];
    el.style.left = `${Math.random() * 100}%`;
    el.style.top = `${-10 - Math.random() * 20}%`;
    el.style.fontSize = `${1.1 + Math.random() * 1.6}rem`;
    el.style.animationDuration = `${1.2 + Math.random() * 1.5}s`;
    el.style.animationDelay = `${Math.random() * 0.5}s`;
    container.appendChild(el);
  }

  setTimeout(() => {
    container.remove();
  }, 2600);
}

function setupGodModal() {
  const modal = document.getElementById('god-modal');
  const openBtn = document.getElementById('open-god-modal');
  const closeBtn = document.getElementById('close-god-modal');
  const closeBtnBottom = document.getElementById('close-god-modal-bottom');
  const imgEl = /** @type {HTMLImageElement | null} */ (document.getElementById('god-active-img'));
  const captionEl = document.getElementById('god-active-caption');
  const prevBtn = document.getElementById('god-prev-btn');
  const nextBtn = document.getElementById('god-next-btn');

  if (!modal || !openBtn) return;

  function renderThumbs() {
    const container = document.getElementById('god-thumbs-container');
    if (!container) return;
    const items =
      currentCategory === 'all'
        ? GOD_IMAGES
        : GOD_IMAGES.filter((x) => x.category === currentCategory);

    container.innerHTML = items
      .map((item) => {
        const idx = GOD_IMAGES.indexOf(item);
        const isActive = idx === currentGodIdx;
        return `
          <button type="button" class="god-thumb-btn ${isActive ? 'is-active' : ''}" data-god-idx="${idx}">
            <img src="${item.src}" alt="${escapeHtml(item.title)}" />
            <span>${escapeHtml(item.title)}</span>
          </button>`;
      })
      .join('');

    container.querySelectorAll('.god-thumb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-god-idx') || 0);
        updateGodView(idx);
      });
    });
  }

  if (imgEl) {
    imgEl.onerror = () => {
      imgEl.src =
        'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"%3E%3Crect width="400" height="400" fill="%231a0d0a"/%3E%3Ctext x="50%25" y="45%25" dominant-baseline="middle" text-anchor="middle" fill="%23f1c40f" font-size="64"%3E🧧%3C/text%3E%3Ctext x="50%25" y="65%25" dominant-baseline="middle" text-anchor="middle" fill="%23eef5ea" font-size="20" font-family="sans-serif"%3EThần Tài May Mắn%3C/text%3E%3C/svg%3E';
    };
  }

  function updateGodView(idx) {
    currentGodIdx = (idx + GOD_IMAGES.length) % GOD_IMAGES.length;
    const item = GOD_IMAGES[currentGodIdx];
    if (imgEl) imgEl.src = item.src;
    if (captionEl) captionEl.textContent = item.caption;
    renderThumbs();
  }

  function openModal() {
    modal.hidden = false;
    modal.classList.add('is-open');
    updateGodView(currentGodIdx);
    showToast('🧧 Xin vía Thần Tài & Thần Bài Châu Nhuận Phát! Chúc bạn đại thắng!');
  }

  function closeModal() {
    modal.classList.remove('is-open');
    modal.hidden = true;
  }

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', closeModal);

  closeBtnBottom?.addEventListener('click', () => {
    const card = modal.querySelector('.god-modal-card');
    if (card) {
      card.classList.remove('is-blessed');
      void card.offsetWidth;
      card.classList.add('is-blessed');
    }

    triggerGoldBlessingEffect();
    showToast('✨ ĐÃ NHẬN VÍA MAY MẮN! Chúc bạn xả xui, đánh đâu thắng đó! 🧧💰');

    setTimeout(() => {
      closeModal();
      if (card) card.classList.remove('is-blessed');
    }, 1100);
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  prevBtn?.addEventListener('click', () => updateGodView(currentGodIdx - 1));
  nextBtn?.addEventListener('click', () => updateGodView(currentGodIdx + 1));

  document.querySelectorAll('.god-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.god-cat-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      currentCategory = btn.getAttribute('data-cat') || 'all';

      if (currentCategory !== 'all') {
        const firstMatch = GOD_IMAGES.findIndex((x) => x.category === currentCategory);
        if (firstMatch !== -1) currentGodIdx = firstMatch;
      }
      updateGodView(currentGodIdx);
    });
  });
}

setupGodModal();

if (!location.hash) location.hash = '#/members';
else render();
