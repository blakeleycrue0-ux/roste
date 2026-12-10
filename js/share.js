// Tarjeta para compartir: canvas 1080x1920 (stories) o 1080x1080 (feed).

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

function roundRect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function wrap(c, text, x, y, maxW, lh, maxLines = 4) {
  const words = text.split(' '); let line = ''; const lines = [];
  for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => c.fillText(l, x, y + i * lh));
  return Math.min(lines.length, maxLines) * lh;
}

export async function buildShareCard(entry, format = 'story') {
  const W = 1080, H = format === 'story' ? 1920 : 1080;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const r = entry.result, low = r.score < 5;
  await document.fonts.ready;
  c.fillStyle = '#0E0E0D'; c.fillRect(0, 0, W, H);

  const img = await loadImg(entry.img || entry.thumb);
  const px = 60, pw = W - 120;
  const ph = format === 'story' ? 900 : 560, py = format === 'story' ? 130 : 60;
  c.save(); roundRect(c, px, py, pw, ph, 56); c.clip();
  const s = Math.max(pw / img.width, ph / img.height);
  c.drawImage(img, px + (pw - img.width * s) / 2, py + (ph - img.height * s) / 2, img.width * s, img.height * s);
  c.restore();

  // correcciones en rojo sobre la foto
  r.annotations.forEach((a) => {
    const cx = px + a.x * pw, cy = py + a.y * ph, rad = a.r * pw;
    c.lineCap = 'round'; c.lineWidth = format === 'story' ? 9 : 6;
    c.strokeStyle = a.type === 'fallo' ? '#EA3B24' : '#fff';
    c.beginPath();
    if (a.type === 'fallo') c.ellipse(cx, cy, rad, rad * 0.9, -0.2, 0.3, Math.PI * 2 + 0.6);
    else { c.moveTo(cx - rad * 0.6, cy); c.lineTo(cx - rad * 0.1, cy + rad * 0.5); c.lineTo(cx + rad * 0.7, cy - rad * 0.5); }
    c.stroke();
  });

  const font = '"Geist", system-ui, sans-serif';
  const top = py + ph;
  if (format === 'story') {
    c.fillStyle = low ? '#FF6A55' : '#fff'; c.font = `650 300px ${font}`; c.textBaseline = 'alphabetic';
    c.fillText(r.score.toFixed(1).replace('.', ','), px - 8, top + 290);
    c.font = `700 40px ${font}`; const vw = c.measureText(r.verdict).width + 64;
    c.fillStyle = low ? '#EA3B24' : '#fff'; roundRect(c, W - px - vw, top + 120, vw, 80, 40); c.fill();
    c.fillStyle = low ? '#fff' : '#0E0E0D'; c.fillText(r.verdict, W - px - vw + 32, top + 174);
    c.fillStyle = '#fff'; c.font = `560 54px ${font}`;
    const hh = wrap(c, '“' + r.best_line + '”', px, top + 410, pw, 66, 4);
    c.fillStyle = 'rgb(255 255 255 / .55)'; c.font = `600 34px ${font}`; c.fillText('— El Crítico · ' + entry.chef, px, top + 410 + hh + 30);
    c.fillStyle = '#fff'; c.font = `650 60px ${font}`; c.fillText('Roste', px, H - 90);
    c.fillStyle = 'rgb(255 255 255 / .55)'; c.font = `500 32px ${font}`; c.textAlign = 'right';
    c.fillText(location.host || 'roste.app', W - px, H - 94); c.textAlign = 'left';
  } else {
    c.fillStyle = low ? '#FF6A55' : '#fff'; c.font = `650 230px ${font}`;
    c.fillText(r.score.toFixed(1).replace('.', ','), px - 6, top + 235);
    c.font = `560 40px ${font}`; c.fillStyle = '#fff';
    wrap(c, '“' + r.best_line + '”', px + 460, top + 110, pw - 460, 54, 4);
    c.fillStyle = 'rgb(255 255 255 / .55)'; c.font = `600 30px ${font}`; c.fillText('Roste · ' + (location.host || 'roste.app'), px, H - 60);
  }
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.92));
}

export async function shareOrSave(blob, name, share = true) {
  const file = new File([blob], name, { type: 'image/jpeg' });
  if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Mi crítica en Roste' }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancel'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'saved';
}
