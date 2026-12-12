(() => {
  'use strict';
  const HOUSE_KEY = 'chronicles-of-me-house-v1';
  const FLIGHT_KEY = 'chronicles-of-me-flight-v1';
  const RECORD_KEY = 'chronicles-of-me-flight-record-v1';
  const INTEREST_PROGRESS_KEY = 'chronicles-of-me-flight-interest-progress-v1';
  const INTEREST_REWARDS = {
    1: { name: 'INTERESTS', id: 'interests' },
    2: { name: 'CINEMA', id: 'cinema' },
    3: { name: 'BOOKS', id: 'bookshelf' },
    4: { name: 'MUSIC', id: 'music' }
  };
  const FLIGHT_KEYS = new Set(['ArrowUp', 'ArrowDown', 'Space', 'w']);
  const HOUSES = ['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'];
  const HOUSE_EMBLEMS = { gryffindor: '🦁', slytherin: '🐍', ravenclaw: '🦅', hufflepuff: '🦡' };
  const body = document.body;
  function storageGet(key) { try { return window.localStorage.getItem(key); } catch (error) { return null; } }
  function storageSet(key, value) { try { window.localStorage.setItem(key, value); return true; } catch (error) { return false; } }
  function recordStorageGet(key) { try { return window.sessionStorage.getItem(key); } catch (error) { return null; } }
  function recordStorageSet(key, value) { try { window.sessionStorage.setItem(key, value); return true; } catch (error) { return false; } }
  try { window.localStorage.removeItem(RECORD_KEY); } catch (error) { /* Storage may be unavailable. */ }
  function showToast(message) {
    const toast = document.getElementById('gameToast');
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => toast.classList.remove('visible'), 2600);
  }
  const house = storageGet(HOUSE_KEY);
  const selectedHouse = HOUSES.includes(house) ? house : 'ravenclaw';
  body.classList.remove(...HOUSES.map(name => `theme-${name}`));
  body.classList.add(`theme-${selectedHouse}`);
  const houseMark = document.getElementById('gameHouseMark');
  const houseName = document.getElementById('gameHouseName');
  if (houseMark) {
    houseMark.textContent = HOUSE_EMBLEMS[selectedHouse];
    houseMark.setAttribute('aria-label', `${selectedHouse} house`);
  }
  if (houseName) houseName.textContent = selectedHouse[0].toUpperCase() + selectedHouse.slice(1);
  // Broomstick Flight: one continuous five-level arcade game, not separate puzzles.
  const canvas = document.getElementById('flightCanvas');
  const flightShell = document.getElementById('flightGame');
  const fullscreenButton = document.getElementById('flightFullscreen');
  const flightCanvasContext = canvas.getContext('2d');

  const flightInstructions = document.getElementById('flightInstructions');
  const flightRun = document.getElementById('flightRun');
  const flightClear = document.getElementById('flightLevelClear');
  const flightGameOver = document.getElementById('flightGameOver');
  const flightVictory = document.getElementById('flightVictory');
  const flightOverlayMessage = document.getElementById('flightOverlayMessage');
  const startButton = document.getElementById('startFlight');
  const resumeButton = document.getElementById('resumeFlight');
  const flightLevels = [
    { title: 'The First Flight', speed: 230, gap: 1.42, pace: 94, spider: .68, dementor: .32, werewolf: 0, pair: .02, collectibleGap: 2.8 },
    { title: 'The Forbidden Forest', speed: 270, gap: 1.24, pace: 101, spider: .56, dementor: .44, werewolf: 0, pair: .05, collectibleGap: 2.55 },
    { title: 'The Dark Corridor', speed: 315, gap: 1.05, pace: 109, spider: .43, dementor: .47, werewolf: .10, pair: .08, collectibleGap: 2.3 },
    { title: 'The Dangerous Encounter', speed: 360, gap: .88, pace: 116, spider: .31, dementor: .42, werewolf: .27, pair: .12, collectibleGap: 2.1 },
    { title: 'The Final Flight', speed: 405, gap: .75, pace: 126, spider: .24, dementor: .39, werewolf: .37, pair: .16, collectibleGap: 1.9 }
  ];
  const GAME_WIDTH = canvas.width;
  const GAME_HEIGHT = canvas.height;
  const LEVEL_DISTANCE = 1550;
  const keys = Object.create(null);
  const heldFlightKeys = new Set();
  const blockFlightKeysUntilRelease = new Set();
  let mode = 'instructions';
  let level = 1;
  let completedLevels = 0;
  let nextLevel = 1;
  let lives = 3;
  let savedRun = readSavedRun();
  let highestCompletedInterestLevel = 0;
  let score = savedRun ? savedRun.score : 0;
  let highScore = Math.max(0, Number.parseInt(recordStorageGet(RECORD_KEY), 10) || 0);
  let newRecord = false;
  let distance = 0;
  let scroll = 0;
  let elapsed = 0;
  let spawnClock = 0;
  let spellCooldown = 0;
  let wolfCooldown = 0;
  let collectibleClock = 1.1;
  let hitCooldown = 0;
  let hitFlash = 0;
  let shake = 0;
  let lastFrame = 0;
  let frameRequest = 0;
  const obstacles = [];
  const spells = [];
  const wolfSpells = [];
  const collectibles = [];
  const particles = [];
  const player = { x: 145, y: 250, vx: 0, vy: 0, tilt: 0 };
  const pauseButton = document.getElementById('pauseFlight');
  const levelUnlockReward = document.getElementById('levelUnlockReward');
  const levelUnlockLink = document.getElementById('levelUnlockLink');
  const flightTrophyReward = document.getElementById('flightTrophyReward');
  const flightTrophyStatus = document.getElementById('flightTrophyStatus');
  const briefingComplete = document.getElementById('briefingComplete');
  const unlockedRewards = document.getElementById('unlockedRewards');
  const rewardPanels = [...document.querySelectorAll('[data-game-reward]')];
  const nextFlightButton = document.getElementById('nextFlightLevel');
  const returnToBriefingButton = document.getElementById('returnToBriefing');
  let laneCursor = 0;
  let audioContext = null;

  function clearFlightInput() {
    heldFlightKeys.forEach(key => blockFlightKeysUntilRelease.add(key));
    Object.keys(keys).forEach(key => { keys[key] = false; });
  }

  function readSavedRun() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(FLIGHT_KEY) || 'null');
      if (!saved || !saved.active || !Number.isInteger(saved.level) || saved.level < 1 || saved.level > 5 || !Number.isInteger(saved.lives) || saved.lives < 1 || saved.lives > 3) return null;
      return { level: saved.level, lives: saved.lives, completed: Math.max(0, Math.min(4, Number(saved.completed) || 0)), score: Math.max(0, Number(saved.score) || 0) };
    } catch (error) { return null; }
  }
  function readInterestProgress() {
    try {
      const saved = JSON.parse(storageGet(INTEREST_PROGRESS_KEY) || 'null');
      if (!saved || !Number.isInteger(Number(saved.level))) return 0;
      return Math.max(0, Math.min(5, Number(saved.level)));
    } catch (error) { return 0; }
  }
  function applyInterestProgress() {
    document.querySelectorAll('[data-review-reward]').forEach(button => {
      button.hidden = Number(button.dataset.reviewReward) > highestCompletedInterestLevel;
    });
    const completed = highestCompletedInterestLevel >= 5;
    if (unlockedRewards) unlockedRewards.hidden = highestCompletedInterestLevel < 1;
    if (flightTrophyReward) flightTrophyReward.hidden = !completed;
    if (flightTrophyStatus) flightTrophyStatus.hidden = !completed;
    if (briefingComplete) briefingComplete.hidden = !completed;
  }
  function unlockCompletedLevel(number) {
    highestCompletedInterestLevel = Math.max(highestCompletedInterestLevel, number);
    storageSet(INTEREST_PROGRESS_KEY, JSON.stringify({ level: highestCompletedInterestLevel, completed: highestCompletedInterestLevel >= 5 }));
    applyInterestProgress();
    return INTEREST_REWARDS[number] || null;
  }
  function saveRun(active = true, levelOverride = level) {
    const data = { active, level: levelOverride, lives, completed: completedLevels, score };
    storageSet(FLIGHT_KEY, JSON.stringify(data));
    savedRun = active ? data : null;
  }
  function updateInstructionsRecord() {
    document.getElementById('instructionRecord').textContent = highScore.toLocaleString();
    resumeButton.hidden = !savedRun;
    if (unlockedRewards) unlockedRewards.hidden = highestCompletedInterestLevel < 1;
  }
  function setVisibleScreen(screen) {
    flightInstructions.hidden = screen !== 'instructions';
    flightRun.hidden = screen !== 'run';
    flightClear.hidden = screen !== 'clear';
    flightGameOver.hidden = screen !== 'gameover';
    flightVictory.hidden = screen !== 'victory';
  }
  function updateFlightHud() {
    document.getElementById('flightLevelName').textContent = `LEVEL ${level} OF 5`;
    document.getElementById('flightLevelTitle').textContent = flightLevels[level - 1].title;
    const livesHost = document.getElementById('flightLives');
    livesHost.replaceChildren();
    for (let index = 0; index < 3; index += 1) {
      const heart = document.createElement('span');
      heart.textContent = index < lives ? '♥' : '♡';
      if (index >= lives) heart.className = 'lost';
      livesHost.append(heart);
    }
    livesHost.setAttribute('aria-label', `${lives} of 3 lives remaining`);
    document.getElementById('flightScore').textContent = score.toLocaleString();
    document.getElementById('flightRecord').textContent = highScore.toLocaleString();
    const finishDistance = LEVEL_DISTANCE - player.x / (flightLevels[level - 1].speed / flightLevels[level - 1].pace);
    const percent = Math.min(100, Math.floor(distance / finishDistance * 100));
    document.getElementById('flightProgressText').textContent = `${percent}%`;
    document.getElementById('flightProgressBar').style.width = `${percent}%`;
    document.getElementById('flightProgressTrack').setAttribute('aria-valuenow', String(percent));
    updateAttackStatus();
  }
  function updateAttackStatus() {
    const lightReady = document.getElementById('lightSpellStatus');
    const wolfReady = document.getElementById('wolfSpellStatus');
    lightReady.textContent = spellCooldown > 0 ? `✦ LIGHT · ${spellCooldown.toFixed(1)}s` : '✦ LIGHT · SPACE READY';
    wolfReady.textContent = wolfCooldown > 0 ? `✧ WARD · ${wolfCooldown.toFixed(1)}s` : '✧ WARD · W READY';
    lightReady.classList.toggle('attack-ready', spellCooldown <= 0);
    wolfReady.classList.toggle('attack-ready', wolfCooldown <= 0);
  }
  function finishRun() {
    newRecord = score > highScore;
    if (newRecord) {
      highScore = score;
      recordStorageSet(RECORD_KEY, String(highScore));
    }
    const prefix = mode === 'victory' ? 'victory' : 'gameOver';
    document.getElementById(`${prefix}Score`).textContent = score.toLocaleString();
    document.getElementById(`${prefix}Record`).textContent = highScore.toLocaleString();
    document.getElementById(`${prefix}RecordLine`).hidden = newRecord;
    document.getElementById(`${prefix}NewRecord`).hidden = !newRecord;
    updateInstructionsRecord();
  }

  function startNewRun() {
    cancelAnimationFrame(frameRequest);
    clearFlightInput();
    level = 1;
    completedLevels = 0;
    lives = 3;
    score = 0;
    newRecord = false;
    startLevel(1);
  }
  function resumeRun() {
    if (!savedRun) return startNewRun();
    completedLevels = savedRun.completed;
    lives = savedRun.lives;
    score = savedRun.score;
    startLevel(savedRun.level);
  }
  function startLevel(number) {
    level = Math.max(1, Math.min(5, number));
    nextLevel = level;
    distance = 0;
    elapsed = 0;
    scroll = 0;
    spawnClock = .48;
    collectibleClock = .9;
    spellCooldown = 0;
    wolfCooldown = 0;
    hitCooldown = 0;
    hitFlash = 0;
    shake = 0;
    player.x = 145;
    player.y = GAME_HEIGHT / 2;
    player.vx = 0;
    player.vy = 0;
    obstacles.length = 0;
    spells.length = 0;
    wolfSpells.length = 0;
    collectibles.length = 0;
    particles.length = 0;
    clearFlightInput();
    mode = 'playing';
    flightShell.classList.add('is-playing');
    setVisibleScreen('run');
    flightOverlayMessage.hidden = true;
    if (levelUnlockReward) levelUnlockReward.hidden = true;
    if (levelUnlockLink) levelUnlockLink.hidden = true;
    pauseButton.textContent = 'Ⅱ';
    pauseButton.setAttribute('aria-label', 'Pause flight');
    updateFlightHud();
    saveRun(true);
    try { canvas.focus({ preventScroll: true }); } catch (error) { canvas.focus(); }
    flightShell.scrollIntoView({ behavior: 'smooth', block: 'start' });
    lastFrame = performance.now();
    drawFlight();
    frameRequest = requestAnimationFrame(flightFrame);
  }
  function pauseFlight() {
    if (mode === 'playing') {
      mode = 'paused';
      clearFlightInput();
      flightOverlayMessage.textContent = 'PAUSED · Press P or tap Resume';
      flightOverlayMessage.hidden = false;
      pauseButton.textContent = '▶';
      pauseButton.setAttribute('aria-label', 'Resume flight');
      cancelAnimationFrame(frameRequest);
    } else if (mode === 'paused') {
      mode = 'playing';
      flightOverlayMessage.hidden = true;
      pauseButton.textContent = 'Ⅱ';
      pauseButton.setAttribute('aria-label', 'Pause flight');
      flightShell.classList.add('is-playing');
      try { canvas.focus({ preventScroll: true }); } catch (error) { canvas.focus(); }
      lastFrame = performance.now();
      frameRequest = requestAnimationFrame(flightFrame);
    }
  }
  function completeLevel() {
    mode = 'clear';
    clearFlightInput();
    flightShell.classList.remove('is-playing');
    completedLevels = Math.max(completedLevels, level);
    const interestReward = unlockCompletedLevel(level);
    const kicker = document.getElementById('levelClearKicker');
    const title = document.getElementById('levelClearTitle');
    const copy = document.getElementById('levelClearCopy');
    const nextButton = document.getElementById('nextFlightLevel');
    if (level < 5) {
      nextLevel = level + 1;
      kicker.textContent = `LEVEL ${level} COMPLETE`;
      title.textContent = flightLevels[level - 1].title + ' clear.';
      const unlockMessage = interestReward ? ` ${interestReward.name} is now unlocked.` : '';
      copy.textContent = `You made it through with ${lives} ${lives === 1 ? 'life' : 'lives'} remaining.${unlockMessage} The next stretch is faster.`;
      if (levelUnlockReward && interestReward) {
        levelUnlockReward.hidden = false;
        levelUnlockReward.textContent = `${interestReward.name} UNLOCKED`;
      }
      if (levelUnlockLink && interestReward) {
        levelUnlockLink.href = `#${interestReward.id}`;
        levelUnlockLink.hidden = false;
      }
      nextButton.hidden = false;
      nextButton.innerHTML = `Fly to Level ${nextLevel} <span aria-hidden="true">→</span>`;
      rewardPanels.forEach(panel => { panel.hidden = Number(panel.dataset.gameReward) !== level; });
      if (returnToBriefingButton) returnToBriefingButton.hidden = true;
      flightClear.classList.add('has-interest-reward');
      saveRun(true, nextLevel);
      setVisibleScreen('clear');
    } else {
      document.getElementById('levelClearKicker').textContent = 'FINAL FLIGHT COMPLETE';
      saveRun(false);
      mode = 'victory';
      finishRun();
      setVisibleScreen('victory');
    }
  }
  function reviewUnlockedReward(number) {
    if (!INTEREST_REWARDS[number] || number > highestCompletedInterestLevel) return;
    rewardPanels.forEach(panel => { panel.hidden = Number(panel.dataset.gameReward) !== number; });
    document.getElementById('levelClearKicker').textContent = 'PREVIOUSLY UNLOCKED REWARD';
    document.getElementById('levelClearTitle').textContent = INTEREST_REWARDS[number].name;
    document.getElementById('levelClearCopy').textContent = 'This reward is saved in this browser.';
    nextFlightButton.hidden = true;
    if (returnToBriefingButton) returnToBriefingButton.hidden = false;
    flightClear.classList.add('has-interest-reward');
    mode = 'clear';
    setVisibleScreen('clear');
  }
  function returnToBriefing() {
    if (returnToBriefingButton) returnToBriefingButton.hidden = true;
    flightClear.classList.remove('has-interest-reward');
    mode = 'instructions';
    setVisibleScreen('instructions');
  }
  function gameOver() {
    mode = 'gameover';
    clearFlightInput();
    flightShell.classList.remove('is-playing');
    saveRun(false);
    finishRun();
    setVisibleScreen('gameover');
  }
  function loseLife() {
    if (hitCooldown > 0 || mode !== 'playing') return;
    lives -= 1;
    hitCooldown = 1.05;
    hitFlash = .6;
    shake = .35;
    updateFlightHud();
    saveRun(lives > 0);
    if (lives <= 0) gameOver();
  }

  function laneY(lane = laneCursor) {
    laneCursor = (laneCursor + 1 + Math.floor(Math.random() * 2)) % 3;
    if (lane === 0) return 66 + Math.random() * 78;
    if (lane === 1) return GAME_HEIGHT * .38 + Math.random() * GAME_HEIGHT * .24;
    return GAME_HEIGHT - 66 - Math.random() * 78;
  }
  function finishLineX(distanceValue = distance) {
    const config = flightLevels[level - 1];
    return (LEVEL_DISTANCE - distanceValue) * (config.speed / config.pace);
  }
  function chooseHazardType(allowWolf = true) {
    const config = flightLevels[level - 1];
    const roll = Math.random();
    if (roll < config.spider) return 'spider';
    if (roll < config.spider + config.dementor) return 'dementor';
    return allowWolf && config.werewolf > 0 ? 'werewolf' : 'spider';
  }
  function createHazard(type, x, y) {
    const sizes = { spider: [48, 46], dementor: [54, 74], werewolf: [66, 58] };
    return { type, x, y, baseY: y, w: sizes[type][0], h: sizes[type][1], phase: Math.random() * Math.PI * 2, lungeClock: 1.1 + Math.random() * 1.3, lunging: 0 };
  }
  function spawnObstacle() {
    const type = chooseHazardType();
    const firstLane = laneCursor;
    const y = laneY(firstLane);
    obstacles.push(createHazard(type, GAME_WIDTH + 40, y));

    // Later levels sometimes pair a high and low threat, leaving a deliberate
    // middle route while asking the player to change altitude between them.
    const config = flightLevels[level - 1];
    if (level >= 3 && Math.random() < config.pair) {
      const otherLane = firstLane === 0 ? 2 : 0;
      const pairType = chooseHazardType(false);
      obstacles.push(createHazard(pairType, GAME_WIDTH + 205, laneY(otherLane)));
    }
  }
  function spawnCollectible() {
    const roll = Math.random();
    const type = roll < .2 ? 'snitch' : (roll < .64 ? 'star' : 'orb');
    let y = laneY(Math.floor(Math.random() * 3));
    const x = GAME_WIDTH + 42;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const crowded = obstacles.some(item => Math.abs(item.x - x) < 150 && Math.abs(item.y - y) < item.h / 2 + 42);
      if (!crowded) break;
      y = laneY((laneCursor + attempt) % 3);
    }
    collectibles.push({ type, x, y, baseY: y, phase: Math.random() * Math.PI * 2, value: type === 'snitch' ? 150 : (type === 'star' ? 75 : 30), life: 9 });
  }
  function castLightSpell() {
    if (mode !== 'playing' || spellCooldown > 0) return;
    spellCooldown = .42;
    spells.push({ x: player.x + 31, y: player.y - 1, vx: 650, life: 1.45, phase: Math.random() * 5 });
    updateAttackStatus();
  }
  function castWolfWard() {
    if (mode !== 'playing' || wolfCooldown > 0) return;
    wolfCooldown = .95;
    wolfSpells.push({ x: player.x + 30, y: player.y, vx: 555, life: 1.6, phase: Math.random() * 5 });
    updateAttackStatus();
  }

  function overlapsPlayer(item) {
    const px = player.x, py = player.y;
    const padding = item.type === 'spider' ? 4 : 0;
    return px + 18 > item.x - item.w / 2 + padding && px - 18 < item.x + item.w / 2 - padding && py + 16 > item.y - item.h / 2 + padding && py - 16 < item.y + item.h / 2 - padding;
  }
  function burst(x, y, colour) {
    for (let index = 0; index < 12; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 150;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: .3 + Math.random() * .42, max: .75, colour });
    }
  }
  function playCollectSound(kind) {
    try {
      const AudioContextType = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextType) return;
      if (!audioContext) audioContext = new AudioContextType();
      if (audioContext.state === 'suspended') audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      oscillator.type = kind === 'snitch' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(kind === 'snitch' ? 1046 : (kind === 'star' ? 784 : 587), now);
      oscillator.frequency.exponentialRampToValueAtTime(kind === 'snitch' ? 1568 : 1175, now + .11);
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(.09, now + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .18);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(now); oscillator.stop(now + .19);
    } catch (error) { /* Collection remains playable if audio is unavailable. */ }
  }
  function hitFeedback() {
    const lives = document.getElementById('flightLives');
    lives.classList.remove('life-hit');
    void lives.offsetWidth;
    lives.classList.add('life-hit');
  }
  function updateFlight(dt) {
    const config = flightLevels[level - 1];
    const finishXBefore = finishLineX();
    elapsed += dt;
    distance += dt * config.pace;
    scroll += dt * config.speed;
    spawnClock -= dt;
    spellCooldown = Math.max(0, spellCooldown - dt);
    wolfCooldown = Math.max(0, wolfCooldown - dt);
    hitCooldown = Math.max(0, hitCooldown - dt);
    hitFlash = Math.max(0, hitFlash - dt);
    shake = Math.max(0, shake - dt);
    player.x = 145;
    const verticalInput = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
    player.vy += (verticalInput * 350 - player.vy) * Math.min(1, dt * 9);
    player.y = Math.max(42, Math.min(GAME_HEIGHT - 42, player.y + player.vy * dt));
    player.tilt = Math.max(-.2, Math.min(.2, player.vy / 1800));
    if (spawnClock <= 0 && finishXBefore > GAME_WIDTH + 320) {
      spawnObstacle();
      spawnClock = config.gap * (.86 + Math.random() * .28);
    }
    collectibleClock -= dt;
    if (collectibleClock <= 0 && finishXBefore > GAME_WIDTH + 80) {
      spawnCollectible();
      collectibleClock = config.collectibleGap * (.83 + Math.random() * .4);
    }

    for (let index = obstacles.length - 1; index >= 0; index -= 1) {
      const item = obstacles[index];
      const wolfSpeed = 1.16 + level * .055;
      item.x -= config.speed * (item.type === 'werewolf' ? wolfSpeed : (item.type === 'dementor' ? 1.06 : 1)) * dt;
      if (item.type === 'dementor') item.y = item.baseY + Math.sin(elapsed * 2.25 + item.phase) * 13;
      if (item.type === 'werewolf') {
        item.lungeClock -= dt;
        if (item.lungeClock <= 0 && item.x < GAME_WIDTH * .78) {
          item.lunging = .42;
          item.lungeClock = Math.max(.72, 1.55 - level * .13) + Math.random() * .55;
        }
        item.lunging = Math.max(0, item.lunging - dt);
        if (item.lunging > 0) item.x -= config.speed * .72 * dt;
        const pursuit = player.y + Math.sin(elapsed * (4 + level * .35) + item.phase) * (31 + level * 3);
        item.y += Math.max(-185 - level * 9, Math.min(185 + level * 9, (pursuit - item.y) * (1.45 + level * .12))) * dt;
        item.y = Math.max(54, Math.min(GAME_HEIGHT - 54, item.y));
      }
      if (item.x < -75) obstacles.splice(index, 1);
    }

    for (let index = collectibles.length - 1; index >= 0; index -= 1) {
      const item = collectibles[index];
      item.x -= config.speed * .94 * dt;
      item.y = item.baseY + Math.sin(elapsed * 3.1 + item.phase) * 12;
      item.life -= dt;
      if (Math.hypot(item.x - player.x, item.y - player.y) < 30) {
        collectibles.splice(index, 1);
        score += item.value;
        saveRun(true);
        burst(item.x, item.y, item.type === 'snitch' ? '#f8d66d' : '#cbe7ff');
        playCollectSound(item.type);
      } else if (item.x < -50 || item.life <= 0) collectibles.splice(index, 1);
    }

    for (let index = spells.length - 1; index >= 0; index -= 1) {
      const shot = spells[index];
      shot.x += shot.vx * dt;
      shot.life -= dt;
      let removed = false;
      for (let obstacleIndex = obstacles.length - 1; obstacleIndex >= 0; obstacleIndex -= 1) {
        const target = obstacles[obstacleIndex];
        if (target.type === 'dementor' && Math.hypot(shot.x - target.x, shot.y - target.y) < 34) {
          burst(target.x, target.y, '#d8eeff');
          obstacles.splice(obstacleIndex, 1);
          spells.splice(index, 1);
          removed = true;
          break;
        }
      }
      if (!removed && (shot.x > GAME_WIDTH + 25 || shot.life <= 0)) spells.splice(index, 1);
    }
    for (let index = wolfSpells.length - 1; index >= 0; index -= 1) {
      const shot = wolfSpells[index];
      shot.x += shot.vx * dt;
      shot.life -= dt;
      let removed = false;
      for (let obstacleIndex = obstacles.length - 1; obstacleIndex >= 0; obstacleIndex -= 1) {
        const target = obstacles[obstacleIndex];
        if (target.type === 'werewolf' && Math.hypot(shot.x - target.x, shot.y - target.y) < 39) {
          burst(target.x, target.y, '#f2b66f');
          obstacles.splice(obstacleIndex, 1);
          wolfSpells.splice(index, 1);
          removed = true;
          break;
        }
      }
      if (!removed && (shot.x > GAME_WIDTH + 25 || shot.life <= 0)) wolfSpells.splice(index, 1);
    }
    if (hitCooldown <= 0) {
      const obstacleIndex = obstacles.findIndex(overlapsPlayer);
      if (obstacleIndex >= 0) {
        const item = obstacles.splice(obstacleIndex, 1)[0];
        burst(player.x, player.y, '#e2a276');
        hitFeedback();
        loseLife();
      }
    }
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= .96;
      particle.vy *= .96;
      particle.life -= dt;
      if (particle.life <= 0) particles.splice(index, 1);
    }
    updateFlightHud();
    const finishXAfter = finishLineX();
    if (mode === 'playing' && finishXBefore > player.x && finishXAfter <= player.x) completeLevel();
  }

  function getHouseColour(variable) {
    return getComputedStyle(body).getPropertyValue(variable).trim() || '#d3b37d';
  }
  function drawTower(x, base, width, height, colour, phase) {
    const ctx = flightCanvasContext;
    ctx.fillStyle = colour;
    ctx.fillRect(x, base - height * .73, width, height * .73);
    ctx.beginPath();
    ctx.moveTo(x - 3, base - height * .72);
    ctx.lineTo(x + width * .5, base - height);
    ctx.lineTo(x + width + 3, base - height * .72);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(221,174,95,.62)';
    for (let row = 0; row < Math.floor(height / 30); row += 1) {
      const wy = base - height * .62 + row * 29;
      for (let col = 0; col < Math.max(1, Math.floor(width / 28)); col += 1) {
        if ((row + col + phase) % 3 !== 0) ctx.fillRect(x + 9 + col * 27, wy, 5, 10);
      }
    }
  }
  function drawForest(offset) {
    const ctx = flightCanvasContext;
    ctx.fillStyle = '#15201c';
    for (let index = -1; index < 8; index += 1) {
      const x = ((index * 170 - offset * .5) % 1190 + 1190) % 1190 - 90;
      const height = 100 + ((index * 43) % 80);
      ctx.beginPath();
      ctx.moveTo(x, 420);
      ctx.lineTo(x + 45, 420 - height);
      ctx.lineTo(x + 90, 420);
      ctx.fill();
      ctx.fillRect(x + 38, 420 - height * .32, 14, height * .32);
    }
  }
  function drawBackground() {
    const ctx = flightCanvasContext;
    const palette = [
      ['#182638', '#37414a', '#181a20'], ['#162b2a', '#304039', '#151a19'], ['#252b37', '#3b3940', '#18171b'], ['#20202c', '#38323b', '#151418'], ['#282631', '#4b342e', '#181416']
    ][level - 1];
    const sky = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    sky.addColorStop(0, palette[0]); sky.addColorStop(.72, palette[1]); sky.addColorStop(1, palette[2]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    // Slow mist bands establish forward flight and parallax without distracting from play.
    ctx.fillStyle = 'rgba(205,206,199,.07)';
    for (let index = 0; index < 4; index += 1) {
      const x = ((index * 330 - scroll * .18) % 1280 + 1280) % 1280 - 160;
      ctx.fillRect(x, 83 + index % 2 * 54, 195, 2);
    }
    if (level === 2) drawForest(scroll);
    else if (level === 3) {
      ctx.fillStyle = '#17161c';
      ctx.fillRect(0, 0, GAME_WIDTH, 34); ctx.fillRect(0, GAME_HEIGHT - 34, GAME_WIDTH, 34);
      for (let index = -1; index < 6; index += 1) {
        const x = ((index * 205 - scroll * .78) % 1160 + 1160) % 1160 - 100;
        ctx.strokeStyle = 'rgba(187,161,117,.24)'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(x + 60, GAME_HEIGHT * .5, 87, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#25232a'; ctx.fillRect(x, 38, 11, GAME_HEIGHT - 76); ctx.fillRect(x + 108, 38, 11, GAME_HEIGHT - 76);
      }
    } else {
      const col = level === 5 ? '#272329' : '#24242c';
      for (let index = -1; index < 7; index += 1) {
        const x = ((index * 205 - scroll * .46) % 1380 + 1380) % 1380 - 110;
        const h = 145 + (index % 3) * 56;
        drawTower(x, GAME_HEIGHT - 24, 76 + (index % 2) * 30, h, col, index + level);
      }
    }
    ctx.fillStyle = 'rgba(10,12,17,.42)';
    ctx.fillRect(0, GAME_HEIGHT - 25, GAME_WIDTH, 25);
  }
  function drawBroomRider() {
    const ctx = flightCanvasContext;
    const bob = Math.sin(elapsed * 8) * 2.8;
    ctx.save();
    ctx.translate(player.x, player.y + bob);
    ctx.rotate(player.tilt);
    // Wooden broom and fluttering bristles.
    ctx.strokeStyle = '#a77c47'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-39, 13); ctx.lineTo(39, 4); ctx.stroke();
    ctx.strokeStyle = '#c3a06a'; ctx.lineWidth = 2;
    for (let index = 0; index < 6; index += 1) {
      ctx.beginPath(); ctx.moveTo(-39, 13); ctx.lineTo(-52, 6 + index * 3); ctx.stroke();
    }
    // Original small wizard sprite: dark school robes, scarf, round spectacles.
    ctx.fillStyle = '#171921';
    ctx.beginPath(); ctx.moveTo(-16, -8); ctx.lineTo(9, -10); ctx.lineTo(21, 14); ctx.lineTo(-21, 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9a2634'; ctx.fillRect(-7, -8, 7, 21);
    ctx.fillStyle = '#d0aa73'; ctx.fillRect(-7, -7, 7, 3); ctx.fillRect(-7, 2, 7, 3);
    ctx.strokeStyle = '#25222a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-5, 10); ctx.lineTo(-15, 19); ctx.moveTo(7, 10); ctx.lineTo(14, 19); ctx.stroke();
    ctx.fillStyle = '#e0b38b'; ctx.beginPath(); ctx.arc(0, -20, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1b17'; ctx.beginPath(); ctx.arc(0, -25, 12, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(-11, -25, 22, 5);
    ctx.strokeStyle = 'rgba(30,27,28,.9)'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(-4, -20, 4, 0, Math.PI * 2); ctx.arc(5, -20, 4, 0, Math.PI * 2); ctx.moveTo(0, -20); ctx.lineTo(1, -20); ctx.stroke();
    ctx.strokeStyle = '#f0c771'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(1, -33); ctx.lineTo(-2, -29); ctx.lineTo(1, -29); ctx.lineTo(-2, -25); ctx.stroke();
    if (hitCooldown > 0 && Math.floor(hitCooldown * 15) % 2 === 0) { ctx.fillStyle = 'rgba(255,90,78,.38)'; ctx.beginPath(); ctx.arc(0, -8, 31, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function drawObstacle(item) {
    const ctx = flightCanvasContext;
    if (item.type === 'spider') {
      const x = item.x, y = item.y;
      ctx.save();
      ctx.strokeStyle = 'rgba(204,190,165,.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y - 17); ctx.lineTo(x, 0); ctx.stroke();
      ctx.strokeStyle = '#16141a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let leg = 0; leg < 4; leg += 1) {
        const spread = 12 + leg * 5;
        const offset = -10 + leg * 7;
        ctx.beginPath(); ctx.moveTo(x - 7, y - 2); ctx.lineTo(x - spread, y + offset); ctx.lineTo(x - spread - 9, y + offset + (leg % 2 ? 9 : -7)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 7, y - 2); ctx.lineTo(x + spread, y + offset); ctx.lineTo(x + spread + 9, y + offset + (leg % 2 ? 9 : -7)); ctx.stroke();
      }
      ctx.fillStyle = '#211921'; ctx.beginPath(); ctx.ellipse(x, y + 5, 11, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#35232a'; ctx.beginPath(); ctx.arc(x, y - 8, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d58b70'; ctx.beginPath(); ctx.arc(x - 3, y - 9, 1.8, 0, Math.PI * 2); ctx.arc(x + 3, y - 9, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (item.type === 'dementor') {
      ctx.save();
      const x = item.x, y = item.y + Math.sin(elapsed * 3 + item.phase) * 2;
      const robe = ctx.createLinearGradient(x - 24, y - 30, x + 20, y + 40);
      robe.addColorStop(0, '#10141b'); robe.addColorStop(.55, '#242833'); robe.addColorStop(1, '#090b10');
      ctx.shadowBlur = 18; ctx.shadowColor = 'rgba(139,170,196,.3)'; ctx.fillStyle = robe;
      ctx.beginPath(); ctx.moveTo(x - 18, y - 23); ctx.quadraticCurveTo(x - 22, y - 39, x, y - 43); ctx.quadraticCurveTo(x + 20, y - 39, x + 17, y - 22); ctx.quadraticCurveTo(x + 27, y - 3, x + 20, y + 15); ctx.lineTo(x + 27, y + 37); ctx.quadraticCurveTo(x + 14, y + 31, x + 8, y + 42); ctx.quadraticCurveTo(x, y + 33, x - 8, y + 43); ctx.quadraticCurveTo(x - 15, y + 32, x - 25, y + 39); ctx.lineTo(x - 18, y + 13); ctx.quadraticCurveTo(x - 27, y - 3, x - 18, y - 23); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#030407'; ctx.beginPath(); ctx.ellipse(x, y - 18, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(202,225,238,.8)'; ctx.beginPath(); ctx.arc(x - 4, y - 18, 1.8, 0, Math.PI * 2); ctx.arc(x + 4, y - 18, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      const x = item.x, y = item.y;
      ctx.save();
      ctx.fillStyle = '#342a27'; ctx.strokeStyle = '#181519'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x + 5, y + 2, 25, 15, -.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#43342d'; ctx.beginPath(); ctx.ellipse(x - 17, y - 8, 15, 13, -.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 27, y - 16); ctx.lineTo(x - 28, y - 31); ctx.lineTo(x - 16, y - 21); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 12, y - 18); ctx.lineTo(x - 5, y - 32); ctx.lineTo(x - 4, y - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#49342e'; ctx.beginPath(); ctx.ellipse(x - 31, y - 4, 12, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d8a04f'; ctx.beginPath(); ctx.arc(x - 21, y - 10, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#241b1b'; ctx.lineWidth = 5;
      for (const legX of [-10, 2, 15]) { ctx.beginPath(); ctx.moveTo(x + legX, y + 10); ctx.lineTo(x + legX - 3, y + 27); ctx.lineTo(x + legX - 10, y + 30); ctx.stroke(); }
      ctx.strokeStyle = '#171317'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 27, y + 2); ctx.quadraticCurveTo(x + 39, y - 14, x + 35, y - 25); ctx.stroke();
      ctx.restore();
    }
  }
  function drawCollectible(item) {
    const ctx = flightCanvasContext;
    ctx.save(); ctx.translate(item.x, item.y); ctx.shadowBlur = item.type === 'snitch' ? 23 : 17; ctx.shadowColor = item.type === 'snitch' ? '#f6d169' : '#c7e4ff';
    if (item.type === 'snitch') {
      ctx.fillStyle = '#f7d56c'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f5edd1'; ctx.lineWidth = 2;
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * 5, -1); ctx.quadraticCurveTo(side * 19, -18, side * 29, -8); ctx.quadraticCurveTo(side * 21, 0, side * 7, 5); ctx.stroke(); }
      ctx.fillStyle = '#fff3ad'; ctx.beginPath(); ctx.arc(-2, -2, 2, 0, Math.PI * 2); ctx.fill();
    } else if (item.type === 'star') {
      ctx.fillStyle = '#e5f4ff'; ctx.beginPath();
      for (let point = 0; point < 10; point += 1) { const angle = -Math.PI / 2 + point * Math.PI / 5; const radius = point % 2 ? 7 : 17; const px = Math.cos(angle) * radius, py = Math.sin(angle) * radius; if (!point) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#b9e3ff'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#eefaff'; ctx.beginPath(); ctx.arc(-3, -4, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function drawFinishLine() {
    const x = finishLineX();
    if (x > GAME_WIDTH + 30 || x < -30) return;
    const ctx = flightCanvasContext;
    const width = 20;
    ctx.save();
    ctx.globalAlpha = .92;
    ctx.shadowBlur = 13;
    ctx.shadowColor = getHouseColour('--house-secondary');
    for (let row = 0, y = 0; y < GAME_HEIGHT; row += 1, y += 18) {
      ctx.fillStyle = row % 2 === 0 ? '#f0dfb5' : '#17151a';
      ctx.fillRect(x, y, width / 2, Math.min(18, GAME_HEIGHT - y));
      ctx.fillStyle = row % 2 === 0 ? '#17151a' : getHouseColour('--house-secondary');
      ctx.fillRect(x + width / 2, y, width / 2, Math.min(18, GAME_HEIGHT - y));
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(13,14,20,.94)';
    ctx.fillRect(x - 42, 18, 104, 30);
    ctx.strokeStyle = getHouseColour('--house-secondary');
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 42, 18, 104, 30);
    ctx.fillStyle = getHouseColour('--house-secondary');
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', x + 10, 33);
    ctx.restore();
  }
  function drawFlight() {
    const ctx = flightCanvasContext;
    if (!ctx) return;
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - .5) * 11, (Math.random() - .5) * 8);
    drawBackground();
    drawFinishLine();
    obstacles.forEach(drawObstacle);
    collectibles.forEach(drawCollectible);
    spells.forEach(shot => {
      ctx.save();
      const pulse = 1 + Math.sin(elapsed * 19 + shot.phase) * .18;
      ctx.shadowBlur = 24; ctx.shadowColor = '#c8efff'; ctx.fillStyle = 'rgba(194,232,255,.35)';
      ctx.beginPath(); ctx.arc(shot.x, shot.y, 15 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.ellipse(shot.x, shot.y, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a6d9ff'; ctx.beginPath(); ctx.ellipse(shot.x - 10, shot.y, 8, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    wolfSpells.forEach(shot => {
      ctx.save(); ctx.translate(shot.x, shot.y); ctx.rotate(elapsed * 7 + shot.phase);
      ctx.shadowBlur = 20; ctx.shadowColor = '#f1a35d'; ctx.strokeStyle = '#f3b66f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(0, -9); ctx.lineTo(13, 0); ctx.lineTo(0, 9); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,175,86,.34)'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    });
    particles.forEach(particle => {
      ctx.globalAlpha = Math.max(0, particle.life / particle.max);
      ctx.fillStyle = particle.colour; ctx.beginPath(); ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    drawBroomRider();
    if (hitFlash > 0) { ctx.fillStyle = `rgba(183,37,34,${hitFlash * .16})`; ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT); }
    ctx.restore();
  }
  function flightFrame(now) {
    if (mode !== 'playing') return;
    const dt = Math.min(.045, Math.max(.001, (now - lastFrame) / 1000));
    lastFrame = now;
    updateFlight(dt);
    drawFlight();
    if (mode === 'playing') frameRequest = requestAnimationFrame(flightFrame);
  }

  pauseButton.addEventListener('click', pauseFlight);
  startButton.addEventListener('click', startNewRun);
  resumeButton.addEventListener('click', resumeRun);
  document.getElementById('nextFlightLevel').addEventListener('click', () => startLevel(nextLevel));
  if (returnToBriefingButton) returnToBriefingButton.addEventListener('click', returnToBriefing);
  document.querySelectorAll('[data-review-reward]').forEach(button => {
    button.addEventListener('click', () => reviewUnlockedReward(Number(button.dataset.reviewReward)));
  });
  document.getElementById('restartFlight').addEventListener('click', startNewRun);
  document.getElementById('restartFlightRun').addEventListener('click', startNewRun);
  document.getElementById('victoryRestartFlight').addEventListener('click', startNewRun);
  function syncFullscreenButton() {
    const supported = typeof flightShell.requestFullscreen === 'function' && typeof document.exitFullscreen === 'function';
    fullscreenButton.hidden = !supported;
    const active = document.fullscreenElement === flightShell;
    fullscreenButton.textContent = active ? '×' : '⛶';
    fullscreenButton.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
    fullscreenButton.title = active ? 'Exit fullscreen' : 'Enter fullscreen';
  }
  fullscreenButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement === flightShell) await document.exitFullscreen();
      else if (typeof flightShell.requestFullscreen === 'function') await flightShell.requestFullscreen();
    } catch (error) { showToast('Fullscreen is unavailable in this browser.'); }
    syncFullscreenButton();
  });
  document.addEventListener('fullscreenchange', syncFullscreenButton);
  syncFullscreenButton();
  updateInstructionsRecord();
  setVisibleScreen('instructions');
  drawFlight();

  function normalizeKey(key) {
    if (key === ' ' || key === 'Spacebar') return 'Space';
    const lower = key.toLowerCase();
    if (lower === 'w') return 'w';
    return key;
  }
  function handleKeyDown(event) {
    const key = normalizeKey(event.key);
    const gameKey = FLIGHT_KEYS.has(key);
    const heldBeforeTransition = heldFlightKeys.has(key) || blockFlightKeysUntilRelease.has(key);
    if (gameKey && (mode === 'playing' || heldBeforeTransition)) {
      event.preventDefault();
      event.stopPropagation();
    }
    if ((key.toLowerCase() === 'p' || key === 'Escape') && ['playing', 'paused'].includes(mode)) {
      event.preventDefault(); event.stopPropagation(); pauseFlight(); return;
    }
    if (gameKey && mode === 'playing' && !blockFlightKeysUntilRelease.has(key)) {
      heldFlightKeys.add(key);
      if (key === 'ArrowUp' || key === 'ArrowDown') keys[key] = true;
      else if (!event.repeat && key === 'Space') castLightSpell();
      else if (!event.repeat && key === 'w') castWolfWard();
    }
  }
  function handleKeyUp(event) {
    const key = normalizeKey(event.key);
    if (heldFlightKeys.has(key) || blockFlightKeysUntilRelease.has(key)) {
      event.preventDefault();
      event.stopPropagation();
    }
    heldFlightKeys.delete(key);
    blockFlightKeysUntilRelease.delete(key);
    keys[key] = false;
  }
  document.addEventListener('keydown', handleKeyDown, true);
  document.addEventListener('keyup', handleKeyUp, true);
  window.addEventListener('blur', () => {
    if (mode === 'playing') pauseFlight();
    else clearFlightInput();
  });
  document.querySelectorAll('[data-flight-key]').forEach(button => {
    const key = button.dataset.flightKey;
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (mode === 'playing') {
        if (key === 'ArrowUp' || key === 'ArrowDown') keys[key] = true;
        else if (key === 'Space') castLightSpell();
        else if (key === 'w') castWolfWard();
      }
    });
    const release = () => { keys[key] = false; };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('contextmenu', event => event.preventDefault());
  });

  // The markup starts hidden. Enforce the zero-progress state before restoring saved unlocks.
  highestCompletedInterestLevel = 0;
  applyInterestProgress();
  highestCompletedInterestLevel = readInterestProgress();
  applyInterestProgress();
  updateInstructionsRecord();
  setVisibleScreen('instructions');
  drawFlight();
})();
