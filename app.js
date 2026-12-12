(() => {
  'use strict';

  const HOUSE_KEY = 'chronicles-of-me-house-v1';
  const NOTE_PREFIX = 'chronicles-of-me-note-';
  const HOUSES = ['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'];
  const HOUSE_NAMES = { gryffindor: 'Gryffindor', slytherin: 'Slytherin', ravenclaw: 'Ravenclaw', hufflepuff: 'Hufflepuff' };
  const HOUSE_EMBLEMS = { gryffindor: '🦁', slytherin: '🐍', ravenclaw: '🦅', hufflepuff: '🦡' };
  const body = document.body;

  // House palette is independent of the flight rules and saved for the next visit.
  function storageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (error) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (error) { return false; }
  }

  const houseOverlay = document.getElementById('houseOverlay');
  const houseButtons = [...document.querySelectorAll('[data-house]')];
  const changeHouseButton = document.getElementById('changeHouse');
  const currentHouseLabel = document.getElementById('currentHouse');
  const currentHouseEmblem = document.getElementById('currentHouseEmblem');
  const portfolioGameHouseMark = document.getElementById('portfolioGameHouseMark');
  const embeddedGameHouseMark = document.getElementById('gameHouseMark');
  const embeddedGameHouseName = document.getElementById('gameHouseName');
  let lastFocused = null;
  let toastTimer;
  let currentHouse = 'ravenclaw';

  function showToast(message) {
    const toast = document.getElementById('siteToast');
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 2500);
  }

  function applyHouse(house, persist = true) {
    if (!HOUSES.includes(house)) return false;
    currentHouse = house;
    body.classList.remove(...HOUSES.map(name => `theme-${name}`));
    body.classList.add(`theme-${house}`);
    currentHouseLabel.textContent = HOUSE_NAMES[house];
    currentHouseEmblem.textContent = HOUSE_EMBLEMS[house];
    if (portfolioGameHouseMark) portfolioGameHouseMark.textContent = HOUSE_EMBLEMS[house];
    if (embeddedGameHouseMark) embeddedGameHouseMark.textContent = HOUSE_EMBLEMS[house];
    if (embeddedGameHouseName) embeddedGameHouseName.textContent = HOUSE_NAMES[house];
    houseButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.house === house)));
    if (persist && !storageSet(HOUSE_KEY, house)) showToast('House changed for this visit; browser storage is unavailable.');
    return true;
  }

  function openHousePicker() {
    lastFocused = document.activeElement;
    houseOverlay.hidden = false;
    houseOverlay.classList.remove('closing');
    houseButtons[0].focus();
  }
  function closeHousePicker() {
    houseOverlay.classList.add('closing');
    window.setTimeout(() => {
      houseOverlay.hidden = true;
      houseOverlay.classList.remove('closing');
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    }, 220);
  }

  const storedHouse = storageGet(HOUSE_KEY);
  if (HOUSES.includes(storedHouse)) applyHouse(storedHouse, false);
  else applyHouse('ravenclaw', false);
  houseOverlay.hidden = true;

  changeHouseButton.addEventListener('click', openHousePicker);
  houseButtons.forEach(button => button.addEventListener('click', () => {
    const house = button.dataset.house;
    if (!applyHouse(house)) return;
    closeHousePicker();
    showToast(`${HOUSE_NAMES[house]} colours now fill the margins.`);
  }));

  // Responsive navigation and current-section highlighting.
  const menuToggle = document.getElementById('menuToggle');
  const siteNav = document.getElementById('siteNav');
  menuToggle.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!open));
    menuToggle.setAttribute('aria-label', open ? 'Open navigation' : 'Close navigation');
    siteNav.classList.toggle('open', !open);
  });
  siteNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    siteNav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Open navigation');
  }));
  const sections = [...document.querySelectorAll('main section[id]')];
  const navLinks = [...siteNav.querySelectorAll('a')];
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      const current = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!current) return;
      navLinks.forEach(link => {
        const active = link.hash === `#${current.target.id}`;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-18% 0px -62% 0px', threshold: [0, 0.15, 0.4] });
    sections.forEach(section => observer.observe(section));
  }

  const projectLightbox = document.getElementById('projectLightbox');
  const projectLightboxImage = document.getElementById('projectLightboxImage');
  const projectLightboxClose = document.getElementById('projectLightboxClose');
  let projectLightboxTrigger = null;
  function closeProjectLightbox() {
    if (projectLightbox.hidden) return;
    projectLightbox.hidden = true;
    projectLightboxImage.removeAttribute('src');
    if (projectLightboxTrigger) projectLightboxTrigger.focus();
    projectLightboxTrigger = null;
  }
  document.querySelectorAll('[data-project-lightbox]').forEach(button => {
    button.addEventListener('click', () => {
      projectLightboxTrigger = button;
      projectLightboxImage.src = button.dataset.projectLightbox;
      projectLightboxImage.alt = button.querySelector('img').alt;
      projectLightbox.hidden = false;
      projectLightboxClose.focus();
    });
  });
  projectLightboxClose.addEventListener('click', closeProjectLightbox);
  projectLightbox.addEventListener('click', event => {
    if (event.target === projectLightbox) closeProjectLightbox();
  });
  // Notes remain blank until the visitor writes their own reflection.
  document.querySelectorAll('[data-note]').forEach(field => { field.value = storageGet(NOTE_PREFIX + field.dataset.note) || ''; });
  document.querySelectorAll('[data-save-note]').forEach(button => button.addEventListener('click', () => {
    const field = document.getElementById(button.dataset.saveNote);
    if (storageSet(NOTE_PREFIX + field.dataset.note, field.value)) showToast('Reflection saved in this browser.');
    else showToast('Could not save; browser storage is unavailable.');
  }));

  const profileImage = document.getElementById('profileImage');
  const portraitPlaceholder = document.getElementById('portraitPlaceholder');
  function revealPortrait() { profileImage.hidden = false; portraitPlaceholder.hidden = true; }
  profileImage.addEventListener('load', revealPortrait);
  profileImage.addEventListener('error', () => { profileImage.hidden = true; portraitPlaceholder.hidden = false; });
  if (profileImage.complete && profileImage.naturalWidth > 0) revealPortrait();

  // Shared modal keyboard behavior.
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!projectLightbox.hidden) closeProjectLightbox();
      else if (!houseOverlay.hidden && HOUSES.includes(storageGet(HOUSE_KEY))) closeHousePicker();
    }
    const activeOverlay = !projectLightbox.hidden ? projectLightbox : (!houseOverlay.hidden ? houseOverlay : null);
    if (event.key !== 'Tab' || !activeOverlay) return;
    const focusable = activeOverlay === projectLightbox ? [projectLightboxClose] : houseButtons;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

})();
