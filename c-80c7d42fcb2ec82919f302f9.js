// CMS LuiggyMarket: compuerta local (hash PBKDF2) → conexión → login Supabase + código Gmail → editor.
import { el, V, LoginLimiter, inactivityLogout, parseKV, kvText, emojiBar, withEmoji, analyzeImage } from './security.js';
import { cfg, saveCfg, db, auth, getTok, setTok, upload, onTokens } from './sb.js';
const GK = 'lm_gate_v2'; // el usuario y la contraseña de la compuerta se CREAN la primera vez que abres el CMS en cada dispositivo (no hay credenciales en el código)
const REQUIRE_OTP = false; // true = pedir además el código de 6 dígitos por Gmail
const $ = id => document.getElementById(id);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)));
async function derive(p, u = '', salt = '') {
  u = String(u).trim().toLowerCase();
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(u + '\0' + p), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations: 150000 }, k, 256));
}
const show = id => { ['gate', 'wizard', 'quick', 'setpass', 'login', 'app'].forEach(s => $(s).hidden = s !== id); if (id === 'wizard') autoVerify(); if (id === 'gate') gateMode(); };
const msg = (id, t, ok) => { const n = $(id); n.textContent = t; n.className = 'msg ' + (ok ? 'ok' : 'err'); };
function next() {
  if (sessionStorage.getItem('lm_gate') !== '1') return show('gate'); // compuerta: usuario + contraseña SIEMPRE primero
  const c = cfg(), ok = c.supabaseUrl && c.anonKey;
  if (!ok) return show('wizard');
  if (getTok()) { show('app'); return start(); }
  const v = vRead();
  if (v) { $('qHint').textContent = `Cada ${OPEN_LIMIT} aperturas se pedirá además tu correo y contraseña de Supabase (llevas ${v.n || 0}).`; return show('quick'); }
  show('login'); // sin acceso rápido: correo + contraseña de Supabase
}
// 1) Compuerta local: la PRIMERA vez pide crear usuario y contraseña (se guardan solo como hash PBKDF2 en este dispositivo).
//    La protección real del CMS es el inicio de sesión de Supabase + RLS; la compuerta es la primera puerta.
const gRead = () => { try { const g = JSON.parse(localStorage.getItem(GK) || 'null'); return g && g.salt && g.hash ? g : null; } catch { return null; } };
function gateMode() {
  const first = !gRead();
  $('gTitle').textContent = first ? '🔐 Crea tu acceso al CMS' : '🔒 Acceso al CMS';
  $('gHint').textContent = first ? 'Primera vez en este dispositivo: elige un usuario y una contraseña (mínimo 8 caracteres). Con ellos entrarás aquí cada vez; no se envían a ningún servidor.' : 'Escribe tu usuario y contraseña para continuar.';
  $('gp2l').hidden = !first; $('gForget').hidden = first; $('gateBtn').textContent = first ? 'Crear y entrar' : 'Entrar';
  $('gp').setAttribute('autocomplete', first ? 'new-password' : 'current-password'); msg('gateMsg', '');
}
const gEnter = () => { LoginLimiter.reset(); sessionStorage.setItem('lm_gate', '1'); $('gu').value = $('gp').value = $('gp2').value = ''; msg('gateMsg', ''); next(); };
$('gateBtn').onclick = async () => {
  if (LoginLimiter.blocked()) return msg('gateMsg', 'Demasiados intentos. Espera 15 minutos.');
  const u = $('gu').value.trim(), p = $('gp').value, g = gRead();
  if (!g) {
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(u)) return msg('gateMsg', 'Usuario: de 3 a 30 caracteres (letras, números, punto, guion).');
    if (p.length < 8) return msg('gateMsg', 'La contraseña debe tener al menos 8 caracteres.');
    if (p !== $('gp2').value) return msg('gateMsg', 'Las contraseñas no coinciden.');
    try {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      localStorage.setItem(GK, JSON.stringify({ salt, hash: await derive(p, u, salt) }));
      if (!gRead()) throw 0;
    } catch { return msg('gateMsg', 'Este navegador no deja guardar datos (¿modo privado?). Abre el CMS en una ventana normal.'); }
    return gEnter();
  }
  let ok = false;
  try { ok = (await derive(p, u, g.salt)) === g.hash; } catch { ok = false; }
  if (ok) gEnter(); else { LoginLimiter.fail(); $('gp').value = ''; msg('gateMsg', 'Usuario o contraseña incorrectos.'); }
};
$('gForget').onclick = () => {
  if (!confirm('Se borrará el usuario y la contraseña de este dispositivo y tendrás que crear unos nuevos. Para administrar la tienda seguirás necesitando tu correo y contraseña de Supabase. ¿Continuar?')) return;
  try { localStorage.removeItem(GK); } catch { /* nada */ } gateMode();
};
// 2) Asistente de conexión
const W = () => ({ supabaseUrl: $('url').value.trim().replace(/\/$/, ''), anonKey: $('key').value.trim(), cloudName: $('cloud').value.trim(), preset: $('preset').value.trim(), turnstileSiteKey: $('site').value.trim() });
(() => { const c = cfg(); $('url').value = c.supabaseUrl || ''; $('key').value = c.anonKey || ''; $('cloud').value = c.cloudName || ''; $('preset').value = c.preset || ''; $('site').value = c.turnstileSiteKey || ''; })();
const isService = k => { try { return JSON.parse(atob(k.split('.')[1])).role === 'service_role'; } catch { return /service_role/i.test(k); } };
function valid(c) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.supabaseUrl)) return 'La Project URL no es válida.';
  if (c.anonKey.length < 20) return 'Falta la llave Publishable/anon.';
  if (isService(c.anonKey)) return '⚠️ Esa es la llave service_role. NUNCA la uses aquí: copia la Publishable/anon.';
  return '';
}
$('saveBtn').onclick = () => { const c = W(), e = valid(c); if (e) return msg('wMsg', e); saveCfg(c); msg('wMsg', 'Guardado y conectado.', 1); };
$('testBtn').onclick = async () => {
  const c = W(), e = valid(c); if (e) return msg('wMsg', e); saveCfg(c); const out = $('testOut'); out.replaceChildren();
  const line = (ok, t) => out.append(el('p', { class: ok ? 'ok' : 'err' }, (ok ? '✅ ' : '❌ ') + t));
  try {
    const st = await db.ping(); line(1, 'Supabase responde y la llave es válida.');
    line(1, 'Cuentas por usuario y contraseña: no dependen del correo de Supabase (ver la prueba de la función de cuentas más abajo).');
  } catch (x) { line(0, 'Supabase: ' + x.message); }
  try { await db.sel('settings', 'select=key&limit=1'); line(1, 'Base de datos lista.'); } catch (x) { line(0, 'Ejecuta el SQL del paso 2 (' + x.message + ').'); }
  try { const v = await db.pub('settings', 'select=value&key=eq.schema_version'), n = +(v[0]?.value ?? 0); line(n >= 14, n >= 14 ? 'SQL al día (v' + n + ').' : 'Tu base tiene un SQL antiguo: vuelve a ejecutar el schema.sql v14 completo.'); } catch { /* ya reportado arriba */ }
  try { const cs = await db.pub('categories', 'select=id,name_en&active=eq.true'); line(cs.length ? 1 : 0, cs.length ? `Categorías visibles para los clientes: ${cs.length}.` : 'No hay categorías activas: ejecuta el SQL actualizado (trae categorías iniciales) o crea una en CMS → Categorías.'); } catch (x) { line(0, 'Categorías: vuelve a ejecutar el SQL actualizado del paso 2 (' + x.message + ').'); }
  try { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'); g.fillStyle = '#C85A32'; g.fillRect(0, 0, 32, 32); const px = await new Promise(r => cv.toBlob(r, 'image/png')); await upload(new File([px], 't.png', { type: 'image/png' }), c.preset, c.cloudName); line(1, 'Cloudinary acepta subidas.'); } catch (x) { line(0, x.message); }
  try { const r = await fetch('/.netlify/functions/account'), j = r.ok ? await r.json().catch(() => null) : null; if (!j) throw 0; if (!j.configured) line(0, 'Función de cuentas activa, pero faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Netlify (Environment variables).'); else if (!j.table) line(0, 'Falta ejecutar el SQL más reciente (tabla account_recovery): vuelve a ejecutar schema.sql completo en Supabase.'); else line(1, 'Función de cuentas activa (registro con usuario, contraseña y código de recuperación). Dominio interno: ' + j.domain); } catch { line(0, 'Función de cuentas no encontrada: despliega con Git o Netlify CLI (la carpeta netlify/functions debe subirse).'); }
  try { // Cloudinary: el cloud del archivo de configuración debe ser el mismo que acepta la base de datos
    const sc = (await db.pub('settings', 'select=value&key=eq.cloud_name'))[0]?.value;
    if (sc && c.cloudName) line(String(sc).toLowerCase() === c.cloudName.toLowerCase(), String(sc).toLowerCase() === c.cloudName.toLowerCase() ? 'Cloudinary: el cloud de la base (' + sc + ') coincide con el de tu configuración.' : 'Cloudinary: la base solo acepta imágenes del cloud «' + sc + '» pero tu configuración usa «' + c.cloudName + '». Corrige Ajustes → Cloudinary o ejecuta de nuevo "Copiar SQL listo".');
  } catch { /* sin ajuste todavía */ }
  try { // Variables de entorno de Netlify y conexión servidor → Supabase (sin mostrar secretos)
    const r = await fetch('/.netlify/functions/health', { cache: 'no-store' }), h = r.ok ? await r.json().catch(() => null) : null; if (!h?.env) throw 0;
    line(h.env.SUPABASE_URL, h.env.SUPABASE_URL ? 'Netlify: SUPABASE_URL definida.' : 'Netlify: FALTA la variable SUPABASE_URL (Site configuration → Environment variables). Después haz "Trigger deploy".');
    line(h.env.SUPABASE_SERVICE_ROLE_KEY && h.keyRole === 'service_role', !h.env.SUPABASE_SERVICE_ROLE_KEY ? 'Netlify: FALTA la variable SUPABASE_SERVICE_ROLE_KEY (la llave service_role / secret de Supabase, solo en Netlify).' : h.keyRole === 'service_role' ? 'Netlify: SUPABASE_SERVICE_ROLE_KEY correcta (rol service_role).' : 'Netlify: SUPABASE_SERVICE_ROLE_KEY no es la llave service_role (¿pegaste la anon/publishable?).');
    if (h.host) { let mine = ''; try { mine = new URL(c.supabaseUrl).host; } catch { /* nada */ } line(h.host === mine, h.host === mine ? 'Netlify y tu configuración apuntan al mismo proyecto de Supabase.' : 'Netlify apunta a ' + h.host + ' pero tu configuración a ' + (mine || '—') + ': deben ser el mismo proyecto.'); }
    if (h.env.SUPABASE_URL && h.env.SUPABASE_SERVICE_ROLE_KEY) {
      line(h.reachable && h.status === 200, h.reachable ? (h.status === 200 ? 'El servidor de Netlify se conecta a Supabase.' : 'Netlify llega a Supabase pero responde ' + h.status + ': revisa la llave o ejecuta el SQL.') : 'Netlify no logra conectarse a Supabase: revisa SUPABASE_URL.');
      const miss = Object.entries(h.tables || {}).filter(([, ok]) => !ok).map(([t]) => t);
      if (h.reachable) line(!miss.length, miss.length ? 'Faltan tablas en Supabase (' + miss.join(', ') + '): ejecuta el schema.sql v14 completo.' : 'Todas las tablas (pedidos, cuentas, cupones, chat, stickers) existen.');
    }
    line(1, 'Opcionales en Netlify: captcha (TURNSTILE_SECRET) ' + (h.env.TURNSTILE_SECRET ? 'activo.' : 'sin definir.') + ' · Avisos ntfy (NTFY_TOPIC) ' + (h.env.NTFY_TOPIC ? 'activos.' : 'sin definir.'));
  } catch { line(0, 'Función de diagnóstico no encontrada: despliega con Git o Netlify CLI (la carpeta netlify/functions debe subirse completa).'); }
  try { const r = await fetch('/.netlify/functions/order'); if (!r.ok) throw new Error(r.status); line(1, 'Función de pedidos (captcha + ntfy) activa.'); } catch { line(0, 'Función de pedidos no encontrada: despliega con Git o Netlify CLI y define las variables de entorno (ver TRASPASO).'); }
};
$('sqlBtn').onclick = async () => {
  const e = $('adminEmail').value.trim(); if (!V.email(e)) return msg('wMsg', 'Escribe tu correo de administrador.');
  let s; try { s = await (await fetch('/schema.sql', { cache: 'no-store' })).text(); if (!/create extension/i.test(s)) throw 0; } catch { return msg('wMsg', 'No se pudo leer schema.sql de tu sitio: súbelo a Netlify junto con los demás archivos.'); }
  const cn = String(W().cloudName || '').replace(/[^A-Za-z0-9_-]/g, '');
  const full = s + `
insert into admin_users(user_id) select id from auth.users where email='${e.replace(/'/g, "''")}' on conflict do nothing;
` + (cn ? `insert into settings(key,value) values('cloud_name', to_jsonb('${cn}'::text)) on conflict (key) do update set value = excluded.value;
` : '');
  try { await navigator.clipboard.writeText(full); $('sqlBox').hidden = true; msg('wMsg', 'SQL copiado. Pégalo en Supabase → SQL Editor → RUN.', 1); }
  catch { $('sqlTxt').value = full; $('sqlBox').hidden = false; $('sqlTxt').select(); msg('wMsg', 'No se pudo copiar solo: copia el texto que apareció debajo del botón.'); }
};
const cfgFile = () => `window.LM_CONFIG=${JSON.stringify(W())};\n`;
const showCfg = () => { $('cfgTxt').value = cfgFile(); $('cfgBox').hidden = false; };
$('tplBtn').onclick = async () => { const t = $('tplTxt'); try { await navigator.clipboard.writeText(t.value); msg('wMsg', 'Plantilla copiada.', 1); } catch { t.select(); msg('wMsg', 'Selecciona y copia el texto de la plantilla.'); } };
// Paso 7 obligatorio: no se puede continuar hasta descargar/copiar el archivo (o comprobar que Netlify ya lo tiene).
let dlSig = '';
const lockGo = t => { dlSig = ''; $('toLogin').disabled = true; $('toLogin').textContent = '🔒 Continuar (primero descarga el archivo)'; if (t) msg('dlState', t); };
const unlockGo = t => { dlSig = cfgFile(); $('toLogin').disabled = false; $('toLogin').textContent = '✅ Guardar y continuar'; msg('dlState', t, 1); };
['url', 'key', 'cloud', 'preset', 'site'].forEach(i => $(i).addEventListener('input', () => { if (dlSig && cfgFile() !== dlSig) lockGo('Cambiaste algún dato: descarga el archivo otra vez.'); }));
async function remoteMatches(c) { // ¿el cloud-config.js que está publicado en Netlify ya trae estas llaves?
  try { const t = await (await fetch('/cloud-config.js?t=' + Date.now(), { cache: 'no-store' })).text(), m = t.match(/LM_CONFIG\s*=\s*(\{[\s\S]*?\})\s*;?/); const d = m ? JSON.parse(m[1]) : {}; return !!d.supabaseUrl && d.supabaseUrl === c.supabaseUrl && d.anonKey === c.anonKey; } catch { return false; }
}
async function autoVerify() { const c = W(); if (!valid(c) && await remoteMatches(c)) unlockGo('✅ Tu Netlify ya tiene este archivo de configuración. Puedes continuar.'); }
$('vfBtn').onclick = async () => { const c = W(), e = valid(c); if (e) return msg('dlState', e); msg('dlState', 'Comprobando tu sitio…', 1); if (await remoteMatches(c)) unlockGo('✅ Verificado: tu Netlify ya tiene este archivo.'); else msg('dlState', 'Tu sitio todavía no tiene estas llaves en cloud-config.js. Sube el archivo (espera ~1 minuto a que Netlify publique) y verifica de nuevo, o descárgalo aquí.'); };
$('dlBtn').onclick = () => {
  const e = valid(W()); if (e) return msg('dlState', e); showCfg();
  try {
    const url = URL.createObjectURL(new Blob([cfgFile()], { type: 'application/octet-stream' })), a = el('a', { href: url, download: 'cloud-config.js', hidden: '' });
    document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 5000);
    unlockGo('⬇️ Descarga iniciada: busca cloud-config.js en tus Descargas. Si no aparece, usa "Copiar" o el texto de abajo (ya puedes continuar).');
  } catch { msg('dlState', 'El navegador bloqueó la descarga: usa "Copiar en vez de descargar" o copia el texto de abajo.'); }
};
if (navigator.canShare?.({ files: [new File(['x'], 'cloud-config.js', { type: 'text/plain' })] })) $('shBtn').hidden = false;
$('shBtn').onclick = async () => {
  const e = valid(W()); if (e) return msg('dlState', e); showCfg();
  try { await navigator.share({ files: [new File([cfgFile()], 'cloud-config.js', { type: 'text/plain' })], title: 'cloud-config.js' }); unlockGo('📤 Archivo compartido/guardado.'); }
  catch (x) { if (x?.name !== 'AbortError') msg('dlState', 'No se pudo compartir: usa "Copiar" o el texto de abajo.'); }
};
$('cpBtn').onclick = async () => {
  const e = valid(W()); if (e) return msg('dlState', e); showCfg();
  try { await navigator.clipboard.writeText(cfgFile()); unlockGo('📋 Copiado: pégalo en tu archivo cloud-config.js (reemplaza todo su contenido) y súbelo a Netlify.'); }
  catch { $('cfgTxt').select(); try { if (document.execCommand('copy')) return unlockGo('📋 Copiado: pégalo en tu archivo cloud-config.js y súbelo a Netlify.'); } catch { /* sigue */ } msg('dlState', 'Selecciona y copia el texto de abajo; luego pulsa "Ya lo subí a Netlify: verificar".'); }
};
$('toLogin').onclick = () => { const c = W(), e = valid(c); if (e) return msg('wMsg', e); if (!dlSig || cfgFile() !== dlSig) return lockGo('Primero descarga el archivo (paso 7).'); saveCfg(c); next(); };
// 3) Acceso rápido: sesión de Supabase cifrada (PBKDF2 250k + AES-256-GCM) con tu contraseña.
//    Cada OPEN_LIMIT aperturas se exige de nuevo correo + contraseña de Supabase.
const OPEN_LIMIT = 10, VK = 'lm_q';
let VKEY = null, VSALT = null, VMETA = { email: '', n: 0 }, LAST = '', chain = Promise.resolve(), pend = '', INACT = false;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const vRead = () => { try { return JSON.parse(localStorage.getItem(VK) || 'null'); } catch { return null; } };
const vKey = async (pass, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 250000 }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function vSave(rt) {
  if (!VKEY || !rt) return;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, VKEY, new TextEncoder().encode(JSON.stringify({ rt, email: VMETA.email })));
  localStorage.setItem(VK, JSON.stringify({ s: b64(VSALT), i: b64(iv), d: b64(ct), n: VMETA.n }));
}
onTokens(rt => { chain = chain.then(() => vSave(rt)).catch(() => {}); }); // Supabase rota el refresh_token: se vuelve a cifrar cada vez
const qLock = {
  blocked() { const d = JSON.parse(localStorage.getItem('lm_qfail') || '{"n":0,"t":0}'); return d.n >= 5 && Date.now() - d.t < 15 * 60e3; },
  fail() { const d = JSON.parse(localStorage.getItem('lm_qfail') || '{"n":0}'); localStorage.setItem('lm_qfail', JSON.stringify({ n: d.n + 1, t: Date.now() })); },
  reset() { localStorage.removeItem('lm_qfail'); }
};
const enter = (ids, btn) => ids.forEach(i => $(i).addEventListener('keydown', e => { if (e.key === 'Enter') $(btn).click(); }));
const audit = k => db.rpc('cms_access', { p_kind: k }).catch(() => {}); // requiere el SQL v8 (si no está, se ignora)
async function finish() {
  if (!(await db.sel('admin_users', 'select=user_id')).length) { setTok(null); throw new Error('Este usuario no es administrador.'); }
  LoginLimiter.reset(); $('lp').value = ''; $('lo').value = ''; $('otpBox').hidden = true; msg('loginMsg', '');
  audit(VKEY && VMETA.n > 0 ? 'rapido' : 'completo');
  if (VKEY) return next();
  show('setpass'); // sin bóveda: ofrecer crear la contraseña de acceso
}
$('qBtn').onclick = async () => {
  if (qLock.blocked()) return msg('qMsg', 'Demasiados intentos. Espera 15 minutos.');
  const v = vRead(); if (!v) return next();
  let d, key, salt;
  try { salt = unb64(v.s); key = await vKey($('qp').value, salt); d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.i) }, key, unb64(v.d)))); }
  catch { qLock.fail(); return msg('qMsg', 'Contraseña incorrecta.'); }
  qLock.reset(); $('qp').value = ''; msg('qMsg', '');
  VKEY = key; VSALT = salt; VMETA = { email: d.email || '', n: (v.n || 0) + 1 };
  if (VMETA.n >= OPEN_LIMIT) { $('le').value = VMETA.email; show('login'); return msg('loginMsg', `Apertura n.º ${VMETA.n}: por seguridad confirma tu correo y contraseña de Supabase.`, 1); }
  try { const s = await auth.refresh(d.rt); setTok(s.access_token, s.refresh_token); await finish(); }
  catch (x) {
    setTok(null);
    if (x.status) { $('le').value = VMETA.email; show('login'); msg('loginMsg', 'La sesión guardada venció. Entra con tu correo y contraseña de Supabase.'); }
    else { VKEY = null; show('quick'); msg('qMsg', 'Sin conexión con Supabase: ' + x.message); }
  }
};
$('qFull').onclick = () => { VKEY = null; show('login'); msg('loginMsg', 'Al entrar podrás crear una contraseña de acceso nueva para este dispositivo.', 1); };
$('spBtn').onclick = async () => {
  const p = $('sp1').value; if (p.length < 10) return msg('spMsg', 'Mínimo 10 caracteres.');
  if (p !== $('sp2').value) return msg('spMsg', 'Las contraseñas no coinciden.');
  VSALT = crypto.getRandomValues(new Uint8Array(16)); VKEY = await vKey(p, VSALT); VMETA = { email: LAST, n: 0 };
  await vSave(sessionStorage.getItem('lm_tok_r')); $('sp1').value = $('sp2').value = ''; msg('spMsg', ''); next();
};
$('spSkip').onclick = () => { localStorage.removeItem(VK); VKEY = null; next(); };
$('loginBtn').onclick = async () => {
  if (LoginLimiter.blocked()) return msg('loginMsg', 'Demasiados intentos. Espera 15 minutos.');
  try {
    const e = $('le').value.trim(); setTok(null);
    const s = await auth.password(e, $('lp').value);
    LAST = e; if (VKEY) VMETA = { email: e, n: 0 };
    if (REQUIRE_OTP) { await auth.sendOtp(e); pend = e; $('otpBox').hidden = false; msg('loginMsg', 'Te enviamos un código a tu Gmail.', 1); }
    else { setTok(s.access_token, s.refresh_token); await finish(); }
  } catch (x) { LoginLimiter.fail(); msg('loginMsg', 'No se pudo iniciar: ' + x.message); }
};
$('otpBtn').onclick = async () => {
  try { const s = await auth.verify(pend, $('lo').value.trim()); LAST = pend; if (VKEY) VMETA = { email: pend, n: 0 }; setTok(s.access_token, s.refresh_token); await finish(); }
  catch (x) { msg('loginMsg', x.message); }
};
enter(['gu', 'gp'], 'gateBtn'); enter(['le', 'lp'], 'loginBtn'); enter(['lo'], 'otpBtn'); enter(['qp'], 'qBtn'); enter(['sp1', 'sp2'], 'spBtn');
// 4) Editor
const T = {
  categories: { label: 'Categorías', f: [['name', 'Nombre', 'text'], ['name_en', 'Nombre en inglés (para clientes en inglés)', 'text'], ['active', 'Activa', 'bool']] },
  products: { label: 'Productos', f: [['name', 'Nombre', 'text'], ['category_id', 'Categoría', 'cat'], ['price', 'Precio', 'num'], ['stock', 'Stock', 'int'], ['badge', 'Sello', 'badge'], ['description', 'Descripción', 'area'], ['images', 'Fotos (máx. 10)', 'imgs'], ['videos', 'Videos (URLs YouTube/Vimeo, una por línea)', 'lines'], ['details', 'Detalles técnicos (clave: valor por línea)', 'kv'], ['status', 'Estado de publicación', 'status'], ['active', 'Activo', 'bool']] },
  coupons: { label: 'Cupones', f: [['code', 'Código (letras y números)', 'text'], ['kind', 'Tipo de descuento', 'kind'], ['value', 'Valor (% o $)', 'num'], ['min_total', 'Compra mínima ($)', 'num'], ['max_uses', 'Usos máximos (vacío = sin límite)', 'optint'], ['expires_at', 'Vence (vacío = no vence)', 'date'], ['active', 'Activo', 'bool']] },
  banners: { label: 'Banners', f: [['title', 'Título', 'text'], ['image_url', 'Imagen', 'img'], ['link', 'Enlace', 'text'], ['active', 'Activo', 'bool']] },
  seller_bank_accounts: { label: 'Cuentas', f: [['bank', 'Banco', 'text'], ['account_type', 'Tipo', 'acct'], ['account_number', 'Número', 'text'], ['holder', 'Titular', 'text'], ['active', 'Activa', 'bool']] },
};
const SET = [['store_name', 'Nombre de la tienda', 'text'], ['announce', 'Anuncio superior', 'text'], ['announce_en', 'Anuncio superior (inglés)', 'text'], ['whatsapp', 'WhatsApp (solo números con código de país)', 'text'], ['hours', 'Horarios', 'text'], ['hours_en', 'Horarios (inglés)', 'text'], ['free_shipping_min', 'Envío gratis desde ($)', 'num'], ['shipping_fee', 'Tarifa de envío ($)', 'num'], ['policies', 'Políticas', 'area'], ['auto_publish', 'Publicar sin revisión previa los productos de usuarios', 'bool'], ['auto_broadcast', 'Difundir hojas de vida sin revisión previa', 'bool'], ['cloud_name', 'Cloudinary: nombre de tu cloud (solo se aceptan imágenes de esa cuenta)', 'text'], ['title_anim', 'Logo animado en zigzag (el nombre de la tienda de arriba)', 'bool'], ['marquee', 'Anuncio superior en movimiento (barra deslizante)', 'bool'], ['announce_speed', 'Velocidad del anuncio: segundos por vuelta (menos = más rápido)', 'num'], ['chat_enabled', 'Chat público y privado activado', 'bool'], ['pending_hours', 'Horas para validar un pedido antes de cancelarlo (mín. 24)', 'num']];
function field([k, l, t], val, cats = []) {
  let i;
  if (['area', 'kv', 'lines'].includes(t)) i = el('textarea');
  else if (t === 'bool') { i = el('input', { type: 'checkbox' }); i.checked = val ?? true; }
  else if (['cat', 'badge', 'acct', 'status', 'kind'].includes(t)) {
    const o = t === 'status' ? [['approved', 'Aprobado'], ['pending', 'Pendiente'], ['rejected', 'Rechazado']] : t === 'cat' ? [['', '—'], ...cats.map(c => [c.id, c.name])] : t === 'badge' ? ['', 'Recién llegado', 'Oferta del día', 'Compra Protegida LuiggyMarket'].map(x => [x, x || '—']) : t === 'kind' ? [['percent', 'Porcentaje (%)'], ['fixed', 'Monto fijo ($)']] : [['Ahorros', 'Ahorros'], ['Corriente', 'Corriente']];
    i = el('select', {}, o.map(([v, n]) => el('option', { value: v }, n)));
  } else i = el('input', { type: ['num', 'int', 'optint'].includes(t) ? 'number' : t === 'date' ? 'date' : 'text', step: t === 'num' ? '0.01' : '1' });
  if (t !== 'bool' && val != null) i.value = t === 'imgs' ? val.join(',') : t === 'lines' ? val.join('\n') : t === 'kv' ? kvText(val) : t === 'date' ? String(val).slice(0, 10) : val;
  const row = el('label', {}, l, i);
  if (['area', 'kv'].includes(t)) row.append(emojiBar(i));
  const note = el('p', { class: 'vf' });
  if (t === 'img' || t === 'imgs') row.append(note, el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: async e => { try { const a = await analyzeImage(e.target.files[0]); note.textContent = a.emoji + ' ' + a.phrase; note.className = a.ok ? 'ok vf' : 'err vf'; if (!a.ok) return; const u = await upload(e.target.files[0]); i.value = t === 'imgs' && i.value ? i.value + ',' + u : u; } catch (x) { alert(x.message); } } }));
  const get = () => t === 'bool' ? i.checked : t === 'num' ? +i.value : t === 'int' ? parseInt(i.value || 0) : t === 'optint' ? (i.value ? parseInt(i.value) : null) : t === 'date' ? (i.value ? i.value + 'T23:59:59Z' : null) : t === 'imgs' ? i.value.split(',').map(s => s.trim()).filter(Boolean) : t === 'lines' ? i.value.split('\n').map(s => s.trim()).filter(Boolean) : t === 'kv' ? parseKV(i.value) : t === 'cat' ? (i.value ? +i.value : null) : (t === 'badge' && !i.value ? null : i.value);
  return { row, get };
}
const V_ = () => $('view');
async function crud(t) {
  const d = T[t], cats = await db.sel('categories', 'select=id,name'), rows = await db.sel(t, 'select=*&order=id.desc');
  V_().replaceChildren(el('h2', {}, d.label), el('button', { class: 'btn', onclick: () => form() }, '+ Nuevo'),
    ...rows.map(r => el('div', { class: 'row' }, el('span', {}, r.name || r.title || r.bank || (r.code ? r.code + ' · ' + r.used + ' usos' : r.id)), el('span', {}, el('button', { class: 'btn s', onclick: () => form(r) }, 'Editar'), el('button', { class: 'btn s danger', onclick: async () => { if (confirm('¿Eliminar?')) { try { await db.del(t, r.id); crud(t); } catch (x) { alert(x.message); } } } }, 'Borrar')))));
  function form(r = {}) {
    const fs = d.f.map(x => field(x, r[x[0]], cats)), s = el('button', { class: 'btn' }, 'Guardar');
    s.onclick = async () => { const b = {}; d.f.forEach((x, i) => b[x[0]] = fs[i].get()); try { r.id ? await db.upd(t, r.id, b) : await db.ins(t, b); crud(t); } catch (x) { alert(x.message); } };
    V_().replaceChildren(el('h2', {}, d.label), ...fs.map(f => f.row), s, el('button', { class: 'btn alt', onclick: () => crud(t) }, 'Cancelar'));
  }
}
const download = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })), a = el('a', { href: u, download: name, hidden: '' }); document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 5000); };
async function orders() {
  const all = await db.sel('orders', 'select=*,order_items(name,qty),order_private_details(*)&order=id.desc&limit=500');
  const ST = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'];
  const q = el('input', { placeholder: 'Buscar por código, nombre, teléfono o correo' }), fl = el('select', {}, [['', 'Todos los estados'], ...ST.map(s => [s, s])].map(([v, t]) => el('option', { value: v }, t))), list = el('div'), cnt = el('p', { class: 'hint' });
  const shown = () => { const t = q.value.trim().toLowerCase(); return all.filter(r => (!fl.value || r.status === fl.value) && (!t || [r.code, r.order_private_details?.customer_name, r.order_private_details?.phone, r.order_private_details?.email].some(x => String(x || '').toLowerCase().includes(t)))); };
  const csv = () => {
    const esc = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const rows = [['codigo', 'fecha', 'estado', 'total', 'descuento', 'cupon', 'envio', 'entrega', 'cliente', 'telefono', 'correo', 'productos', 'nota']].concat(shown().map(r => { const p = r.order_private_details || {}; return [r.code, r.created_at, r.status, r.total, r.discount, r.coupon_code, r.shipping, r.delivery_type, p.customer_name, p.phone, p.email, (r.order_items || []).map(i => i.qty + 'x' + i.name).join(' | '), r.admin_note]; }));
    download('pedidos-' + new Date().toISOString().slice(0, 10) + '.csv', '﻿' + rows.map(r => r.map(esc).join(',')).join('\n'), 'text/csv');
  };
  const row = r => {
    const p = r.order_private_details || {}, sel = el('select', {}, ST.map(s => el('option', { value: s }, s)));
    sel.value = r.status;
    return el('div', { class: 'row' }, el('div', {}, el('b', {}, r.code + ' · $' + r.total + (+r.discount > 0 ? ` (cupón ${r.coupon_code}: −$${r.discount})` : '')), el('div', { class: 'hint' }, new Date(r.created_at).toLocaleString()), el('div', {}, (r.order_items || []).map(i => i.qty + '×' + i.name).join(', ')),
      el('div', { class: 'hint' }, p.customer_name ? `${p.customer_name} · ${p.phone} · ${p.email} · ${r.delivery_type}${p.address ? ' · ' + p.address : ''}` : 'Datos personales eliminados (pedido cerrado hace más de 90 días)'), p.bank ? el('div', { class: 'hint' }, `${p.bank} ${p.account_type} ${p.account_number} (${p.holder})`) : '',
      r.admin_note ? el('div', { class: 'hint' }, '📝 ' + r.admin_note) : '',
      p.receipt_url ? el('a', { href: p.receipt_url, target: '_blank', rel: 'noopener' }, 'Ver comprobante') : '', ' ', p.phone ? el('a', { href: 'https://wa.me/' + String(p.phone).replace(/\D/g, ''), target: '_blank', rel: 'noopener' }, 'WhatsApp') : ''),
      el('div', {}, sel, el('button', { class: 'btn s', onclick: async () => { try { await db.rpc('admin_set_order_status', { p_order: r.id, p_status: sel.value }); orders(); } catch (x) { alert(x.message); } } }, 'Aplicar'),
        el('button', { class: 'btn s', onclick: async () => { const n = prompt('Nota interna (solo la ves tú):', r.admin_note || ''); if (n === null) return; try { await db.rpc('admin_set_order_note', { p_order: r.id, p_note: n }); r.admin_note = n.trim() || null; draw(); } catch (x) { alert(x.message); } } }, '📝 Nota')));
  };
  const draw = () => { const s = shown(); cnt.textContent = s.length + ' de ' + all.length + ' pedidos'; list.replaceChildren(...s.map(row)); };
  q.oninput = draw; fl.onchange = draw;
  V_().replaceChildren(el('h2', {}, 'Pedidos'), q, fl, el('button', { class: 'btn s', onclick: csv }, '⬇️ Exportar CSV'), cnt, list); draw();
}
async function chatMod() {
  const rows = await db.sel('chat_messages', 'select=*,profiles(display_name,blocked)&order=id.desc&limit=100'), list = el('div');
  const draw = () => list.replaceChildren(...(rows.length ? rows : []).map(r => el('div', { class: 'row' },
    el('div', {}, el('b', {}, (r.profiles?.display_name || '—') + (r.profiles?.blocked ? ' (bloqueado)' : '')), el('div', { class: 'hint' }, new Date(r.created_at).toLocaleString() + ' · ' + r.kind), r.body ? el('div', {}, r.body) : '', r.image_url ? el('a', { href: r.image_url, target: '_blank', rel: 'noopener' }, 'Ver imagen') : ''),
    el('div', {},
      el('button', { class: 'btn s', onclick: async () => { if (!confirm('¿Borrar este mensaje?')) return; try { await db.rpc('chat_delete', { p_id: r.id }); rows.splice(rows.indexOf(r), 1); draw(); } catch (x) { alert(x.message); } } }, '🗑 Borrar'),
      el('button', { class: 'btn s', onclick: async () => { if (!confirm('¿Bloquear a este usuario? Se le cierran las sesiones y se ocultan sus publicaciones.')) return; try { await db.rpc('admin_set_blocked', { p_user: r.author_id, p_blocked: true }); alert('Usuario bloqueado.'); } catch (x) { alert(x.message); } } }, '⛔ Bloquear')))));
  V_().replaceChildren(el('h2', {}, '💬 Chat público'), el('p', { class: 'hint' }, 'Últimos 100 mensajes. Los chats privados no se muestran aquí: son privados. Para apagar el chat usa Ajustes → «Chat público y privado activado». Los mensajes públicos se borran solos a los 60 días.'), rows.length ? list : el('p', { class: 'hint' }, 'Aún no hay mensajes.'), rows.length ? '' : ''); draw();
}
async function backup() {
  const m = el('p', { class: 'msg' });
  V_().replaceChildren(el('h2', {}, '💾 Respaldo'), el('p', { class: 'hint' }, 'Descarga una copia JSON de tu catálogo y ajustes: productos, categorías, banners, cuentas de pago, cupones, ajustes y palabras bloqueadas. No incluye pedidos ni datos personales de clientes.'),
    el('button', { class: 'btn', onclick: async () => { try { const out = { version: 13, fecha: new Date().toISOString() }; for (const t of ['settings', 'categories', 'products', 'banners', 'seller_bank_accounts', 'coupons', 'banned_words']) out[t] = await db.sel(t, 'select=*'); download('luiggymarket-respaldo-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(out, null, 1), 'application/json'); m.className = 'msg ok'; m.textContent = 'Respaldo descargado.'; } catch (x) { m.className = 'msg err'; m.textContent = x.message; } } }, '⬇️ Descargar respaldo'), m);
}
async function settings() {
  const s = Object.fromEntries((await db.sel('settings')).map(x => [x.key, x.value])), fs = SET.map(x => field(x, s[x[0]]));
  V_().replaceChildren(el('h2', {}, 'Ajustes de la tienda'), ...fs.map(f => f.row), el('button', { class: 'btn', onclick: async () => { try { await db.upsert('settings', SET.map((x, i) => ({ key: x[0], value: fs[i].get() }))); alert('Guardado'); } catch (x) { alert(x.message); } } }, 'Guardar'));
}
async function dash() {
  const [o, low, pend, log, acc, bp] = await Promise.all([db.sel('orders', 'select=total,created_at&status=in.(pagado,enviado,entregado)'), db.sel('products', 'select=name,stock&stock=lte.3&active=eq.true'), db.sel('orders', 'select=id&status=eq.pendiente'), db.sel('security_audit_logs', 'select=*&order=id.desc&limit=8'), db.sel('profiles', 'select=role,verified_at,profile_done'), db.sel('broadcasts', 'select=id&status=eq.pending')]);
  const top = await db.sel('order_items', 'select=name,qty,orders!inner(status)&orders.status=in.(pagado,enviado,entregado)&limit=5000').catch(() => []), tm = {};
  top.forEach(x => { tm[x.name] = (tm[x.name] || 0) + x.qty; }); const topList = Object.entries(tm).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const sum = d => o.filter(x => new Date(x.created_at) >= Date.now() - d * 864e5).reduce((s, x) => s + +x.total, 0).toFixed(2);
  V_().replaceChildren(el('h2', {}, 'Resumen'), el('div', { class: 'stat' }, el('div', {}, 'Hoy', el('b', {}, '$' + sum(1))), el('div', {}, 'Semana', el('b', {}, '$' + sum(7))), el('div', {}, 'Mes', el('b', {}, '$' + sum(30))), el('div', {}, 'Por validar', el('b', {}, pend.length)), el('div', {}, 'Clientes', el('b', {}, acc.filter(a => a.role === 'client').length)), el('div', {}, 'Vendedores', el('b', {}, acc.filter(a => a.role === 'seller').length)), el('div', {}, 'Sin verificar', el('b', {}, acc.filter(a => !a.verified_at).length)), el('div', {}, 'Hojas de vida por aprobar', el('b', {}, bp.length))),
    el('h2', {}, 'Más vendidos'), ...(topList.length ? topList.map(([n, c]) => el('p', {}, c + ' × ' + n)) : [el('p', { class: 'hint' }, 'Aún sin ventas.')]),
    el('h2', {}, 'Stock bajo'), ...(low.length ? low.map(p => el('p', {}, p.name + ' — ' + p.stock)) : [el('p', { class: 'hint' }, 'Todo en orden.')]),
    el('h2', {}, 'Auditoría reciente'), ...log.map(l => el('p', { class: 'hint' }, new Date(l.at).toLocaleString() + ' · ' + l.action + ' · ' + JSON.stringify(l.detail))));
}
async function thread(uid, rid, back) {
  const [m, [u]] = await Promise.all([db.sel('messages', 'select=*&user_id=eq.' + uid + '&order=id.asc'), db.sel('profiles', 'select=display_name,email,phone&id=eq.' + uid)]);
  const tx = el('textarea', { maxlength: '1000', placeholder: 'Responder…' });
  V_().replaceChildren(el('h2', {}, 'Chat con ' + (u?.display_name || uid)), el('p', { class: 'hint' }, (u?.email || '') + ' ' + (u?.phone || '')),
    ...m.map(x => el('div', { class: 'row' }, el('div', {}, el('b', {}, x.from_admin ? 'Tú (admin)' : (u?.display_name || 'Usuario')), el('div', {}, x.body)))), withEmoji(tx),
    el('button', { class: 'btn', onclick: async () => { const b = tx.value.trim(); if (!b) return; try { await db.ins('messages', { user_id: uid, report_id: rid || null, from_admin: true, body: b }); thread(uid, rid, back); } catch (x) { alert(x.message); } } }, 'Enviar'),
    el('button', { class: 'btn alt', onclick: back }, 'Volver'));
}
async function inbox() {
  const m = await db.sel('messages', 'select=user_id,body,from_admin,profiles(display_name,email)&order=id.desc&limit=300'), seen = new Set();
  V_().replaceChildren(el('h2', {}, 'Mensajes de usuarios'), ...m.filter(x => !seen.has(x.user_id) && seen.add(x.user_id)).map(x => el('div', { class: 'row' }, el('div', {}, el('b', {}, x.profiles?.display_name || x.user_id), el('div', { class: 'hint' }, (x.from_admin ? 'Tú: ' : '') + x.body.slice(0, 100))), el('button', { class: 'btn s', onclick: () => thread(x.user_id, null, inbox) }, 'Abrir'))));
}
async function reports() {
  const r = await db.sel('scam_reports', 'select=*,accused:profiles!accused_id(id,display_name,email,scam_alert),reporter:profiles!reporter_id(id,display_name,email,phone)&order=id.desc&limit=100');
  const L = { open: 'Abierta', investigating: 'En revisión', confirmed: 'Estafa comprobada', dismissed: 'Descartada' };
  V_().replaceChildren(el('h2', {}, 'Denuncias de estafa'), ...r.map(x => {
    const sel = el('select', {}, Object.entries(L).map(([v, t]) => el('option', { value: v }, t))); sel.value = x.status;
    return el('div', { class: 'row' }, el('div', {}, el('b', {}, `${x.accused?.display_name} ⟵ denunciado por ${x.reporter?.display_name}`), el('div', {}, x.description),
      el('div', { class: 'hint' }, `Denunciante: ${x.reporter?.email || ''} ${x.reporter?.phone || ''}`), ...(x.evidence || []).map((u, i) => el('a', { href: u, target: '_blank', rel: 'noopener' }, '🖼 prueba ' + (i + 1) + ' ')), x.accused?.scam_alert ? el('div', { class: 'err' }, '🚨 Alarma activa') : ''),
      el('div', {}, sel, el('button', { class: 'btn s', onclick: async () => { try { await db.upd('scam_reports', x.id, { status: sel.value }); reports(); } catch (e) { alert(e.message); } } }, 'Aplicar'),
        el('button', { class: 'btn s', onclick: () => thread(x.reporter.id, x.id, reports) }, 'Hablar con el denunciante'),
        x.status === 'confirmed' && !x.accused?.scam_alert ? el('button', { class: 'btn s danger', onclick: async () => { const n = prompt('Mensaje de la alarma (lo verán todos los usuarios):', 'Reportado y confirmado por el administrador'); if (n === null) return; try { await db.rpc('admin_set_scam_alert', { p_user: x.accused.id, p_on: true, p_note: n }); reports(); } catch (e) { alert(e.message); } } }, '🚨 Activar alarma') : '',
        x.accused?.scam_alert ? el('button', { class: 'btn s', onclick: async () => { await db.rpc('admin_set_scam_alert', { p_user: x.accused.id, p_on: false }); reports(); } }, 'Retirar alarma') : ''));
  }));
}
async function users() {
  const [u, pr] = await Promise.all([db.sel('profiles', 'select=*&order=created_at.desc&limit=500'), db.sel('products', 'select=seller_id,status&seller_id=not.is.null&limit=2000')]);
  const cnt = {}; pr.forEach(x => { const c = cnt[x.seller_id] ||= { a: 0, p: 0 }; x.status === 'approved' ? c.a++ : x.status === 'pending' && c.p++; });
  const q = el('input', { placeholder: 'Buscar por nombre o correo…' }), fl = el('select', {}, [['all', 'Todos'], ['seller', 'Vendedores'], ['client', 'Clientes'], ['unverified', 'Sin verificar'], ['incomplete', 'Perfil incompleto'], ['blocked', 'Bloqueados']].map(([v, t]) => el('option', { value: v }, t)));
  const list = el('div');
  const draw = () => {
    const t = q.value.trim().toLowerCase(), f = fl.value;
    const rows = u.filter(r => (!t || (r.display_name + ' ' + (r.email || '')).toLowerCase().includes(t)) && (f === 'all' || (f === 'unverified' ? !r.verified_at : f === 'incomplete' ? !r.profile_done : f === 'blocked' ? r.blocked : r.role === f)));
    list.replaceChildren(el('p', { class: 'hint' }, rows.length + ' de ' + u.length + ' cuentas'), ...rows.map(r => {
      const c = cnt[r.id] || { a: 0, p: 0 };
      return el('div', { class: 'row' }, el('div', {}, el('b', {}, r.display_name + ' · ' + (r.role === 'seller' ? 'vendedor' : 'cliente') + (r.blocked ? ' · 🚫 bloqueado' : '')),
        el('div', { class: 'hint' }, `${r.email || r.id} · ${r.phone || 'sin WhatsApp'} · ${r.location || 'sin ubicación'}`),
        el('div', { class: 'hint' }, (r.verified_at ? '✅ correo verificado' : '⏳ sin verificar') + ' · ' + (r.profile_done ? '✅ perfil completo' : '⚠️ perfil incompleto') + (r.role === 'seller' ? ` · ${c.a} publicadas, ${c.p} pendientes` : '') + ' · alta ' + new Date(r.created_at).toLocaleDateString())),
        el('span', {}, el('button', { class: 'btn s', onclick: async () => { try { await db.rpc('admin_set_role', { p_user: r.id, p_role: r.role === 'seller' ? 'client' : 'seller' }); users(); } catch (x) { alert(x.message); } } }, r.role === 'seller' ? 'Pasar a cliente' : 'Pasar a vendedor'),
          el('button', { class: 'btn s', onclick: async () => { try { await db.rpc('admin_set_blocked', { p_user: r.id, p_blocked: !r.blocked }); users(); } catch (x) { alert(x.message); } } }, r.blocked ? 'Desbloquear' : 'Bloquear'),
          el('button', { class: 'btn s', onclick: () => thread(r.id, null, users) }, 'Mensaje'),
          el('button', { class: 'btn s danger', onclick: async () => { if (confirm('¿Eliminar la cuenta definitivamente?')) { try { await db.rpc('admin_delete_user', { p_user: r.id }); users(); } catch (x) { alert(x.message); } } } }, 'Eliminar')));
    }));
  };
  q.oninput = draw; fl.onchange = draw; V_().replaceChildren(el('h2', {}, 'Usuarios'), q, fl, list); draw();
}
async function moderation() {
  const [pp, rv] = await Promise.all([db.sel('products', 'select=*&status=eq.pending&order=id.desc'), db.sel('reviews', 'select=*,products(name)&order=id.desc&limit=100')]);
  const st = (id, s) => async () => { try { await db.upd('products', id, { status: s }); moderation(); } catch (x) { alert(x.message); } };
  V_().replaceChildren(el('h2', {}, 'Productos por aprobar'), ...(pp.length ? pp.map(p => el('div', { class: 'row' }, el('div', {}, el('b', {}, p.name + ' · $' + p.price), el('div', { class: 'hint' }, (p.description || '').slice(0, 140) + ' · ' + (p.images || []).length + ' fotos · ' + (p.videos || []).length + ' videos'), el('div', { class: 'hint' }, kvText(p.details).replace(/\n/g, ' | ')), ...(p.images || []).slice(0, 3).map(u => el('a', { href: u, target: '_blank', rel: 'noopener' }, '🖼 '))),
      el('span', {}, el('button', { class: 'btn s', onclick: st(p.id, 'approved') }, 'Aprobar'), el('button', { class: 'btn s danger', onclick: st(p.id, 'rejected') }, 'Rechazar')))) : [el('p', { class: 'hint' }, 'Nada pendiente.')]),
    el('h2', {}, 'Reseñas'), ...rv.map(r => el('div', { class: 'row' }, el('div', {}, el('b', {}, '★'.repeat(r.stars) + ' ' + r.author + (r.approved ? '' : ' · oculta')), el('div', { class: 'hint' }, (r.products?.name || '') + ': ' + (r.body || ''))),
      el('span', {}, el('button', { class: 'btn s', onclick: async () => { await db.upd('reviews', r.id, { approved: !r.approved }); moderation(); } }, r.approved ? 'Ocultar' : 'Mostrar'), el('button', { class: 'btn s danger', onclick: async () => { if (confirm('¿Borrar reseña?')) { await db.del('reviews', r.id); moderation(); } } }, 'Borrar')))));
}
async function broadcasts() {
  const r = await db.sel('broadcasts', 'select=*,author:profiles!author_id(display_name,email,phone)&order=id.desc&limit=100');
  const act = await db.sel('broadcast_actions', 'select=broadcast_id,action,note,u:profiles!user_id(display_name)&limit=2000'), lab = { pending: '⏳ Pendiente', approved: '✅ Difundida', rejected: '❌ Rechazada' };
  const st = (id, v) => async () => { try { await db.upd('broadcasts', id, { status: v }); broadcasts(); } catch (x) { alert(x.message); } };
  V_().replaceChildren(el('h2', {}, 'Difusión de hojas de vida'), el('p', { class: 'hint' }, 'Las aprobadas llegan a la bandeja privada de todos los usuarios. Activa "Difundir sin revisión previa" en Ajustes si quieres que salgan al instante.'),
    ...(r.length ? r.map(x => { const a = act.filter(y => y.broadcast_id === x.id), rec = a.filter(y => y.action === 'recommend');
      return el('div', { class: 'row' }, el('div', {}, el('b', {}, x.headline), el('div', { class: 'hint' }, `${lab[x.status]} · ${x.author?.display_name} · ${x.author?.email || ''} ${x.author?.phone || ''}`), el('div', {}, x.body || ''),
        el('div', { class: 'thumbs' }, (x.images || []).map(u => el('a', { href: u, target: '_blank', rel: 'noopener' }, el('img', { src: u, alt: '' })))),
        el('div', { class: 'hint' }, `👍 ${rec.length} recomendaciones · 🙈 ${a.length - rec.length} descartes`), ...rec.map(y => el('div', { class: 'hint' }, '👍 ' + (y.u?.display_name || '') + (y.note ? ': ' + y.note : '')))),
        el('span', {}, x.status !== 'approved' ? el('button', { class: 'btn s', onclick: st(x.id, 'approved') }, 'Aprobar y difundir') : '', x.status !== 'rejected' ? el('button', { class: 'btn s', onclick: st(x.id, 'rejected') }, 'Rechazar') : '',
          el('button', { class: 'btn s danger', onclick: async () => { if (confirm('¿Eliminar?')) { try { await db.del('broadcasts', x.id); broadcasts(); } catch (e) { alert(e.message); } } } }, 'Borrar')));
    }) : [el('p', { class: 'hint' }, 'Aún no hay hojas de vida.')]));
}
async function words() {
  const w = await db.sel('banned_words', 'select=word&order=word'), i = el('input', { placeholder: 'palabra (minúsculas, sin tildes)' });
  V_().replaceChildren(el('h2', {}, 'Palabras bloqueadas'), el('p', { class: 'hint' }, 'El filtro normaliza tildes, números tipo leet y letras separadas, y rechaza productos, perfiles y reseñas que las contengan.'), i,
    el('button', { class: 'btn', onclick: async () => { const v = i.value.trim().toLowerCase(); if (v.length < 3) return; try { await db.ins('banned_words', { word: v }); words(); } catch (x) { alert(x.message); } } }, 'Agregar'),
    ...w.map(r => el('div', { class: 'row' }, el('span', {}, r.word), el('button', { class: 'btn s danger', onclick: async () => { await db.del2('banned_words', r.word); words(); } }, 'Quitar'))));
}
function pwa() {
  V_().replaceChildren(el('h2', {}, 'PWA'), el('p', { class: 'hint' }, 'Si cambiaste algo y el cliente sigue viendo lo anterior, purga la caché.'),
    el('button', { class: 'btn', onclick: async () => { (await caches.keys()).forEach(k => caches.delete(k)); navigator.serviceWorker?.controller?.postMessage('PURGE'); alert('Caché purgada.'); } }, '🧹 Purgar caché PWA'));
}
async function logout() {
  if (vRead()) { setTok(null); location.reload(); return; } // bloquear: la sesión sigue cifrada en este dispositivo
  await auth.logout(); setTok(null); sessionStorage.removeItem('lm_gate'); next();
}
function access() {
  const v = vRead(), p1 = el('input', { type: 'password', autocomplete: 'new-password' }), p2 = el('input', { type: 'password', autocomplete: 'new-password' }), m = el('p', { class: 'msg' });
  V_().replaceChildren(el('h2', {}, '🔐 Acceso'),
    el('p', { class: 'hint' }, v ? `Acceso rápido activo en este dispositivo. Aperturas desde el último login con Supabase: ${v.n || 0} de ${OPEN_LIMIT}.` : 'Este dispositivo no tiene acceso rápido: se pide correo y contraseña de Supabase.'),
    el('label', {}, v ? 'Nueva contraseña de acceso' : 'Crear contraseña de acceso (mín. 10)', p1), el('label', {}, 'Repítela', p2),
    el('button', { class: 'btn', onclick: async () => {
      if (p1.value.length < 10) { m.className = 'msg err'; m.textContent = 'Mínimo 10 caracteres.'; return; }
      if (p1.value !== p2.value) { m.className = 'msg err'; m.textContent = 'No coinciden.'; return; }
      try { const u = await auth.user(); VSALT = crypto.getRandomValues(new Uint8Array(16)); VKEY = await vKey(p1.value, VSALT); VMETA = { email: u.email, n: 0 }; await vSave(sessionStorage.getItem('lm_tok_r')); m.className = 'msg ok'; m.textContent = 'Contraseña de acceso guardada.'; p1.value = p2.value = ''; }
      catch (x) { m.className = 'msg err'; m.textContent = x.message; }
    } }, '💾 Guardar contraseña'),
    el('button', { class: 'btn danger', onclick: async () => { if (!confirm('Se cierra la sesión en TODOS los dispositivos y se borra el acceso rápido aquí. ¿Continuar?')) return; await auth.logout(); localStorage.removeItem(VK); setTok(null); location.reload(); } }, '🗑️ Olvidar este dispositivo'), m);
}
function start() {
  const tabs = [['Inicio', dash], ['Pedidos', orders], ['Productos', () => crud('products')], ['Categorías', () => crud('categories')], ['Banners', () => crud('banners')], ['Cuentas', () => crud('seller_bank_accounts')], ['Cupones', () => crud('coupons')], ['Chat', chatMod], ['Ajustes', settings], ['Reportes', reports], ['Mensajes', inbox], ['Usuarios', users], ['Moderación', moderation], ['Difusión', broadcasts], ['Palabras', words], ['Respaldo', backup], ['PWA', pwa], ['🔐 Acceso', access], ['⚙️ Configuración', () => show('wizard')]];
  $('nav').replaceChildren(...tabs.map(([n, f]) => el('button', { class: 'btn s', onclick: async () => { try { await f(); } catch (x) { V_().replaceChildren(el('p', { class: 'err' }, x.message)); } } }, n)), el('button', { class: 'btn s danger', onclick: logout }, 'Salir'));
  if (!INACT) { INACT = true; inactivityLogout(async () => { if (!vRead()) await auth.logout(); setTok(null); }); } // con acceso rápido solo se bloquea
  tabs[0][1]().catch(x => V_().replaceChildren(el('p', { class: 'err' }, x.message)));
}
next();
