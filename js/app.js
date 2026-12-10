import { mockCritique, ARCHETYPES, CATEGORY_LABELS, plateSVG } from './data.js';
import { buildShareCard, shareOrSave } from './share.js';

/* ---------- Estado persistente ---------- */
const LS = {
  get: (k, d) => { try { const v = localStorage.getItem('roste.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('roste.' + k, JSON.stringify(v)); } catch { /* cuota llena */ } },
};
const today = () => new Date().toISOString().slice(0, 10);
const S = {
  credits: LS.get('credits', 3), lastDaily: LS.get('lastDaily', today()),
  history: LS.get('history', []), cruelty: LS.get('cruelty', 'piedad'),
  name: LS.get('name', 'Chef'), welcomed: LS.get('welcomed', false),
};
if (S.lastDaily !== today()) { S.credits += 1; S.lastDaily = today(); LS.set('credits', S.credits); LS.set('lastDaily', S.lastDaily); }
const save = () => { LS.set('credits', S.credits); LS.set('history', S.history); LS.set('cruelty', S.cruelty); LS.set('name', S.name); LS.set('welcomed', S.welcomed); };
const fullImgs = {};       // fotos a tamaño completo, solo en memoria
let pending = null;        // foto recién hecha, a la espera de análisis

/* ---------- Utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view'), nav = $('#nav'), app = $('#app');
const ico = (n, c = '') => `<svg class="icon ${c}"><use href="assets/icons.svg#i-${n}"/></svg>`;
const fmt = (n) => n.toFixed(1).replace('.', ',');
const haptic = (p = 12) => { if (navigator.vibrate) navigator.vibrate(p); };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let cleanup = () => {};
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; app.append(t); setTimeout(() => t.remove(), 2400); }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function compress(src, max = 1280, q = 0.85) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => {
      const k = Math.min(1, max / Math.max(i.width, i.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(i.width * k); cv.height = Math.round(i.height * k);
      cv.getContext('2d').drawImage(i, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/jpeg', q));
    };
    i.onerror = rej; i.src = src;
  });
}
const fileToURL = (f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });

/* ---------- Anotaciones sobre la foto (círculos a mano) ---------- */
const LOOPS = [
  'M20 28C34 10 72 8 86 30C98 50 82 84 52 88C22 92 6 62 14 40C20 24 44 14 66 16',
  'M80 24C62 8 24 12 12 36C2 58 20 86 54 90C84 92 98 60 88 38C82 24 58 12 36 14',
  'M16 40C14 20 46 8 70 14C94 22 96 56 78 74C62 90 26 88 14 66C8 54 12 40 26 30C38 22 56 20 70 26',
];
function drawMarks(box, anns, t0 = 0.3) {
  const W = box.clientWidth, H = box.clientHeight;
  box.querySelectorAll('.mark,.note').forEach((n) => n.remove());
  anns.forEach((a, i) => {
    const size = Math.max(48, a.r * 2 * W), cx = a.x * W, cy = a.y * H, d = t0 + i * 0.45;
    const bad = a.type === 'fallo';
    const m = document.createElement('div'); m.className = 'mark' + (bad ? '' : ' ok');
    m.style.cssText = `left:${cx}px;top:${cy}px;width:${size}px;height:${size}px;--d:${d}s`;
    m.innerHTML = `<svg viewBox="0 0 100 100">${bad ? `<path pathLength="1" d="${LOOPS[i % 3]}"/>` : '<path pathLength="1" d="M18 54L40 76L84 26"/>'}</svg>`;
    const n = document.createElement('div'); n.className = 'note' + (bad ? ' bad' : '');
    n.textContent = a.text;
    n.style.cssText = `left:${Math.min(W - 70, Math.max(70, cx))}px;top:${Math.min(H - 34, cy + size / 2 + 6)}px;--d:${d + 0.5}s`;
    box.append(m, n);
  });
}

/* ---------- Router ---------- */
const routes = {
  '': home, ranking, historial, perfil, camara, analisis, bienvenida,
};
const NAV_ON = new Set(['', 'ranking', 'historial', 'perfil']);
function go() {
  cleanup(); cleanup = () => {};
  const h = location.hash.replace(/^#\/?/, '');
  if (!S.welcomed && h === '') { location.replace('#/bienvenida'); return; }
  const [name, arg] = h.split('/');
  view.className = ''; view.scrollTop = 0;
  if (name === 'resultado') { view.classList.add('bare'); nav.classList.add('hide'); resultado(arg); return; }
  const fn = routes[name] || home;
  const full = ['camara', 'analisis', 'bienvenida'].includes(name);
  view.classList.toggle('bare', name === 'camara');
  nav.classList.toggle('hide', !NAV_ON.has(name));
  nav.querySelectorAll('a[data-r]').forEach((a) => a.setAttribute('aria-current', a.dataset.r === name ? 'page' : 'false'));
  fn();
  if (!full) view.firstElementChild?.classList.add('page-in');
}
addEventListener('hashchange', go);
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-go]'); if (t) { e.preventDefault(); location.hash = t.dataset.go; }
});

/* ---------- Bienvenida ---------- */
function bienvenida() {
  view.classList.add('bare');
  view.innerHTML = `<div class="welcome page-in">
    <div class="row between"><span class="h-m">Roste</span><span class="chip">Demo</span></div>
    <div class="stage">
      <div style="width:76%">${plateSVG(0).replace('<svg', '<svg class="plate" style="width:100%;filter:drop-shadow(0 30px 30px rgb(14 14 13/.18))"')}</div>
      <div class="float-card" style="left:4%;top:12%"><b>4,5</b><span class="chip chip--accent">Suspenso</span></div>
      <div class="float-card" style="right:2%;bottom:14%;background:var(--accent);color:#fff">salsa cortada</div>
    </div>
    <div class="stack" style="--g:14px">
      <h1 class="h-xl">¿Te atreves a que te juzguen?</h1>
      <p class="muted" style="font-size:17px">Haz una foto a tu plato. Un crítico muy estricto le pone nota, te explica por qué y no se corta.</p>
      <button class="btn btn--block btn--accent" id="start">Empezar</button>
      <p class="label" style="text-align:center">Versión de demostración: las críticas se simulan hasta conectar la IA.</p>
    </div></div>`;
  $('#start').onclick = () => { S.welcomed = true; save(); location.hash = '#/'; };
}

/* ---------- Inicio ---------- */
function weekDots() {
  const days = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], now = new Date(), out = [];
  const set = new Set(S.history.map((h) => h.date));
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(now.getDate() - i);
    out.push(`<i class="${set.has(d.toISOString().slice(0, 10)) ? 'on' : ''}">${days[(d.getDay() + 6) % 7]}</i>`);
  }
  return out.join('');
}
function home() {
  const last = S.history[0];
  view.innerHTML = `<div class="stack" style="--g:22px">
    <div class="row between"><div class="row"><div class="avatar">${esc(S.name[0] || 'C').toUpperCase()}</div><div><div class="label">Hola</div><div class="h-m">${esc(S.name)}</div></div></div>
      <span class="chip chip--dark tab">${S.credits} ${S.credits === 1 ? 'crítica' : 'críticas'}</span></div>
    <h1 class="h-xl">¿Qué has cocinado hoy?</h1>
    <button class="hero-cta" data-go="#/camara" aria-label="Hacer foto">
      <div class="plate">${plateSVG(1)}</div>
      <span class="chip" style="align-self:flex-start;background:rgb(255 255 255/.14);color:#fff;box-shadow:none">Tu crítica en segundos</span>
      <div class="go"><span class="h-l">Hacer foto</span><span class="shutter">${ico('camera')}</span></div>
    </button>
    <section class="stack" style="--g:10px"><div class="row between"><h2 class="h-m">Tu última crítica</h2>${last ? '<button class="label" data-go="#/historial">Ver todo</button>' : ''}</div>
      ${last ? `<button class="card row" style="width:100%;text-align:left" data-go="#/resultado/${last.id}">
          <img class="thumb" src="${last.thumb}" alt="">
          <div style="flex:1;min-width:0"><div class="h-m" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(last.result.dish_name)}</div>
          <div class="label">${esc(last.result.verdict[0] + last.result.verdict.slice(1).toLowerCase())}</div>
          <p class="muted" style="font-size:14px;margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">“${esc(last.result.best_line)}”</p></div>
          <div class="score-pill tab ${last.result.score < 5 ? 'low' : ''}">${fmt(last.result.score)}</div></button>`
        : `<div class="card empty" style="padding:30px 20px"><div class="h-m">Aún no has cocinado nada digno de juicio.</div><p class="muted">Haz tu primera foto y sal de dudas.</p></div>`}</section>
    <section class="stack" style="--g:10px"><h2 class="h-m">Esta semana</h2><div class="week">${weekDots()}</div></section>
    <section class="stack" style="--g:10px"><h2 class="h-m">Plato de la semana</h2>
      <div class="card row"><div class="thumb" style="padding:6px;background:#F4F3EF">${plateSVG(2)}</div>
        <div style="flex:1"><div class="row" style="gap:8px"><span class="h-m" style="white-space:nowrap">Chef IA · Brasa</span><span class="tag">IA</span></div><div class="label">Referencia para retar</div></div>
        <div class="score-pill tab">8,2</div></div></section>
  </div>`;
}

/* ---------- Cámara ---------- */
function camara() {
  if (S.credits <= 0) { toast('Sin críticas por hoy. Mañana tienes otra gratis.'); location.hash = '#/'; return; }
  view.classList.add('bare');
  view.innerHTML = `<div class="cam"><video playsinline muted autoplay></video>
    <div class="top"><button class="round" data-go="#/" aria-label="Cerrar">${ico('x')}</button><span class="chip chip--dark tab">${S.credits} ${S.credits === 1 ? 'crítica' : 'críticas'}</span></div>
    <div class="frame"><i></i><i></i><i></i><i></i></div>
    <p class="hint" id="hint">Encuadra el plato entero</p>
    <div class="bottom"><label class="round" aria-label="Galería" style="cursor:pointer">${ico('image')}<input type="file" accept="image/*" hidden id="file"></label>
      <button class="shutter-btn" id="snap" aria-label="Disparar"></button><span style="width:46px"></span></div></div>`;
  const video = $('video'), hint = $('#hint'); let stream, timer;
  cleanup = () => { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  const take = (url) => { pending = { img: url }; location.hash = '#/analisis'; };
  $('#file').onchange = async (e) => { const f = e.target.files[0]; if (f) take(await compress(await fileToURL(f))); };
  navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
    .then((s) => {
      stream = s; video.srcObject = s;
      const cv = document.createElement('canvas'); cv.width = 24; cv.height = 24; const cx = cv.getContext('2d', { willReadFrequently: true });
      timer = setInterval(() => { // detección básica de luz
        if (!video.videoWidth) return; cx.drawImage(video, 0, 0, 24, 24); const d = cx.getImageData(0, 0, 24, 24).data; let l = 0;
        for (let i = 0; i < d.length; i += 4) l += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        hint.textContent = l / 576 < 45 ? 'Hay poca luz, el crítico no perdona' : 'Encuadra el plato entero';
      }, 1200);
      $('#snap').onclick = () => {
        const k = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
        const c = document.createElement('canvas'); c.width = video.videoWidth * k; c.height = video.videoHeight * k;
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        const f = document.createElement('div'); f.className = 'flash'; $('.cam').append(f); haptic(18);
        setTimeout(() => take(c.toDataURL('image/jpeg', 0.85)), 220);
      };
    })
    .catch(() => {
      $('.frame').remove(); hint.remove(); $('#snap').remove();
      $('.cam').insertAdjacentHTML('beforeend', `<div class="fallback"><div class="h-l">Sin acceso a la cámara</div>
        <p style="opacity:.7;margin:8px 0 18px">Puedes elegir una foto de tu galería.</p>
        <label class="btn btn--light" style="cursor:pointer">Elegir foto<input type="file" accept="image/*" hidden id="file2"></label></div>`);
      $('#file2').onchange = async (e) => { const f = e.target.files[0]; if (f) take(await compress(await fileToURL(f))); };
    });
}

/* ---------- Análisis ---------- */
const STEPS = ['Inspeccionando emplatado', 'Midiendo punto de cocción', 'Contando ingredientes', 'Comprobando origen de la foto', 'El crítico está escribiendo'];
function analisis() {
  if (!pending) { location.hash = '#/'; return; }
  view.innerHTML = `<div class="scan stack" style="--g:20px;padding-bottom:10px">
    <div class="row between"><h1 class="h-l" id="ttl">Analizando…</h1><span class="chip">Modo demo</span></div>
    <div class="photo" id="ph"><img src="${pending.img}" alt="Tu plato"><div class="beam"></div></div>
    <ul class="steps">${STEPS.map((s) => `<li><span class="dot">${ico('check')}</span>${s}</li>`).join('')}</ul>
    <div class="bar" id="bar"><i></i></div></div>`;
  const ph = $('#ph'), lis = [...view.querySelectorAll('.steps li')], bar = $('#bar');
  ph.style.setProperty('--h', ph.clientHeight - 90 + 'px');
  const timers = []; cleanup = () => timers.forEach(clearTimeout);
  const min = reduced() ? 1500 : 4200, stepMs = min / STEPS.length;
  lis.forEach((li, i) => timers.push(setTimeout(() => { li.classList.add('on'); bar.style.setProperty('--p', (i + 1) / STEPS.length); }, stepMs * (i + 0.6))));
  timers.push(setTimeout(() => {
    const result = mockCritique(S.cruelty), id = Date.now().toString(36);
    $('#ttl').textContent = 'Veredicto listo'; ph.classList.add('done'); drawMarks(ph, result.annotations, 0.1); haptic([20, 40, 14]);
    timers.push(setTimeout(async () => {
      const thumb = await compress(pending.img, 480, 0.78);
      S.credits = Math.max(0, S.credits - 1); // solo se descuenta cuando hay resultado
      fullImgs[id] = pending.img;
      S.history.unshift({ id, ts: Date.now(), date: today(), thumb, result, chef: S.name, guess: null }); S.history = S.history.slice(0, 40);
      save(); pending = null; location.hash = '#/resultado/' + id;
    }, reduced() ? 600 : 2600));
  }, min));
}

/* ---------- Revelación (stories) ---------- */
function resultado(id) {
  const entry = S.history.find((h) => h.id === id);
  if (!entry) { location.hash = '#/'; return; }
  const r = entry.result, low = r.score < 5, n = S.history.length - S.history.indexOf(entry);
  const arche = ARCHETYPES.find((a) => a.id === r.chef_archetype) || ARCHETYPES[0];
  const src = fullImgs[id] || entry.thumb;
  let guess = entry.guess ?? 5, idx = 0, holdT, wasHold = false;
  const photo = (extra = '') => `<div class="s-photo" id="sp"><img src="${src}" alt="Tu plato">${extra}</div>`;
  const words = (t) => t.split(' ').map((w, i) => `<span style="opacity:0;display:inline-block;margin-right:.28em;animation:pagein .5s var(--ease) forwards;animation-delay:${0.15 + i * 0.07}s">${esc(w)}</span>`).join('');
  const verdictTxt = r.verdict[0] + r.verdict.slice(1).toLowerCase();
  const diff = guess - r.score;
  const cmp = Math.abs(diff) <= 1 ? 'Te conoces bien.' : diff > 0 ? 'El ego te ha jugado una mala pasada.' : 'Te infravaloras. Un poco.';
  const screens = [
    { dur: 6, html: () => `${photo()}<div><div class="s-label">Crítica Nº ${String(n).padStart(4, '0')} · ${new Date(entry.ts).toLocaleDateString('es-ES')}</div><h2 class="h-xl" style="margin-top:6px">Veredicto</h2><p style="opacity:.7;margin-top:6px">${esc(r.dish_name)}</p></div>`, after: () => drawMarks($('#sp'), r.annotations, 0.5) },
    { interactive: true, html: () => `<div><div class="s-label">Antes de verlo</div><h2 class="h-l" style="margin-top:8px">¿Qué nota crees que te he puesto?</h2></div>
        <div class="big tab" id="gv" style="text-align:center;margin:10px 0">${fmt(guess)}</div>
        <div class="slider-wrap interactive"><input class="slide" id="gs" type="range" min="0" max="10" step="0.1" value="${guess}" aria-label="Tu nota estimada"></div>
        <button class="btn btn--light btn--block interactive" id="gok">Ver la nota</button>`,
      after: () => { const s = $('#gs'); s.oninput = () => { guess = +s.value; $('#gv').textContent = fmt(guess); }; $('#gok').onclick = () => { entry.guess = guess; save(); next(); }; } },
    { dur: 7, html: () => `<div class="s-label">Tu nota</div><div class="big tab ${low ? 'low' : ''}" id="num">0,0</div><div><span class="verdict ${low ? 'low' : ''}">${verdictTxt.toUpperCase()}</span></div>
        <p class="quote">Dijiste ${fmt(entry.guess ?? guess)}. ${Math.abs((entry.guess ?? guess) - r.score) <= 1 ? 'Te conoces bien.' : (entry.guess ?? guess) > r.score ? 'El ego te ha jugado una mala pasada.' : 'Te infravaloras. Un poco.'}</p>`,
      after: () => { haptic([30, 30, 12]); const el = $('#num'), t0 = performance.now(); const tick = (t) => { const k = Math.min(1, (t - t0) / 1100); el.textContent = fmt(r.score * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); }; reduced() ? (el.textContent = fmt(r.score)) : requestAnimationFrame(tick); } },
    { dur: 10, html: () => `<div class="s-label">La crítica</div><p class="quote">${words(r.review)}</p><p class="s-label" style="margin-top:6px">— El Crítico</p>` },
    { dur: 9, html: () => `<div class="s-label">El desglose</div><div class="stack" style="--g:14px">${Object.entries(r.categories).map(([k, v], i) => `<div class="cat"><span>${CATEGORY_LABELS[k]}</span><b>${fmt(v)}</b><div class="t"><i class="${v < 5 ? 'low' : ''}" style="--v:${v / 10};--d:${0.15 + i * 0.12}s"></i></div></div>`).join('')}</div>
        <div class="grid2" style="gap:18px"><div><div class="s-label">Lo que salvo</div><ul class="listed">${r.positives.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div><div><div class="s-label">Lo que no perdono</div><ul class="listed neg">${r.negatives.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div></div>` },
    { dur: 6, html: () => `<div class="s-label">Tu tipo de chef</div><div class="chef-card"><span class="idx">Nº ${String(ARCHETYPES.indexOf(arche) + 1).padStart(2, '0')} / ${ARCHETYPES.length}</span><div class="h-l">${esc(arche.name)}</div><p style="color:var(--ink2);font-size:18px">${esc(arche.desc)}</p></div>` },
    { dur: 7, html: () => `<div class="s-label">Para la próxima</div><p class="quote">${words(r.tip)}</p>` },
    { interactive: true, html: () => `<div class="s-label">Compártelo si te atreves</div><div style="text-align:center"><img id="prev" alt="Tarjeta para compartir" style="max-height:46dvh;max-width:100%;border-radius:22px;box-shadow:0 30px 60px -20px #000;opacity:.3;transition:opacity .4s"></div>
        <div class="stack interactive" style="--g:10px"><button class="btn btn--accent btn--block" id="sh">Compartir</button>
        <div class="row"><button class="btn btn--light" style="flex:1" id="sv">Guardar</button><button class="btn btn--light" style="flex:1" id="sq">Cuadrada</button></div>
        <button class="btn btn--block" style="background:rgb(255 255 255/.12)" data-go="#/camara">Otro plato</button></div>`,
      after: async () => {
        const blob = await buildShareCard({ ...entry, img: fullImgs[id] }, 'story'), p = $('#prev'); if (!p) return;
        p.src = URL.createObjectURL(blob); p.style.opacity = 1;
        $('#sh').onclick = async () => { haptic(); const s = await shareOrSave(blob, `roste-${id}.jpg`); if (s === 'saved') toast('Guardada en descargas'); };
        $('#sv').onclick = async () => { await shareOrSave(blob, `roste-${id}.jpg`, false); toast('Guardada'); };
        $('#sq').onclick = async () => { await shareOrSave(await buildShareCard({ ...entry, img: fullImgs[id] }, 'square'), `roste-${id}-cuadrada.jpg`, false); toast('Versión cuadrada guardada'); };
      } },
  ];

  view.innerHTML = `<div class="story" id="st"><div class="segs">${screens.map(() => '<i><b></b></i>').join('')}</div>
    <button class="close" aria-label="Cerrar" data-go="#/">${ico('x')}</button><div class="body" id="sb"></div><div class="tapl"></div><div class="tapr"></div></div>`;
  const st = $('#st'), segs = [...st.querySelectorAll('.segs i')];
  function show(i) {
    idx = Math.max(0, Math.min(screens.length - 1, i)); const sc = screens[idx];
    st.classList.remove('wait', 'paused');
    segs.forEach((s, k) => { s.className = k < idx ? 'done' : k === idx ? 'act' : ''; const b = s.firstChild; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; });
    const b = segs[idx].firstChild; b.style.setProperty('--dur', (sc.dur || 7) + 's'); segs[idx].style.setProperty('--dur', (sc.dur || 7) + 's');
    if (sc.interactive) st.classList.add('wait');
    const body = $('#sb'); body.style.animation = 'none'; void body.offsetWidth; body.style.animation = '';
    body.innerHTML = sc.html(); sc.after?.();
  }
  const next = () => (idx < screens.length - 1 ? show(idx + 1) : null), prev = () => show(idx - 1);
  st.addEventListener('animationend', (e) => { if (e.target.parentElement === segs[idx] && !screens[idx].interactive) next(); });
  const hold = (el, fn) => {
    el.addEventListener('pointerdown', () => { wasHold = false; holdT = setTimeout(() => { wasHold = true; st.classList.add('paused'); }, 200); });
    const end = () => { clearTimeout(holdT); st.classList.remove('paused'); };
    el.addEventListener('pointerup', () => { end(); if (!wasHold) fn(); });
    el.addEventListener('pointerleave', end); el.addEventListener('pointercancel', end);
  };
  hold($('.tapl'), prev); hold($('.tapr'), () => { if (!screens[idx].interactive) next(); });
  show(0);
}

/* ---------- Ranking ---------- */
function ranking() {
  const bots = [['Brasa', 8.2], ['Umami', 7.6], ['Sofrito', 6.9], ['Escabeche', 6.1]];
  const mine = S.history.length ? Math.max(...S.history.map((h) => h.result.score)) : null;
  const rows = bots.map(([n, s]) => ({ n: 'Chef IA · ' + n, s, bot: true }));
  if (mine != null) rows.push({ n: S.name + ' (tú)', s: mine, me: true });
  rows.sort((a, b) => b.s - a.s);
  view.innerHTML = `<div class="stack" style="--g:18px"><h1 class="h-xl">Ranking</h1>
    <div class="seg" role="tablist"><button role="tab" aria-selected="true">Semana</button><button role="tab" aria-selected="false">Mes</button><button role="tab" aria-selected="false">Siempre</button></div>
    <div class="card" style="padding:6px 18px">${rows.map((r, i) => `<div class="row-item"><span class="pos">${i + 1}</span>
      <div class="face" ${r.bot ? '' : 'style="background:var(--accent)"'}>${r.bot ? 'IA' : esc(S.name[0] || 'C').toUpperCase()}</div>
      <div><div style="font-weight:600">${esc(r.n)}</div>${r.bot ? '<span class="tag">IA</span>' : '<span class="label">Tu mejor plato</span>'}</div><span class="sc">${fmt(r.s)}</span></div>`).join('')}</div>
    <p class="label" style="text-align:center">Los chefs IA son de referencia, para retar. El ranking de personas reales se abre con el lanzamiento: ahora mismo no hay nadie más.</p></div>`;
  view.querySelectorAll('.seg button').forEach((b) => b.onclick = () => view.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-selected', x === b)));
}

/* ---------- Historial ---------- */
function historial() {
  const h = S.history;
  view.innerHTML = `<div class="stack" style="--g:18px"><h1 class="h-xl">Historial</h1>${h.length ? `
    <div class="grid2">${h.map((e) => `<button class="hist" data-go="#/resultado/${e.id}" aria-label="${esc(e.result.dish_name)}, nota ${fmt(e.result.score)}"><img src="${e.thumb}" alt=""><span class="sc tab ${e.result.score < 5 ? 'low' : ''}">${fmt(e.result.score)}</span></button>`).join('')}</div>`
    : `<div class="empty"><div class="ill">${ico('archive', 'icon')}</div><div class="h-m">Tu archivo está vacío.</div><p class="muted">Aquí irán todos tus platos y sus notas, para que veas cómo mejoras (o no).</p><button class="btn btn--accent" data-go="#/camara" style="margin-top:10px">Hacer la primera foto</button></div>`}</div>`;
}

/* ---------- Perfil ---------- */
function perfil() {
  const h = S.history, avg = h.length ? h.reduce((a, e) => a + e.result.score, 0) / h.length : null;
  const best = h.length ? Math.max(...h.map((e) => e.result.score)) : null;
  const CR = [['amable', 'Amable'], ['sincero', 'Sincero'], ['piedad', 'Sin piedad']];
  view.innerHTML = `<div class="stack" style="--g:20px"><div class="row"><div class="avatar" style="width:68px;height:68px;font-size:28px">${esc(S.name[0] || 'C').toUpperCase()}</div>
      <div style="flex:1"><h1 class="h-l">${esc(S.name)}</h1><button class="label" id="rn" style="text-decoration:underline">Cambiar nombre</button></div></div>
    <div class="grid2"><div class="stat"><span class="label">Platos</span><b>${h.length}</b></div><div class="stat"><span class="label">Nota media</span><b>${avg == null ? '—' : fmt(avg)}</b></div>
      <div class="stat"><span class="label">Mejor nota</span><b>${best == null ? '—' : fmt(best)}</b></div><div class="stat"><span class="label">Críticas</span><b>${S.credits}</b></div></div>
    <section class="stack" style="--g:10px"><h2 class="h-m">Crueldad del crítico</h2><div class="opt" id="cr">${CR.map(([k, l]) => `<button aria-pressed="${S.cruelty === k}" data-k="${k}">${l}</button>`).join('')}</div></section>
    <button class="btn btn--ghost btn--block" id="wipe">Borrar mis datos</button>
    <p class="label" style="text-align:center">Roste · versión de demostración. Todo se guarda solo en este dispositivo.</p></div>`;
  $('#rn').onclick = () => { const n = prompt('Tu nombre de chef', S.name); if (n && n.trim()) { S.name = n.trim().slice(0, 20); save(); perfil(); } };
  $('#cr').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.cruelty = b.dataset.k; save(); $('#cr').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
  $('#wipe').onclick = () => { if (confirm('¿Borrar todos tus platos y ajustes de este dispositivo?')) { Object.keys(localStorage).filter((k) => k.startsWith('roste.')).forEach((k) => localStorage.removeItem(k)); location.hash = '#/'; location.reload(); } };
}

go();
