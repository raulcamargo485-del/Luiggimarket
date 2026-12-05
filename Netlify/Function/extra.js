// Cuentas, perfil, detalle de publicación (galería + zoom + ubicación + contacto), reseñas, denuncias, mensajes y alarmas.
import { el, V, addHoneypot, captcha, parseKV, withEmoji, emojiBar, verified } from './security.js';
import { db, auth, acct, upload, cfg, getTok, setTok, useKey, authMsg } from './sb.js';
import { isEn, tx } from './i18n.js';
useKey('lm_utok');
const $ = s => document.querySelector(s), M = n => '$' + Number(n).toFixed(2);
const safe = u => /^https:\/\/res\.cloudinary\.com\//.test(u || '') ? u : '';
const okVideo = u => /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//.test(u);
const dlg = (...k) => { const d = $('#dlg'); d.oncancel = null; d.replaceChildren(...k, el('button', { onclick: () => d.close() }, 'Cerrar')); if (!d.open) d.showModal(); };
const say = (n, t, ok) => { n.textContent = t; n.className = ok ? 'ok' : 'err'; };
const maps = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
let ME = null;
const who = async () => (ME = getTok() ? await auth.user().catch(() => null) : null);
function lightbox(u) { const d = $('#lb'), im = el('img', { src: u, alt: '', class: 'zoom', onclick: () => im.classList.toggle('z2') }); d.replaceChildren(im, el('button', { class: 'x', onclick: () => d.close() }, '✕ Cerrar')); d.showModal(); }

// ---- Detalle de publicación ----
document.addEventListener('lm:detail', async e => {
  const p = e.detail, imgs = (p.images || []).map(safe).filter(Boolean); let i = 0;
  const big = el('img', { class: 'big', alt: p.name, onclick: () => lightbox(imgs[i]) }), show = n => { i = (n + imgs.length) % imgs.length; big.src = imgs[i]; };
  if (imgs.length) show(0);
  const seller = el('div'), rv = el('div'), msg = el('p'), acts = el('div', { class: 'tabs' });
  if (!p.seller_id && p.stock > 0) acts.append(el('button', { class: 'buy', onclick: () => { document.dispatchEvent(new CustomEvent('lm:add', { detail: p.id })); $('#dlg').close(); } }, 'Agregar al carrito'));
  dlg(el('h2', {}, p.name), imgs.length ? big : '', el('div', { class: 'ths' }, imgs.map((u, n) => el('img', { src: u, alt: '', class: 'th', onclick: () => show(n) }))),
    el('b', { class: 'pr' }, M(p.price)), p.location ? el('p', {}, '📍 ' + p.location + ' · ', el('a', { href: maps(p.location), target: '_blank', rel: 'noopener' }, 'Ver ubicación')) : '',
    el('p', {}, p.description || ''), Object.keys(p.details || {}).length ? el('ul', {}, Object.entries(p.details).map(([k, v]) => el('li', {}, el('b', {}, k + ': '), String(v)))) : '',
    el('div', {}, (p.videos || []).filter(okVideo).map(u => el('p', {}, el('a', { href: u, target: '_blank', rel: 'noopener' }, '▶ Ver video')))), acts, seller,
    el('h3', {}, 'Reseñas verificadas'), rv, reviewForm(p, msg), msg);
  try {
    if (p.seller_id) {
      const [s] = await db.sel('public_profiles', 'id=eq.' + encodeURIComponent(p.seller_id));
      if (s) {
        seller.append(s.scam_alert ? el('div', { class: 'alarm' }, '🚨 ALERTA: este perfil fue reportado y confirmado como estafador por el administrador. ' + (s.alert_note || '')) : '',
          el('div', { class: 'who' }, safe(s.photo_url) ? el('img', { src: safe(s.photo_url), alt: '' }) : '', el('span', {}, 'Publicado por ' + s.display_name + (s.location ? ' · ' + s.location : ''))));
        if (s.phone) acts.append(el('a', { class: 'buy', href: 'https://wa.me/' + s.phone.replace(/\D/g, '') + '?text=' + encodeURIComponent((isEn() ? 'Hi, I saw your listing on LuiggyMarket: ' : 'Hola, vi tu publicación en LuiggyMarket: ') + p.name), target: '_blank', rel: 'noopener' }, '💬 Contactar al vendedor'));
        await who(); if (ME?.id !== s.id) acts.append(el('button', { onclick: () => reportForm(p, s) }, '🚩 Reportar estafa'));
      }
    }
    const r = await db.sel('reviews', `select=author,stars,body&product_id=eq.${p.id}&approved=eq.true&order=id.desc&limit=20`);
    rv.replaceChildren(...(r.length ? r.map(x => el('div', { class: 'rv' }, '★'.repeat(x.stars) + ' · ' + x.author, el('div', {}, x.body || ''))) : [el('p', { class: 'd' }, 'Aún sin reseñas.')]));
  } catch { /* sin conexión */ }
});
function reviewForm(p, msg) {
  const f = el('form', { class: 'frm' }), hp = addHoneypot(f);
  const code = el('input', { placeholder: 'Código de tu pedido entregado (LM-2026-1000)', maxlength: '20', required: '' }), au = el('input', { placeholder: 'Tu nombre', maxlength: '60', required: '' });
  const st = el('select', {}, [5, 4, 3, 2, 1].map(n => el('option', { value: n }, '★'.repeat(n)))), tx = el('textarea', { placeholder: 'Tu opinión', maxlength: '800' });
  f.append(el('b', {}, 'Deja tu reseña'), code, au, st, withEmoji(tx), el('button', { class: 'buy' }, 'Publicar reseña'));
  f.onsubmit = async ev => {
    ev.preventDefault(); const c = code.value.trim().toUpperCase(); if (!V.code(c)) return say(msg, 'Código inválido.');
    try { await db.rpc('submit_review', { p_code: c, p_product: p.id, p_author: au.value.trim(), p_stars: +st.value, p_body: tx.value.trim(), p_honeypot: hp() }); say(msg, '¡Gracias! Tu reseña fue publicada.', 1); f.reset(); }
    catch (x) { say(msg, /duplicate|unique/i.test(x.message) ? 'Ya reseñaste este producto con ese pedido.' : x.message); }
  };
  return f;
}
// ---- Denuncia de estafa ----
function reportForm(p, s) {
  if (!ME) return access();
  const msg = el('p'), tx = el('textarea', { placeholder: 'Cuenta qué pasó: qué compraste, cuánto pagaste, cómo te contactaron…', maxlength: '1500', required: '' }), fi = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: '' });
  const go = el('button', { class: 'buy' }, 'Enviar denuncia'), f = el('form', { class: 'frm' }, el('p', {}, 'Reportando a: ', el('b', {}, s.display_name)), withEmoji(tx), el('label', {}, 'Pruebas: capturas o comprobantes (hasta 5)', fi), verified(fi), go);
  f.onsubmit = async ev => {
    ev.preventDefault(); const fs = [...fi.files]; if (fs.length > 5) return say(msg, 'Máximo 5 imágenes.'); if (tx.value.trim().length < 10) return say(msg, 'Describe lo ocurrido.');
    go.disabled = true;
    try { const evidence = []; for (const x of fs) evidence.push(await upload(x)); await db.ins('scam_reports', { reporter_id: ME.id, accused_id: s.id, product_id: p.id, description: tx.value.trim(), evidence }); say(msg, 'Denuncia enviada. El administrador te responderá en "Contacto con el administrador" y por tu correo o WhatsApp.', 1); }
    catch (x) { go.disabled = false; say(msg, /duplicate|unique/i.test(x.message) ? 'Ya tienes una denuncia abierta contra este perfil.' : x.message); }
  };
  dlg(el('h2', {}, '🚩 Reportar estafa'), el('p', { class: 'd' }, 'Solo el administrador ve tu denuncia. Si la comprueba, se activa una alarma visible para todos los usuarios.'), f, msg);
}
// ---- Contacto con el administrador ----
async function inbox() {
  if (!(await who())) return access();
  const list = el('div'), tx = el('textarea', { maxlength: '1000', placeholder: 'Escribe al administrador…' }), msg = el('p');
  const load = async () => { const m = await db.sel('messages', 'select=*&user_id=eq.' + ME.id + '&order=id.asc&limit=100'); list.replaceChildren(...(m.length ? m.map(x => el('div', { class: 'rv' }, el('b', {}, x.from_admin ? 'Administrador' : 'Tú'), el('div', {}, x.body))) : [el('p', { class: 'd' }, 'Sin mensajes todavía.')])); };
  dlg(el('h2', {}, 'Contacto con el administrador'), list, withEmoji(tx), el('button', { class: 'buy', onclick: async () => { const b = tx.value.trim(); if (!b) return; try { await db.ins('messages', { user_id: ME.id, from_admin: false, body: b }); tx.value = ''; load(); } catch (x) { say(msg, x.message); } } }, 'Enviar'), msg);
  load();
}
// ---- Alarmas de estafadores (solo cuentas registradas) ----
async function alerts() {
  const box = $('#alerts'); box.hidden = true; if (!getTok()) return;
  try {
    const a = await db.sel('scam_alerts', 'select=*&order=alert_at.desc'); if (!a.length) return;
    box.hidden = false; box.replaceChildren(el('span', {}, `🚨 Alerta de seguridad: ${a.length} perfil(es) confirmado(s) como estafador(es). `),
      el('button', { onclick: () => dlg(el('h2', {}, '🚨 Perfiles con alarma'), ...a.map(x => el('div', { class: 'alarm' }, el('div', { class: 'who' }, safe(x.photo_url) ? el('img', { src: safe(x.photo_url), alt: '' }) : '', el('b', {}, x.display_name)), el('p', {}, x.alert_note || '')))) }, 'Ver quiénes'));
  } catch { /* sin sesión válida */ }
}
// ---- Cuenta ----
$('#acctBtn').onclick = async () => { (await who()) ? profile(ME) : access(); };
$('#sellBtn').onclick = $('#acctBtn').onclick;
const USER_RE = /^[a-z0-9][a-z0-9._-]{2,19}$/;
const handle = u => (u.user_metadata?.username ? '@' + u.user_metadata.username : u.email);
function access(start = 'in', note = '') {
  const msg = el('p'), box = el('form', { class: 'frm' }), hp = addHoneypot(box), cap = captcha(box, cfg().turnstileSiteKey); let mode = start;
  const un = el('input', { placeholder: 'Ejemplo: maria_perez88', maxlength: '60', autocomplete: 'username', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', required: '' });
  const pw = el('input', { type: 'password', placeholder: 'Contraseña (mín. 8)', autocomplete: 'current-password', minlength: '8', maxlength: '72', required: '' });
  const pw2 = el('input', { type: 'password', placeholder: 'Repite la contraseña', autocomplete: 'new-password', maxlength: '72' });
  const hint = el('p', { class: 'd' }, 'Usuario: de 3 a 20 caracteres (letras, números, punto, guion o guion bajo). Sin espacios ni tildes.');
  const rl = el('select', {}, [['client', 'Quiero comprar (cuenta de cliente)'], ['seller', 'Quiero vender (cuenta de vendedor)']].map(([v, t]) => el('option', { value: v }, t)));
  const go = el('button', { class: 'buy' }, 'Entrar'), forgot = el('button', { type: 'button', onclick: () => recoverForm() }, '¿Olvidaste tu contraseña? Usa tu código de recuperación');
  const tabs = el('div', { class: 'tabs' }), tab = (m, t) => el('button', { type: 'button', class: 'tb', onclick: () => paint(m) }, t);
  tabs.append(tab('in', 'Entrar'), tab('up', 'Crear cuenta'));
  function paint(m) {
    mode = m; const up = m === 'up'; msg.textContent = ''; msg.className = '';
    hint.hidden = rl.parentNode.hidden = pw2.parentNode.hidden = !up; forgot.hidden = up;
    un.placeholder = up ? 'Ejemplo: maria_perez88' : 'Usuario (o correo antiguo). Ejemplo: maria_perez88';
    pw.autocomplete = up ? 'new-password' : 'current-password'; pw2.required = up; go.textContent = up ? 'Crear cuenta' : 'Entrar';
  }
  box.append(tabs, el('label', {}, 'Usuario', un), hint, el('label', {}, 'Tipo de cuenta', rl), el('label', {}, 'Contraseña', pw), el('label', {}, 'Confirmar contraseña', pw2), go, msg, forgot);
  box.onsubmit = async ev => {
    ev.preventDefault(); if (hp()) return; go.disabled = true;
    try {
      const u = un.value.trim();
      if (mode === 'up') {
        const n = u.toLowerCase();
        if (!USER_RE.test(n)) return say(msg, 'Usuario no válido: de 3 a 20 caracteres con letras, números, punto, guion o guion bajo. Sin espacios ni tildes. Ejemplo: maria_perez88');
        if (pw.value.length < 8) return say(msg, 'La contraseña debe tener al menos 8 caracteres.');
        if (pw.value !== pw2.value) return say(msg, 'Las contraseñas no coinciden.');
        const r = await acct.signup({ username: n, password: pw.value, password2: pw2.value, role: rl.value, website: hp() }, cap());
        return codeScreen('¡Cuenta creada!', r, async () => {
          if (r.session?.access_token) { setTok(r.session.access_token, r.session.refresh_token); await who(); alerts(); if (ME) return profile(ME, true); }
          access('in', 'Cuenta creada. Entra con tu usuario y contraseña.');
        });
      }
      if (!u || pw.value.length < 8) return say(msg, 'Escribe tu usuario y tu contraseña.');
      const email = u.includes('@') ? u : await acct.emailFor(u.toLowerCase());
      const s = await auth.password(email, pw.value); setTok(s.access_token, s.refresh_token); await who(); alerts(); profile(ME);
    } catch (x) {
      if (/not confirmed/i.test(x.message) && mode === 'in' && un.value.includes('@')) { try { await auth.resend(un.value.trim()); } catch { /* el botón «Reenviar código» lo reintenta */ } return codeStep(un.value.trim(), 'Tu correo aún no está confirmado: te enviamos un código nuevo.'); }
      say(msg, authMsg(x));
    }
    finally { go.disabled = false; }
  };
  dlg(el('h2', {}, 'Tu cuenta'), el('p', { class: 'd' }, 'Crea tu cuenta con usuario y contraseña. Al final recibes un código de recuperación para guardar: con él recuperas tu cuenta si olvidas la contraseña (sin depender del correo).'), box);
  paint(mode); if (note) say(msg, note, 1);
}
// Muestra UNA sola vez el código de recuperación; no deja continuar hasta que el usuario confirme que lo guardó
function codeScreen(title, r, done) {
  const d = $('#dlg'), code = el('div', { class: 'rcode', 'data-no-i18n': '' }, r.code), msg = el('p');
  const copy = el('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(r.code); say(msg, 'Código copiado.', 1); } catch { const g = document.createRange(); g.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(g); say(msg, 'Selecciona y copia el código manualmente.'); } } }, '📋 Copiar código');
  const save = el('button', { type: 'button', onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([`LuiggyMarket - código de recuperación\nUsuario: ${r.username}\nCódigo: ${r.code}\n\nGuárdalo en un lugar seguro. No lo compartas con nadie.\n`], { type: 'text/plain' })), download: 'luiggymarket-codigo-recuperacion.txt' }); document.body.append(a); a.click(); a.remove(); } }, '⬇️ Descargar .txt');
  const ck = el('input', { type: 'checkbox' }), ok = el('button', { class: 'buy', disabled: '' }, 'Continuar');
  ck.onchange = () => { ok.disabled = !ck.checked; };
  ok.onclick = () => { d.oncancel = null; done(); };
  dlg(el('h2', {}, title), el('p', {}, 'Este es tu código de recuperación. Se muestra una sola vez: guárdalo ahora (cópialo, descárgalo o anótalo).'), code, el('div', { class: 'tabs' }, copy, save), el('p', { class: 'd' }, 'Usuario: ' + r.username), el('p', { class: 'err' }, 'Sin este código no podrás recuperar tu cuenta si olvidas la contraseña. Nadie del equipo te lo puede mostrar de nuevo, solo generar uno nuevo desde tu perfil.'), el('label', {}, ck, ' Ya guardé mi código de recuperación'), ok, msg);
  [...d.children].filter(n => n.tagName === 'BUTTON' && n.textContent === 'Cerrar').forEach(n => { n.hidden = true; });
  d.oncancel = ev => ev.preventDefault();
}
// Recuperar la cuenta con usuario + código de recuperación → contraseña nueva + código nuevo
function recoverForm() {
  const msg = el('p'), f = el('form', { class: 'frm' }), hp = addHoneypot(f), cap = captcha(f, cfg().turnstileSiteKey);
  const un = el('input', { placeholder: 'Ejemplo: maria_perez88', maxlength: '60', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: '' });
  const cd = el('input', { placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX', maxlength: '40', autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', required: '' });
  const p1 = el('input', { type: 'password', placeholder: 'Contraseña nueva (mín. 8)', autocomplete: 'new-password', minlength: '8', maxlength: '72', required: '' }), p2 = el('input', { type: 'password', placeholder: 'Repite la contraseña nueva', autocomplete: 'new-password', maxlength: '72', required: '' });
  const go = el('button', { class: 'buy' }, 'Cambiar contraseña');
  f.append(el('label', {}, 'Usuario', un), el('label', {}, 'Código de recuperación', cd), el('label', {}, 'Contraseña nueva', p1), el('label', {}, 'Confirmar contraseña nueva', p2), go, msg, el('button', { type: 'button', onclick: () => access('in') }, '← Volver'));
  f.onsubmit = async ev => {
    ev.preventDefault(); if (hp()) return;
    if (p1.value.length < 8) return say(msg, 'La contraseña debe tener al menos 8 caracteres.'); if (p1.value !== p2.value) return say(msg, 'Las contraseñas no coinciden.');
    go.disabled = true;
    try { const r = await acct.recover({ username: un.value.trim().toLowerCase(), code: cd.value, password: p1.value, password2: p2.value, website: hp() }, cap()); codeScreen('Contraseña cambiada', { code: r.code, username: un.value.trim().toLowerCase() }, () => access('in', 'Contraseña cambiada. Entra con la nueva.')); }
    catch (x) { say(msg, x.message); } finally { go.disabled = false; }
  };
  dlg(el('h2', {}, 'Recuperar mi cuenta'), el('p', { class: 'd' }, 'Escribe tu usuario y el código de recuperación que guardaste al crear la cuenta. Después elige una contraseña nueva. Recibirás un código nuevo y el anterior dejará de servir.'), f);
}
// Perfil → generar un código nuevo (pide la contraseña actual)
function newCodeForm(u) {
  const msg = el('p'), pw = el('input', { type: 'password', placeholder: 'Tu contraseña actual', autocomplete: 'current-password', maxlength: '72', required: '' }), go = el('button', { class: 'buy' }, 'Generar código nuevo');
  const f = el('form', { class: 'frm' }, el('label', {}, 'Contraseña actual', pw), go, msg, el('button', { type: 'button', onclick: () => profile(u) }, '← Volver al perfil'));
  f.onsubmit = async ev => { ev.preventDefault(); go.disabled = true; try { const r = await acct.newcode(pw.value); codeScreen('Código nuevo', r, () => profile(u)); } catch (x) { say(msg, x.message); } finally { go.disabled = false; } };
  dlg(el('h2', {}, '🔑 Código de recuperación'), el('p', { class: 'd' }, 'Por seguridad nunca se vuelve a mostrar el código anterior. Si lo perdiste, genera uno nuevo: el anterior dejará de servir.'), f);
}
// Paso 2 del registro: código de verificación enviado al correo
function codeStep(email, note) {
  const msg = el('p'), code = el('input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '8', placeholder: 'Código del correo', required: '' });
  const f = el('form', { class: 'frm' }), ok = el('button', { class: 'buy' }, 'Verificar y continuar'), re = el('button', { type: 'button' }, 'Reenviar código');
  f.append(code, ok, re, msg); if (note) say(msg, note, 1);
  f.onsubmit = async ev => {
    ev.preventDefault(); const c = code.value.trim(); if (!/^\d{6,8}$/.test(c)) return say(msg, 'Escribe el código numérico que llegó a tu correo.'); ok.disabled = true;
    try { const s = await auth.verifySignup(email, c); setTok(s.access_token, s.refresh_token); await who(); alerts(); profile(ME, true); }
    catch (x) { ok.disabled = false; say(msg, /expired|invalid/i.test(x.message) ? 'Código incorrecto o vencido. Pide uno nuevo.' : authMsg(x)); }
  };
  re.onclick = async () => { re.disabled = true; try { await auth.resend(email); say(msg, 'Código reenviado. Revisa también spam.', 1); } catch (x) { say(msg, authMsg(x)); } setTimeout(() => { re.disabled = false; }, 60000); };
  dlg(el('h2', {}, 'Verifica tu correo'), el('p', { class: 'd' }, 'Enviamos un código a ' + email + '. Escríbelo para activar tu cuenta.'), el('p', { class: 'd' }, 'Si el correo trae un enlace en lugar del código, ábrelo: también activa tu cuenta.'), f);
}
async function profile(u, fresh) {
  let [p] = await db.sel('profiles', 'select=*&id=eq.' + u.id);
  if (!p) { await db.rpc('ensure_my_profile').catch(() => {}); [p] = await db.sel('profiles', 'select=*&id=eq.' + u.id); } // el perfil se crea solo si el registro no alcanzó a hacerlo
  if (!p) return dlg(el('h2', {}, 'Mi perfil'), el('p', { class: 'err' }, 'No encontramos tu perfil. Cierra sesión y vuelve a entrar; si sigue igual, avisa a la tienda.'), el('button', { onclick: async () => { await auth.logout(); setTok(null); $('#dlg').close(); } }, 'Cerrar sesión'));
  const msg = el('p'), f = el('form', { class: 'frm' }), nm = el('input', { value: p.display_name, maxlength: '60' }), ph = el('input', { value: p.phone || '', placeholder: 'WhatsApp (con código de país)', maxlength: '20', required: '' }), lc = el('input', { value: p.location || '', placeholder: 'Barrio, ciudad', maxlength: '120', required: '' }), bio = el('textarea', { maxlength: '500' }), pic = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  bio.value = p.bio || ''; let photo = p.photo_url || '';
  pic.onchange = async () => { try { photo = await upload(pic.files[0]); say(msg, 'Foto lista: guarda el perfil.', 1); } catch (x) { say(msg, x.message); } };
  const isS = p.role === 'seller';
  f.append(p.profile_done ? '' : el('p', { class: 'err' }, (fresh ? '¡Cuenta verificada! ' : '') + 'Crea tu perfil de ' + (isS ? 'vendedor' : 'cliente') + ': completa nombre, WhatsApp y ubicación' + (isS ? ' y sube tu foto' : '') + '.'), el('p', { class: 'd' }, 'Tipo de cuenta: ' + (isS ? 'Vendedor' : 'Cliente')), el('div', { class: 'who' }, safe(photo) ? el('img', { src: safe(photo), alt: '' }) : '', el('span', {}, handle(u))), el('label', {}, 'Nombre público', nm), el('label', {}, 'Foto de perfil', pic), verified(pic), el('label', {}, 'WhatsApp (para que te contacten)', ph), el('label', {}, 'Ubicación', lc), el('label', {}, 'Acerca de ti', bio), emojiBar(bio), el('button', { class: 'buy' }, 'Guardar perfil'));
  f.onsubmit = async ev => { ev.preventDefault(); try { await db.upd('profiles', p.id, { display_name: nm.value.trim(), phone: ph.value.trim() || null, location: lc.value.trim() || null, bio: bio.value.trim() || null, photo_url: photo || null }); const [q] = await db.sel('profiles', 'select=profile_done&id=eq.' + p.id); if (q?.profile_done && !p.profile_done) return profile(u); say(msg, q?.profile_done ? 'Perfil guardado.' : (isS ? 'Guardado. Para vender falta tu foto, WhatsApp o ubicación.' : 'Guardado. Falta tu WhatsApp o ubicación.'), q?.profile_done); } catch (x) { say(msg, x.message); } };
  let nNew = 0; try { nNew = (await db.sel('broadcast_feed', 'select=id&my_action=is.null')).length; } catch { /* sin difusión aún */ }
  const out = el('button', { onclick: async () => { await auth.logout(); setTok(null); $('#alerts').hidden = true; $('#dlg').close(); } }, 'Cerrar sesión');
  dlg(el('h2', {}, 'Mi perfil'), f, msg, el('button', { onclick: inbox }, '✉️ Contacto con el administrador'), el('button', { onclick: () => newCodeForm(u) }, '🔑 Código de recuperación'), el('button', { onclick: () => difusion(p) }, '📣 Difusión' + (nNew ? ` (${nNew})` : '')), await accountBox(p, u), out);
}
// ---- Difusión: hojas de vida (bandeja privada + recomendaciones) ----
async function difusion(p) {
  const bandeja = el('div'), mia = el('div', { hidden: '' }), msg = el('p');
  const tabs = el('div', { class: 'tabs' }, el('button', { type: 'button', onclick: () => { bandeja.hidden = false; mia.hidden = true; } }, '📥 Bandeja'), el('button', { type: 'button', onclick: () => { bandeja.hidden = true; mia.hidden = false; } }, '📄 Mi hoja de vida'));
  dlg(el('h2', {}, '📣 Difusión'), el('p', { class: 'd' }, 'Aquí solo se publican hojas de vida. Llegan a la bandeja privada de todos los usuarios y cada uno decide si te recomienda.'), tabs, bandeja, mia, msg);
  const loadFeed = async () => {
    const r = await db.sel('broadcast_feed', 'select=*');
    bandeja.replaceChildren(...(r.length ? r.map(x => {
      const note = el('input', { maxlength: '140', placeholder: 'Comentario opcional (máx. 140) 😊' }), m = el('p'), act = el('div');
      const call = (fn, a) => async () => { try { await db.rpc(fn, a); loadFeed(); } catch (e) { say(m, e.message); } };
      if (x.my_action === 'recommend') act.append(el('p', { class: 'ok' }, '✅ Ya la recomendaste'), el('button', { type: 'button', onclick: call('broadcast_unreact', { p_id: x.id }) }, 'Quitar recomendación'));
      else act.append(withEmoji(note), el('button', { type: 'button', class: 'buy', onclick: async () => { try { await db.rpc('broadcast_react', { p_id: x.id, p_action: 'recommend', p_note: note.value.trim() || null }); loadFeed(); } catch (e) { say(m, e.message); } } }, '👍 Recomendar'), el('button', { type: 'button', onclick: call('broadcast_react', { p_id: x.id, p_action: 'dismiss' }) }, 'Descartar'));
      return el('div', { class: 'rv' }, el('div', { class: 'who' }, safe(x.photo_url) ? el('img', { src: safe(x.photo_url), alt: '' }) : '', el('b', {}, x.display_name), el('span', { class: 'd' }, x.location ? ' · ' + x.location : '')),
        el('b', {}, x.headline), x.body ? el('p', {}, x.body) : '', x.contact ? el('p', {}, '📞 ' + x.contact) : '',
        el('div', { class: 'ths' }, (x.images || []).map(safe).filter(Boolean).map(u => el('img', { src: u, alt: '', class: 'th', onclick: () => lightbox(u) }))), el('p', { class: 'd' }, `👍 ${x.recs} recomendación(es)`), act, m);
    }) : [el('p', { class: 'd' }, 'No hay hojas de vida nuevas por ahora.')]));
  };
  const loadMine = async () => {
    const r = await db.sel('broadcasts', 'select=*&author_id=eq.' + p.id + '&order=id.desc'), lab = { pending: '⏳ En revisión', approved: '✅ Difundida', rejected: '❌ Rechazada' };
    const items = await Promise.all(r.map(async x => {
      const recs = x.status === 'approved' ? await db.rpc('broadcast_recs', { p_id: x.id }).catch(() => []) : [];
      return el('div', { class: 'rv' }, el('b', {}, x.headline), el('p', { class: 'd' }, `${lab[x.status]} · ${new Date(x.created_at).toLocaleDateString()} · ${recs.length} recomendación(es)`),
        ...recs.map(c => el('p', {}, '👍 ' + c.display_name + (c.note ? ': ' + c.note : ''))),
        el('button', { type: 'button', onclick: async () => { if (confirm('¿Eliminar esta hoja de vida?')) { try { await db.del('broadcasts', x.id); loadMine(); } catch (e) { say(msg, e.message); } } } }, 'Borrar'));
    }));
    const f = el('form', { class: 'frm' }), hl = el('input', { maxlength: '100', minlength: '5', required: '', placeholder: 'Una frase con emoji: Contador con 5 años de experiencia 💼' }), bd = el('textarea', { maxlength: '1500', placeholder: 'Resumen: estudios, experiencia, habilidades…' }), ct = el('input', { maxlength: '80', placeholder: 'Contacto opcional (WhatsApp o correo)' }), im = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: '' }), go = el('button', { class: 'buy' }, 'Publicar y difundir');
    f.append(el('h3', {}, 'Publicar mi hoja de vida'), el('label', {}, 'Frase que te describe', hl), emojiBar(hl), withEmoji(bd), ct, el('label', {}, 'Hoja de vida como imagen (1 a 5 páginas: foto o escaneo)', im), verified(im), go);
    f.onsubmit = async ev => {
      ev.preventDefault(); const fs = [...im.files]; if (!fs.length || fs.length > 5) return say(msg, 'Sube de 1 a 5 imágenes de tu hoja de vida.'); go.disabled = true;
      try { const images = []; for (const x of fs) images.push(await upload(x)); await db.ins('broadcasts', { headline: hl.value.trim(), body: bd.value.trim() || null, contact: ct.value.trim() || null, images }); say(msg, 'Enviada. Se difundirá cuando el administrador la apruebe (o al instante si no pide revisión).', 1); loadMine(); }
      catch (x) { go.disabled = false; say(msg, x.message); }
    };
    mia.replaceChildren(...(items.length ? items : [el('p', { class: 'd' }, 'Aún no has difundido tu hoja de vida.')]), f);
  };
  try { await Promise.all([loadFeed(), loadMine()]); } catch (x) { say(msg, 'Ejecuta el SQL v11 (schema.sql) en Supabase: ' + x.message); }
}
async function accountBox(p, u) {
  if (p.role === 'seller') return p.profile_done ? sellerBox(p) : el('p', { class: 'd' }, 'Completa tu perfil de vendedor para poder publicar.');
  const m = el('p'), b = el('button', { class: 'buy', onclick: async () => { try { await db.rpc('set_my_role', { p_role: 'seller' }); profile(u); } catch (x) { say(m, x.message); } } }, '＋ Quiero vender');
  return el('div', {}, el('h3', {}, '¿Quieres vender?'), el('p', { class: 'd' }, 'Para pasar a vendedor necesitas foto, WhatsApp y ubicación en tu perfil.'), b, m);
}
async function sellerBox(p) {
  const cats = await db.sel('categories', 'select=id,name,name_en&active=eq.true&order=id'), mine = await db.sel('products', 'select=id,name,status,price,stock&seller_id=eq.' + p.id + '&order=id.desc');
  const msg = el('p'), f = el('form', { class: 'frm' }), F = {};
  const inp = (l, k, t = 'text', v = '') => { F[k] = el('input', { type: t, required: '', maxlength: '120', value: v, ...(t === 'number' ? { min: '0', step: '0.01' } : {}) }); f.append(el('label', {}, l, F[k])); };
  inp('¿Qué vendes?', 'name'); inp('Precio', 'price', 'number'); inp('Cantidad disponible', 'stock', 'number', '1'); inp('Ubicación (barrio, ciudad)', 'loc', 'text', p.location || '');
  F.cat = el('select', {}, [['', '—'], ...cats.map(c => [c.id, (isEn() && c.name_en) || c.name])].map(([v, t]) => el('option', { value: v }, t)));
  F.desc = el('textarea', { placeholder: 'Descripción', maxlength: '2000' }); F.kv = el('textarea', { placeholder: 'Detalles técnicos, una línea por dato:\nMarca: Samsung\nGarantía: 6 meses' }); F.vid = el('textarea', { placeholder: 'Videos (YouTube o Vimeo), una URL por línea (máx. 5)' });
  F.img = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: '' });
  f.append(el('label', {}, 'Categoría', F.cat), withEmoji(F.desc), withEmoji(F.kv), el('label', {}, 'Fotos (hasta 10)', F.img), verified(F.img), F.vid, el('button', { class: 'buy' }, 'Publicar'));
  f.onsubmit = async ev => {
    ev.preventDefault(); if (!p.phone) return say(msg, 'Primero agrega tu WhatsApp en el perfil para que los compradores te contacten.');
    const files = [...F.img.files]; if (files.length > 10) return say(msg, 'Máximo 10 fotos.');
    const videos = F.vid.value.split('\n').map(s => s.trim()).filter(Boolean); if (videos.length > 5 || videos.some(v => !okVideo(v))) return say(msg, 'Videos: solo URLs https de YouTube o Vimeo (máx. 5).');
    try {
      const images = []; for (const x of files) images.push(await upload(x));
      await db.ins('products', { name: F.name.value.trim(), price: +F.price.value, stock: parseInt(F.stock.value || 1), category_id: F.cat.value ? +F.cat.value : null, description: F.desc.value.trim(), location: F.loc.value.trim(), details: parseKV(F.kv.value), videos, images });
      say(msg, 'Enviado. Aparecerá en la tienda cuando el administrador lo apruebe.', 1); f.reset();
    } catch (x) { say(msg, x.message); }
  };
  const lab = { pending: 'En revisión', approved: 'Publicado', rejected: 'Rechazado' };
  return el('div', {}, el('h3', {}, 'Mis publicaciones'), ...mine.map(m => el('p', {}, `${m.name} · ${M(m.price)} · ${lab[m.status]} `, el('button', { type: 'button', onclick: async () => { const pr = prompt(tx('Nuevo precio ($):', 'New price ($):'), m.price); if (pr === null) return; const st = prompt(tx('Stock disponible (0 = vendido):', 'Available stock (0 = sold):'), m.stock ?? 1); if (st === null) return; try { await db.rpc('update_my_product', { p_id: m.id, p_price: +pr, p_stock: parseInt(st) }); profile(await who()); } catch (x) { alert(x.message); } } }, 'Editar precio/stock'), ' ', el('button', { type: 'button', onclick: async () => { if (confirm('¿Eliminar?')) { await db.del('products', m.id); profile(await who()); } } }, 'Borrar'))), el('h3', {}, 'Vender algo'), f, msg);
}
// Enlace del correo de confirmación (si la plantilla trae enlace en vez de código): Supabase vuelve con la sesión en el #hash
(async () => {
  const h = new URLSearchParams(location.hash.slice(1)); if (!h.has('access_token') && !h.has('error_code')) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (h.get('access_token')) { setTok(h.get('access_token'), h.get('refresh_token')); await who(); if (ME) { alerts(); profile(ME, true); } }
  else dlg(el('h2', {}, 'Verifica tu correo'), el('p', { class: 'err' }, 'El enlace venció o ya se usó. Crea la cuenta de nuevo para recibir otro código.'));
})();
alerts();
