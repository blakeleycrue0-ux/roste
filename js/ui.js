/* ==========================================================================
   ROSTE · ui.js
   Utilidades de interfaz compartidas: tema, háptica, repetición de
   animaciones y máquina de escribir. Sin dependencias.
   ========================================================================== */

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Vibración háptica discreta (ignorada si el dispositivo no la soporta). */
export function haptic(pattern = 12) {
  if ('vibrate' in navigator && !prefersReducedMotion()) navigator.vibrate(pattern);
}

/** Aplica y recuerda el tema: 'light' (por defecto) o 'dark'. */
export function setTheme(theme) {
  const t = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('roste.theme', t); } catch { /* modo privado */ }
  return t;
}
export function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem('roste.theme'); } catch { /* sin storage */ }
  return setTheme(saved || 'light');
}

/**
 * Reinicia una animación CSS que depende de una clase.
 * Quita la clase, fuerza reflujo y la vuelve a poner.
 */
export function replay(el, cls) {
  el.classList.remove(cls);
  void el.getBoundingClientRect(); // fuerza reflujo para reiniciar la animación
  el.classList.add(cls);
}

/**
 * Escribe un texto como una máquina de escribir.
 * Devuelve una promesa que se resuelve al terminar. Con movimiento reducido
 * muestra el texto entero de golpe.
 */
export function typewriter(el, text, { speed = 28, caret = true } = {}) {
  el.textContent = '';
  if (prefersReducedMotion()) { el.textContent = text; return Promise.resolve(); }
  const node = document.createTextNode('');
  const cursor = document.createElement('span');
  cursor.className = 'caret';
  cursor.setAttribute('aria-hidden', 'true');
  el.append(node);
  if (caret) el.append(cursor);
  el.setAttribute('aria-label', text); // lectores de pantalla leen el texto completo
  return new Promise((resolve) => {
    let i = 0;
    const tick = () => {
      i += 1;
      node.data = text.slice(0, i);
      // pausa un poco más tras signos de puntuación, como una máquina real
      const last = text[i - 1];
      const wait = /[.,;:!?]/.test(last) ? speed * 6 : speed * (0.6 + Math.random() * 0.9);
      if (i < text.length) setTimeout(tick, wait); else resolve();
    };
    tick();
  });
}
