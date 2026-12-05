// Cliente mínimo de Supabase (REST/Auth) y Cloudinary. Sin librerías externas → CSP estricta.
import { analyzeImage } from './security.js';
let KEY = 'lm_tok'; // CMS usa 'lm_tok'; la tienda llama useKey('lm_utok') para no mezclar sesiones
export const useKey = k => { KEY = k; };
export const cfg = () => ({ ...(window.LM_CONFIG || {}), ...JSON.parse(localStorage.getItem('lm_cfg') || '{}') });
export const saveCfg = c => localStorage.setItem('lm_cfg', JSON.stringify(c));
export const getTok = () => sessionStorage.getItem(KEY);
let tokHook = null; export const onTokens = f => { tokHook = f; }; // el CMS guarda cifrado cada refresh_token nuevo
export const setTok = (t, r) => { if (t) sessionStorage.setItem(KEY, t); else { sessionStorage.removeItem(KEY); sessionStorage.removeItem(KEY + '_r'); } if (r) { sessionStorage.setItem(KEY + '_r', r); if (t && tokHook) tokHook(r); } };
async function raw(path, { method = 'GET', body, headers = {} } = {}, token) {
  const c = cfg();
  const r = await fetch(c.supabaseUrl + path, { method, headers: { apikey: c.anonKey, Authorization: 'Bearer ' + (token || c.anonKey), 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body) });
  const t = await r.text(); let j; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  if (!r.ok) { const e = new Error(j?.msg || j?.message || j?.error_description || r.statusText); e.status = r.status; e.code = j?.error_code || j?.code || ''; throw e; }
  return j;
}
// Las llamadas de Auth (registro, código, login) y las lecturas públicas van SIEMPRE con la llave anónima:
// si viajaran con un token de sesión viejo o vencido, Supabase respondería 401 y el código nunca se enviaría.
const anon = (path, o = {}) => raw(path, o, null);
async function req(path, o = {}) {
  try { return await raw(path, o, getTok()); }
  catch (e) {
    const rt = sessionStorage.getItem(KEY + '_r');
    if (e.status === 401 && getTok()) {
      const s = rt ? await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: rt } }).catch(() => null) : null;
      if (s) { setTok(s.access_token, s.refresh_token); return raw(path, o, s.access_token); }
      setTok(null); // sesión vencida: se descarta y las lecturas públicas (categorías, productos…) siguen funcionando
      if ((o.method || 'GET') === 'GET') return raw(path, o, null);
    }
    throw e;
  }
}
const R = t => `/rest/v1/${t}`;
export const db = {
  sel: (t, q = '') => req(`${R(t)}?${q}`),
  ins: (t, b) => req(R(t), { method: 'POST', body: b }),
  upsert: (t, b) => req(R(t), { method: 'POST', body: b, headers: { Prefer: 'resolution=merge-duplicates' } }),
  upd: (t, id, b) => req(`${R(t)}?id=eq.${id}`, { method: 'PATCH', body: b }),
  del: (t, id) => req(`${R(t)}?id=eq.${id}`, { method: 'DELETE' }),
  del2: (t, w) => req(`${R(t)}?word=eq.${encodeURIComponent(w)}`, { method: 'DELETE' }),
  rpc: (f, b = {}) => req(`/rest/v1/rpc/${f}`, { method: 'POST', body: b }),
  ping: () => anon('/auth/v1/settings'),
  pub: (t, q = '') => anon(`${R(t)}?${q}`), // lectura pública (sin sesión)
};
export const auth = {
  password: (email, password) => anon('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }),
  signup: (email, password, data, captcha) => anon('/auth/v1/signup', { method: 'POST', body: { email, password, data, ...(captcha ? { gotrue_meta_security: { captcha_token: captcha } } : {}) } }),
  verifySignup: (email, token) => anon('/auth/v1/verify', { method: 'POST', body: { email, token, type: 'signup' } }),
  resend: email => anon('/auth/v1/resend', { method: 'POST', body: { type: 'signup', email } }),
  user: () => req('/auth/v1/user'),
  refresh: rt => raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: rt } }),
  sendOtp: email => anon('/auth/v1/otp', { method: 'POST', body: { email, create_user: false } }),
  verify: (email, token) => anon('/auth/v1/verify', { method: 'POST', body: { email, token, type: 'email' } }),
  logout: () => req('/auth/v1/logout', { method: 'POST' }).catch(() => {}),
};
// ---- Cuentas por usuario + código de recuperación (función de Netlify; no depende del correo de Supabase) ----
const FN = '/.netlify/functions/account';
async function fn(body, token) {
  let r; try { r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }); }
  catch { throw new Error('Sin conexión con el servidor. Inténtalo de nuevo.'); }
  const j = await r.json().catch(() => null);
  if (!j) throw new Error('La función de cuentas no está desplegada en Netlify. Despliega con Git o Netlify CLI (ver TRASPASO v10).');
  if (!r.ok) { const e = new Error(j.error || 'Error del servidor'); e.status = r.status; throw e; }
  return j;
}
export const acct = {
  signup: (b, captcha) => fn({ action: 'signup', ...b, captcha }),
  recover: (b, captcha) => fn({ action: 'recover', ...b, captcha }),
  newcode: password => fn({ action: 'newcode', password }, getTok()),
  // correo interno que corresponde a un usuario (para iniciar sesión directo contra Supabase)
  emailFor: async u => {
    let r; try { r = await fetch(FN + '?u=' + encodeURIComponent(u)); } catch { throw new Error('Sin conexión con el servidor. Inténtalo de nuevo.'); }
    const j = await r.json().catch(() => null);
    if (!j?.email) throw new Error('La función de cuentas no está desplegada en Netlify. Despliega con Git o Netlify CLI (ver TRASPASO v10).');
    return j.email;
  },
};
export async function upload(file, preset, cloud) {
  const c = cfg(); cloud = cloud || c.cloudName; preset = preset || c.preset;
  if (!cloud || !preset) throw new Error('Cloudinary no configurado');
  const a = await analyzeImage(file); if (!a.ok) throw new Error(a.emoji + ' ' + a.phrase); file = a.file; // imagen verificada y re-codificada
  const fd = new FormData(); fd.append('file', file); fd.append('upload_preset', preset);
  let r, j;
  try { r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, { method: 'POST', body: fd }); j = await r.json().catch(() => ({})); }
  catch { throw new Error('Cloudinary: sin conexión o un bloqueador impidió la solicitud a api.cloudinary.com.'); }
  if (!r.ok) {
    const m = j.error?.message || ('HTTP ' + r.status);
    let h = 'Cloudinary: ' + m;
    if (/preset/i.test(m) && /not found|invalid/i.test(m)) h = 'Cloudinary: no existe ese Upload Preset. Cópialo exacto (mayúsculas incluidas) de Settings → Upload → Upload presets.';
    else if (/api_key|unsigned|whitelist/i.test(m)) h = 'Cloudinary: el preset está en modo Signed. Ábrelo en Settings → Upload y cambia Signing mode a Unsigned.';
    else if (r.status === 401 || r.status === 404 || /cloud.?name/i.test(m)) h = 'Cloudinary: el Cloud Name parece incorrecto. Cópialo del Dashboard (Product Environment Credentials), no es tu nombre de usuario. (' + m + ')';
    throw new Error(h);
  }
  return j.secure_url.replace('/upload/', '/upload/f_auto,q_auto/');
}

// Mensaje claro (y apto para clientes) para los errores comunes del registro; el detalle técnico va entre paréntesis.
export function authMsg(e) {
  const m = String(e?.message || ''), c = String(e?.code || ''), d = m ? ` (${m})` : '';
  console.warn('[auth]', e?.status, c, m);
  if (/invalid login credentials|invalid_credentials/i.test(m + c)) return 'Usuario o contraseña incorrectos.';
  if (e?.status === 429 || /rate.?limit|too many|security purposes|only request this after/i.test(m + c)) return 'Se enviaron demasiados correos seguidos. Espera unos minutos y vuelve a intentar.';
  if (/error sending|sending confirmation|smtp|unexpected_failure/i.test(m + c)) return 'No pudimos enviar el correo con el código. Espera unos minutos e inténtalo de nuevo o contacta a la tienda.' + d;
  if (/captcha/i.test(m + c)) return 'Falta resolver el captcha. Recarga la página e inténtalo de nuevo.';
  if (/signups? (not allowed|are disabled)|signup_disabled/i.test(m + c)) return 'El registro de nuevos usuarios no está disponible por ahora.' + d;
  if (/database error saving new user/i.test(m)) return 'No se pudo crear la cuenta. Inténtalo de nuevo más tarde.' + d;
  return m;
}
