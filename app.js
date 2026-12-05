// Tienda LuiggyMarket. Todo texto dinámico se inserta con textContent (vía el()), nunca innerHTML.
import { el, V, addHoneypot, validateImage, captcha } from './security.js';
import { db, upload, useKey, cfg } from './sb.js';
import { isEn } from './i18n.js';
useKey('lm_utok');
const $ = s => document.querySelector(s), M = n => '$' + Number(n).toFixed(2);
const safe = u => /^https:\/\/res\.cloudinary\.com\//.test(u || '') ? u : '';
let S = {}, P = [], B = [], K = [], C = [], cat = 0, q = '', pmin = 0, pmax = 0, cart = JSON.parse(localStorage.getItem('lm_cart') || '[]');
const save = () => localStorage.setItem('lm_cart', JSON.stringify(cart));
const wa = t => `https://wa.me/${String(S.whatsapp || '').replace(/\D/g, '')}?text=${encodeURIComponent(t)}`;
const prod = id => P.find(p => p.id === id);
const total = () => cart.reduce((s, i) => s + (prod(i.id)?.price || 0) * i.qty, 0);
// Nombre de categoría y textos de la tienda según el idioma (name_en / announce_en / hours_en se editan en el CMS)
const catName = c => (isEn() && c.name_en) || c.name;
const head = () => { const at = (isEn() && S.announce_en) || S.announce || ''; $('#annTxt').textContent = at; $('#announce').hidden = !at; window.__lmS = S; document.dispatchEvent(new CustomEvent('lm:head')); $('#hours').textContent = (isEn() && S.hours_en) || S.hours || ''; };
async function init() {
  if (!cfg().supabaseUrl || !cfg().anonKey) { $('#grid').textContent = 'La tienda aún no está conectada.'; return; }
  // Cada bloque se pide por separado (lecturas públicas, sin sesión): si uno falla, los demás —p. ej. las categorías— igual se muestran.
  const get = (t, q) => db.pub(t, q).catch(() => null);
  const [s, c, p, b, k] = await Promise.all([get('settings'), get('categories', 'select=*&active=eq.true&order=id'), get('products', 'order=id.desc'), get('banners', 'active=eq.true'), get('seller_bank_accounts')]);
  if (!s && !c && !p) { $('#grid').textContent = 'No se pudo cargar la tienda. Revisa tu conexión e inténtalo de nuevo.'; return; }
  S = Object.fromEntries((s || []).map(x => [x.key, x.value])); C = c || []; P = p || []; B = b || []; K = k || [];
  head(); document.title = S.store_name || 'LuiggyMarket';
  render(); cartUI();
}
document.addEventListener('lm:lang', () => { head(); render(); });
function render() {
  $('#banners').replaceChildren(...B.filter(b => safe(b.image_url)).map(b => el('img', { src: safe(b.image_url), alt: b.title || '', class: 'ban' })));
  $('#cats').replaceChildren(...[{ id: 0, name: 'Todo' }, ...C].map(c => el('button', { class: 'chip' + (c.id === cat ? ' on' : ''), onclick: () => { cat = c.id; render(); } }, catName(c))));
  const L = P.filter(p => (!cat || p.category_id === cat) && p.name.toLowerCase().includes(q) && (!pmin || p.price >= pmin) && (!pmax || p.price <= pmax));
  const g = a => el('div', { class: 'g' }, a.map(card));
  if (!L.length) return $('#grid').replaceChildren(el('p', { class: 'd' }, 'No hay publicaciones todavía.'));
  if (cat || q || pmin || pmax) return $('#grid').replaceChildren(g(L));
  const known = new Set(C.map(c => c.id)); // productos sin categoría o con una categoría desactivada van a «Otros» (antes desaparecían)
  $('#grid').replaceChildren(...[...C, { id: null, name: 'Otros' }].map(c => { const a = L.filter(p => c.id === null ? !known.has(p.category_id) : p.category_id === c.id); return a.length ? el('section', {}, el('h2', {}, catName(c)), g(a)) : ''; }));
}
function card(p) {
  const img = safe(p.images?.[0]), open = () => document.dispatchEvent(new CustomEvent('lm:detail', { detail: p }));
  return el('article', { class: 'card', onclick: open }, p.badge ? el('span', { class: 'seal' }, p.badge) : '', img ? el('img', { src: img, alt: p.name, loading: 'lazy' }) : el('div', { class: 'noimg' }),
    el('b', { class: 'pr' }, M(p.price)), el('h3', {}, p.name), el('p', { class: 'd' }, p.location ? '📍 ' + p.location : (p.seller_id ? '' : '🏪 Tienda oficial')),
    !p.seller_id && p.stock > 0 ? el('button', { class: 'buy', onclick: ev => { ev.stopPropagation(); add(p.id); } }, 'Agregar') : '');
}
function add(id) { const i = cart.find(x => x.id === id), p = prod(id); if (i) { if (i.qty < p.stock) i.qty++; } else cart.push({ id, qty: 1 }); save(); cartUI(); $('#cart').hidden = false; }
function cartUI() {
  if (P.length) cart = cart.filter(i => prod(i.id));
  $('#cnt').textContent = cart.reduce((s, i) => s + i.qty, 0);
  const t = total(), min = +S.free_shipping_min || 0;
  $('#cartBody').replaceChildren(...cart.map(i => {
    const p = prod(i.id); if (!p) return '';
    return el('div', { class: 'line' }, el('span', {}, p.name), el('span', {}, M(p.price * i.qty)),
      el('button', { onclick: () => { i.qty--; if (i.qty < 1) cart = cart.filter(x => x !== i); save(); cartUI(); } }, '−'), el('b', {}, i.qty),
      el('button', { onclick: () => { if (i.qty < p.stock) i.qty++; save(); cartUI(); } }, '+'));
  }), min ? el('div', { class: 'ship' }, t >= min ? '🎉 ¡Envío gratis!' : `Te faltan ${M(min - t)} para envío gratis`, el('progress', { max: min, value: Math.min(t, min) })) : '', el('p', { class: 'd' }, 'Envío a domicilio: ' + M(+S.shipping_fee || 0) + (min ? ` (gratis desde ${M(min)})` : '')), el('h3', {}, 'Subtotal: ' + M(t)));
  $('#pay').disabled = !cart.length;
}
const dlg = (...k) => { const d = $('#dlg'); d.replaceChildren(...k, el('button', { onclick: () => d.close() }, 'Cerrar')); d.showModal(); };
async function order(a) { // pedido vía función de servidor (captcha + ntfy)
  const r = await fetch('/.netlify/functions/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Error del servidor'); return j.code;
}
document.addEventListener('lm:add', e => add(e.detail));
function checkout() {
  $('#cart').hidden = true;
  const f = el('form', { class: 'frm' }), hp = addHoneypot(f), cap = captcha(f, cfg().turnstileSiteKey), F = {}, err = el('p', { class: 'err' });
  const inp = (l, n, t = 'text', req = true) => { F[n] = el('input', { type: t, maxlength: '100', ...(req ? { required: '' } : {}) }); f.append(el('label', {}, l, F[n])); };
  const sel = (l, n, o) => { F[n] = el('select', {}, o.map(([v, t]) => el('option', { value: v }, t))); f.append(el('label', {}, l, F[n])); };
  inp('Nombre', 'name'); inp('Teléfono / WhatsApp', 'phone', 'tel'); inp('Correo', 'email', 'email'); sel('Entrega', 'del', [['domicilio', 'Envío a domicilio'], ['retiro', 'Retiro en tienda']]); inp('Dirección (si es a domicilio)', 'addr', 'text', false);
  F.cp = el('input', { maxlength: '30', placeholder: 'Código de cupón' }); const cpMsg = el('p', { class: 'd' });
  f.append(el('label', {}, 'Cupón (opcional)', F.cp, el('button', { type: 'button', onclick: async () => {
    const code = F.cp.value.trim().toUpperCase(); disc = 0; cpMsg.textContent = '';
    if (code) { try { const r = await db.rpc('check_coupon', { p_code: code, p_subtotal: total() }); if (r.ok) { disc = +r.discount; cpMsg.textContent = '✅ Cupón aplicado: −' + M(disc); } else cpMsg.textContent = r.message; } catch (x) { cpMsg.textContent = x.message; } }
    btn.textContent = lbl();
  } }, 'Aplicar')), cpMsg);
  const bank = el('div', { class: 'sec' }, el('b', {}, '🔒 Tu cuenta bancaria (para validar y reembolsar)')); f.append(bank);
  const hold = f; // campos dentro del bloque
  const add2 = (l, n, t = 'text') => { F[n] = el('input', { type: t, maxlength: '40', required: '' }); bank.append(el('label', {}, l, F[n])); };
  add2('Banco', 'bank'); F.type = el('select', {}, ['Ahorros', 'Corriente'].map(x => el('option', { value: x }, x))); bank.append(el('label', {}, 'Tipo de cuenta', F.type)); add2('Número de cuenta (solo dígitos/guiones)', 'acct'); add2('Titular', 'holder');
  f.append(el('div', { class: 'sec' }, el('b', {}, 'Paga a una de estas cuentas:'), ...K.map(k => el('p', {}, `${k.bank} ${k.account_type} ${k.account_number} — ${k.holder} `, el('button', { type: 'button', onclick: () => navigator.clipboard.writeText(k.account_number) }, 'Copiar')))));
  F.rec = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', required: '' }); f.append(el('label', {}, 'Comprobante (JPG/PNG/WebP, máx. 5 MB)', F.rec));
  let disc = 0;
  const ship = () => F.del.value === 'domicilio' && (!(+S.free_shipping_min) || total() < +S.free_shipping_min) ? (+S.shipping_fee || 0) : 0;
  const lbl = () => 'Confirmar pedido · ' + M(total() - disc + ship()) + (ship() ? ` (incluye envío ${M(ship())})` : '');
  const btn = el('button', { class: 'buy' }, lbl()); F.del.onchange = () => { btn.textContent = lbl(); }; f.append(err, btn);
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = ''; const v = k => F[k].value.trim();
    if (!V.name(v('name')) || !V.phone(v('phone')) || !V.email(v('email')) || !V.account(v('acct')) || !V.name(v('holder')) || !V.name(v('bank'))) return err.textContent = 'Revisa nombre, teléfono, correo y cuenta (solo dígitos/guiones).';
    const file = F.rec.files[0]; if (!file || !(await validateImage(file))) return err.textContent = 'Sube un comprobante JPG/PNG/WebP de máximo 5 MB.';
    btn.disabled = true;
    try {
      const url = await upload(file);
      const code = await order({ p_items: cart.map(i => ({ id: i.id, qty: i.qty })), p_delivery: v('del'), p_name: v('name'), p_phone: v('phone'), p_email: v('email'), p_address: v('addr'), p_bank: v('bank'), p_acct_type: v('type'), p_acct_number: v('acct'), p_holder: v('holder'), p_receipt_url: url, p_honeypot: hp(), p_coupon: v('cp') || null, captcha: cap() });
      cart = []; save(); cartUI();
      dlg(el('h2', {}, '¡Pedido recibido!'), el('p', {}, 'Tu código: '), el('h1', {}, code), el('a', { href: wa((isEn() ? 'Hi, I placed order ' : 'Hola, hice el pedido ') + code), target: '_blank', rel: 'noopener' }, 'Enviar por WhatsApp'), el('p', { class: 'd' }, 'Guarda el código para rastrear tu pedido.'));
    } catch (x) { err.textContent = 'No se pudo crear el pedido: ' + x.message; btn.disabled = false; }
  };
  dlg(el('h2', {}, 'Finalizar compra'), f);
}
function track() {
  const i = el('input', { placeholder: 'LM-2026-1000', maxlength: '20' }), out = el('div');
  const b = el('button', { class: 'buy', onclick: async () => {
    const c = i.value.trim().toUpperCase(); if (!V.code(c)) return out.textContent = 'Código inválido.';
    try { const r = await db.rpc('track_order', { p_code: c }); out.replaceChildren(...(r ? [el('p', {}, 'Estado: ' + r.status), ...r.items.map(x => el('p', {}, x.qty + ' × ' + x.name)), el('p', {}, `Total ${M(r.total)} · Cuenta ${r.account}`)] : [el('p', {}, 'No encontrado.')])); } catch (x) { out.textContent = x.message; }
  } }, 'Consultar');
  dlg(el('h2', {}, 'Rastrear mi pedido'), i, b, out);
}
$('#pmin').oninput = e => { pmin = +e.target.value || 0; render(); };
$('#pmax').oninput = e => { pmax = +e.target.value || 0; render(); };
$('#q').oninput = e => { q = e.target.value.toLowerCase().slice(0, 60); render(); };
$('#cartBtn').onclick = () => { $('#cart').hidden = !$('#cart').hidden; };
$('#closeCart').onclick = () => { $('#cart').hidden = true; };
$('#pay').onclick = checkout; $('#trackBtn').onclick = track;
let ev; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ev = e; $('#inst').hidden = false; });
$('#inst').onclick = () => ev?.prompt();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
init();
