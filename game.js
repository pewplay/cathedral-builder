/* Cathedral Builder — gioco originale PewPlay, scritto da zero.
   Rifacimento: HUD zero-barre (modalità alto-sinistra, progresso grande
   alto-centro, fullscreen rosso alto-destra anche in menu), colori propri
   pergamena/pietra/ardesia/oro, niente pillole.
   Clicker/incrementale: cava -> sbozza -> costruisci, campane per l'oro,
   stagioni con bonus, squadre automatiche, migliorie, gargoyle dorato.
   Grafica e suoni solo da codice. Nessuna rete esterna. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var GOAL = 6600;
  var YEAR_SECONDS = 4;
  var MODES = {
    pilgrim: { label: 'Pilgrim', years: Infinity, yieldMul: 1, note: 'Pilgrim: no deadline. Take as many years as you like and enjoy the building.' },
    century: { label: 'Century', years: 100, yieldMul: 1, note: 'Century: finish all 6,600 stones within 100 years (about seven minutes).' },
    half: { label: 'Half-century', years: 50, yieldMul: 2, note: 'Half-century: only 50 years, but every job yields ×2. For brisk master masons.' }
  };
  var SEASONS = [
    { name: 'Spring', note: '🌸 Spring pilgrims: alms ×1.6.', mul: { alms: 1.6 } },
    { name: 'Summer', note: '☀️ Long summer days: raising walls ×1.35.', mul: { build: 1.35 } },
    { name: 'Autumn', note: '🍂 Autumn workshops: dressing stone ×1.35.', mul: { dress: 1.35 } },
    { name: 'Winter', note: '❄️ Winter frost: quarrying ×0.6, but alms ×1.3.', mul: { quarry: 0.6, alms: 1.3 } }
  ];
  var STAGES = [
    { at: 0, name: 'Foundations', reward: 0 },
    { at: 0.06, name: 'The Choir', reward: 60 },
    { at: 0.22, name: 'The Nave', reward: 140 },
    { at: 0.48, name: 'The Transept', reward: 280 },
    { at: 0.62, name: 'Twin Towers', reward: 500 },
    { at: 0.88, name: 'Spire & Rose Window', reward: 800 },
    { at: 1, name: 'Consecrated!', reward: 1200 }
  ];
  var CREWS = [
    { id: 'quarrymen', icon: '⛏️', name: 'Quarrymen', base: 12, desc: function () { return '+' + fmt(rate('quarry')) + ' rough stone /s each'; } },
    { id: 'cutters', icon: '🪚', name: 'Stone cutters', base: 18, desc: function () { return 'dress ' + fmt(rate('dress')) + ' rough /s each into blocks'; } },
    { id: 'masons', icon: '🧱', name: 'Masons', base: 26, desc: function () { return 'lay ' + fmt(rate('build')) + ' blocks /s each'; } },
    { id: 'almoners', icon: '🕯️', name: 'Almoners', base: 36, desc: function () { return '+' + fmt(rate('alms')) + ' gold /s each'; } }
  ];
  var UPGRADES = [
    { id: 'picks', icon: '⛏️', name: 'Iron picks', cost: 60, kind: 'quarry', mul: 2, desc: 'Quarrying ×2 (clicks and quarrymen).' },
    { id: 'saws', icon: '🪚', name: 'Frame saws', cost: 90, kind: 'dress', mul: 2, desc: 'Dressing stone ×2.' },
    { id: 'crane', icon: '🏗️', name: 'Treadwheel crane', cost: 130, kind: 'build', mul: 2, desc: 'Raising walls ×2.' },
    { id: 'bells', icon: '🔔', name: 'Choir bells', cost: 80, kind: 'alms', mul: 2, desc: 'Alms ×2.' },
    { id: 'carts', icon: '🐴', name: 'Horse carts', cost: 380, kind: 'quarry', mul: 2, needs: 'picks', desc: 'Quarrying ×2 again.' },
    { id: 'mill', icon: '💧', name: 'Water-powered mill', cost: 540, kind: 'dress', mul: 2, needs: 'saws', desc: 'Dressing stone ×2 again.' },
    { id: 'buttress', icon: '🌉', name: 'Flying buttresses', cost: 760, kind: 'build', mul: 2, needs: 'crane', desc: 'Raising walls ×2 again, and they look splendid.' },
    { id: 'road', icon: '🛤️', name: 'Pilgrim road', cost: 480, kind: 'alms', mul: 2, needs: 'bells', desc: 'Alms ×2 again.' },
    { id: 'guild', icon: '🎨', name: 'Stained-glass guild', cost: 1300, kind: 'all', mul: 1.5, desc: 'Every job ×1.5. The windows glow.' },
    { id: 'winch', icon: '⚙️', name: 'Great winches', cost: 1900, kind: 'quarry', mul: 2, needs: 'carts', desc: 'Quarrying ×2 again.' },
    { id: 'chisels', icon: '💎', name: 'Tempered chisels', cost: 2400, kind: 'dress', mul: 2, needs: 'mill', desc: 'Dressing stone ×2 again.' },
    { id: 'masters', icon: '👑', name: 'Master masons', cost: 3200, kind: 'build', mul: 2, needs: 'buttress', desc: 'Raising walls ×2 again.' },
    { id: 'relic', icon: '✨', name: 'A famous relic', cost: 2200, kind: 'alms', mul: 2, needs: 'road', desc: 'Alms ×2 again. Pilgrims queue around the square.' },
    { id: 'charter', icon: '📜', name: 'Royal charter', cost: 5600, kind: 'all', mul: 2, needs: 'guild', desc: 'Every job ×2. The crown pays its respects.' }
  ];

  var rngState = 123456789;
  function rand() { rngState = (rngState * 1103515245 + 12345) % 2147483648; return rngState / 2147483648; }
  function fmt(n) {
    if (n >= 10000) return Math.round(n).toLocaleString('en-GB');
    if (n >= 100) return String(Math.round(n));
    if (n >= 10) return (Math.round(n * 10) / 10).toString().replace(/\.0$/, '');
    return (Math.round(n * 100) / 100).toString().replace(/\.?0+$/, '') || '0';
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem('cathedral-builder:' + k); localStorage.setItem('cathedral-builder:' + k, v); } catch (e) { return null; } }
  function unstore(k) { try { localStorage.removeItem('cathedral-builder:' + k); } catch (e) {} }

  var legacy = Math.min(5, parseInt(store('completed') || '0', 10) || 0);
  var S = null;         // stato partita
  var running = false, paused = false, over = false;
  var lastTs = 0, saveTimer = 0, toastTimer = 0;
  var shopTab = 'crews';
  var selectedMode = store('mode') || 'century';
  if (!MODES[selectedMode]) selectedMode = 'century';
  var muted = store('muted') === '1';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function freshState(mode) {
    return {
      mode: mode, rough: 0, blocks: 0, gold: 0, built: 0,
      years: 0, stage: 0, crews: { quarrymen: 0, cutters: 0, masons: 0, almoners: 0 },
      upgrades: {}, almsCd: 0, frenzy: 0, gargoyleIn: 40 + rand() * 30, gargoyleFor: 0,
      clicks: 0, goldEarned: 0, endless: false, finished: false
    };
  }
  function season() { return SEASONS[Math.floor(S.years * 4) % 4]; }
  function mul(kind) {
    var m = MODES[S.mode].yieldMul * (1 + legacy * 0.1) * (S.frenzy > 0 ? 3 : 1);
    var sm = season().mul[kind]; if (sm) m *= sm;
    for (var i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      if (S.upgrades[u.id] && (u.kind === kind || u.kind === 'all')) m *= u.mul;
    }
    return m;
  }
  function rate(kind) { // per singola squadra, al secondo
    var base = { quarry: 1.0, dress: 1.0, build: 2.0, alms: 0.45 }[kind];
    return base * mul(kind);
  }
  function clickYield(kind) {
    var base = { quarry: 3, dress: 3, build: 6, alms: 4 }[kind];
    return base * mul(kind);
  }
  function crewCost(c) { return Math.ceil(c.base * Math.pow(1.16, S.crews[c.id])); }
  function stageIndex() {
    var p = S.built / GOAL, idx = 0;
    for (var i = 0; i < STAGES.length; i++) if (p >= STAGES[i].at) idx = i;
    return idx;
  }

  /* ---------- audio da codice ---------- */
  var AC = null;
  function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function tone(freq, dur, type, vol, when, slide) {
    if (muted) return; var ac = audio(); if (!ac) return;
    var t = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    if (muted) return; var ac = audio(); if (!ac) return;
    var n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ac.createBufferSource(); src.buffer = buf;
    var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900;
    var g = ac.createGain(); g.gain.value = vol || 0.1;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
  }
  var sfx = {
    quarry: function () { noise(0.09, 0.14, 500); tone(90, 0.1, 'triangle', 0.1, 0, 55); },
    dress: function () { noise(0.05, 0.1, 2400); tone(1500 + Math.random() * 500, 0.06, 'square', 0.03); },
    build: function () { tone(120, 0.14, 'triangle', 0.14, 0, 70); noise(0.08, 0.08, 700); },
    alms: function () { tone(880, 0.5, 'sine', 0.09); tone(1320, 0.4, 'sine', 0.05, 0.02); },
    buy: function () { tone(660, 0.09, 'triangle', 0.1); tone(990, 0.12, 'triangle', 0.1, 0.07); },
    denied: function () { tone(180, 0.12, 'square', 0.05, 0, 140); },
    stage: function () { [523, 659, 784].forEach(function (f, i) { tone(f, 0.35, 'triangle', 0.11, i * 0.11); }); },
    gargoyle: function () { [1046, 1318, 1568, 2093].forEach(function (f, i) { tone(f, 0.22, 'sine', 0.09, i * 0.07); }); },
    win: function () { [392, 523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.6, 'triangle', 0.12, i * 0.16); tone(f * 2, 0.4, 'sine', 0.04, i * 0.16); }); },
    lose: function () { [392, 370, 349, 311].forEach(function (f, i) { tone(f, 0.45, 'triangle', 0.1, i * 0.22); }); }
  };

  /* ---------- azioni ---------- */
  function addGold(n) { S.gold += n; S.goldEarned += n; }
  function act(kind) {
    if (!running || paused || over) return false;
    var done = false;
    if (kind === 'quarry') { S.rough += clickYield('quarry'); done = true; }
    else if (kind === 'dress') {
      var use = Math.min(S.rough, clickYield('dress'));
      if (use > 0.01) { S.rough -= use; S.blocks += use * 2; done = true; }
    } else if (kind === 'build') {
      var lay = Math.min(S.blocks, clickYield('build'));
      if (lay > 0.01) { S.blocks -= lay; S.built += lay; done = true; }
    } else if (kind === 'alms') {
      if (S.almsCd <= 0) { addGold(clickYield('alms')); S.almsCd = 6; done = true; }
    }
    if (done) { S.clicks++; sfx[kind](); afterChange(); }
    else { sfx.denied(); }
    return done;
  }
  function buyCrew(id) {
    var c = CREWS.filter(function (x) { return x.id === id; })[0];
    if (!c || S.gold < crewCost(c)) { sfx.denied(); return false; }
    S.gold -= crewCost(c); S.crews[id]++; sfx.buy(); afterChange(); return true;
  }
  function buyUpgrade(id) {
    var u = UPGRADES.filter(function (x) { return x.id === id; })[0];
    if (!u || S.upgrades[id] || (u.needs && !S.upgrades[u.needs]) || S.gold < u.cost) { sfx.denied(); return false; }
    S.gold -= u.cost; S.upgrades[id] = true; sfx.buy();
    toast(u.icon + ' ' + u.name + ' — ' + u.desc); afterChange(); return true;
  }
  function catchGargoyle() {
    if (!S || S.gargoyleFor <= 0) return false;
    S.gargoyleFor = 0; S.gargoyleIn = 45 + rand() * 35;
    var roll = rand(), msg;
    if (roll < 0.35) { var g = Math.round(40 + S.built / 18 + S.gold * 0.25); addGold(g); msg = '🗿 The gargoyle drops ' + fmt(g) + ' gold!'; }
    else if (roll < 0.65) { S.frenzy = 15; msg = '🗿 Frenzy! Every job ×3 for 15 seconds!'; }
    else if (roll < 0.85) { var b = Math.round(30 + S.built / 25); S.blocks += b; msg = '🗿 A cart of ' + fmt(b) + ' dressed blocks arrives!'; }
    else if (MODES[S.mode].years !== Infinity && !S.endless) { S.years = Math.max(0, S.years - 3); msg = '🗿 Time bends: 3 years given back!'; }
    else { var g2 = Math.round(60 + S.built / 15); addGold(g2); msg = '🗿 The gargoyle drops ' + fmt(g2) + ' gold!'; }
    sfx.gargoyle(); toast(msg); announce(msg); afterChange();
    return true;
  }

  /* ---------- simulazione ---------- */
  function tick(dt) {
    if (!S || over) return;
    S.years += dt / YEAR_SECONDS;
    if (S.almsCd > 0) S.almsCd -= dt;
    if (S.frenzy > 0) S.frenzy -= dt;
    // squadre: catena cava -> sbozza -> costruisci, limitata dalle scorte
    S.rough += S.crews.quarrymen * rate('quarry') * dt;
    var dressUse = Math.min(S.rough, S.crews.cutters * rate('dress') * dt);
    S.rough -= dressUse; S.blocks += dressUse * 2;
    var lay = Math.min(S.blocks, S.crews.masons * rate('build') * dt);
    S.blocks -= lay; S.built += lay;
    addGold(S.crews.almoners * rate('alms') * dt);
    // gargoyle
    if (S.gargoyleFor > 0) { S.gargoyleFor -= dt; if (S.gargoyleFor <= 0) S.gargoyleIn = 45 + rand() * 35; }
    else { S.gargoyleIn -= dt; if (S.gargoyleIn <= 0) { S.gargoyleFor = 12; placeGargoyle(); } }
    checkStage();
    if (!S.endless && S.built >= GOAL) return finish(true);
    var limit = MODES[S.mode].years;
    if (!S.endless && limit !== Infinity && S.years >= limit) return finish(false);
  }
  function checkStage() {
    var idx = stageIndex();
    if (idx > S.stage) {
      for (var i = S.stage + 1; i <= idx; i++) {
        if (STAGES[i].reward) addGold(STAGES[i].reward);
      }
      S.stage = idx;
      if (idx < STAGES.length - 1) {
        var msg = '🏰 ' + STAGES[idx].name + ' begun! +' + fmt(STAGES[idx].reward) + ' gold from patrons.';
        toast(msg); announce(msg); sfx.stage();
      }
    }
  }
  function finish(won) {
    over = true; S.finished = true;
    var yearsUsed = Math.floor(S.years);
    if (won) {
      sfx.win();
      var doneCount = (parseInt(store('completed') || '0', 10) || 0) + 1;
      store('completed', String(doneCount)); legacy = Math.min(5, doneCount);
      if (S.mode !== 'pilgrim') {
        var best = parseInt(store('best-' + S.mode) || '0', 10) || 0;
        if (!best || yearsUsed < best) store('best-' + S.mode, String(yearsUsed));
      }
      showOverlay('Consecrated!', 'The bells ring over a finished cathedral',
        'All ' + fmt(GOAL) + ' stones laid in ' + yearsUsed + ' years (' + MODES[S.mode].label + '), with ' +
        fmt(S.clicks) + ' jobs done by your own hands and ' + fmt(S.goldEarned) + ' gold raised.\n' +
        'Legacy: every finished cathedral makes the next one ×1.1 faster (now +' + (legacy * 10) + '%).',
        'Keep building (endless)', 'New cathedral', 'Main menu');
    } else {
      sfx.lose();
      showOverlay('The century ends', 'Unfinished, but magnificent',
        'You laid ' + fmt(Math.floor(S.built)) + ' of ' + fmt(GOAL) + ' stones (' + Math.floor(S.built / GOAL * 100) +
        '%) and reached ' + STAGES[S.stage].name + '.\nThe scaffolding stays up — keep building without a deadline, or start a fresh century.',
        'Keep building (no deadline)', 'New cathedral', 'Main menu');
    }
    unstore('save');
    refresh();
  }
  function afterChange() { checkStage(); if (!S.endless && S.built >= GOAL && !over) finish(true); refresh(); }

  /* ---------- salvataggio ---------- */
  function save() {
    if (!S || over || !running) return;
    try { store('save', JSON.stringify(S)); } catch (e) {}
  }
  function loadSave() {
    try { var raw = store('save'); if (!raw) return null; var s = JSON.parse(raw); return (s && s.mode && MODES[s.mode]) ? s : null; }
    catch (e) { return null; }
  }

  /* ---------- UI ---------- */
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3400);
  }
  function announce(msg) { $('live').textContent = msg; }
  function placeGargoyle() {
    var w = $('scene-wrap'), g = $('gargoyle');
    var x = 6 + rand() * 78, y = 8 + rand() * 55;
    g.style.left = x + '%'; g.style.top = y + '%';
    g.classList.remove('hidden');
    announce('A golden gargoyle appeared! Catch it for a bonus (key G).');
  }
  function refresh() {
    if (!S) return;
    var limit = MODES[S.mode].years;
    var year = 1200 + Math.floor(S.years);
    $('hud-mode-name').textContent = MODES[S.mode].label + (S.endless ? ' · Endless' : '');
    $('stat-year').textContent = 'Year ' + year + ' · ' + season().name;
    $('years-left').textContent = S.endless ? 'No deadline — build on'
      : limit === Infinity ? 'No deadline'
      : Math.max(0, Math.ceil(limit - S.years)) + ' years left';
    $('stage-label').textContent = STAGES[S.stage].name;
    var pct = Math.min(100, S.built / GOAL * 100);
    $('progress-fill').style.width = pct + '%';
    $('progress').setAttribute('aria-valuenow', String(Math.floor(pct)));
    $('stat-pct').textContent = Math.floor(pct) + '%';
    $('stat-built').textContent = fmt(Math.floor(S.built)) + ' / ' + fmt(GOAL) + ' stones laid';
    $('res-rough').querySelector('b').textContent = fmt(Math.floor(S.rough));
    $('res-blocks').querySelector('b').textContent = fmt(Math.floor(S.blocks));
    $('res-gold').querySelector('b').textContent = fmt(Math.floor(S.gold));
    var buildRate = Math.min(S.blocks > 1 ? Infinity : 0, S.crews.masons * rate('build'));
    $('res-rate').querySelector('b').textContent = fmt(S.crews.masons * rate('build'));
    var fr = $('res-frenzy');
    if (S.frenzy > 0) { fr.classList.remove('hidden'); fr.querySelector('b').textContent = Math.ceil(S.frenzy); }
    else fr.classList.add('hidden');
    $('season-note').textContent = season().note + (legacy ? ' Legacy +' + (legacy * 10) + '%.' : '');
    // pulsanti azione
    setAct('act-quarry', '⛏ Quarry', '+' + fmt(clickYield('quarry')) + ' rough stone', true);
    setAct('act-dress', '🔨 Dress stone', fmt(Math.min(S.rough, clickYield('dress'))) + ' rough → ' + fmt(Math.min(S.rough, clickYield('dress')) * 2) + ' blocks', S.rough >= 0.5);
    setAct('act-build', '🏗 Raise walls', 'lay up to ' + fmt(Math.min(S.blocks, clickYield('build'))) + ' blocks', S.blocks >= 0.5);
    setAct('act-alms', '🔔 Ring for alms', S.almsCd > 0 ? 'bells resting… ' + Math.ceil(S.almsCd) + 's' : '+' + fmt(clickYield('alms')) + ' gold', S.almsCd <= 0);
    if (S.gargoyleFor <= 0) $('gargoyle').classList.add('hidden');
    renderShop();
    drawScene();
  }
  function setAct(id, name, sub, enabled) {
    var b = $(id);
    b.querySelector('.act-name').textContent = name;
    b.querySelector('.act-sub').textContent = sub;
    b.disabled = !enabled || paused || over;
    b.setAttribute('aria-label', name.replace(/^\S+\s/, '') + ': ' + sub);
  }
  function renderShop() {
    var shop = $('shop'); shop.innerHTML = '';
    if (shopTab === 'crews') {
      CREWS.forEach(function (c) {
        var cost = crewCost(c);
        shop.appendChild(shopItem(c.icon, c.name, c.desc(), '×' + S.crews[c.id], cost, S.gold >= cost, function () { buyCrew(c.id); }));
      });
    } else {
      var any = false;
      UPGRADES.forEach(function (u) {
        if (S.upgrades[u.id]) {
          shop.appendChild(shopItem(u.icon, u.name, u.desc, '✓ owned', null, false, null, true)); any = true;
        } else if (!u.needs || S.upgrades[u.needs]) {
          shop.appendChild(shopItem(u.icon, u.name, u.desc, '', u.cost, S.gold >= u.cost, function () { buyUpgrade(u.id); })); any = true;
        }
      });
      if (!any) { var p = document.createElement('p'); p.className = 'shop-empty'; p.textContent = 'No upgrades available yet.'; shop.appendChild(p); }
    }
  }
  function shopItem(icon, name, desc, own, cost, affordable, onClick, owned) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'shop-item' + (owned ? ' owned' : '');
    b.disabled = !affordable;
    b.innerHTML = '<span class="icon" aria-hidden="true"></span><span class="info"><span class="name"></span><span class="desc"></span></span><span class="own"></span><span class="cost"></span>';
    b.querySelector('.icon').textContent = icon;
    b.querySelector('.name').textContent = name;
    b.querySelector('.desc').textContent = desc;
    b.querySelector('.own').textContent = own;
    b.querySelector('.cost').textContent = cost === null ? '' : '🪙 ' + fmt(cost);
    b.setAttribute('aria-label', name + '. ' + desc + (cost === null ? ' Owned.' : ' Costs ' + cost + ' gold.'));
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  /* ---------- disegno cattedrale ---------- */
  var canvas = $('scene'), ctx = canvas.getContext('2d');
  function resize() {
    var r = canvas.parentElement.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(50, Math.round(r.width * dpr));
    canvas.height = Math.max(50, Math.round(r.height * dpr));
    drawScene();
  }
  function drawScene() {
    if (!S) return;
    var W = canvas.width, H = canvas.height;
    if (W < 60) return;
    var dark = document.documentElement.getAttribute('data-theme') === 'dark' ||
      (!document.documentElement.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var si = Math.floor(S.years * 4) % 4;
    var skies = dark
      ? [['#1d2b38', '#3c5468'], ['#16222e', '#2f4f6d'], ['#33231c', '#6e4630'], ['#1a2430', '#39485c']]
      : [['#bfe3ff', '#eaf7ff'], ['#8fd0ff', '#e8fbff'], ['#ffd9a8', '#fff1dd'], ['#c9d6e8', '#f2f6fb']];
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, skies[si][0]); g.addColorStop(1, skies[si][1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // sole / luna
    ctx.fillStyle = dark ? '#f2efff' : '#ffd166';
    ctx.beginPath(); ctx.arc(W * 0.86, H * 0.16, Math.min(W, H) * 0.045, 0, 7); ctx.fill();
    if (dark) { ctx.fillStyle = skies[si][0]; ctx.beginPath(); ctx.arc(W * 0.875, H * 0.145, Math.min(W, H) * 0.04, 0, 7); ctx.fill(); }
    // colline e suolo
    var ground = H * 0.88;
    ctx.fillStyle = dark ? '#2c3a2a' : '#a8c69a';
    ctx.beginPath(); ctx.moveTo(0, ground);
    ctx.quadraticCurveTo(W * 0.25, ground - H * 0.10, W * 0.5, ground - H * 0.02);
    ctx.quadraticCurveTo(W * 0.78, ground - H * 0.12, W, ground - H * 0.03);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = si === 3 ? (dark ? '#46536a' : '#eef3fa') : (dark ? '#37502f' : '#8fb87e');
    ctx.fillRect(0, ground, W, H - ground);

    // nuvole, uccelli, villaggio, alberi, sentiero: il cantiere vive
    ctx.fillStyle = dark ? 'rgba(220,230,240,.09)' : 'rgba(255,255,255,.85)';
    [[0.14, 0.13, 1], [0.42, 0.08, 0.7], [0.68, 0.18, 0.85]].forEach(function (c) {
      var cw = W * 0.075 * c[2];
      ctx.beginPath();
      ctx.ellipse(W * c[0], H * c[1], cw, cw * 0.26, 0, 0, 7);
      ctx.ellipse(W * c[0] + cw * 0.5, H * c[1] + cw * 0.08, cw * 0.62, cw * 0.2, 0, 0, 7);
      ctx.fill();
    });
    if (!dark) {
      ctx.strokeStyle = 'rgba(61,44,30,.55)'; ctx.lineWidth = Math.max(1.2, W * 0.0016);
      [[0.3, 0.16], [0.36, 0.2], [0.58, 0.12]].forEach(function (b) {
        var bx = W * b[0], by = H * b[1], bs = W * 0.012;
        ctx.beginPath();
        ctx.moveTo(bx - bs, by); ctx.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.6, bx, by);
        ctx.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.6, bx + bs, by);
        ctx.stroke();
      });
    }
    // casette del villaggio ai lati
    [[0.045, 1], [0.115, 0.8], [0.885, 0.85], [0.95, 1.05]].forEach(function (hs) {
      var hw = W * 0.052 * hs[1], hh = H * 0.075 * hs[1], hx = W * hs[0] - hw / 2;
      ctx.fillStyle = dark ? '#4a3826' : '#f0e2c4';
      ctx.fillRect(hx, ground - hh, hw, hh);
      ctx.fillStyle = dark ? '#6e4630' : '#c05f36';
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.1, ground - hh); ctx.lineTo(hx + hw / 2, ground - hh - hh * 0.55);
      ctx.lineTo(hx + hw * 1.1, ground - hh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(hx + hw * 0.36, ground - hh * 0.62, hw * 0.28, hh * 0.34);
    });
    // alberi
    [[0.19, 1], [0.81, 0.9], [0.075, 0.7], [0.925, 0.75]].forEach(function (tr2) {
      var tx = W * tr2[0], th2 = H * 0.16 * tr2[1];
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(tx - W * 0.004, ground - th2 * 0.3, W * 0.008, th2 * 0.3);
      ctx.fillStyle = si === 3 ? (dark ? '#3d5a4a' : '#5d8a6c') : (dark ? '#2f5230' : '#4e7d46');
      ctx.beginPath();
      ctx.moveTo(tx - th2 * 0.3, ground - th2 * 0.28);
      ctx.lineTo(tx, ground - th2);
      ctx.lineTo(tx + th2 * 0.3, ground - th2 * 0.28);
      ctx.closePath(); ctx.fill();
      if (si === 3) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.moveTo(tx - th2 * 0.13, ground - th2 * 0.68); ctx.lineTo(tx, ground - th2); ctx.lineTo(tx + th2 * 0.13, ground - th2 * 0.68); ctx.closePath(); ctx.fill(); }
    });
    // sentiero verso il portale + fiori in primavera/estate
    ctx.fillStyle = si === 3 ? 'rgba(220,228,240,.5)' : 'rgba(217,196,154,.85)';
    ctx.beginPath();
    ctx.moveTo(W * 0.245, ground + 2); ctx.lineTo(W * 0.30, ground + 2);
    ctx.lineTo(W * 0.34, H); ctx.lineTo(W * 0.16, H); ctx.closePath(); ctx.fill();
    if (si === 0 || si === 1) {
      var flowerCols = ['#ff8fa3', '#ffd166', '#ffffff', '#c05f36'];
      for (var fl = 0; fl < 26; fl++) {
        var fx2 = ((fl * 173) % 100) / 100 * W, fy2 = ground + H * 0.03 + ((fl * 89) % 100) / 100 * H * 0.07;
        ctx.fillStyle = flowerCols[fl % 4];
        ctx.beginPath(); ctx.arc(fx2, fy2, Math.max(1.6, W * 0.0022), 0, 7); ctx.fill();
      }
    }

    var p = Math.min(1, S.built / GOAL);
    var stone = dark ? '#cfc3ab' : '#e8ddc8', stoneD = dark ? '#a89a7e' : '#cbbd9d';
    var roof = '#41698c', roofD = '#2f4f6d';
    var cx = W * 0.5, u = Math.min(W, H * 1.5); // unità
    function seg(a, b) { return Math.max(0, Math.min(1, (p - a) / (b - a))); }
    function box(x, yTop, w, h, fill) {
      ctx.fillStyle = fill; ctx.fillRect(cx + x * u, ground - yTop * u, w * u, h * u);
      ctx.fillStyle = 'rgba(90,66,48,.14)';
      ctx.fillRect(cx + (x + w * 0.86) * u, ground - yTop * u, w * 0.14 * u, h * u);
      ctx.fillStyle = 'rgba(255,250,235,.35)';
      ctx.fillRect(cx + x * u, ground - yTop * u, Math.max(1.5, w * 0.05 * u), h * u);
    }
    function courses(x, yTop, w, h) {
      ctx.strokeStyle = 'rgba(90,75,50,.25)'; ctx.lineWidth = Math.max(1, u * 0.003);
      var row = 0;
      for (var yy = 0.05; yy < h; yy += 0.05, row++) {
        ctx.beginPath(); ctx.moveTo(cx + x * u, ground - (yTop - yy) * u); ctx.lineTo(cx + (x + w) * u, ground - (yTop - yy) * u); ctx.stroke();
        var off = (row % 2) * 0.03;
        for (var jx = x + 0.03 + off; jx < x + w - 0.01; jx += 0.06) {
          ctx.beginPath(); ctx.moveTo(cx + jx * u, ground - (yTop - yy) * u); ctx.lineTo(cx + jx * u, ground - (yTop - yy + 0.05) * u); ctx.stroke();
        }
      }
    }
    function win(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx + x * u, ground - y * u);
      ctx.lineTo(cx + x * u, ground - (y + h * 0.7) * u);
      ctx.quadraticCurveTo(cx + (x + w / 2) * u, ground - (y + h) * u, cx + (x + w) * u, ground - (y + h * 0.7) * u);
      ctx.lineTo(cx + (x + w) * u, ground - y * u);
      ctx.closePath(); ctx.fill();
    }
    var glass = ['#ffb35c', '#7fd4ff', '#ff8fa3', '#9dffb0'];

    // sagoma fantasma della cattedrale completa (progetto dell'architetto)
    ctx.save();
    ctx.strokeStyle = dark ? 'rgba(200,220,240,.30)' : 'rgba(47,79,109,.34)';
    ctx.lineWidth = Math.max(1.2, u * 0.004);
    ctx.setLineDash([u * 0.02, u * 0.014]);
    function ghostBox(x, yTop, w, h) { ctx.strokeRect(cx + x * u, ground - yTop * u, w * u, h * u); }
    ghostBox(0.16, 0.30, 0.17, 0.30); ghostBox(-0.06, 0.36, 0.23, 0.36);
    ghostBox(-0.16, 0.42, 0.11, 0.42); ghostBox(-0.345, 0.52, 0.075, 0.52); ghostBox(-0.185, 0.52, 0.075, 0.52);
    ctx.beginPath();
    ctx.moveTo(cx - 0.357 * u, ground - 0.52 * u); ctx.lineTo(cx - 0.3075 * u, ground - 0.69 * u); ctx.lineTo(cx - 0.258 * u, ground - 0.52 * u);
    ctx.moveTo(cx - 0.197 * u, ground - 0.52 * u); ctx.lineTo(cx - 0.1475 * u, ground - 0.69 * u); ctx.lineTo(cx - 0.098 * u, ground - 0.52 * u);
    ctx.stroke();
    ctx.restore();

    // fondamenta
    var f = seg(0, 0.06);
    if (f > 0) { box(-0.34 * f, 0.035, 0.68 * f, 0.035, stoneD); }
    // coro (destra, abside)
    var choir = seg(0.06, 0.22), ch = 0.30 * choir;
    if (choir > 0) {
      box(0.16, ch, 0.17, ch, stone); courses(0.16, ch, 0.17, ch);
      if (choir > 0.75) { ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(cx + 0.145 * u, ground - ch * u); ctx.lineTo(cx + 0.245 * u, ground - (ch + 0.11) * u); ctx.lineTo(cx + 0.345 * u, ground - ch * u); ctx.fill(); }
      if (choir > 0.45) { win(0.195, 0.07, 0.035, 0.13, glass[0]); win(0.265, 0.07, 0.035, 0.13, glass[1]); }
    }
    // navata (centro-destra)
    var nave = seg(0.22, 0.48), nh = 0.36 * nave;
    if (nave > 0) {
      box(-0.06, nh, 0.23, nh, stone); courses(-0.06, nh, 0.23, nh);
      if (nave > 0.8) { ctx.fillStyle = roofD; ctx.beginPath(); ctx.moveTo(cx - 0.075 * u, ground - nh * u); ctx.lineTo(cx + 0.055 * u, ground - (nh + 0.13) * u); ctx.lineTo(cx + 0.185 * u, ground - nh * u); ctx.fill(); }
      if (nave > 0.4) for (var i = 0; i < 3; i++) win(-0.03 + i * 0.07, 0.09, 0.032, 0.15, glass[i % 4]);
    }
    // transetto + guglia centrale
    var tr = seg(0.48, 0.62), th = 0.42 * tr;
    if (tr > 0) {
      box(-0.16, th, 0.11, th, stone); courses(-0.16, th, 0.11, th);
      if (tr > 0.55) win(-0.135, 0.10, 0.06, 0.20, glass[2]);
      if (tr > 0.8) { ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(cx - 0.175 * u, ground - th * u); ctx.lineTo(cx - 0.105 * u, ground - (th + 0.10) * u); ctx.lineTo(cx - 0.035 * u, ground - th * u); ctx.fill(); }
    }
    // facciata e torri gemelle (sinistra)
    var tw = seg(0.62, 0.88), twh = 0.52 * tw;
    if (tw > 0) {
      box(-0.345, twh, 0.075, twh, stone); box(-0.185, twh, 0.075, twh, stone);
      courses(-0.345, twh, 0.075, twh); courses(-0.185, twh, 0.075, twh);
      var fh = Math.min(0.34, twh);
      box(-0.27, fh, 0.085, fh, stoneD);
      if (tw > 0.35) { win(-0.325, 0.16, 0.035, 0.14, glass[1]); win(-0.165, 0.16, 0.035, 0.14, glass[3]); }
      if (tw > 0.6) { // portale
        ctx.fillStyle = dark ? '#241a12' : '#5a4230';
        ctx.beginPath(); ctx.moveTo(cx - 0.252 * u, ground); ctx.lineTo(cx - 0.252 * u, ground - 0.10 * u);
        ctx.quadraticCurveTo(cx - 0.2275 * u, ground - 0.16 * u, cx - 0.203 * u, ground - 0.10 * u);
        ctx.lineTo(cx - 0.203 * u, ground); ctx.fill();
      }
      if (tw >= 1) {
        ctx.fillStyle = roof;
        [-0.345, -0.185].forEach(function (x) {
          ctx.beginPath(); ctx.moveTo(cx + (x - 0.012) * u, ground - twh * u);
          ctx.lineTo(cx + (x + 0.0375) * u, ground - (twh + 0.17) * u);
          ctx.lineTo(cx + (x + 0.087) * u, ground - twh * u); ctx.fill();
        });
      }
    }
    // rosone + guglia
    var sp = seg(0.88, 1);
    if (sp > 0) {
      var rx = cx - 0.2275 * u, ry = ground - 0.27 * u, rr = 0.045 * u * Math.min(1, sp * 2);
      ctx.fillStyle = '#ffb35c'; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 7); ctx.fill();
      ctx.strokeStyle = dark ? '#241a12' : '#5a4230'; ctx.lineWidth = Math.max(1.5, u * 0.006);
      for (var k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(k * Math.PI / 3) * rr, ry + Math.sin(k * Math.PI / 3) * rr); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 7); ctx.stroke();
      if (sp > 0.4) { // guglia sul transetto
        var sh = 0.20 * ((sp - 0.4) / 0.6);
        ctx.fillStyle = roofD; ctx.beginPath();
        ctx.moveTo(cx - 0.14 * u, ground - 0.52 * u); ctx.lineTo(cx - 0.105 * u, ground - (0.52 + sh) * u);
        ctx.lineTo(cx - 0.07 * u, ground - 0.52 * u); ctx.fill();
        ctx.strokeStyle = '#f4b942'; ctx.lineWidth = Math.max(1.5, u * 0.005);
        var topY = ground - (0.52 + sh) * u;
        ctx.beginPath(); ctx.moveTo(cx - 0.105 * u, topY); ctx.lineTo(cx - 0.105 * u, topY - 0.035 * u);
        ctx.moveTo(cx - 0.12 * u, topY - 0.022 * u); ctx.lineTo(cx - 0.09 * u, topY - 0.022 * u); ctx.stroke();
      }
    }
    // impalcatura sulla sezione in corso + gru
    if (p < 1 && running) {
      var activeX = p < 0.06 ? -0.1 : p < 0.22 ? 0.20 : p < 0.48 ? 0.0 : p < 0.62 ? -0.15 : p < 0.88 ? -0.30 : -0.13;
      var activeH = 0.12 + p * 0.45;
      ctx.strokeStyle = dark ? 'rgba(220,190,140,.75)' : 'rgba(120,90,50,.8)';
      ctx.lineWidth = Math.max(1.2, u * 0.005);
      var sx = cx + activeX * u;
      ctx.beginPath();
      ctx.moveTo(sx, ground); ctx.lineTo(sx, ground - activeH * u);
      ctx.moveTo(sx + 0.09 * u, ground); ctx.lineTo(sx + 0.09 * u, ground - activeH * u);
      for (var yy2 = 0.08; yy2 < activeH; yy2 += 0.08) { ctx.moveTo(sx, ground - yy2 * u); ctx.lineTo(sx + 0.09 * u, ground - yy2 * u); }
      ctx.moveTo(sx, ground - activeH * u); ctx.lineTo(sx + 0.16 * u, ground - (activeH + 0.07) * u); // braccio gru
      ctx.moveTo(sx + 0.15 * u, ground - (activeH + 0.065) * u); ctx.lineTo(sx + 0.15 * u, ground - (activeH - 0.05) * u);
      ctx.stroke();
      ctx.fillStyle = stoneD; ctx.fillRect(sx + 0.135 * u, ground - (activeH - 0.05) * u, 0.03 * u, 0.025 * u);
    }
    // mucchi di pietre e blocchi
    ctx.fillStyle = '#9a8f7d';
    var piles = Math.min(5, Math.floor(S.rough / 40));
    for (var q = 0; q < piles; q++) { ctx.beginPath(); ctx.arc(W * (0.08 + q * 0.035), ground + H * 0.035, u * 0.022, Math.PI, 0); ctx.fill(); }
    ctx.fillStyle = stone;
    var stacks = Math.min(5, Math.floor(S.blocks / 40));
    for (var b2 = 0; b2 < stacks; b2++) ctx.fillRect(W * (0.80 + b2 * 0.035), ground + H * 0.02, u * 0.028, u * 0.02);
    // neve invernale
    if (si === 3 && !reduced) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      var t = Date.now() / 900;
      for (var s2 = 0; s2 < 40; s2++) {
        var fx = ((s2 * 137.5 + t * 23) % W), fy = ((s2 * 89.3 + t * 61) % (H * 0.9));
        ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, 7); ctx.fill();
      }
    }
    canvas.setAttribute('aria-label', 'Your cathedral: ' + STAGES[S.stage].name + ', ' + Math.floor(Math.min(100, p * 100)) + '% built, ' + season().name + '.');
  }

  /* ---------- flusso ---------- */
  function showOverlay(eyebrow, title, text, primary, secondary, tertiary) {
    $('ov-title').textContent = eyebrow;
    $('ov-name').textContent = title;
    $('ov-text').textContent = text;
    $('ov-primary').textContent = primary;
    $('ov-secondary').textContent = secondary;
    $('ov-tertiary').textContent = tertiary;
    $('ov-reset').classList.toggle('hidden', !(paused && !over));
    $('overlay').classList.remove('hidden');
    $('ov-primary').focus();
  }
  function hideOverlay() { $('overlay').classList.add('hidden'); }
  function startGame(mode, resumeState) {
    selectedMode = mode; store('mode', mode);
    S = resumeState || freshState(mode);
    running = true; paused = false; over = false;
    $('start').classList.add('hidden');
    $('play').classList.remove('hidden');
    $('btn-pause').classList.remove('hidden');
    $('btn-sound').classList.remove('hidden');
    hideOverlay();
    resize(); refresh();
    announce('Building begun: ' + MODES[mode].label + '. Quarry stone to start.');
    if (!resumeState) toast('⛏ Quarry stone, dress it, raise the walls!');
  }
  function toMenu() {
    save(); running = false; paused = false; over = false;
    $('play').classList.add('hidden');
    $('start').classList.remove('hidden');
    $('btn-pause').classList.add('hidden');
    $('btn-sound').classList.add('hidden');
    hideOverlay(); refreshStart();
  }
  function pauseGame() {
    if (!running || over) return;
    paused = true; save();
    showOverlay('Paused', 'The works rest',
      'Year ' + (1200 + Math.floor(S.years)) + ' · ' + STAGES[S.stage].name + ' · ' + fmt(Math.floor(S.built)) + ' / ' + fmt(GOAL) + ' stones.\nYour cathedral is saved on this device.',
      'Resume', 'Restart this cathedral', 'Main menu');
    refresh();
  }
  function resumeGame() { paused = false; hideOverlay(); refresh(); }
  function refreshStart() {
    document.querySelectorAll('[data-mode]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === selectedMode));
    });
    $('mode-note').textContent = MODES[selectedMode].note;
    var sv = loadSave();
    var cont = $('btn-continue');
    if (sv && !sv.finished) {
      cont.classList.remove('hidden');
      cont.textContent = 'Continue: ' + MODES[sv.mode].label + ', year ' + (1200 + Math.floor(sv.years)) + ', ' + Math.floor(sv.built / GOAL * 100) + '% built';
    } else cont.classList.add('hidden');
    var bits = [];
    var bc = parseInt(store('best-century') || '0', 10), bh = parseInt(store('best-half') || '0', 10);
    var done = parseInt(store('completed') || '0', 10) || 0;
    if (done) bits.push('🏰 Cathedrals consecrated: ' + done + ' (legacy +' + (legacy * 10) + '%)');
    if (bc) bits.push('Fastest Century: ' + bc + ' years');
    if (bh) bits.push('Fastest Half-century: ' + bh + ' years');
    $('record').textContent = bits.join(' · ');
  }
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!running || paused || over || !S) { lastTs = ts; return; }
    var dt = Math.min(0.25, (ts - lastTs) / 1000 || 0);
    lastTs = ts;
    if (dt > 0) {
      tick(dt);
      saveTimer += dt;
      if (saveTimer > 5) { saveTimer = 0; save(); }
      refresh();
    }
  }

  /* ---------- eventi ---------- */
  $('act-quarry').addEventListener('click', function () { act('quarry'); });
  $('act-dress').addEventListener('click', function () { act('dress'); });
  $('act-build').addEventListener('click', function () { act('build'); });
  $('act-alms').addEventListener('click', function () { act('alms'); });
  $('gargoyle').addEventListener('click', catchGargoyle);
  $('tab-crews').addEventListener('click', function () { shopTab = 'crews'; $('tab-crews').setAttribute('aria-selected', 'true'); $('tab-upgrades').setAttribute('aria-selected', 'false'); renderShop(); });
  $('tab-upgrades').addEventListener('click', function () { shopTab = 'upgrades'; $('tab-upgrades').setAttribute('aria-selected', 'true'); $('tab-crews').setAttribute('aria-selected', 'false'); renderShop(); });
  document.querySelectorAll('[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () { selectedMode = b.getAttribute('data-mode'); store('mode', selectedMode); refreshStart(); });
  });
  $('btn-play').addEventListener('click', function () { audio(); startGame(selectedMode); });
  $('btn-continue').addEventListener('click', function () { var sv = loadSave(); if (sv) { audio(); startGame(sv.mode, sv); } });
  $('btn-pause').addEventListener('click', pauseGame);
  function setSound() {
    $('btn-sound').setAttribute('aria-pressed', String(!muted));
    $('btn-sound').setAttribute('aria-label', muted ? 'Sound off' : 'Sound on');
  }
  $('btn-sound').addEventListener('click', function () { muted = !muted; store('muted', muted ? '1' : '0'); setSound(); if (!muted) sfx.alms(); });
  $('ov-primary').addEventListener('click', function () {
    if (over) { // continua endless / senza scadenza
      S.endless = true; S.finished = false; over = false; hideOverlay();
      toast('🏰 The works go on, without end or deadline.'); refresh();
    } else resumeGame();
  });
  $('ov-secondary').addEventListener('click', function () { unstore('save'); startGame(S ? S.mode : selectedMode); });
  $('ov-tertiary').addEventListener('click', toMenu);
  var resetArmed = false;
  $('ov-reset').addEventListener('click', function () {
    if (!resetArmed) { resetArmed = true; $('ov-reset').textContent = 'Tap again to erase the saved cathedral'; return; }
    resetArmed = false; unstore('save'); $('ov-reset').textContent = 'Erase saved cathedral';
    toast('Saved cathedral erased.'); toMenu();
  });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k === 'm') { $('btn-sound').click(); return; }
    if (!running) return;
    if (k === 'escape' && fsElement()) return; // Esc esce dal fullscreen, niente pausa
    if (k === 'p' || k === 'escape') { if (paused) resumeGame(); else if (!over) pauseGame(); return; }
    if (paused || over) return;
    if (k === 'q' || k === '1') act('quarry');
    else if (k === 'd' || k === '2') act('dress');
    else if (k === 'b' || k === '3') act('build');
    else if (k === 'a' || k === '4') act('alms');
    else if (k === 'g') catchGargoyle();
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

  /* fullscreen: pulsante rosso dentro il gioco, anche in menu.
     Safari iPhone non ha il fullscreen degli elementi: pulsante nascosto.
     Se la richiesta viene rifiutata (iframe senza allowfullscreen) si nasconde. */
  var btnFs = $('btn-fullscreen');
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsSupported() {
    var el = document.documentElement;
    return !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
              (el.requestFullscreen || el.webkitRequestFullscreen));
  }
  function syncFs() { btnFs.setAttribute('aria-label', fsElement() ? 'Exit fullscreen' : 'Enter fullscreen'); }
  if (!fsSupported()) btnFs.classList.add('hidden');
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  btnFs.addEventListener('click', function () {
    btnFs.blur();
    try {
      var pr;
      if (fsElement()) pr = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      else {
        var el = document.documentElement;
        pr = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen();
      }
      if (pr && pr.catch) pr.catch(function () { btnFs.classList.add('hidden'); });
    } catch (err) { btnFs.classList.add('hidden'); }
  });
  window.addEventListener('resize', resize);
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', drawScene);

  S = freshState(selectedMode);
  setSound(); refreshStart(); resize();
  requestAnimationFrame(loop);

  /* API per prove e ricetta immagini */
  window.Cathedral = {
    start: function (mode, seed) { if (seed !== undefined) rngState = seed; startGame(mode || 'century'); return this.state(); },
    state: function () {
      return { mode: S.mode, rough: S.rough, blocks: S.blocks, gold: S.gold, built: S.built, years: S.years,
        stage: STAGES[S.stage].name, crews: JSON.parse(JSON.stringify(S.crews)),
        upgrades: Object.keys(S.upgrades), frenzy: S.frenzy, gargoyle: S.gargoyleFor > 0, over: over, goal: GOAL };
    },
    act: act, buyCrew: buyCrew, buyUpgrade: buyUpgrade, catchGargoyle: catchGargoyle,
    tick: function (seconds) { var left = seconds; while (left > 0 && !over) { var d = Math.min(0.5, left); tick(d); left -= d; } refresh(); return this.state(); },
    grant: function (o) {
      o = o || {};
      if (o.rough) S.rough += o.rough; if (o.blocks) S.blocks += o.blocks;
      if (o.gold) addGold(o.gold); if (o.built) S.built += o.built;
      if (o.years) S.years += o.years;
      if (o.crews) for (var k in o.crews) S.crews[k] += o.crews[k];
      if (o.upgrades) o.upgrades.forEach(function (id) { S.upgrades[id] = true; });
      if (o.gargoyle) { S.gargoyleFor = 12; placeGargoyle(); }
      checkStage(); refresh(); return this.state();
    },
    pause: pauseGame, resume: resumeGame
  };
})();
