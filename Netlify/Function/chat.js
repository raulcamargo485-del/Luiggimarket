// LuiggyMarket · chat.js — Chat público + chats privados (con consentimiento) + stickers y fotos.
// Todo se escribe con el servidor como juez: las funciones de Supabase (chat_post, dm_send…) validan, filtran y limitan.
import { el, emojiBar } from './security.js';
import { db, auth, upload, getTok, useKey } from './sb.js';
useKey('lm_utok');
const $ = s => document.querySelector(s);
const safe = u => /^https:\/\/res\.cloudinary\.com\//.test(u || '') ? u : '';
const thumb = (u, w) => safe(u).replace('/upload/f_auto,q_auto/', `/upload/f_auto,q_auto,w_${w}/`);
const hhmm = t => { try { return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const on = v => v === undefined || v === null ? true : !(v === false || v === 'false' || v === 0 || v === '0');
const friendly = x => {
  const m = String(x?.message || x || '');
  if (/relation|does not exist|schema cache|could not find|PGRST|404/i.test(m + (x?.code || ''))) return 'El chat aún no está activado en la base de datos: ejecuta el SQL más reciente desde el CMS.';
  if (x?.status === 401 || /jwt|not authenticated/i.test(m)) return 'Tu sesión venció. Cierra sesión y vuelve a entrar.';
  return m || 'No se pudo completar la acción.';
};
const say = (n, t, ok) => { n.textContent = t || ''; n.className = 'cs ' + (ok ? 'ok' : 'err'); };
let ME = null, MY = {}, STOPS = [], stickersCache = null, bgTimer = null, noDb = false;

function zoom(u) {
  const d = $('#lb'), im = el('img', { src: u, alt: '', class: 'zoom', onclick: () => im.classList.toggle('z2') });
  d.replaceChildren(im, el('button', { class: 'x', onclick: () => d.close() }, '✕')); d.showModal();
}
const avatar = p => safe(p.photo_url)
  ? el('img', { class: 'av', src: thumb(p.photo_url, 80), alt: '', loading: 'lazy' })
  : el('span', { class: 'av', 'data-no-i18n': '' }, p.avatar_emoji || (String(p.display_name || '').trim().charAt(0).toUpperCase() || '🙂'));
const badge = n => { const b = $('#chatBtn'); if (b) b.textContent = '💬 Chat' + (n ? ` (${n})` : ''); };
const stopAll = () => { STOPS.forEach(f => { try { f(); } catch { /* nada */ } }); STOPS = []; };

// ---------- Sala (la usan el chat público y cada chat privado) ----------
function room(cfg) {
  const list = el('div', { class: 'cmsgs', role: 'log', 'aria-live': 'polite' }), st = el('p', { class: 'cs' });
  const inp = el('input', { maxlength: '500', placeholder: 'Escribe un mensaje…', autocomplete: 'off', 'aria-label': 'Mensaje' });
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: '' });
  const emo = emojiBar(inp); emo.hidden = true;
  const pick = el('div', { class: 'cpick', hidden: '' });
  let sig = '', busy = false, sending = false, alive = true, firstDone = false;

  const bubble = m => {
    const mine = ME && m.author_id === ME.id, body = [];
    if (m.kind === 'sticker') body.push(el('img', { class: 'cst', src: thumb(m.image_url, 256), alt: 'sticker', loading: 'lazy' }));
    else if (m.kind === 'photo') body.push(el('img', { class: 'cph', src: thumb(m.image_url, 600), alt: 'foto', loading: 'lazy', onclick: () => zoom(safe(m.image_url)) }));
    if (m.body) body.push(el('div', { class: 'ctx' }, m.body));
    const acts = el('div', { class: 'cact' });
    if (m.kind === 'sticker' && !mine) acts.append(el('button', { type: 'button', onclick: async e => { try { await db.rpc('sticker_add', { p_url: m.image_url }); stickersCache = null; e.target.textContent = '✅ Guardado'; e.target.disabled = true; } catch (x) { say(st, friendly(x)); } } }, '⭐ Guardar sticker'));
    if (cfg.dm && !mine) acts.append(el('button', { type: 'button', onclick: () => cfg.dm(m.author_id) }, '💬 Chat privado'));
    if (cfg.del && mine) acts.append(el('button', { type: 'button', 'aria-label': 'Borrar', onclick: async () => { if (!confirm('¿Borrar este mensaje?')) return; try { await cfg.del(m.id); await poll(true); } catch (x) { say(st, friendly(x)); } } }, '🗑'));
    return el('div', { class: 'cm' + (mine ? ' me' : '') }, avatar(m),
      el('div', { class: 'cb' }, el('div', { class: 'ch' }, el('b', { 'data-no-i18n': '' }, m.display_name || '…'), m.is_seller ? '🏪' : '', m.scam_alert ? '🚨' : '', el('span', { class: 'ct' }, hhmm(m.created_at))), ...body, acts));
  };
  const render = rows => {
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 90;
    list.replaceChildren(...rows.map(bubble));
    if (!firstDone || near) list.scrollTop = list.scrollHeight;
    firstDone = true;
  };
  async function poll(force) {
    if (!alive || busy || (document.hidden && !force)) return; busy = true;
    try {
      const rows = (await db.sel(cfg.view, 'select=*&order=id.desc&limit=60' + (cfg.extra || ''))).reverse(), s = rows.map(r => r.id).join(',');
      if (s !== sig) { sig = s; if (rows.length) { render(rows); cfg.onRows?.(rows); } else list.replaceChildren(el('p', { class: 'd' }, 'Aún no hay mensajes. ¡Escribe el primero!')); }
      if (!st.classList.contains('keep')) say(st, '');
    } catch (x) { say(st, friendly(x)); } finally { busy = false; }
  }
  async function go(kind, body, image) {
    if (sending) return; sending = true;
    try { await cfg.send(kind, body, image); inp.value = ''; say(st, ''); await poll(true); list.scrollTop = list.scrollHeight; }
    catch (x) { say(st, friendly(x)); } finally { sending = false; }
  }
  const form = el('form', { class: 'cform', autocomplete: 'off' });
  const bEmo = el('button', { type: 'button', 'aria-label': 'Emojis', onclick: () => { emo.hidden = !emo.hidden; } }, '😀');
  const bImg = el('button', { type: 'button', 'aria-label': 'Foto', onclick: () => file.click() }, '📷');
  const bStk = el('button', { type: 'button', 'aria-label': 'Stickers', onclick: async () => {
    pick.hidden = !pick.hidden; if (pick.hidden) return;
    pick.replaceChildren(el('p', { class: 'd' }, 'Cargando…'));
    try {
      stickersCache = await db.sel('user_stickers', 'select=id,image_url&order=id.desc');
      pick.replaceChildren(...(stickersCache.length
        ? stickersCache.map(x => el('button', { type: 'button', class: 'stk', 'aria-label': 'sticker', onclick: () => { pick.hidden = true; go('sticker', null, x.image_url); } }, el('img', { src: thumb(x.image_url, 96), alt: '' })))
        : [el('p', { class: 'd' }, 'Aún no tienes stickers. Súbelos en la pestaña 🎭 Stickers o guarda los de otros con ⭐.')]));
    } catch (x) { pick.replaceChildren(el('p', { class: 'err' }, friendly(x))); }
  } }, '🎭');
  form.append(bEmo, bImg, bStk, inp, el('button', { class: 'buy', type: 'submit' }, 'Enviar'), file);
  form.onsubmit = ev => { ev.preventDefault(); const t = inp.value.trim(); if (t) go('text', t); };
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    say(st, 'Subiendo foto…', 1);
    try { const u = await upload(f); await go('photo', inp.value.trim() || null, u); } catch (x) { say(st, friendly(x)); }
  };
  const timer = setInterval(() => poll(), 5000);
  STOPS.push(() => { alive = false; clearInterval(timer); });
  poll(true);
  return { node: el('div', { class: 'croom' }, list, st, pick, emo, form), poll };
}

// ---------- Marco del diálogo ----------
function frame(active, setTab) {
  const d = $('#chatDlg'), tabs = el('div', { class: 'ctabs' });
  [['public', '🌐 Público'], ['private', '🔒 Privados'], ['stickers', '🎭 Stickers']].forEach(([k, t]) => tabs.append(el('button', { type: 'button', class: k === active ? 'on' : '', onclick: () => setTab(k) }, t)));
  const body = el('div', { class: 'cbody' });
  d.replaceChildren(el('div', { class: 'chead' }, el('h2', {}, '💬 Chat de la comunidad'), el('button', { type: 'button', onclick: () => d.close() }, 'Cerrar')), tabs, body);
  return body;
}
const RULES = 'Sé respetuoso. No compartas contraseñas ni hagas pagos fuera de la plataforma. No se permiten enlaces. Los mensajes del chat público se borran a los 60 días.';

// ---------- Pestaña pública ----------
function pubTab(body, setTab) {
  const st = el('p', { class: 'cs' });
  const r = room({
    view: 'chat_feed',
    send: (k, b, i) => db.rpc('chat_post', { p_body: b, p_image: i, p_kind: k }),
    del: id => db.rpc('chat_delete', { p_id: id }),
    dm: async uid => { try { await db.rpc('dm_request', { p_user: uid }); setTab('private', 'Solicitud enviada. Cuando la persona acepte, se abrirá el chat privado.'); } catch (x) { say(st, friendly(x)); } },
  });
  body.append(el('p', { class: 'crules' }, RULES), r.node, st);
}

// ---------- Pestaña de privados ----------
function privTab(body, setTab, note) {
  const box = el('div', { class: 'cthreads' }), st = el('p', { class: 'cs' });
  let timer = null;
  const act = async (fn, okMsg) => { try { await fn(); if (okMsg) say(st, okMsg, 1); await load(); } catch (x) { say(st, friendly(x)); } };
  const label = t => t.status === 'accepted' ? 'Chat abierto' : t.mine ? 'Esperando que acepte…' : 'Quiere chatear contigo en privado';
  const row = t => el('div', { class: 'cth' }, avatar(t),
    el('div', { class: 'cb' }, el('b', { 'data-no-i18n': '' }, t.display_name), el('div', { class: 'd' }, label(t))),
    t.status === 'accepted'
      ? el('button', { type: 'button', class: 'buy', onclick: () => openThread(t) }, 'Abrir', t.unread ? el('span', { class: 'nb' }, String(t.unread)) : '')
      : t.mine
        ? el('button', { type: 'button', onclick: () => act(() => db.rpc('dm_close', { p_thread: t.id })) }, 'Cancelar')
        : el('span', {}, el('button', { type: 'button', class: 'buy', onclick: () => act(() => db.rpc('dm_respond', { p_thread: t.id, p_accept: true }), 'Chat privado abierto.') }, 'Aceptar'), ' ', el('button', { type: 'button', onclick: () => act(() => db.rpc('dm_respond', { p_thread: t.id, p_accept: false })) }, 'Rechazar')));
  async function load() {
    try {
      const t = await db.sel('dm_inbox', 'select=*&order=last_at.desc.nullslast,created_at.desc');
      badge(t.reduce((a, x) => a + (x.unread || 0) + (x.status === 'pending' && !x.mine ? 1 : 0), 0));
      box.replaceChildren(...(t.length ? t.map(row) : [el('p', { class: 'd' }, 'Todavía no tienes chats privados.')]));
    } catch (x) { say(st, friendly(x)); }
  }
  function openThread(t) {
    clearInterval(timer); stopAll(); STOPS.push(() => clearInterval(timer));
    const r = room({
      view: 'dm_feed', extra: '&thread_id=eq.' + t.id,
      send: (k, b, i) => db.rpc('dm_send', { p_thread: t.id, p_body: b, p_image: i, p_kind: k }),
      onRows: () => db.rpc('dm_mark_read', { p_thread: t.id }).catch(() => {}),
    });
    body.replaceChildren(
      el('div', { class: 'cth' }, el('button', { type: 'button', onclick: () => setTab('private') }, '← Volver'), avatar(t), el('b', { 'data-no-i18n': '' }, t.display_name),
        el('button', { type: 'button', onclick: async () => { if (!confirm('¿Cerrar este chat privado? Para volver a hablar, la otra persona tendría que aceptar de nuevo.')) return; try { await db.rpc('dm_close', { p_thread: t.id }); setTab('private'); } catch (x) { alert(friendly(x)); } } }, 'Cerrar chat')),
      el('p', { class: 'crules' }, RULES.replace(' Los mensajes del chat público se borran a los 60 días.', '')), r.node);
  }
  body.append(el('p', { class: 'd' }, 'Aquí hablas en privado solo con quien acepta. Para empezar, toca «💬 Chat privado» junto a un mensaje del chat público.'), box, st);
  if (note) say(st, note, 1);
  load(); timer = setInterval(() => { if (!document.hidden) load(); }, 8000);
  STOPS.push(() => clearInterval(timer));
}

// ---------- Pestaña de stickers y avatar ----------
async function stkTab(body) {
  const st = el('p', { class: 'cs' }), grid = el('div', { class: 'sgrid' }), prev = el('div', { class: 'who' });
  const emoIn = el('input', { maxlength: '8', placeholder: '😀', 'aria-label': 'Emoji de avatar', value: MY.avatar_emoji || '' });
  const paint = () => prev.replaceChildren(avatar({ ...MY, avatar_emoji: emoIn.value.trim() || MY.avatar_emoji }), el('span', { class: 'd' }, safe(MY.photo_url) ? 'Se muestra tu foto de perfil. El emoji se usa si no tienes foto.' : 'No tienes foto de perfil: se muestra tu emoji. Puedes subir una foto en «Mi perfil».'));
  paint();
  async function load() {
    try {
      stickersCache = await db.sel('user_stickers', 'select=id,image_url&order=id.desc');
      grid.replaceChildren(...(stickersCache.length ? stickersCache.map(x => el('div', { class: 'sk' }, el('img', { src: thumb(x.image_url, 168), alt: 'sticker', loading: 'lazy' }),
        el('button', { type: 'button', 'aria-label': 'Borrar sticker', onclick: async () => { try { await db.rpc('sticker_delete', { p_id: x.id }); await load(); } catch (e) { say(st, friendly(e)); } } }, '✕'))) : [el('p', { class: 'd' }, 'Todavía no tienes stickers.')]));
    } catch (x) { say(st, friendly(x)); }
  }
  const file = el('input', { type: 'file', accept: 'image/png,image/webp,image/jpeg', hidden: '' });
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return; say(st, 'Subiendo sticker…', 1);
    try { const u = await upload(f); await db.rpc('sticker_add', { p_url: u }); say(st, 'Sticker guardado.', 1); await load(); } catch (x) { say(st, friendly(x)); }
  };
  body.append(
    el('h3', {}, 'Mi avatar'), prev,
    el('label', {}, 'Emoji de avatar', emoIn), emojiBar(emoIn),
    el('button', { type: 'button', class: 'buy', onclick: async () => { try { await db.rpc('set_my_avatar', { p_emoji: emoIn.value.trim() || null }); MY.avatar_emoji = emoIn.value.trim() || null; paint(); say(st, 'Avatar guardado.', 1); } catch (x) { say(st, friendly(x)); } } }, 'Guardar avatar'),
    el('h3', {}, 'Mis stickers'),
    el('p', { class: 'd' }, 'Sube tus stickers (PNG o WebP con fondo transparente se ven mejor; hasta 60). Los usas en el chat público y en los privados, y puedes guardar los de otras personas con ⭐.'),
    el('button', { type: 'button', onclick: () => file.click() }, '＋ Subir sticker'), file, grid, st);
  inp_focus_fix(emoIn); emoIn.addEventListener('input', paint);
  await load();
}
const inp_focus_fix = i => { i.setAttribute('autocomplete', 'off'); };

// ---------- Apertura ----------
async function openChat() {
  const d = $('#chatDlg'); if (!d) return;
  stopAll(); d.replaceChildren(el('div', { class: 'cbody' }, el('p', { class: 'd' }, 'Cargando…'))); if (!d.open) d.showModal();
  ME = getTok() ? await auth.user().catch(() => null) : null;
  if (!ME) {
    d.replaceChildren(el('div', { class: 'chead' }, el('h2', {}, '💬 Chat de la comunidad'), el('button', { type: 'button', onclick: () => d.close() }, 'Cerrar')),
      el('div', { class: 'cbody' }, el('p', {}, 'Inicia sesión o crea tu cuenta para chatear con la comunidad.'), el('button', { class: 'buy', type: 'button', onclick: () => { d.close(); $('#acctBtn')?.click(); } }, 'Entrar / Crear cuenta')));
    return;
  }
  try { [MY = {}] = await db.sel('profiles', 'select=display_name,photo_url,avatar_emoji&id=eq.' + ME.id); } catch { MY = {}; }
  const setTab = async (k, note) => {
    stopAll(); const body = frame(k, setTab);
    if (k === 'public') pubTab(body, setTab); else if (k === 'private') privTab(body, setTab, note); else await stkTab(body);
  };
  setTab('public');
}
// Aviso de mensajes privados sin leer (consulta ligera cada minuto con la sesión iniciada)
async function bg() {
  if (noDb || document.hidden || !getTok()) return;
  try { const t = await db.sel('dm_inbox', 'select=unread,status,mine'); badge(t.reduce((a, x) => a + (x.unread || 0) + (x.status === 'pending' && !x.mine ? 1 : 0), 0)); }
  catch (x) { if (/relation|does not exist|schema cache|PGRST|404/i.test(String(x?.message) + (x?.code || ''))) noDb = true; }
}
function init() {
  const b = $('#chatBtn'), d = $('#chatDlg'); if (!b || !d) return;
  b.onclick = openChat; d.addEventListener('close', stopAll);
  const vis = () => { const S = window.__lmS || {}; b.hidden = !on(S.chat_enabled); };
  document.addEventListener('lm:head', vis); vis();
  setTimeout(bg, 4000); bgTimer = setInterval(bg, 60000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
void bgTimer;
