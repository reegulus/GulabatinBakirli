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

  // Original shelf styling is applied to local, editable book catalogue entries.
  const books = [
    { title: 'East of Eden', author: 'John Steinbeck', color: '#70402f', height: 186 },
    { title: 'Crime and Punishment', author: 'Fyodor Dostoevsky', color: '#283c4a', height: 202 },
    { title: 'The Brothers Karamazov', author: 'Fyodor Dostoevsky', color: '#59402b', height: 177 },
    { title: 'One Hundred Years of Solitude', author: 'Gabriel García Márquez', color: '#526044', height: 209 },
    { title: 'Days in the Caucasus', author: 'Banine', color: '#794d42', height: 181 },
    { title: 'Critique of Pure Reason', author: 'Immanuel Kant', color: '#354f6c', height: 198 },
    { title: 'Meditations', author: 'Marcus Aurelius', color: '#68623e', height: 171 }
  ];
  const films = [
    { title: 'Ida', year: '2013', poster: 'images/films/ida-2013.jpg', mark: 'I' },
    { title: 'Winter Sleep', year: '2014', poster: 'images/films/winter-sleep-2014.jpg', mark: 'W' },
    { title: 'East of Eden', year: '1955', poster: 'images/films/east-of-eden-1955.jpg', mark: 'E' },
    { title: 'Persona', year: '1966', poster: 'images/films/persona-1966.jpg', mark: 'P' },
    { title: 'Dekalog', year: '1989', poster: 'images/films/dekalog-1989.jpg', mark: 'D' },
    { title: 'Arrival', year: '2016', poster: 'images/films/arrival-2016.jpg', mark: 'A' },
    { title: 'Oppenheimer', year: '2023', poster: 'images/films/oppenheimer-2023.jpg', mark: 'O' },
    { title: 'Taste of Cherry', year: '1997', poster: 'images/films/taste-of-cherry-1997.jpg', mark: 'C' },
    { title: 'There Will Be Blood', year: '2007', poster: 'images/films/there-will-be-blood-2007.jpg', mark: 'B' }
  ];

  const detailOverlay = document.getElementById('detailOverlay');
  const detailClose = document.getElementById('detailClose');
  const detailTitle = document.getElementById('detailTitle');
  const detailKicker = document.getElementById('detailKicker');
  const detailAuthor = document.getElementById('detailAuthor');
  const detailCopy = document.getElementById('detailCopy');
  const detailNote = document.getElementById('detailNote');
  const detailPosterFrame = document.getElementById('detailPosterFrame');
  const detailPoster = document.getElementById('detailPoster');
  const detailPosterFallback = document.getElementById('detailPosterFallback');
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
  let activeNoteKey = '';
  detailPoster.addEventListener('load', () => {
    detailPoster.hidden = false;
    detailPosterFallback.hidden = true;
  });
  detailPoster.addEventListener('error', () => {
    detailPoster.hidden = true;
    detailPosterFallback.hidden = false;
  });

  function openDetail(item) {
    lastFocused = document.activeElement;
    activeNoteKey = NOTE_PREFIX + item.key;
    detailTitle.textContent = item.title;
    detailKicker.textContent = item.kicker;
    detailAuthor.textContent = item.author || '';
    detailAuthor.hidden = !item.author;
    detailCopy.textContent = item.copy || '';
    detailNote.value = storageGet(activeNoteKey) || '';
    if (item.poster) {
      detailPosterFrame.hidden = false;
      detailPoster.hidden = false;
      detailPosterFallback.hidden = true;
      detailPoster.alt = `Film poster for ${item.title} (${item.year})`;
      detailPoster.src = item.poster;
    } else {
      detailPosterFrame.hidden = true;
    }
    detailOverlay.hidden = false;
    detailOverlay.classList.remove('closing');
    detailClose.focus();
  }
  function closeDetail() {
    detailOverlay.classList.add('closing');
    window.setTimeout(() => {
      detailOverlay.hidden = true;
      detailOverlay.classList.remove('closing');
      if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
    }, 200);
  }
  detailClose.addEventListener('click', closeDetail);
  detailOverlay.addEventListener('click', event => { if (event.target === detailOverlay) closeDetail(); });
  document.getElementById('saveDetailNote').addEventListener('click', () => {
    if (storageSet(activeNoteKey, detailNote.value)) showToast('Your note is saved in this browser.');
    else showToast('Could not save; browser storage is unavailable.');
  });

  function renderBooks() {
    const shelf = document.getElementById('shelfBooks');
    books.forEach((book, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'book-spine';
      button.style.setProperty('--book-height', `${book.height}px`);
      button.style.background = `linear-gradient(90deg,rgba(0,0,0,.38),transparent 25%,rgba(255,255,255,.08) 52%,rgba(0,0,0,.17)),${book.color}`;
      button.innerHTML = `<span>${book.title}</span><small>${String(index + 1).padStart(2, '0')}</small>`;
      button.setAttribute('aria-label', `${book.title} by ${book.author}. Open catalogue note.`);
      button.addEventListener('click', () => openDetail({ key: `book-${index + 1}`, kicker: 'FROM THE BOOKSHELF', title: book.title, author: book.author, copy: 'Add your own thoughts or interpretation in the note field below.' }));
      shelf.append(button);
    });
  }
  function renderFilms() {
    const grid = document.getElementById('cinemaGrid');
    films.forEach((film, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'film-card';
      button.setAttribute('aria-label', `Open ${film.title}, ${film.year} film poster and personal notes`);
      button.innerHTML = `<img class="film-poster" src="${film.poster}" alt="Poster for ${film.title}" loading="lazy"><span class="poster-fallback" aria-hidden="true">${film.mark}</span><span class="film-copy"><small>FILM · ${film.year}</small><strong>${film.title}</strong><span class="film-open-note">Open archive note ↗</span></span>`;
      const poster = button.querySelector('img');
      poster.addEventListener('load', () => button.classList.add('has-poster'));
      poster.addEventListener('error', () => button.classList.remove('has-poster'));
      if (poster.complete && poster.naturalWidth > 0) button.classList.add('has-poster');
      button.addEventListener('click', () => openDetail({ key: `film-${index + 1}`, kicker: `FILM ARCHIVE · ${film.year}`, title: film.title, year: film.year, poster: film.poster, copy: '' }));
      grid.append(button);
    });
  }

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
      else if (!detailOverlay.hidden) closeDetail();
      else if (!houseOverlay.hidden && HOUSES.includes(storageGet(HOUSE_KEY))) closeHousePicker();
    }
    const activeOverlay = !projectLightbox.hidden ? projectLightbox : (!detailOverlay.hidden ? detailOverlay : (!houseOverlay.hidden ? houseOverlay : null));
    if (event.key !== 'Tab' || !activeOverlay) return;
    const focusable = activeOverlay === projectLightbox ? [projectLightboxClose] : (activeOverlay === houseOverlay ? houseButtons : [detailClose, detailNote, document.getElementById('saveDetailNote')]);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  renderBooks();
  renderFilms();
})();
