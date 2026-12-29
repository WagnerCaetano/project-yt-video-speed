(() => {
  const PRESETS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 8, 16];
  const MIN = 0.25;
  const MAX = 16; // highest rate Chrome accepts
  const STEP = 0.5;
  const KEY = 'ytcs-speed';

  const clamp = (n) => Math.min(MAX, Math.max(MIN, Math.round(n * 100) / 100));

  let speed = clamp(Number(localStorage.getItem(KEY)) || 1);
  let button, menu, input, toast, toastTimer;

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  // The watch page or Shorts player, not the hover previews on the home page.
  const isMainVideo = (v) =>
    v instanceof HTMLVideoElement && !!v.closest('#movie_player, #shorts-player');

  const isAd = (v) => !!v.closest('.ad-showing');

  function apply(video) {
    if (!isMainVideo(video)) return;
    const rate = isAd(video) ? 1 : speed;
    if (video.playbackRate !== rate) video.playbackRate = rate;
  }

  const applyAll = () => document.querySelectorAll('video').forEach(apply);

  function remember(value) {
    speed = clamp(value);
    localStorage.setItem(KEY, speed);
    render();
  }

  function setSpeed(value) {
    remember(value);
    applyAll();
    showToast(`${speed}x`);
  }

  function render() {
    if (button) button.textContent = `${speed}x`;
    if (!menu) return;
    input.value = speed;
    menu.querySelectorAll('[data-speed]').forEach((b) => {
      b.classList.toggle('ytcs-active', Number(b.dataset.speed) === speed);
    });
  }

  function showToast(text) {
    const player = document.querySelector('#movie_player');
    if (!player) return;
    toast ||= el('div', 'ytcs-toast');
    if (toast.parentElement !== player) player.append(toast);
    toast.textContent = text;
    toast.classList.add('ytcs-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('ytcs-show'), 700);
  }

  function buildMenu() {
    menu = el('div', 'ytcs-menu');
    menu.hidden = true;

    const grid = el('div', 'ytcs-grid');
    for (const value of PRESETS) {
      const b = el('button', '', `${value}x`);
      b.type = 'button';
      b.dataset.speed = value;
      b.addEventListener('click', () => setSpeed(value));
      grid.append(b);
    }

    const form = el('form', 'ytcs-custom');
    input = el('input', '');
    // A text field, because number fields reject "3,5" in some locales.
    Object.assign(input, { type: 'text', inputMode: 'decimal', placeholder: 'e.g. 3.5' });
    input.setAttribute('aria-label', 'Custom speed');
    const ok = el('button', '', 'Set');
    form.append(input, ok);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = Number(input.value.trim().replace(',', '.').replace(/x$/i, ''));
      if (!(value > 0)) return input.select();
      setSpeed(value);
      menu.hidden = true;
    });

    menu.append(grid, form);
    // Keep clicks and typing inside the menu from reaching the player.
    for (const type of ['click', 'dblclick', 'keydown', 'keyup', 'keypress']) {
      menu.addEventListener(type, (e) => e.stopPropagation());
    }
  }

  function mount() {
    const player = document.querySelector('#movie_player');
    const controls = player?.querySelector('.ytp-right-controls');
    if (!controls) return;

    if (!button) {
      button = el('button', 'ytp-button ytcs-button');
      button.type = 'button';
      button.title = 'Playback speed  ( [ slower, ] faster, \\ reset )';
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.hidden = !menu.hidden;
      });
      buildMenu();
    }
    // Sit next to YouTube's own buttons so the same layout rules align the label.
    const group = controls.querySelector('.ytp-settings-button')?.parentElement || controls;
    if (button.parentElement !== group) group.prepend(button);
    if (!player.contains(menu)) player.append(menu);
    render();
  }

  // Media events do not bubble, so listen in the capture phase.
  for (const type of ['loadeddata', 'play', 'playing']) {
    document.addEventListener(type, (e) => apply(e.target), true);
  }

  document.addEventListener(
    'ratechange',
    (e) => {
      const video = e.target;
      if (!isMainVideo(video) || isAd(video)) return;
      // Adopt changes made through YouTube's own speed menu; undo its automatic resets.
      const menuOpen = [...document.querySelectorAll('#movie_player .ytp-settings-menu')]
        .some((m) => m.offsetParent !== null);
      if (menuOpen) remember(video.playbackRate);
      else apply(video);
    },
    true
  );

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      if (e.key === ']') setSpeed(speed + STEP);
      else if (e.key === '[') setSpeed(speed - STEP);
      else if (e.key === '\\') setSpeed(1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
    true
  );

  document.addEventListener('click', (e) => {
    if (menu && !menu.hidden && !menu.contains(e.target) && e.target !== button) {
      menu.hidden = true;
    }
  });

  // YouTube is a single-page app and builds the player late, so check again as it changes.
  document.addEventListener('yt-navigate-finish', () => {
    mount();
    applyAll();
  });
  setInterval(mount, 1000);
  mount();
  applyAll();
})();
