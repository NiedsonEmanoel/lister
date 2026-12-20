// ===== Foco: cenário, timer, sons e rádio (19/12/2026) =====
// Camada por cima do app. Fechar com algo ligado deixa um botão pequeno no canto, e tudo continua tocando.
(function () {
  const KEY = 'lister-foco', DKEY = 'lister-foco-dia';
  const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return d; } };
  const P = load(KEY, { scene: 'chuva', preset: 0, auto: false, bell: true, snd: {}, st: 0, vol: 60 });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };
  const today = () => new Date().toLocaleDateString('sv-SE');
  const wk = () => typeof weekKey === 'function' ? weekKey() : '';
  // O total do dia fica no servidor (campo f de ranking/{uid}). Cada aparelho guarda só o que ainda não subiu
  // (PEND) e soma por transação, então celular e computador se somam em vez de um apagar o outro.
  const uidK = () => typeof SYNC !== 'undefined' && SYNC.user ? SYNC.user.uid : 'anon';
  let PEND = null, BASE = null, PUID = null;
  function pend() {
    if (!PEND || PUID !== uidK()) { PUID = uidK(); PEND = load('lister-foco-pend:' + PUID, { d: today(), wk: wk(), e: 0, p: 0, n: 0, ws: 0 });
      const old = load(DKEY, {}); if (old.d === today() && old.est && !PEND.e) { PEND.e = old.est; PEND.p = old.pau || 0; PEND.n = old.n || 0; PEND.ws = old.ws || old.est; try { localStorage.removeItem(DKEY); } catch (e) {} } }
    if (PEND.d !== today()) { PEND.d = today(); PEND.e = PEND.p = PEND.n = 0; }
    if (PEND.wk !== wk()) { PEND.wk = wk(); PEND.ws = 0; }
    return PEND;
  }
  const psave = () => { try { localStorage.setItem('lister-foco-pend:' + PUID, JSON.stringify(PEND)); } catch (e) {} };
  function day() { // o que aparece: total do servidor + o que este aparelho ainda não enviou
    const q = pend(), b = BASE && BASE.u === uidK() ? BASE : {}, t = today(), w = wk(), sd = b.d === t, sw = b.wk === w;
    return { d: t, wk: w, est: (sd ? b.e || 0 : 0) + q.e, pau: (sd ? b.p || 0 : 0) + q.p, n: (sd ? b.n || 0 : 0) + q.n, ws: (sw ? b.ws || 0 : 0) + q.ws };
  }
  let D = null;
  const hm = s => { s = Math.round(s / 60); const h = s / 60 | 0, m = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`; };
  const hms = s => { s = Math.floor(s); const h = s / 3600 | 0, m = (s / 60 | 0) % 60; return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const H = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // ---------- cenários (desenhados no canvas, sem imagens de terceiros) ----------
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function ridge(c, w, h, base, amp, seed, col, f = 1) {
    const r = rng(seed), k = [r() * 6, r() * 6, r() * 6];
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) { const u = x / w * f; c.lineTo(x, h * base - amp * h * (Math.sin(u * 3.1 + k[0]) * .5 + Math.sin(u * 7.3 + k[1]) * .3 + Math.sin(u * 17 + k[2]) * .12)); }
    c.lineTo(w, h); c.closePath(); c.fillStyle = col; c.fill();
  }
  const grad = (c, h, stops) => { const g = c.createLinearGradient(0, 0, 0, h); stops.forEach(([o, s]) => g.addColorStop(o, s)); return g; };
  const glow = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

  const SCENES = {
    chuva: {
      n: 'Chuva na janela',
      bg(c, w, h) {
        c.fillStyle = grad(c, h, [[0, '#0a1222'], [.55, '#16233b'], [1, '#2a2a3a']]); c.fillRect(0, 0, w, h);
        const r = rng(7), u = Math.min(w, h);
        for (let i = 0; i < 70; i++) { const warm = r() < .7, x = r() * w, y = h * (.35 + r() * .6), rad = u * (.01 + r() * .05);
          glow(c, x, y, rad, warm ? 'rgba(255,186,110,A)' : 'rgba(140,180,255,A)', .12 + r() * .3); }
        ridge(c, w, h, .82, .03, 3, 'rgba(8,12,22,.9)', 2.5);
        c.fillStyle = 'rgba(10,14,24,.35)'; c.fillRect(0, 0, w, h);
      },
      init(w, h) { const r = Math.random; return { s: Array.from({ length: 170 }, () => [r() * w, r() * h, 8 + r() * 22, 6 + r() * 10]), d: Array.from({ length: 46 }, () => [r() * w, r() * h, 1.5 + r() * 4, .1 + r() * .6]) }; },
      frame(c, w, h, S, dt) {
        c.strokeStyle = 'rgba(190,210,255,.22)'; c.lineWidth = 1; c.beginPath();
        for (const p of S.s) { p[1] += p[3] * dt * 60; p[0] -= p[3] * dt * 9; if (p[1] > h) { p[1] = -20; p[0] = Math.random() * w * 1.1; } c.moveTo(p[0], p[1]); c.lineTo(p[0] + p[2] * .15, p[1] - p[2]); }
        c.stroke();
        for (const d of S.d) { d[1] += d[3] * dt * 24 * (Math.random() < .02 ? 6 : 1); if (d[1] > h + 10) { d[1] = -10; d[0] = Math.random() * w; }
          c.fillStyle = 'rgba(220,235,255,.10)'; c.fillRect(d[0] - d[2] * .25, d[1] - d[2] * 6, d[2] * .5, d[2] * 6);
          c.fillStyle = 'rgba(230,240,255,.32)'; c.beginPath(); c.arc(d[0], d[1], d[2], 0, 7); c.fill(); }
      }
    },
    noite: {
      n: 'Noite estrelada',
      bg(c, w, h) {
        c.fillStyle = grad(c, h, [[0, '#04060f'], [.55, '#141a3c'], [1, '#3b2c58']]); c.fillRect(0, 0, w, h);
        const r = rng(11);
        for (let i = 0; i < 380; i++) { c.fillStyle = `rgba(255,255,255,${.15 + r() * .6})`; const s = r() < .93 ? 1 : 2; c.fillRect(r() * w, r() * h * .75, s, s); }
        const mx = w * .78, my = h * .2, mr = Math.min(w, h) * .045;
        glow(c, mx, my, mr * 5, 'rgba(255,240,210,A)', .18); c.fillStyle = '#f4ecd8'; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
        c.fillStyle = 'rgba(200,190,170,.35)'; c.beginPath(); c.arc(mx - mr * .3, my - mr * .1, mr * .18, 0, 7); c.arc(mx + mr * .25, my + mr * .3, mr * .12, 0, 7); c.fill();
        ridge(c, w, h, .72, .1, 2, '#1d1838', 1.2); ridge(c, w, h, .8, .07, 5, '#120f26', 1.8); ridge(c, w, h, .9, .04, 9, '#08070f', 2.6);
      },
      init(w, h) { const r = Math.random; return { t: Array.from({ length: 60 }, () => [r() * w, r() * h * .6, r() * 7, 1 + r() * 1.5]), m: null, next: 3 + r() * 6 }; },
      frame(c, w, h, S, dt, t) {
        for (const s of S.t) { const a = .35 + .35 * Math.sin(t * 1.4 + s[2]); c.fillStyle = `rgba(255,250,235,${a})`; c.beginPath(); c.arc(s[0], s[1], s[3], 0, 7); c.fill(); }
        S.next -= dt;
        if (!S.m && S.next < 0) { S.m = [w * (.1 + Math.random() * .6), h * Math.random() * .25, 0]; S.next = 6 + Math.random() * 10; }
        if (S.m) { const m = S.m; m[2] += dt; const x = m[0] + m[2] * w * .5, y = m[1] + m[2] * h * .25, a = Math.max(0, 1 - m[2] / .9);
          const g = c.createLinearGradient(x, y, x - w * .08, y - h * .04); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
          c.strokeStyle = g; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - w * .08, y - h * .04); c.stroke(); if (m[2] > .9) S.m = null; }
      }
    },
    tarde: {
      n: 'Entardecer',
      bg(c, w, h) {
        c.fillStyle = grad(c, h, [[0, '#2a1d4f'], [.35, '#7a3f78'], [.6, '#e07a63'], [.78, '#f6b27a'], [1, '#f7c98e']]); c.fillRect(0, 0, w, h);
        const sx = w * .32, sy = h * .66, sr = Math.min(w, h) * .09;
        glow(c, sx, sy, sr * 4.5, 'rgba(255,210,150,A)', .55); c.fillStyle = '#ffe3b0'; c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill();
        ridge(c, w, h, .7, .08, 21, '#b0577a', 1.1); ridge(c, w, h, .78, .07, 23, '#7c3b6c', 1.6); ridge(c, w, h, .87, .06, 27, '#4b2550', 2.2); ridge(c, w, h, .95, .03, 29, '#2a1533', 3);
      },
      init(w, h) { const r = Math.random; return { p: Array.from({ length: 50 }, () => [r() * w, r() * h, .5 + r() * 1.8, r() * 7]), b: null, next: 4 }; },
      frame(c, w, h, S, dt, t) {
        for (const p of S.p) { p[0] += dt * 8 * p[2]; p[1] -= dt * 3 * p[2] + Math.sin(t + p[3]) * .1; if (p[0] > w) p[0] = 0; if (p[1] < 0) p[1] = h;
          c.fillStyle = `rgba(255,230,190,${.25 + .2 * Math.sin(t * 2 + p[3])})`; c.beginPath(); c.arc(p[0], p[1], p[2], 0, 7); c.fill(); }
        S.next -= dt;
        if (!S.b && S.next < 0) S.b = { x: -40, y: h * (.2 + Math.random() * .25), n: 3 + (Math.random() * 4 | 0) };
        if (S.b) { const b = S.b; b.x += dt * w * .05; c.strokeStyle = 'rgba(40,20,45,.75)'; c.lineWidth = 1.4;
          for (let i = 0; i < b.n; i++) { const x = b.x - i * 18, y = b.y + (i % 2) * 9 + i * 3, f = Math.sin(t * 9 + i) * 3; c.beginPath(); c.moveTo(x - 6, y - f); c.lineTo(x, y); c.lineTo(x + 6, y - f); c.stroke(); }
          if (b.x > w + 120) { S.b = null; S.next = 8 + Math.random() * 10; } }
      }
    },
    vagalumes: {
      n: 'Vaga-lumes',
      bg(c, w, h) {
        c.fillStyle = grad(c, h, [[0, '#050d12'], [.6, '#0c2220'], [1, '#132e1f']]); c.fillRect(0, 0, w, h);
        const r = rng(31);
        for (let l = 0; l < 3; l++) { const col = ['#0d221c', '#091a15', '#05110d'][l];
          for (let i = 0; i < 9; i++) { const x = r() * w, tw = 6 + r() * 14 + l * 6, th = h * (.5 + r() * .4);
            c.fillStyle = col; c.fillRect(x - tw / 2, h - th, tw, th);
            for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + (r() - .5) * 120, h - th + (r() - .3) * 80, 50 + r() * 70 + l * 10, 30 + r() * 40, 0, 0, 7); c.fill(); } } }
        ridge(c, w, h, .9, .03, 33, '#030a07', 3);
      },
      init(w, h) { const r = Math.random; return { f: Array.from({ length: 55 }, () => ({ x: r() * w, y: h * (.35 + r() * .6), a: r() * 7, s: .4 + r(), p: r() * 7 })) }; },
      frame(c, w, h, S, dt, t) {
        for (const f of S.f) { f.a += (Math.random() - .5) * dt * 2; f.x += Math.cos(f.a) * dt * 14 * f.s; f.y += Math.sin(f.a) * dt * 9 * f.s;
          if (f.x < 0) f.x = w; if (f.x > w) f.x = 0; if (f.y < h * .25) f.a = Math.PI / 2; if (f.y > h) f.a = -Math.PI / 2;
          const k = Math.max(0, Math.sin(t * 1.3 * f.s + f.p)); if (k < .05) continue;
          glow(c, f.x, f.y, 14, 'rgba(214,255,120,A)', .35 * k); c.fillStyle = `rgba(240,255,190,${.9 * k})`; c.beginPath(); c.arc(f.x, f.y, 1.6, 0, 7); c.fill(); }
      }
    }
  };

  function Stage(cv, key, small) {
    const c = cv.getContext('2d'), off = document.createElement('canvas'), o = off.getContext('2d');
    let w = 0, h = 0, S = null, raf = 0, last = 0, t0 = performance.now(), sc = SCENES[key];
    const size = () => { const d = small ? 1 : Math.min(1.5, devicePixelRatio || 1); w = cv.clientWidth * d | 0; h = cv.clientHeight * d | 0; if (!w || !h) return false;
      cv.width = off.width = w; cv.height = off.height = h; sc.bg(o, w, h); S = sc.init(w, h); return true; };
    const draw = now => { const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; c.drawImage(off, 0, 0); sc.frame(c, w, h, S, dt, (now - t0) / 1000); };
    const loop = now => { raf = requestAnimationFrame(loop); if (now - last < 32) return; draw(now); };
    return {
      set(k) { sc = SCENES[k]; key = k; if (size()) draw(performance.now()); },
      start() { if (!size()) return; draw(performance.now()); if (!calm && !small) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); } },
      stop() { cancelAnimationFrame(raf); raf = 0; },
      resize() { if (size()) draw(performance.now()); }
    };
  }

  // ---------- sons sintetizados (Web Audio) ----------
  let AC = null, MASTER = null;
  const ac = () => { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); MASTER = AC.createGain(); MASTER.connect(AC.destination); } if (AC.state === 'suspended') AC.resume(); return AC; };
  const BUF = {};
  function noise(kind) {
    if (BUF[kind]) return BUF[kind];
    const a = ac(), n = a.sampleRate * 6, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) { const x = Math.random() * 2 - 1;
      if (kind === 'white') d[i] = x * .5;
      else if (kind === 'pink') { b0 = .99886 * b0 + x * .0555179; b1 = .99332 * b1 + x * .0750759; b2 = .969 * b2 + x * .153852; b3 = .8665 * b3 + x * .3104856; b4 = .55 * b4 + x * .5329522; b5 = -.7616 * b5 - x * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * .5362) * .11; b6 = x * .115926; }
      else { last = (last + .02 * x) / 1.02; d[i] = last * 3.5; } }
    const f = Math.min(4000, n / 2); for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; } // emenda o loop sem estalo
    return BUF[kind] = b;
  }
  const loopSrc = (kind, rate = 1) => { const s = ac().createBufferSource(); s.buffer = noise(kind); s.loop = true; s.playbackRate.value = rate; return s; };
  const filt = (type, f, q = .7) => { const x = AC.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const lfo = (hz, depth, param) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); return o; };
  let TICK = null;
  function ticks(out, rate, f, len, gain) { // gotas e estalos: rajadas curtas de ruído em momentos aleatórios
    const a = ac(), n = a.sampleRate * len | 0, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
    const bp = filt('bandpass', f, 1.2); bp.connect(out);
    let alive = true;
    const go = () => { if (!alive) return; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = b; s.playbackRate.value = .6 + Math.random() * 1.2; g.gain.value = gain * (.2 + Math.random() * .8);
      s.connect(g); g.connect(bp); s.start(); setTimeout(go, -Math.log(1 - Math.random()) * 1000 / rate); };
    go(); return { stop() { alive = false; } };
  }
  const SOUNDS = {
    chuva: { n: 'Chuva', i: '<path d="M6 13l-1.5 3M10 13l-1.5 3M14 13l-1.5 3"/><path d="M5.5 11.5A3.5 3.5 0 0 1 6 4.6a4.5 4.5 0 0 1 8.6 1.3 2.8 2.8 0 0 1 .4 5.6z"/>',
      mk(out) { const s = loopSrc('pink'), hp = filt('highpass', 450), lp = filt('lowpass', 7000); s.connect(hp); hp.connect(lp); lp.connect(out); s.start(); const t = ticks(out, 22, 3200, .025, .35); return () => { s.stop(); t.stop(); }; } },
    ondas: { n: 'Mar', i: '<path d="M2 8c2-2 4-2 6 0s4 2 6 0 3-1.5 4 0M2 13c2-2 4-2 6 0s4 2 6 0 3-1.5 4 0"/>',
      mk(out) { const s = loopSrc('brown', .9), lp = filt('lowpass', 1100), g = AC.createGain(); g.gain.value = .55; s.connect(lp); lp.connect(g); g.connect(out); s.start(); const o = lfo(.085, .45, g.gain), o2 = lfo(.06, 500, lp.frequency); return () => { s.stop(); o.stop(); o2.stop(); }; } },
    vento: { n: 'Vento', i: '<path d="M2 7h10a2.5 2.5 0 1 0-2.5-2.5M2 11h14a2.5 2.5 0 1 1-2.5 2.5M2 15h7"/>',
      mk(out) { const s = loopSrc('pink'), bp = filt('bandpass', 520, .9), g = AC.createGain(); g.gain.value = 1.4; s.connect(bp); bp.connect(g); g.connect(out); s.start(); const o = lfo(.05, 320, bp.frequency), o2 = lfo(.09, .5, g.gain); return () => { s.stop(); o.stop(); o2.stop(); }; } },
    lareira: { n: 'Lareira', i: '<path d="M10 17c-3 0-5-2-5-4.6 0-2.5 2-4 2.5-6.4C9.5 7.5 10 9 10 10c1-1 1.4-3 1-5 3 1.6 4 4.6 4 7.4 0 2.6-2 4.6-5 4.6z"/>',
      mk(out) { const s = loopSrc('brown'), lp = filt('lowpass', 380), g = AC.createGain(); g.gain.value = .7; s.connect(lp); lp.connect(g); g.connect(out); s.start(); const t = ticks(out, 7, 2400, .02, .9), t2 = ticks(out, 2, 900, .06, .6); return () => { s.stop(); t.stop(); t2.stop(); }; } },
    marrom: { n: 'Ruído marrom', i: '<path d="M3 10h2l1.5-4 3 8 3-10 2.5 8 1.5-2H19"/>',
      mk(out) { const s = loopSrc('brown'), lp = filt('lowpass', 900); s.connect(lp); lp.connect(out); s.start(); return () => s.stop(); } }
  };
  const LIVE = {};
  function setSound(k, v) {
    v = +v; P.snd[k] = v; save();
    if (v > 0 && !LIVE[k]) { ac(); const g = AC.createGain(); g.gain.value = 0; g.connect(MASTER); LIVE[k] = { g, stop: SOUNDS[k].mk(g) }; }
    if (LIVE[k]) { LIVE[k].g.gain.setTargetAtTime(Math.pow(v / 100, 1.6) * .9, AC.currentTime, .15);
      if (v === 0) { const L = LIVE[k]; delete LIVE[k]; setTimeout(() => { try { L.stop(); L.g.disconnect(); } catch (e) {} }, 600); } }
    paintState();
  }
  const anySound = () => Object.keys(LIVE).length > 0;
  function chime() {
    if (!P.bell) return; const a = ac(), t = a.currentTime;
    [[660, 0], [880, .18], [1320, .36]].forEach(([f, d]) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.18, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + 1.8); o.connect(g); g.connect(a.destination); o.start(t + d); o.stop(t + d + 2); });
  }

  // ---------- rádio (transmissões ao vivo do YouTube) ----------
  const ST = [
    { n: 'Para estudar', a: 'Lofi Girl', id: 'rFZHOHl-L8A' },
    { n: 'Dias de chuva', a: 'Lofi Girl', id: 'CwPCy1GLS38' },
    { n: 'Jazz e lofi', a: 'Chillhop Music', id: '5yx6BWlEVcY' },
    { n: 'Lofi hip hop', a: 'Chillhop Music', id: '7NOSDKb0HlU' },
    { n: 'Synthwave', a: 'Lofi Girl', id: '4xDzrJKXOOY' },
    { n: 'Espaço, sem batida', a: 'Lofi Girl', id: 'GSfT7H87zq4' },
    { n: 'Ambiente escuro', a: 'Lofi Girl', id: 'S_MOd40zlYU' }
  ];
  let YTP = null, ytWant = false, ytOn = false, ytFails = 0;
  function ytApi(cb) {
    if (window.YT && YT.Player) return cb();
    const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { prev && prev(); cb(); };
    if (!document.getElementById('ytapi')) { const s = document.createElement('script'); s.id = 'ytapi'; s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { radioMsg('A rádio não carregou. Confira a internet.'); }; document.head.appendChild(s); }
  }
  function radioMsg(m) { const e = $('#fcrmsg'); if (e) { e.textContent = m; e.hidden = !m; } }
  function radioPlay(i) {
    P.st = (i + ST.length) % ST.length; save(); ytWant = true; ytOn = true; radioMsg('');
    root.classList.add('radio'); paintRadio();
    ytApi(() => {
      if (YTP && YTP.loadVideoById) { YTP.loadVideoById(ST[P.st].id); YTP.setVolume(P.vol); return; }
      YTP = new YT.Player('fcyt', { videoId: ST[P.st].id, playerVars: { autoplay: 1, playsinline: 1, controls: 0, rel: 0, modestbranding: 1, disablekb: 1, iv_load_policy: 3 },
        events: {
          onReady: e => { e.target.setVolume(P.vol); if (ytWant) e.target.playVideo(); },
          onStateChange: e => { if (e.data === 1) { ytFails = 0; radioMsg(''); } paintState(); },
          onError: () => { if (++ytFails > ST.length) { radioMsg('Nenhuma rádio respondeu agora.'); return; } toast('Essa rádio saiu do ar. Indo para a próxima.'); radioPlay(P.st + 1); }
        } });
    });
  }
  function radioStop() { ytWant = false; ytOn = false; try { YTP && YTP.pauseVideo && YTP.pauseVideo(); } catch (e) {} root.classList.remove('radio'); paintRadio(); paintState(); }
  const radioPlaying = () => ytOn;

  // ---------- timer e contagem do dia ----------
  // Pomodoro conta para trás; Livre é um cronômetro como no YPT: estudar e pausar, e o dia vai somando.
  const PRE = [{ n: 'Pomodoro', f: 25, p: 5, l: 15 }, { n: 'Longo', f: 50, p: 10, l: 20 }, { n: 'Profundo', f: 90, p: 20, l: 30 }, { n: 'Livre', free: 1 }];
  if (!PRE[P.preset]) P.preset = 0;
  const free = () => !!PRE[P.preset].free;
  const T = { mode: 'f', end: 0, left: 0, run: false, cyc: 1, iv: 0, last: 0, seg: 0 };
  const LAB = { f: 'Foco', p: 'Pausa', l: 'Pausa longa' };
  const len = m => free() ? 0 : PRE[P.preset][m] * 60;
  T.left = len('f');
  const fmt = s => { s = Math.max(0, Math.ceil(s)); const m = s / 60 | 0; return `${m}:${String(s % 60).padStart(2, '0')}`; };
  const remain = () => T.run ? (T.end - Date.now()) / 1000 : T.left;
  const started = () => T.run || (free() ? T.seg > 0 : T.left < len(T.mode));
  function acc() { // soma ao dia o tempo corrido desde a última chamada
    const now = Date.now();
    const q = pend();
    if (T.run && T.last) { const dt = Math.min(900, (now - T.last) / 1000);
      if (T.mode === 'f') { q.e += dt; q.ws += dt; } else q.p += dt; T.seg += dt; }
    T.last = T.run ? now : 0; D = day();
    if (now - (acc.saved || 0) > 5000) { psave(); acc.saved = now; }
    if (now - (acc.pushed || 0) > 180000 && T.run) { acc.pushed = now; push(); }
  }
  function setMode(m, keep) { acc(); T.mode = m; T.run = false; T.seg = 0; T.left = len(m); clearInterval(T.iv); if (!keep) paintTimer(); pushSoon(); }
  function startT() { ac(); acc(); if (!free()) T.end = Date.now() + T.left * 1000; T.run = true; T.last = Date.now(); clearInterval(T.iv); T.iv = setInterval(tick, 250); paintTimer(); pushSoon(); }
  function pauseT() { acc(); T.left = free() ? 0 : remain(); T.run = false; T.last = 0; clearInterval(T.iv); psave(); paintTimer(); pushSoon(); }
  function toggleT() {
    if (!free()) return T.run ? pauseT() : startT();
    if (T.run && T.mode === 'f') { setMode('p', true); startT(); }      // Livre: parar de estudar abre a contagem da pausa
    else if (T.mode !== 'f') { setMode('f', true); startT(); }
    else startT();
  }
  function tick() { acc(); if (!free() && remain() <= 0) finish(); else paintClock(); }
  function finish(skip) {
    acc(); clearInterval(T.iv); T.run = false;
    if (free()) { setMode('f'); psave(); return; }
    if (T.mode === 'f') { if (!skip) { pend().n++; psave(); chime(); toast(`Ciclo de ${PRE[P.preset].f} min concluído. Hora da pausa.`, 5000); } const longa = T.cyc % 4 === 0; setMode(longa ? 'l' : 'p', true); }
    else { if (!skip) { chime(); toast('Pausa acabou. Vamos ao próximo ciclo.', 5000); } T.cyc++; setMode('f', true); }
    paintTimer(); if (P.auto && !skip) startT();
  }
  function resetT() { acc(); T.cyc = 1; setMode('f'); psave(); }
  addEventListener('pagehide', () => { acc(); psave(); push(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { acc(); psave(); push(); } else { fetchBase(); } });

  // ---------- ranking de tempo de estudo (no registro do ranking que cada aluno já tem) ----------
  const ready = () => typeof SYNC !== 'undefined' && SYNC.user && SYNC.db && SYNC.fb && typeof rankRef === 'function';
  // Formato do campo f (as regras do Firestore conferem tudo isto):
  // d dia, e segundos de estudo no dia, p pausas, n ciclos, wk semana, ws segundos na semana, la último sinal de "estudando agora"
  // (ms, 0 se parado), ts hora do servidor; dd e wd repetem e e ws numa chave com a data, para o ranking vir já ordenado.
  const dk = d => 'd' + d.replace(/-/g, ''), wkk = w => 'w' + w;
  function mkF(v, live) {
    const fs = SYNC.fb.fs, e = Math.max(0, Math.round(v.e)), ws = Math.max(0, Math.round(v.ws));
    const o = { d: v.d, e, p: Math.max(0, Math.round(v.p)), n: Math.max(0, Math.round(v.n)), wk: v.wk, ws, la: live ? Date.now() : 0, ts: fs.serverTimestamp(), dd: { [dk(v.d)]: e }, wd: { [wkk(v.wk)]: ws } };
    // histórico: tt total de sempre, bd/bw/bn melhores dia, semana e ciclos num dia, fs/fb dias seguidos com 1 h+ (atual e melhor), fl último dia contado
    if (v.tt != null) Object.assign(o, { tt: Math.max(Math.round(v.tt), ws), bd: Math.max(Math.round(v.bd || 0), e), bw: Math.max(Math.round(v.bw || 0), ws), bn: Math.max(Math.round(v.bn || 0), o.n), fs: v.fs || 0, fb: Math.max(v.fb || 0, v.fs || 0), fl: v.fl || '' });
    return o;
  }
  const focoF = () => { D = day(); return { d: D.d, e: Math.round(D.est), p: Math.round(D.pau), n: D.n, wk: D.wk, ws: Math.round(D.ws), on: !!(T.run && T.mode === 'f') }; };
  const clean = f => { const o = { d: typeof f.d === 'string' ? f.d : today(), e: Math.round(+f.e || 0), p: Math.round(+f.p || 0), n: Math.round(+f.n || 0), wk: typeof f.wk === 'string' ? f.wk : wk(), ws: Math.round(+f.ws || 0) };
    if (f.tt != null) Object.assign(o, { tt: +f.tt || 0, bd: +f.bd || 0, bw: +f.bw || 0, bn: +f.bn || 0, fs: +f.fs || 0, fb: +f.fb || 0, fl: typeof f.fl === 'string' ? f.fl : '' });
    return o; };
  const yday = () => { const y = new Date(); y.setDate(y.getDate() - 1); return y.toLocaleDateString('sv-SE'); };
  // o ranking geral grava o registro inteiro; ele leva o total que já está no servidor, nunca o deste aparelho
  if (typeof rankDoc === 'function') { const orig = rankDoc; rankDoc = st => { const o = orig(st), b = BASE && BASE.u === uidK() ? BASE : null;
    const lv = !!(T.run && T.mode === 'f');
    if (b && b.d === today()) o.f = mkF(b, lv);
    else if (b && (b.wk === wk() || b.tt != null)) o.f = mkF(Object.assign({}, b, { d: today(), e: 0, p: 0, n: 0 }, b.wk === wk() ? {} : { wk: wk(), ws: 0 }), lv);
    return o; }; }
  if (typeof rankPush === 'function') { const origP = rankPush; rankPush = async function () {
    if (ready() && !(await fetchBase())) return;
    const v0 = fetchBase.v || 0, r = await origP.apply(this, arguments);
    // um envio do Foco terminou enquanto o ranking geral gravava o registro inteiro: a gravação geral pode ter
    // regravado o tempo antigo. Confere o servidor e devolve ao pendente o que se perdeu.
    if ((fetchBase.v || 0) !== v0 && BASE) try {
      const lost = Object.assign({}, BASE), sn = await SYNC.fb.fs.getDoc(rankRef()), sf = clean((sn.exists() && sn.data().f) || {}), q = pend();
      let add = false;
      if (sf.d === lost.d && lost.e > sf.e) { q.e += lost.e - sf.e; q.p += Math.max(0, lost.p - sf.p); q.n += Math.max(0, lost.n - sf.n); add = true; }
      if (sf.wk === lost.wk && lost.ws > sf.ws) { q.ws += lost.ws - sf.ws; add = true; }
      if (add) { BASE = Object.assign(sf, { u: uidK() }); fetchBase.v = (fetchBase.v || 0) + 1; psave(); pushSoon(); }
    } catch (e) { console.warn('[foco] conferência', e); }
    return r;
  }; } // sem ler o total do servidor, não grava, para não apagar o tempo de foco
  async function fetchBase() {
    if (!ready()) return;
    const v0 = fetchBase.v = (fetchBase.v || 0);
    try { const sn = await SYNC.fb.fs.getDoc(rankRef()); if (fetchBase.v !== v0) return true; /* um envio terminou no meio: o BASE dele é mais novo */ const h0 = BASE ? FOCO_STATS().tt / 3600 | 0 : -1; BASE = Object.assign(clean((sn.exists() && sn.data().f) || {}), { u: uidK() }); D = day(); focoChanged(h0); if (root && !root.hidden) { paintDay(); paintClock(); } return true; }
    catch (e) { console.warn('[foco] leitura', e); return false; }
  }
  // números do foco para pontos e conquistas (jogo.js): servidor + o que ainda não subiu
  window.FOCO_STATS = function () {
    const b = BASE && BASE.u === uidK() ? BASE : {}, q = pend(), t = today(), w = wk();
    const e = (b.d === t ? b.e : 0) + q.e, ws = (b.wk === w ? b.ws : 0) + q.ws, n = (b.d === t ? b.n : 0) + q.n;
    const tt = (b.tt != null ? b.tt : (b.wk === w ? b.ws : 0)) + q.ws;
    const fl = b.fl || '', fs0 = b.fs || 0, fs = e >= 3600 ? (fl === t ? fs0 : fl === yday() ? fs0 + 1 : 1) : (fl === t || fl === yday() ? fs0 : 0);
    return { tt, ws, e, bd: Math.max(b.bd || 0, e), bw: Math.max(b.bw || 0, ws), bn: Math.max(b.bn || 0, n), fs, fb: Math.max(b.fb || 0, fs) };
  };
  let fcT = 0;
  function focoChanged(h0) { // passou de uma hora cheia ou mudou recorde: recalcula pontos e conquistas e atualiza o ranking geral
    clearTimeout(fcT); fcT = setTimeout(() => {
      try { if (typeof GLAST !== 'undefined') GLAST = null; } catch (e) {}
      if (typeof gameCheck === 'function') gameCheck();
      if ((FOCO_STATS().tt / 3600 | 0) !== h0 && typeof rankSchedule === 'function') rankSchedule(3000);
    }, 800);
  }
  (function boot(k) { if (ready()) fetchBase(); else if (k < 120) setTimeout(() => boot(k + 1), 1000); })(0);
  let pT = 0, pushing = false; const pushSoon = () => { clearTimeout(pT); pT = setTimeout(push, 2500); };
  async function push() { // soma o pendente ao total do servidor, numa transação
    if (!ready() || pushing) return;
    if (navigator.onLine === false) { paintSync(true); return; }
    pushing = true;
    const { fs } = SYNC.fb, ref = rankRef(), q = pend(), snd = { d: q.d, wk: q.wk, e: q.e, p: q.p, n: q.n, ws: q.ws }, live = !!(T.run && T.mode === 'f');
    try {
      // as regras só deixam o total crescer o dobro do tempo real desde a última gravação (+5 min);
      // o que passar disso fica pendente e sobe nas próximas vezes
      const res = await fs.runTransaction(SYNC.db, async tx => {
        const sn = await tx.get(ref); if (!sn.exists()) throw { code: 'sem-registro' };
        const raw = sn.data().f || {}, f = clean(raw), t = today(), w = wk(), sd = f.d === t, sw = f.wk === w;
        const tsMs = raw.ts && raw.ts.toMillis ? raw.ts.toMillis() : 0, el = tsMs ? Math.max(0, (Date.now() - tsMs) / 1000) : 57600;
        const allow = Math.max(0, 2 * el + 300 - 90);
        const se = snd.d === t ? snd.e : 0, sws = snd.wk === w ? snd.ws : 0, k = Math.min(1, allow / Math.max(1, se, sws));
        const ge = Math.floor(se * k), gws = Math.max(ge, Math.floor(sws * k));
        const o = { d: t, wk: w, e: (sd ? f.e : 0) + ge, p: (sd ? f.p : 0) + (snd.d === t ? snd.p : 0), ws: Math.max((sw ? f.ws : 0) + gws, (sd ? f.e : 0) + ge) };
        // ciclos: só entram os que cabem no tempo já enviado (um ciclo tem pelo menos 25 min)
        const nb = sd ? f.n : 0, sN = snd.d === t ? Math.min(snd.n, Math.max(0, Math.floor((o.e + 300) / 1500) - nb)) : 0; o.n = nb + sN;
        const ttOld = f.tt != null ? f.tt : (sw ? f.ws : 0);
        let fsN = f.fs || 0, fl = f.fl || '';
        if (o.e >= 3600 && fl !== t) { fsN = fl === yday() ? fsN + 1 : 1; fl = t; }
        Object.assign(o, { tt: Math.max(o.ws, ttOld + (snd.wk === w ? gws : ge)), bd: Math.max(f.bd || 0, o.e), bw: Math.max(f.bw || 0, o.ws), bn: Math.max(f.bn || 0, o.n), fs: fsN, fl, fb: Math.max(f.fb || 0, fsN) });
        tx.update(ref, { f: mkF(o, live) });
        return { nf: clean(o), sent: { e: snd.d === t ? ge : snd.e, ws: snd.wk === w ? gws : snd.ws, p: snd.p, n: snd.d === t ? sN : snd.n } };
      });
      const h0 = FOCO_STATS().tt / 3600 | 0; BASE = Object.assign(res.nf, { u: uidK() }); fetchBase.v = (fetchBase.v || 0) + 1; focoChanged(h0);
      ['e', 'p', 'n', 'ws'].forEach(k => { q[k] = Math.max(0, q[k] - res.sent[k]); }); psave(); D = day(); FR.cache = {};
      if (q.e >= 1 || q.ws >= 1) { clearTimeout(push.more); push.more = setTimeout(push, 90000); }
      push.ok = Date.now(); paintSync();
    } catch (e) {
      if (e && e.code === 'sem-registro' && typeof rankPush === 'function' && !push.retry) { pushing = false; push.retry = 1; try { await rankPush(); } finally { setTimeout(() => push.retry = 0, 30000); } return push(); }
      console.warn('[foco] envio', e); paintSync(true);
    } finally { pushing = false; }
  }
  addEventListener('online', () => push());
  addEventListener('offline', () => paintSync(true));
  function paintSync(err) {
    const el = root && $('#fcsync'); if (!el) return;
    el.textContent = err ? 'Sem conexão: o tempo fica guardado e sobe quando a internet voltar' : push.ok ? 'Salvo na sua conta' : '';
    el.classList.toggle('err', !!err);
  }
  // Leituras: o ranking traz só os primeiros (10, 30 ou 50) já ordenados pelo servidor; posição, total e
  // "estudando agora" vêm de contagens, que custam 1 leitura a cada mil registros.
  const FR = { cache: {}, kind: 'hoje', lim: 10 }, LIVE_MS = 7 * 60000;
  const rpath = kind => kind === 'hoje' ? `f.dd.${dk(today())}` : `f.wd.${wkk(wk())}`;
  const count = async q => (await SYNC.fb.fs.getCountFromServer(q)).data().count;
  async function liveN() {
    const { fs } = SYNC.fb; return count(fs.query(fs.collection(SYNC.db, 'ranking'), fs.where('f.la', '>', Date.now() - LIVE_MS)));
  }
  async function rload(kind) {
    const key = kind + FR.lim, hit = FR.cache[key]; if (hit && Date.now() - hit.t < 120000) return hit;
    const { fs } = SYNC.fb, col = fs.collection(SYNC.db, 'ranking'), path = rpath(kind), me = SYNC.user.uid, mine = focoF(), ms = kind === 'hoje' ? mine.e : mine.ws;
    const [snap, total, above, live] = await Promise.all([
      fs.getDocs(fs.query(col, fs.orderBy(path, 'desc'), fs.limit(FR.lim))),
      count(fs.query(col, fs.where(path, '>=', 60))),
      count(fs.query(col, fs.where(path, '>', ms))),
      liveN()
    ]);
    const rows = snap.docs.map(x => { const r = x.data(), f = r.f || {}, mineRow = x.id === me;
      return { uid: x.id, nick: r.nick || 'Estudante', s: mineRow ? ms : (kind === 'hoje' ? f.e : f.ws) || 0, on: mineRow ? mine.on : (f.la || 0) > Date.now() - LIVE_MS }; })
      .filter(r => r.s >= 60 || r.uid === me);
    let mePos = rows.findIndex(r => r.uid === me) + 1;
    if (!mePos && ms >= 60) mePos = above + 1;
    if (mePos && !rows.some(r => r.uid === me) && mePos <= FR.lim) { rows.splice(mePos - 1, 0, { uid: me, nick: typeof rankNick === 'function' ? rankNick() : 'Você', s: ms, on: mine.on }); rows.length = Math.min(rows.length, FR.lim); }
    rows.sort((a, b) => b.s - a.s);
    return FR.cache[key] = { rows, total: Math.max(total, mePos ? rows.length : 0, mePos), me: mePos ? { pos: mePos, s: ms, on: mine.on } : null, live, t: Date.now() };
  }
  async function paintLive() {
    const el = root && $('#fclive'); if (!el) return;
    if (!ready()) { el.hidden = true; return; }
    try { const n = await liveN(); el.hidden = !n; el.innerHTML = `<i></i>${n} estudando agora`; } catch (e) { el.hidden = true; }
  }

  // ---------- interface ----------
  const $ = s => root.querySelector(s);
  const ico = p => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const I = {
    play: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M6.5 4.3v11.4c0 .6.7 1 1.2.6l8.6-5.7a.7.7 0 0 0 0-1.2L7.7 3.7c-.5-.4-1.2 0-1.2.6z"/></svg>',
    pause: '<svg viewBox="0 0 20 20" fill="currentColor"><rect x="5" y="4" width="3.6" height="12" rx="1"/><rect x="11.4" y="4" width="3.6" height="12" rx="1"/></svg>',
    reset: ico('<path d="M4 10a6 6 0 1 0 1.8-4.3M4 3.5v3h3"/>'), skip: ico('<path d="M5 5l7 5-7 5zM15 5v10"/>'),
    scene: ico('<rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M2.5 13l4-4 3.5 3.5 2.5-2.5 5 4"/><circle cx="13.5" cy="7.5" r="1.2"/>'),
    snd: ico('<path d="M3 8v4h3l4 3.5v-11L6 8zM13.5 7a4 4 0 0 1 0 6M15.5 5a7 7 0 0 1 0 10"/>'),
    radio: ico('<rect x="2.5" y="6.5" width="15" height="10" rx="2"/><path d="M5 6.5L14 3"/><circle cx="7" cy="11.5" r="2.2"/><path d="M12 10h3M12 13h3"/>'),
    timer: ico('<circle cx="10" cy="11" r="6"/><path d="M10 8v3l2 1.5M8 3h4"/>'),
    full: ico('<path d="M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5"/>'),
    close: ico('<path d="M5 5l10 10M15 5L5 15"/>'),
    prev: ico('<path d="M14 5l-7 5 7 5zM5 5v10"/>'), next: ico('<path d="M6 5l7 5-7 5zM15 5v10"/>'),
    q: ico('<path d="M4 5h12M4 10h12M4 15h8"/>'),
    rank: ico('<path d="M4 17V11h3.5v6M8.2 17V7h3.6v10M12.5 17v-8H16v8M3 17h14"/>')
  };
  let root, stage, mini, panel = '', thumbs = {};
  function build() {
    root = document.createElement('section'); root.id = 'foco'; root.className = 'foco'; root.hidden = true;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Modo foco');
    root.innerHTML = `<canvas class="fc-cv" aria-hidden="true"></canvas><div class="fc-shade"></div>
      <header class="fc-top"><div class="fc-brand"><img src="img/lister-128.png" width="26" height="26" alt="">Foco</div><span class="fc-hello" id="fchello"></span><button class="fc-live" id="fclive" hidden></button>
        <div class="fc-topr"><button class="fc-share" id="fcshare" title="Gerar story do dia">${ico('<rect x="5" y="2.5" width="10" height="15" rx="2.5"/><path d="M10 6v6M7.5 8.5L10 6l2.5 2.5"/>')}<span>Story do dia</span></button><button class="fc-ib" id="fcfull" title="Tela cheia (F)" aria-label="Tela cheia">${I.full}</button><button class="fc-ib" id="fcclose" title="Sair do foco (Esc)" aria-label="Sair do foco">${I.close}</button></div></header>
      <div class="fc-mid">
        <div class="fc-modes" role="tablist">${['f', 'p', 'l'].map(m => `<button data-m="${m}" role="tab">${LAB[m]}</button>`).join('')}</div>
        <div class="fc-time" id="fctime" aria-live="off">25:00</div>
        <div class="fc-ctl"><button class="fc-ib" id="fcreset" title="Recomeçar" aria-label="Recomeçar">${I.reset}</button><button class="fc-go" id="fcgo" aria-label="Começar">${I.play}</button><button class="fc-ib" id="fcskip" title="Pular para a próxima etapa" aria-label="Pular">${I.skip}</button></div>
        <p class="fc-sub" id="fcsub"></p>
        <div class="fc-day" id="fcday"></div><p class="fc-sync" id="fcsync"></p>
      </div>
      <div class="fc-radio" id="fcradio"><div class="fc-yt"><div id="fcyt"></div></div><div class="fc-rinfo"><b id="fcrn"></b><span id="fcra"></span><p id="fcrmsg" class="fc-rmsg" hidden></p></div>
        <div class="fc-rctl"><button class="fc-ib sm" data-r="-1" aria-label="Rádio anterior">${I.prev}</button><button class="fc-ib sm" data-r="1" aria-label="Próxima rádio">${I.next}</button></div></div>
      <div class="fc-pop" id="fcpop" hidden></div>
      <nav class="fc-dock" aria-label="Controles do foco">
        <button data-p="scene">${I.scene}<span>Cenário</span></button><button data-p="snd">${I.snd}<span>Sons</span><i class="fc-dot"></i></button>
        <button data-p="radio">${I.radio}<span>Rádio</span><i class="fc-dot"></i></button><button data-p="timer">${I.timer}<span>Timer</span></button><button data-p="rank">${I.rank}<span>Ranking</span></button>
        <span class="fc-sep"></span><button class="fc-q" id="fcq">${I.q}<span>Praticar questões</span></button></nav>`;
    document.body.appendChild(root);
    mini = document.createElement('div'); mini.id = 'fcmini'; mini.className = 'fcmini'; mini.hidden = true;
    mini.innerHTML = `<button class="fcm-open" id="fcmopen" title="Abrir o foco"><span class="fcm-dot"></span><b id="fcmt"></b><span id="fcml"></span></button><button class="fcm-b" id="fcmpp" aria-label="Pausar ou continuar"></button><button class="fcm-b" id="fcmx" title="Desligar tudo" aria-label="Desligar o foco">${I.close}</button>`;
    document.body.appendChild(mini);
    stage = Stage($('.fc-cv'), P.scene);

    $('#fcgo').onclick = toggleT; $('#fclive').onclick = e => { e.stopPropagation(); openPanel('rank'); }; $('#fcreset').onclick = resetT; $('#fcskip').onclick = () => finish(true);
    root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));
    $('#fcclose').onclick = close; $('#fcshare').onclick = storyOpen; $('#fcfull').onclick = full;
    $('#fcq').onclick = () => { hide(); if (typeof startToday === 'function') startToday(); };
    root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => radioPlay(P.st + +b.dataset.r));
    root.querySelectorAll('.fc-dock [data-p]').forEach(b => b.onclick = e => { e.stopPropagation(); openPanel(panel === b.dataset.p ? '' : b.dataset.p); });
    root.addEventListener('click', e => { if (panel && e.target.isConnected && !e.target.closest('#fcpop') && !e.target.closest('.fc-dock')) openPanel(''); });
    mini.querySelector('#fcmopen').onclick = open;
    mini.querySelector('#fcmpp').onclick = () => { if (started()) { if (free()) { T.run ? pauseT() : startT(); } else toggleT(); } else if (radioPlaying()) radioStop(); paintState(); };
    mini.querySelector('#fcmx').onclick = stopAll;
    document.addEventListener('keydown', key);
    addEventListener('resize', () => { if (!root.hidden) stage.resize(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stage.stop(); else if (!root.hidden) stage.start(); });
  }
  function key(e) {
    if (root.hidden || e.target.closest('input,textarea,select')) return;
    const sto = $('#fcstory');
    if (sto && !sto.hidden) { if (e.key === 'Escape') { e.preventDefault(); sto.hidden = true; } return; }
    if (e.key === 'Escape') { e.preventDefault(); if (panel) openPanel(''); else close(); }
    else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); toggleT(); }
    else if (e.key === 'f' || e.key === 'F') full();
  }
  function full() { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else root.requestFullscreen && root.requestFullscreen().catch(() => {}); }

  function openPanel(p) {
    panel = p; const pop = $('#fcpop');
    root.querySelectorAll('.fc-dock [data-p]').forEach(b => { b.classList.toggle('on', b.dataset.p === p); b.setAttribute('aria-expanded', b.dataset.p === p); });
    if (!p) { pop.hidden = true; return; }
    pop.hidden = false; pop.dataset.p = p;
    if (p === 'scene') {
      pop.innerHTML = `<h3>Cenário</h3><div class="fc-scenes">${Object.entries(SCENES).map(([k, s]) => `<button data-sc="${k}" class="${P.scene === k ? 'on' : ''}"><canvas width="168" height="96"></canvas><span>${s.n}</span></button>`).join('')}</div>`;
      pop.querySelectorAll('[data-sc]').forEach(b => { const st = Stage(b.querySelector('canvas'), b.dataset.sc, true); requestAnimationFrame(() => st.start());
        b.onclick = () => { P.scene = b.dataset.sc; save(); stage.set(P.scene); stage.start(); pop.querySelectorAll('[data-sc]').forEach(x => x.classList.toggle('on', x === b)); }; });
    } else if (p === 'snd') {
      pop.innerHTML = `<h3>Sons</h3><p class="fc-hint">Misture à vontade. Tudo é gerado no seu aparelho, sem baixar nada.</p>${Object.entries(SOUNDS).map(([k, s]) => `<label class="fc-mix"><span class="fc-mi">${ico(s.i)}</span><span class="fc-mn">${s.n}</span><input type="range" min="0" max="100" step="1" value="${P.snd[k] || 0}" data-s="${k}" aria-label="Volume: ${s.n}"></label>`).join('')}<button class="fc-link" id="fcmute">Silenciar tudo</button>`;
      pop.querySelectorAll('[data-s]').forEach(r => r.oninput = () => setSound(r.dataset.s, r.value));
      pop.querySelector('#fcmute').onclick = () => { Object.keys(SOUNDS).forEach(k => setSound(k, 0)); pop.querySelectorAll('[data-s]').forEach(r => r.value = 0); };
    } else if (p === 'radio') {
      pop.innerHTML = `<h3>Rádio</h3><p class="fc-hint">Transmissões ao vivo de lofi no YouTube. Precisa de internet.</p><div class="fc-sts">${ST.map((s, i) => `<button data-st="${i}" class="${ytOn && P.st === i ? 'on' : ''}"><b>${H(s.n)}</b><span>${H(s.a)}</span></button>`).join('')}</div>
        <label class="fc-mix"><span class="fc-mi">${I.snd}</span><span class="fc-mn">Volume</span><input type="range" min="0" max="100" value="${P.vol}" id="fcvol" aria-label="Volume da rádio"></label>${ytOn ? '<button class="fc-link" id="fcroff">Desligar a rádio</button>' : ''}`;
      pop.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { radioPlay(+b.dataset.st); openPanel('radio'); });
      pop.querySelector('#fcvol').oninput = e => { P.vol = +e.target.value; save(); try { YTP && YTP.setVolume(P.vol); } catch (x) {} };
      const off = pop.querySelector('#fcroff'); if (off) off.onclick = () => { radioStop(); openPanel('radio'); };
    } else if (p === 'rank') {
      paintRank(pop);
    } else if (p === 'timer') {
      pop.innerHTML = `<h3>Timer</h3><div class="fc-pre">${PRE.map((x, i) => `<button data-pr="${i}" class="${P.preset === i ? 'on' : ''}"><b>${x.free ? 'Livre' : `${x.f} + ${x.p}`}</b><span>${x.free ? 'Cronômetro' : x.n}</span></button>`).join('')}</div>
        <p class="fc-hint">${free() ? 'Conta para cima, como no YPT. Toque para estudar; toque de novo e começa a contar a pausa.' : `Minutos de foco + pausa. A cada 4 ciclos, uma pausa longa de ${PRE[P.preset].l} min.`}</p>
        ${free() ? '' : `<label class="fc-tg"><input type="checkbox" id="fcauto" ${P.auto ? 'checked' : ''}><span>Começar a próxima etapa sozinho</span></label>`}
        <label class="fc-tg"><input type="checkbox" id="fcbell" ${P.bell ? 'checked' : ''}><span>Tocar um sino no fim</span></label>`;
      pop.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { if (T.run) pauseT(); P.preset = +b.dataset.pr; save(); T.cyc = 1; setMode('f'); openPanel('timer'); });
      const au = pop.querySelector('#fcauto'); if (au) au.onchange = e => { P.auto = e.target.checked; save(); };
      pop.querySelector('#fcbell').onchange = e => { P.bell = e.target.checked; save(); };
    }
  }
  function paintClock() {
    if (!D) D = day();
    const t = free() ? (T.mode === 'f' ? hms(D.est) : fmt(T.seg)) : fmt(remain());
    if ($('#fctime').textContent !== t) $('#fctime').textContent = t;
    const m = mini.querySelector('#fcmt'); if (m) m.textContent = free() && T.mode === 'f' ? hm(D.est) : t;
    if (T.run) document.title = `${t} · ${free() && T.mode === 'f' ? 'Estudando' : LAB[T.mode]} · Lister`;
    if (free() && T.mode === 'f' && T.run) $('#fcsub').textContent = `Esta sessão: ${hms(T.seg)}`;
    if (Date.now() - (paintClock.d || 0) > 1000) { paintClock.d = Date.now(); paintDay(); }
  }
  function paintDay() {
    const e = $('#fcday'); if (!e) return;
    e.innerHTML = `<span><small>Estudo hoje</small><b>${hm(D.est)}</b></span><span><small>Pausas</small><b>${hm(D.pau)}</b></span>${free() ? `<span><small>Semana</small><b>${hm(D.ws)}</b></span>` : `<span><small>Ciclos</small><b>${D.n}</b></span>`}`;
  }
  function paintTimer() {
    if (!D) D = day();
    root.classList.toggle('free', free());
    root.querySelectorAll('[data-m]').forEach(b => { const on = b.dataset.m === T.mode || (free() && b.dataset.m === 'p' && T.mode === 'l'); b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
      b.textContent = free() && b.dataset.m === 'f' ? 'Estudo' : LAB[b.dataset.m]; b.hidden = free() && b.dataset.m === 'l'; });
    root.dataset.mode = T.mode; root.classList.toggle('running', T.run);
    const studying = T.run && T.mode === 'f';
    const icon = free() ? (studying ? I.pause : I.play) : (T.run ? I.pause : I.play);
    $('#fcgo').innerHTML = icon;
    $('#fcgo').setAttribute('aria-label', free() ? (studying ? 'Pausar e contar a pausa' : T.mode === 'f' ? 'Começar a estudar' : 'Voltar a estudar') : (T.run ? 'Pausar' : 'Começar'));
    $('#fcskip').hidden = free(); $('#fcreset').title = free() ? 'Parar de contar' : 'Recomeçar'; $('#fcreset').setAttribute('aria-label', $('#fcreset').title);
    $('#fcsub').textContent = free()
      ? (T.mode === 'f' ? (T.run ? `Esta sessão: ${hms(T.seg)}` : 'Toque no play para começar a contar') : (T.run ? 'Pausa contando. Toque no play para voltar' : 'Pausa'))
      : (T.mode === 'f' ? `Ciclo ${((T.cyc - 1) % 4) + 1} de 4` : T.mode === 'p' ? 'Levante, beba água, olhe longe' : 'Pausa longa: saia da cadeira');
    if (!T.run && /· Lister$/.test(document.title)) document.title = 'Lister';
    paintClock(); paintDay(); paintState();
  }
  async function paintRank(pop) {
    const kind = FR.kind;
    pop.innerHTML = `<div class="fc-rh"><h3>Tempo de estudo</h3><div class="fc-rt">${['hoje', 'semana'].map(k => `<button data-rk="${k}" class="${kind === k ? 'on' : ''}">${k === 'hoje' ? 'Hoje' : 'Semana'}</button>`).join('')}</div></div><div class="fc-rl"><div class="fc-rsk"></div><div class="fc-rsk"></div><div class="fc-rsk"></div></div>`;
    pop.querySelectorAll('[data-rk]').forEach(b => b.onclick = () => { FR.kind = b.dataset.rk; FR.lim = 10; paintRank(pop); });
    const box = pop.querySelector('.fc-rl');
    if (!ready()) { box.innerHTML = '<p class="fc-hint">Entre na sua conta para aparecer no ranking.</p>'; return; }
    acc(); await push().catch(() => {});
    let r; try { r = await rload(kind); } catch (e) { box.innerHTML = `<p class="fc-hint">${e && e.code === 'permission-denied' ? 'O servidor ainda não liberou o ranking.' : 'Não deu para carregar o ranking agora. Confira a internet.'}</p>`; return; }
    if (panel !== 'rank' || FR.kind !== kind) return;
    const me = SYNC.user.uid, pos = r.me ? r.me.pos - 1 : -1;
    const li = (x, i) => `<li class="${x.uid === me ? 'me' : ''}"><span class="fc-rp">${i + 1}</span>${typeof avatar === 'function' ? avatar(x.nick, 30) : ''}<span class="fc-rn">${H(x.nick)}${x.uid === me ? ' <em>você</em>' : ''}${x.on ? '<i class="fc-on" title="Estudando agora"></i>' : ''}</span><b>${hm(x.s)}</b></li>`;
    const top = r.rows.slice(0, FR.lim), meRow = { uid: me, nick: typeof rankNick === 'function' ? rankNick() : 'Você', s: r.me ? r.me.s : 0, on: r.me && r.me.on };
    box.innerHTML = `<p class="fc-hint">${r.live ? `<i class="fc-on"></i> ${r.live} estudando agora · ` : ''}${r.total} ${r.total === 1 ? 'pessoa' : 'pessoas'} ${kind === 'hoje' ? 'estudaram hoje' : 'nesta semana'}. Conta o tempo em Foco ou Estudo, não as pausas.</p>
      <ol class="fc-rank">${top.map(li).join('')}${pos >= FR.lim ? `<li class="gap">⋯</li>${li(meRow, pos)}` : ''}</ol>
      ${r.total > FR.lim && FR.lim < 50 ? `<button class="fc-link" id="fcrmore">Ver mais</button>` : ''}`;
    const mo = box.querySelector('#fcrmore'); if (mo) mo.onclick = () => { FR.lim = FR.lim === 10 ? 30 : 50; paintRank(pop); };
  }
  function paintRadio() { const s = ST[P.st]; $('#fcrn').textContent = s.n; $('#fcra').textContent = s.a; }
  function paintState() {
    if (!root) return;
    root.querySelector('[data-p="snd"]').classList.toggle('live', anySound());
    root.querySelector('[data-p="radio"]').classList.toggle('live', radioPlaying());
    const busy = started() || anySound() || radioPlaying();
    mini.hidden = !(root.hidden && busy);
    const ml = mini.querySelector('#fcml'), pp = mini.querySelector('#fcmpp'), timed = started();
    mini.querySelector('#fcmt').hidden = !timed;
    ml.textContent = timed ? (free() && T.mode === 'f' ? (T.run ? 'estudando hoje' : 'estudo hoje') : LAB[T.mode]) : radioPlaying() ? ST[P.st].n : 'Sons ligados';
    mini.classList.toggle('run', T.run);
    pp.innerHTML = timed ? (T.run ? I.pause : I.play) : I.close; pp.hidden = !timed && !radioPlaying();
    pp.setAttribute('aria-label', timed ? (T.run ? 'Pausar o timer' : 'Continuar o timer') : 'Desligar a rádio');
  }
  function hello() {
    const h = new Date().getHours(), u = typeof SYNC !== 'undefined' && SYNC.user, nm = u && (u.displayName || '').trim().split(' ')[0];
    return `${h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${nm ? ', ' + H(nm) : ''}`;
  }
  let lastFocus = null;
  function open() {
    if (!root) build();
    lastFocus = document.activeElement; root.hidden = false; document.body.classList.add('focoopen');
    D = day(); fetchBase(); $('#fchello').innerHTML = hello(); paintRadio(); paintTimer(); stage.set(P.scene); stage.start();
    paintLive(); clearInterval(open.lv); open.lv = setInterval(() => { if (!root.hidden && !document.hidden) { if (!T.run) fetchBase(); paintLive(); if (panel === 'rank') { FR.cache = {}; paintRank($('#fcpop')); } } }, 180000);
    Object.entries(P.snd).forEach(([k, v]) => { if (v > 0 && !LIVE[k] && SOUNDS[k]) try { setSound(k, v); } catch (e) {} });
    requestAnimationFrame(() => $('#fcgo').focus());
  }
  function hide() { if (!root || root.hidden) return; openPanel(''); root.hidden = true; document.body.classList.remove('focoopen'); stage.stop(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); paintState(); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {} }
  function close() { hide(); const busy = T.run || anySound() || radioPlaying(); if (busy) toast('O foco continua no canto da tela. Toque nele para voltar.', 3500); }
  function stopAll() { acc(); psave(); Object.keys(LIVE).forEach(k => { const v = P.snd[k]; setSound(k, 0); P.snd[k] = v; }); save(); radioStop(); clearInterval(T.iv); T.run = false; T.cyc = 1; setMode('f', true); document.title = 'Lister'; paintState(); push(); }

  // ---------- story do dia (1080 × 1920) ----------
  const dstr = ts => new Date(ts).toLocaleDateString('sv-SE');
  function qHoje() {
    const t = today(); let n = 0, ok = 0;
    for (const e of (typeof S !== 'undefined' && S.events) || []) if (e.ts && dstr(e.ts) === t) { n++; if (e.correct) ok++; }
    const pre = 'lister-x:' + uidK() + ':';
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k || !k.startsWith(pre)) continue;
      try { const m = JSON.parse(localStorage.getItem(k)) || {}; for (const id in m) { const v = m[id]; if (v && v[2] && dstr(v[2]) === t) { n++; if (v[1]) ok++; } } } catch (e) {} }
    return { n, ok };
  }
  // "Feito hoje": o que a pessoa declara ter feito fora do app; fica na conta (users/{uid}/foco/{dia})
  const FE = { d: '', it: [] };
  const feKey = () => 'lister-feito:' + uidK();
  const feRef = () => SYNC.fb.fs.doc(SYNC.db, 'users', SYNC.user.uid, 'foco', today());
  function feLoadLocal() { const x = load(feKey(), { d: today(), it: [] }); FE.d = today(); FE.it = x.d === today() ? (x.it || []).slice(0, 8) : []; }
  async function feLoad() {
    feLoadLocal(); if (!ready()) return;
    try { const sn = await SYNC.fb.fs.getDoc(feRef()); const r = sn.exists() ? (sn.data().it || []) : [];
      const all = [...r]; FE.it.forEach(x => { if (!all.includes(x)) all.push(x); }); FE.it = all.slice(0, 8); feSaveLocal(); } catch (e) { console.warn('[feito]', e); }
  }
  const feSaveLocal = () => { try { localStorage.setItem(feKey(), JSON.stringify({ d: FE.d, it: FE.it })); } catch (e) {} };
  let feT = 0;
  function feSave() { feSaveLocal(); clearTimeout(feT); feT = setTimeout(async () => { if (!ready()) return; try { await SYNC.fb.fs.setDoc(feRef(), { it: FE.it, u: SYNC.fb.fs.serverTimestamp() }); } catch (e) { console.warn('[feito]', e); } }, 1200); }

  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const fit = (c, t, w) => { if (c.measureText(t).width <= w) return t; while (t.length > 1 && c.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const SEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  function flame(c, x, y, k) { c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); c.moveTo(10, 17); c.bezierCurveTo(7, 17, 5, 15, 5, 12.4); c.bezierCurveTo(5, 9.9, 7, 8.4, 7.5, 6); c.bezierCurveTo(9.5, 7.5, 10, 9, 10, 10); c.bezierCurveTo(11, 9, 11.4, 7, 11, 5); c.bezierCurveTo(14, 6.6, 15, 9.6, 15, 12.4); c.bezierCurveTo(15, 15, 13, 17, 10, 17); c.closePath(); c.restore(); }
  let LOGO = null;
  async function storyData() {
    acc(); const d = day(), q = qHoje(), g = typeof gameStats === 'function' ? ((typeof GLAST !== 'undefined' && GLAST) || gameStats()) : {};
    let pos = null, tot = null;
    if (ready() && d.est >= 60) { try { await push(); const r = await rload('hoje'); if (r.me) { pos = r.me.pos; tot = r.total; } } catch (e) {} }
    return { d, q, seq: typeof streak === 'function' ? streak() : (g.streak || 0), nota: g.nota, pos, tot, nick: typeof rankNick === 'function' ? rankNick() : '' };
  }
  async function drawStory(cv, x) {
    const W = 1080, H = 1920, c = cv.getContext('2d'); cv.width = W; cv.height = H;
    try { await Promise.all([document.fonts.load('600 200px Onest'), document.fonts.load('500 40px Onest'), document.fonts.load('400 40px Inter')]); } catch (e) {}
    if (!LOGO) { LOGO = new Image(); LOGO.src = 'img/lister-128.png'; try { await LOGO.decode(); } catch (e) {} }
    const sc = SCENES[P.scene] || SCENES.chuva; sc.bg(c, W, H); const st = sc.init(W, H); for (let i = 0; i < 3; i++) sc.frame(c, W, H, st, .016, 4 + i * .3);
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(8,8,14,.30)'); g.addColorStop(.45, 'rgba(8,8,14,.42)'); g.addColorStop(1, 'rgba(8,8,14,.78)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const F = (w, px, fam = 'Onest') => `${w} ${px}px ${fam}, Inter, system-ui, sans-serif`;
    const L = 96, R = W - 96; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
    // topo (abaixo da faixa que o Instagram cobre)
    if (LOGO && LOGO.complete && LOGO.naturalWidth) { c.save(); rr(c, L, 230, 64, 64, 16); c.clip(); c.drawImage(LOGO, L, 230, 64, 64); c.restore(); }
    c.font = F(600, 40); c.fillText('Lister', L + 84, 275);
    const now = new Date(); c.font = F(500, 32); c.textAlign = 'right'; c.fillStyle = 'rgba(255,255,255,.78)';
    c.fillText(`${SEM[now.getDay()]}, ${now.getDate()} de ${MES[now.getMonth()]}`, R, 274); c.textAlign = 'left';
    // tempo de estudo
    c.fillStyle = 'rgba(255,255,255,.78)'; c.font = F(600, 30); c.fillText('HOJE EU ESTUDEI', L, 470);
    const h = Math.floor(x.d.est / 3600), m = Math.round(x.d.est / 60) % 60;
    c.fillStyle = '#fff'; let xx = L;
    const big = (t, sz) => { c.font = F(600, sz); c.fillText(t, xx, 660); xx += c.measureText(t).width; };
    const small = t => { c.font = F(600, 84); c.fillText(t, xx + 8, 660); xx += c.measureText(t).width + 40; };
    if (h) { big(String(h), 220); small('h'); } big(String(m).padStart(h ? 2 : 1, '0'), 220); small('min');
    c.font = F(500, 34); c.fillStyle = 'rgba(255,255,255,.82)';
    c.fillText(`de foco${x.d.pau >= 60 ? ` · ${hm(x.d.pau)} de pausa` : ''}${x.d.ws > x.d.est + 59 ? ` · ${hm(x.d.ws)} na semana` : ''}`, L, 730);
    // cartões
    const opt = [
      x.seq > 0 && ['Dias seguidos', String(x.seq), x.seq === 1 ? 'dia com a meta cumprida' : 'com a meta cumprida', 'flame'],
      x.pos && ['Ranking de hoje', `${x.pos}º`, `de ${x.tot} ${x.tot === 1 ? 'estudante' : 'estudantes'}`],
      x.nota != null && ['Nota estimada', x.nota.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), 'na escala do Enamed'],
      x.d.ws >= 60 && ['Na semana', hm(x.d.ws), 'de foco'],
      ['Ciclos de foco', String(x.d.n), 'concluídos hoje'], ['Pausas', hm(x.d.pau), 'hoje']
    ].filter(Boolean);
    const cards = [['Questões', x.q.n.toLocaleString('pt-BR'), x.q.n ? `${Math.round(100 * x.q.ok / x.q.n)}% de acerto` : 'respondidas hoje'], ...opt.slice(0, 3)];
    const cw = (R - L - 24) / 2, ch = 230;
    cards.forEach(([lab, v, sub, ic], i) => { const cx = L + (i % 2) * (cw + 24), cy = 800 + Math.floor(i / 2) * (ch + 24);
      rr(c, cx, cy, cw, ch, 36); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.font = F(500, 30); c.fillText(lab, cx + 36, cy + 64);
      let vx = cx + 36; if (ic) { flame(c, vx - 6, cy + 74, 4.4); c.fillStyle = '#ffb36b'; c.fill(); vx += 70; }
      c.fillStyle = '#fff'; let fz = 92; c.font = F(600, fz); while (fz > 48 && c.measureText(v).width > cw - 72 - (vx - cx - 36)) { fz -= 4; c.font = F(600, fz); } c.fillText(fit(c, v, cw - 72 - (vx - cx - 36)), vx, cy + 160);
      c.fillStyle = 'rgba(255,255,255,.72)'; c.font = F(400, 27, 'Inter'); c.fillText(fit(c, sub, cw - 72), cx + 36, cy + 204); });
    // feito hoje
    let y = 800 + 2 * (ch + 24) + 70;
    const items = FE.it.filter(Boolean).slice(0, 5);
    if (items.length) {
      c.fillStyle = 'rgba(255,255,255,.78)'; c.font = F(600, 30); c.fillText('TAMBÉM FIZ HOJE', L, y); y += 28;
      items.forEach(t => { y += 66; c.beginPath(); c.arc(L + 20, y - 12, 20, 0, 7); c.fillStyle = '#7ee2a8'; c.fill();
        c.strokeStyle = '#10301f'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(L + 11, y - 12); c.lineTo(L + 18, y - 4); c.lineTo(L + 30, y - 20); c.stroke();
        c.fillStyle = '#fff'; c.font = F(500, 38); c.fillText(fit(c, t, R - L - 64), L + 64, y); });
    }
    // rodapé (acima da faixa de resposta do Instagram)
    c.fillStyle = 'rgba(255,255,255,.85)'; c.font = F(600, 32);
    if (x.nick) c.fillText(x.nick, L, H - 290);
    c.fillStyle = 'rgba(255,255,255,.6)'; c.font = F(500, 28); c.fillText('Treinando para o Enamed com o Lister', L, H - 246);
    c.textAlign = 'right'; c.fillText(location.hostname && !/^(127\.|localhost)/.test(location.hostname) ? location.hostname : 'lister.glia.med.br', R, H - 246); c.textAlign = 'left';
  }
  let SX = null;
  async function storyOpen() {
    openPanel(''); acc();
    let el = $('#fcstory');
    if (!el) { el = document.createElement('div'); el.id = 'fcstory'; el.className = 'fc-story'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Story do dia'); root.appendChild(el); }
    el.hidden = false;
    el.innerHTML = `<div class="fc-st-in"><div class="fc-st-prev"><canvas id="fcstcv" width="1080" height="1920" aria-label="Prévia do story"></canvas><span class="fc-st-load">Montando…</span></div>
      <div class="fc-st-side"><div class="fc-st-h"><h3>Story do seu dia</h3><button class="fc-ib sm" id="fcstx" aria-label="Fechar">${I.close}</button></div>
        <p class="fc-hint">Foco, questões e sequência saem do app. Abaixo, o que mais você fez hoje (aparece até 5).</p>
        <ul class="fc-fe" id="fcfe"></ul>
        <form class="fc-fe-add" id="fcfeadd"><input id="fcfein" maxlength="60" placeholder="Ex.: Aula de arritmias, 40 flashcards" autocomplete="off"><button class="fc-ib sm" aria-label="Adicionar">+</button></form>
        <div class="fc-fe-chips">${['Assisti aula de ', 'Revisei flashcards', 'Fiz resumo de ', 'Li o capítulo de '].map(t => `<button type="button" data-fc="${t}">${t.trim()}</button>`).join('')}</div>
        <div class="fc-st-act"><button class="fc-st-go" id="fcstshare">Compartilhar</button><button class="fc-st-dl" id="fcstdl">Baixar imagem</button></div>
        <p class="fc-hint" id="fcstnote"></p></div></div>`;
    const cv = el.querySelector('#fcstcv');
    const redraw = async () => { el.querySelector('.fc-st-load').hidden = false; await drawStory(cv, SX); el.querySelector('.fc-st-load').hidden = true; };
    const list = () => { el.querySelector('#fcfe').innerHTML = FE.it.map((t, i) => `<li><span>${H(t)}</span><button class="fc-ib sm" data-del="${i}" aria-label="Tirar: ${H(t)}">${I.close}</button></li>`).join('') || '<li class="empty">Nada ainda. É opcional.</li>';
      el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { FE.it.splice(+b.dataset.del, 1); feSave(); list(); redraw(); }); };
    el.querySelector('#fcstx').onclick = () => { el.hidden = true; };
    el.onclick = e => { if (e.target === el) el.hidden = true; };
    const inp = el.querySelector('#fcfein');
    el.querySelector('#fcfeadd').onsubmit = e => { e.preventDefault(); const t = inp.value.replace(/\s+/g, ' ').trim(); if (!t) return; if (FE.it.length >= 8) { toast('Até 8 itens por dia.'); return; } FE.it.push(t); inp.value = ''; feSave(); list(); redraw(); };
    el.querySelectorAll('[data-fc]').forEach(b => b.onclick = () => { inp.value = b.dataset.fc; inp.focus(); if (!/ $/.test(b.dataset.fc)) el.querySelector('#fcfeadd').requestSubmit(); });
    const file = () => new Promise(res => cv.toBlob(b => res(new File([b], `lister-${today()}.png`, { type: 'image/png' })), 'image/png'));
    const canShare = !!(navigator.canShare && navigator.share);
    const shareBtn = el.querySelector('#fcstshare'), note = el.querySelector('#fcstnote');
    if (!canShare) { shareBtn.hidden = true; el.querySelector('#fcstdl').classList.add('fc-st-go'); note.textContent = 'Baixe a imagem e poste nos stories pelo Instagram.'; }
    shareBtn.onclick = async () => { const f = await file();
      if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: 'Meu dia no Lister' }); } catch (e) { if (e.name !== 'AbortError') toast('Não deu para compartilhar. Baixe a imagem.'); } }
      else { dl(f); } };
    const dl = f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Imagem salva. Poste nos stories pelo Instagram.', 4000); };
    el.querySelector('#fcstdl').onclick = async () => dl(await file());
    await feLoad(); list();
    SX = await storyData(); await redraw();
  }
  window.openFoco = open;

  // menu: botão Foco no grupo Estudar
  const side = document.querySelector('nav.side');
  const sim = side && side.querySelector('.navbtn[data-go="simulado"]');
  if (sim) {
    const b = document.createElement('button'); b.className = 'navbtn'; b.dataset.foco = '1';
    b.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 3.5a6.5 6.5 0 1 0 6.5 6.5"/><path d="M10 7a3 3 0 1 0 3 3"/><path d="M16.5 3.5L10 10"/></svg>Foco`;
    sim.after(b);
    side.addEventListener('click', e => { if (e.target.closest('[data-foco]')) { e.stopPropagation(); document.body.classList.remove('drawer'); open(); } }, true);
  }
})();
