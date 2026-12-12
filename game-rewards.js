(() => {
  'use strict';

  const NOTE_PREFIX = 'chronicles-of-me-note-';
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

  const overlay = document.getElementById('detailOverlay');
  const closeButton = document.getElementById('detailClose');
  const title = document.getElementById('detailTitle');
  const kicker = document.getElementById('detailKicker');
  const author = document.getElementById('detailAuthor');
  const copy = document.getElementById('detailCopy');
  const note = document.getElementById('detailNote');
  const posterFrame = document.getElementById('detailPosterFrame');
  const poster = document.getElementById('detailPoster');
  const posterFallback = document.getElementById('detailPosterFallback');
  const saveButton = document.getElementById('saveDetailNote');
  let activeNoteKey = '';
  let lastTrigger = null;

  function storageGet(key) {
    try { return window.localStorage.getItem(key); }
    catch (error) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (error) { return false; }
  }
  function openDetail(item, trigger) {
    lastTrigger = trigger;
    activeNoteKey = NOTE_PREFIX + item.key;
    title.textContent = item.title;
    kicker.textContent = item.kicker;
    author.textContent = item.author || '';
    author.hidden = !item.author;
    copy.textContent = item.copy || '';
    note.value = storageGet(activeNoteKey) || '';
    if (item.poster) {
      posterFrame.hidden = false;
      poster.hidden = false;
      posterFallback.hidden = true;
      poster.alt = `Film poster for ${item.title} (${item.year})`;
      poster.src = item.poster;
    } else {
      posterFrame.hidden = true;
    }
    overlay.hidden = false;
    overlay.classList.remove('closing');
    closeButton.focus();
  }
  function closeDetail() {
    if (overlay.hidden) return;
    overlay.classList.add('closing');
    window.setTimeout(() => {
      overlay.hidden = true;
      overlay.classList.remove('closing');
      if (lastTrigger) lastTrigger.focus();
      lastTrigger = null;
    }, 200);
  }

  poster.addEventListener('load', () => { poster.hidden = false; posterFallback.hidden = true; });
  poster.addEventListener('error', () => { poster.hidden = true; posterFallback.hidden = false; });
  closeButton.addEventListener('click', closeDetail);
  overlay.addEventListener('click', event => { if (event.target === overlay) closeDetail(); });
  saveButton.addEventListener('click', () => {
    const toast = document.getElementById('gameToast');
    toast.textContent = storageSet(activeNoteKey, note.value) ? 'Your note is saved in this browser.' : 'Could not save; browser storage is unavailable.';
    toast.classList.add('visible');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => toast.classList.remove('visible'), 2500);
  });

  document.addEventListener('keydown', event => {
    if (overlay.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); closeDetail(); return; }
    if (event.key !== 'Tab') return;
    const focusable = [closeButton, note, saveButton];
    if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1).focus(); }
    else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus(); }
  });

  const shelf = document.getElementById('rewardShelfBooks');
  books.forEach((book, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'book-spine';
    button.style.setProperty('--book-height', `${book.height}px`);
    button.style.background = `linear-gradient(90deg,rgba(0,0,0,.38),transparent 25%,rgba(255,255,255,.08) 52%,rgba(0,0,0,.17)),${book.color}`;
    button.innerHTML = `<span>${book.title}</span><small>${String(index + 1).padStart(2, '0')}</small>`;
    button.setAttribute('aria-label', `${book.title} by ${book.author}. Open catalogue note.`);
    button.addEventListener('click', () => openDetail({ key: `book-${index + 1}`, kicker: 'FROM THE BOOKSHELF', title: book.title, author: book.author, copy: 'Add your own thoughts or interpretation in the note field below.' }, button));
    shelf.append(button);
  });

  const cinemaGrid = document.getElementById('rewardCinemaGrid');
  films.forEach((film, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'film-card';
    button.setAttribute('aria-label', `Open ${film.title}, ${film.year} film poster and personal notes`);
    button.innerHTML = `<img class="film-poster" src="${film.poster}" alt="Poster for ${film.title}" loading="lazy"><span class="poster-fallback" aria-hidden="true">${film.mark}</span><span class="film-copy"><small>FILM · ${film.year}</small><strong>${film.title}</strong><span class="film-open-note">Open archive note ↗</span></span>`;
    const filmPoster = button.querySelector('img');
    filmPoster.addEventListener('load', () => button.classList.add('has-poster'));
    filmPoster.addEventListener('error', () => button.classList.remove('has-poster'));
    if (filmPoster.complete && filmPoster.naturalWidth > 0) button.classList.add('has-poster');
    button.addEventListener('click', () => openDetail({ key: `film-${index + 1}`, kicker: `FILM ARCHIVE · ${film.year}`, title: film.title, year: film.year, poster: film.poster, copy: '' }, button));
    cinemaGrid.append(button);
  });
})();
