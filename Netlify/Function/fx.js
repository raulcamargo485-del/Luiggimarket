// LuiggyMarket · fx.js — Logo animado en zigzag (interactivo) y barra de anuncio deslizante.
// Los textos vienen del CMS (Ajustes: nombre de la tienda, anuncio superior, velocidad, animaciones).
import { isEn } from './i18n.js';
const $ = s => document.querySelector(s);
const on = v => v === undefined || v === null ? true : !(v === false || v === 'false' || v === 0 || v === '0');
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

function logo(S) {
  const L = $('#logo'); if (!L) return;
  const name = String(S.store_name || 'LuiggyMarket').slice(0, 40), anim = on(S.title_anim) && !calm(), key = name + '|' + anim;
  if (L.dataset.k === key) return; L.dataset.k = key;
  L.setAttribute('aria-label', name); L.replaceChildren();
  if (!anim) { L.classList.remove('zz'); L.textContent = name; return; }
  L.classList.add('zz');
  [...name].forEach((ch, i) => {
    const s = document.createElement('span'); s.textContent = ch === ' ' ? ' ' : ch; s.setAttribute('aria-hidden', 'true');
    s.style.animationDelay = (i * 0.13).toFixed(2) + 's'; L.append(s);
  });
}
function bar(S) {
  const A = $('#announce'), T = $('#annTxt'); if (!A || !T) return;
  const t = (isEn() && S.announce_en) || S.announce || '';
  T.textContent = t; A.hidden = !t;
  A.classList.toggle('mq', !!t && on(S.marquee) && !calm());
  const sp = Math.min(90, Math.max(6, +S.announce_speed || 18)); A.style.setProperty('--sp', sp + 's');
}
function apply() { const S = window.__lmS || {}; logo(S); bar(S); }
function wire() {
  const L = $('#logo'); if (!L) return;
  L.addEventListener('pointerover', e => { const s = e.target.closest?.('span'); if (!s || !L.classList.contains('zz')) return; s.classList.remove('hop'); void s.offsetWidth; s.classList.add('hop'); });
  L.addEventListener('animationend', e => { if (e.animationName === 'hop') e.target.classList.remove('hop'); });
  L.addEventListener('click', () => { if (!L.classList.contains('zz')) return; L.classList.add('burst'); setTimeout(() => L.classList.remove('burst'), 1900); });
  L.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') L.click(); });
}
document.addEventListener('lm:head', apply);
document.addEventListener('lm:lang', apply);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { wire(); apply(); }); else { wire(); apply(); }
