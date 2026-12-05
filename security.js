// LuiggyMarket · security.js — sanitización, validación, anti-bots, sesión
export const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function el(tag, props = {}, ...kids) { // crea nodos SIN innerHTML
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k === 'class' ? n.className = v : k.startsWith('on') ? n.addEventListener(k.slice(2), v) : n.setAttribute(k, v);
  kids.flat().forEach(c => n.append(c instanceof Node ? c : document.createTextNode(String(c ?? ''))));
  return n;
}
export const setText = (node, t) => { node.textContent = t; };
export const V = {
  phone: s => /^[0-9+() -]{7,20}$/.test(s),
  email: s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s) && s.length <= 120,
  account: s => /^[0-9-]{4,30}$/.test(s),
  name: s => s.trim().length >= 2 && s.length <= 100,
  code: s => /^LM-\d{4}-\d{3,8}$/.test(s),
};
export const mask = acct => '****' + String(acct).slice(-4);
// Honeypot: campo invisible que los humanos no llenan
export function addHoneypot(form) {
  const h = el('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'hp' });
  form.append(h); return () => h.value;
}
// Límite de intentos de login (cliente; complementar con Turnstile + rate-limit de Supabase Auth)
export const LoginLimiter = {
  key: 'lm_login_fail',
  blocked() { const d = JSON.parse(sessionStorage.getItem(this.key) || '{"n":0,"t":0}'); return d.n >= 5 && Date.now() - d.t < 15 * 60e3; },
  fail() { const d = JSON.parse(sessionStorage.getItem(this.key) || '{"n":0}'); sessionStorage.setItem(this.key, JSON.stringify({ n: d.n + 1, t: Date.now() })); },
  reset() { sessionStorage.removeItem(this.key); }
};
// Comprobante: valida MIME REAL por firma (magic bytes) y tamaño ≤ 5 MB
export async function validateImage(file, max = 5 * 1024 * 1024) {
  if (file.size > max) return false;
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47;
  const jpg = b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF;
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return png || jpg || webp;
}
// Auto-logout por inactividad (30 min) + limpieza total de almacenamiento
export function inactivityLogout(signOut, ms = 30 * 60e3) {
  let t; const go = async () => { try { await signOut(); } finally { sessionStorage.clear(); Object.keys(localStorage).forEach(k => k !== 'lm_cfg' && !k.startsWith('lm_q') && localStorage.removeItem(k)); location.reload(); } };
  const reset = () => { clearTimeout(t); t = setTimeout(go, ms); };
  ['click', 'keydown', 'mousemove', 'touchstart'].forEach(ev => addEventListener(ev, reset, { passive: true })); reset();
}
// --- v2: captcha Turnstile (opcional), detalles técnicos clave:valor ---
export function captcha(parent, key) {
  if (!key) return () => '';
  let t = ''; const d = el('div'); parent.append(d);
  const go = () => window.turnstile.render(d, { sitekey: key, callback: v => { t = v; } });
  if (window.turnstile) go(); else { const s = el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit' }); s.onload = go; document.head.append(s); }
  return () => t;
}
export const parseKV = s => Object.fromEntries(String(s).split('\n').map(l => { const n = l.indexOf(':'); return n > 0 ? [l.slice(0, n).trim().slice(0, 60), l.slice(n + 1).trim().slice(0, 200)] : null; }).filter(a => a && a[0] && a[1]));
export const kvText = o => Object.entries(o || {}).map(([k, v]) => k + ': ' + v).join('\n');
// --- v7: análisis de imágenes y emojis ---
// Análisis local: firma real, fin de archivo limpio (sin datos ocultos), sin firmas de código/ejecutables,
// decodificación real y re-codificación (borra metadatos/GPS y cualquier carga adjunta). Devuelve una frase + emoji.
const SIGS = ['<script', '<?php', '<html', '<svg', '<iframe', 'javascript:', 'onerror=', 'powershell', 'cmd.exe', '/bin/sh', '%pdf-', 'this program cannot be run in dos mode', 'tvqqaama'];
const SEEN = new WeakMap();
export async function analyzeImage(file, max = 5 * 1024 * 1024) {
  if (SEEN.has(file)) return SEEN.get(file);
  const done = r => (SEEN.set(file, r), r), bad = phrase => done({ ok: false, emoji: '🚫', phrase });
  try {
    if (file.size > max) return bad('Imagen rechazada: pesa más de 5 MB');
    if (!(await validateImage(file, max))) return bad('Imagen rechazada: no es un JPG, PNG o WebP real');
    const b = new Uint8Array(await file.arrayBuffer()), t = b.length;
    let clean;
    if (b[0] === 0xFF) { let e = t; while (e > 2 && b[e - 1] === 0) e--; clean = b[e - 2] === 0xFF && b[e - 1] === 0xD9; }
    else if (b[0] === 0x89) clean = String.fromCharCode(...b.slice(t - 8, t - 4)) === 'IEND';
    else clean = new DataView(b.buffer).getUint32(4, true) + 8 === t;
    if (!clean) return bad('Imagen rechazada: tiene datos ocultos al final del archivo');
    const txt = new TextDecoder('latin1').decode(b).toLowerCase();
    if (SIGS.some(s => txt.includes(s))) return bad('Imagen rechazada: contiene código sospechoso');
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) return bad('Imagen rechazada: está dañada');
    if (bmp.width > 8000 || bmp.height > 8000 || bmp.width * bmp.height > 40e6) { bmp.close?.(); return bad('Imagen rechazada: dimensiones excesivas'); }
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h); bmp.close?.();
    const blob = await new Promise(r => c.toBlob(r, 'image/webp', 0.85));
    if (!blob) return bad('Imagen rechazada: no se pudo procesar');
    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    return done({ ok: true, emoji: '🛡️', phrase: `Imagen verificada y limpia (${w}×${h})`, file: new File([blob], 'img.' + ext, { type: blob.type }) });
  } catch { return bad('Imagen rechazada: no se pudo analizar'); }
}
// Muestra bajo un campo de archivos el resultado del análisis de cada imagen
export function verified(input) {
  const out = el('div');
  input.addEventListener('change', async () => { out.replaceChildren(); for (const f of input.files) { const a = await analyzeImage(f); out.append(el('p', { class: a.ok ? 'ok vf' : 'err vf' }, `${a.emoji} ${f.name}: ${a.phrase}`)); } });
  return out;
}
export const EMOJI = ['😀', '😂', '😊', '😍', '😎', '🤝', '👍', '👏', '🙏', '💪', '🔥', '✨', '🎉', '❤️', '💼', '📄', '🎓', '🛠️', '📦', '🛒', '🏠', '📍', '📱', '💻', '🚗', '👕', '🍎', '🌟', '✅', '⚠️', '❓', '💬', '📞', '🕒', '💰', '🚚'];
export function emojiBar(input) {
  const bar = el('div', { class: 'emo' });
  EMOJI.forEach(e => bar.append(el('button', { type: 'button', class: 'emo-b', 'aria-label': 'Emoji ' + e, onclick: () => {
    const s = input.selectionStart ?? input.value.length, t = input.selectionEnd ?? s, max = +input.getAttribute('maxlength') || 1e9, v = input.value.slice(0, s) + e + input.value.slice(t);
    if (v.length > max) return; input.value = v; input.focus(); input.setSelectionRange(s + e.length, s + e.length); input.dispatchEvent(new Event('input'));
  } }, e)));
  return bar;
}
export const withEmoji = input => el('div', {}, input, emojiBar(input));
