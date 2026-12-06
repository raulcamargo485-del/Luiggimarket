// Cuentas SIN correo: usuario + contraseña + código de recuperación aleatorio (se muestra una sola vez; en Supabase solo queda su hash).
// Supabase Auth exige un correo, así que cada usuario recibe uno interno "usuario@dominio" que NUNCA recibe mensajes
// (la cuenta se crea ya confirmada con la API de administración: no se envía ningún correo).
// Variables de entorno (Netlify → Site settings): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, [ACCOUNT_EMAIL_DOMAIN], [TURNSTILE_SECRET]
// Acciones (POST JSON): signup | recover | newcode.   GET ?u=usuario → correo interno de ese usuario (para iniciar sesión).
const crypto = require('crypto');
const J = (s, b) => ({ statusCode: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(b) });
const ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // sin 0/O/1/I/L para que se pueda copiar a mano sin confusión
const RESERVED = /^(admin|administrador|administrator|root|soporte|support|luiggy|luiggymarket|luiggyfong|tienda|ayuda|moderador|oficial|sistema|system|null|undefined)$/;
const USER_RE = /^[a-z0-9][a-z0-9._-]{2,19}$/;
const fails = new Map(); // freno básico por IP (por instancia; el freno real por usuario está en la base)

const cleanUser = s => String(s || '').trim().toLowerCase();
const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const genCode = () => { let c = ''; for (let i = 0; i < 20; i++) c += ALPHA[crypto.randomInt(ALPHA.length)]; return c; };
const fmtCode = c => c.match(/.{5}/g).join('-');
const hashCode = (code, salt) => crypto.scryptSync(code, salt, 32).toString('hex');
const pack = code => { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + hashCode(code, salt); };
const same = (code, stored) => {
  const [salt, h] = String(stored || '').split(':'); if (!salt || !h) return false;
  const a = Buffer.from(hashCode(code, salt), 'hex'), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const hostOf = u => { try { return new URL(u).hostname; } catch { return ''; } };
const domains = () => [...new Set([process.env.ACCOUNT_EMAIL_DOMAIN, hostOf(process.env.URL), 'luiggymarket.app'].map(d => String(d || '').trim().toLowerCase()).filter(Boolean))];

const cfg = () => { const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: K } = process.env; return SUPABASE_URL && K ? { url: SUPABASE_URL.replace(/\/+$/, ''), K } : null; };
async function sb(c, path, { method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(c.url + path, { method, headers: { apikey: c.K, Authorization: 'Bearer ' + c.K, 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  return { ok: r.ok, status: r.status, j };
}
const errOf = r => (r.j && (r.j.msg || r.j.message || r.j.error_description || r.j.error)) || ('HTTP ' + r.status);
const policy = (p, p2) => {
  if (typeof p !== 'string' || p.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (Buffer.byteLength(p) > 72) return 'La contraseña es demasiado larga (máximo 72 caracteres).';
  if (p !== p2) return 'Las contraseñas no coinciden.';
  return '';
};
async function captchaOk(b, e) {
  if (!process.env.TURNSTILE_SECRET) return true;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET, response: String(b.captcha || ''), remoteip: e.headers['x-nf-client-connection-ip'] || '' }) });
  return !!(await r.json().catch(() => ({}))).success;
}
const session = async (c, email, password) => {
  const r = await sb(c, '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  return r.ok && r.j?.access_token ? { access_token: r.j.access_token, refresh_token: r.j.refresh_token } : null;
};
// Guarda (o reemplaza) el hash del código de recuperación de un usuario
async function saveCode(c, userId, loginName, code, replace) {
  const row = { user_id: userId, login_name: loginName, code_hash: pack(code), attempts: 0, locked_until: null, updated_at: new Date().toISOString() };
  return sb(c, '/rest/v1/account_recovery' + (replace ? '?on_conflict=user_id' : ''), { method: 'POST', body: row, headers: { Prefer: replace ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal' } });
}

async function signup(c, b, e) {
  const name = cleanUser(b.username);
  if (!USER_RE.test(name)) return J(400, { error: 'El usuario debe tener de 3 a 20 caracteres: letras, números, punto, guion o guion bajo (sin espacios ni tildes).' });
  if (RESERVED.test(name)) return J(400, { error: 'Ese nombre de usuario no está disponible. Elige otro.' });
  const pe = policy(b.password, b.password2); if (pe) return J(400, { error: pe });
  const role = b.role === 'seller' ? 'seller' : 'client';
  const x = await sb(c, '/rest/v1/rpc/is_explicit', { method: 'POST', body: { t: name } });
  if (x.ok && x.j === true) return J(400, { error: 'Ese nombre de usuario no está permitido. Elige otro.' });
  const dup = await sb(c, '/rest/v1/account_recovery?select=user_id&login_name=eq.' + encodeURIComponent(name));
  if (!dup.ok) return J(500, { error: 'Falta ejecutar el SQL v11 en Supabase (tabla account_recovery). Detalle: ' + errOf(dup) });
  if (dup.j.length) return J(409, { error: 'Ese nombre de usuario ya está en uso. Elige otro.' });
  let user = null, email = '', last = null;
  for (const d of domains()) {
    email = name + '@' + d;
    const r = await sb(c, '/auth/v1/admin/users', { method: 'POST', body: { email, password: b.password, email_confirm: true, user_metadata: { display_name: name, username: name, role } } });
    if (r.ok && r.j?.id) { user = r.j; break; }
    last = r;
    const m = JSON.stringify(r.j || '').toLowerCase();
    if (/already|exists|registered/.test(m)) return J(409, { error: 'Ese nombre de usuario ya está en uso. Elige otro.' });
    if (/password/.test(m) && !/email/.test(m)) return J(400, { error: 'Supabase rechazó la contraseña: ' + errOf(r) });
    // cualquier otro rechazo (p. ej. dominio de correo inválido) → se prueba el siguiente dominio
  }
  if (!user) return J(502, { error: 'Supabase no aceptó crear la cuenta (' + errOf(last) + '). Si dice que el correo es inválido, define ACCOUNT_EMAIL_DOMAIN en Netlify con un dominio tuyo que tenga correo (registro MX).' });
  const code = genCode(), sv = await saveCode(c, user.id, name, code, false);
  if (!sv.ok) { // sin el código la cuenta no se puede recuperar: se deshace todo
    await sb(c, '/auth/v1/admin/users/' + user.id, { method: 'DELETE' });
    return J(500, { error: 'No se pudo guardar el código de recuperación (' + errOf(sv) + '). Verifica que ejecutaste el SQL v11.' });
  }
  return J(200, { username: name, email, code: fmtCode(code), session: await session(c, email, b.password) });
}

async function recover(c, b) {
  const name = cleanUser(b.username), code = normCode(b.code);
  const GENERIC = 'Usuario o código de recuperación incorrecto.';
  const pe = policy(b.password, b.password2); if (pe) return J(400, { error: pe });
  if (!name || code.length !== 20) return J(400, { error: GENERIC });
  const q = await sb(c, '/rest/v1/account_recovery?select=*&login_name=eq.' + encodeURIComponent(name));
  if (!q.ok) return J(500, { error: 'No se pudo consultar la recuperación (' + errOf(q) + '). Verifica el SQL v11.' });
  const row = q.j[0]; if (!row) return J(400, { error: GENERIC });
  if (row.locked_until && new Date(row.locked_until) > new Date()) return J(429, { error: 'Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo.' });
  if (!same(code, row.code_hash)) {
    const n = (row.attempts || 0) + 1;
    await sb(c, '/rest/v1/account_recovery?user_id=eq.' + row.user_id, { method: 'PATCH', body: n >= 5 ? { attempts: 0, locked_until: new Date(Date.now() + 15 * 60e3).toISOString() } : { attempts: n }, headers: { Prefer: 'return=minimal' } });
    return J(400, { error: GENERIC });
  }
  const up = await sb(c, '/auth/v1/admin/users/' + row.user_id, { method: 'PUT', body: { password: b.password } });
  if (!up.ok) return J(400, { error: 'No se pudo cambiar la contraseña: ' + errOf(up) });
  const fresh = genCode(), sv = await saveCode(c, row.user_id, row.login_name, fresh, true); // el código usado se descarta: se entrega uno nuevo
  if (!sv.ok) return J(500, { error: 'La contraseña cambió, pero no se pudo guardar el código nuevo. Entra y genera uno nuevo desde tu perfil.' });
  return J(200, { ok: true, code: fmtCode(fresh) });
}

// Con la sesión abierta y la contraseña actual, genera un código nuevo (el anterior deja de servir)
async function newcode(c, b, e) {
  const tok = String((e.headers.authorization || e.headers.Authorization || '')).replace(/^Bearer\s+/i, '');
  if (!tok) return J(401, { error: 'Inicia sesión primero.' });
  const u = await fetch(c.url + '/auth/v1/user', { headers: { apikey: c.K, Authorization: 'Bearer ' + tok } }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!u?.id || !u.email) return J(401, { error: 'Tu sesión venció. Vuelve a entrar.' });
  if (!(await session(c, u.email, String(b.password || '')))) return J(403, { error: 'La contraseña no es correcta.' });
  const loginName = String(u.user_metadata?.username || u.email).toLowerCase(), code = genCode();
  const old = await sb(c, '/rest/v1/account_recovery?select=login_name&user_id=eq.' + u.id);
  const sv = await saveCode(c, u.id, old.ok && old.j[0] ? old.j[0].login_name : loginName, code, true);
  if (!sv.ok) return J(500, { error: 'No se pudo guardar el código nuevo (' + errOf(sv) + ').' });
  return J(200, { code: fmtCode(code), username: old.ok && old.j[0] ? old.j[0].login_name : loginName });
}

exports.handler = async e => {
  const c = cfg();
  if (e.httpMethod === 'GET') {
    const u = cleanUser((e.queryStringParameters || {}).u);
    if (!u) { // comprobación para el CMS: ¿está configurado y existe la tabla del SQL v11?
      let table = false; if (c) { const r = await sb(c, '/rest/v1/account_recovery?select=user_id&limit=1'); table = r.ok; }
      return J(200, { ok: true, configured: !!c, table, domain: domains()[0] });
    }
    if (!c || !USER_RE.test(u)) return J(200, { email: u + '@' + domains()[0] });
    const r = await sb(c, '/rest/v1/account_recovery?select=user_id&login_name=eq.' + encodeURIComponent(u));
    let email = u + '@' + domains()[0];
    if (r.ok && r.j[0]) { const a = await sb(c, '/auth/v1/admin/users/' + r.j[0].user_id); if (a.ok && a.j?.email) email = a.j.email; }
    return J(200, { email });
  }
  if (e.httpMethod !== 'POST') return J(405, { error: 'Método no permitido' });
  if (!c) return J(500, { error: 'Servidor sin configurar: define SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Netlify.' });
  let b; try { b = JSON.parse(e.body || '{}'); } catch { return J(400, { error: 'JSON inválido' }); }
  if (b.website) return J(400, { error: 'Solicitud rechazada.' }); // honeypot
  const ip = e.headers['x-nf-client-connection-ip'] || e.headers['x-forwarded-for'] || '?', now = Date.now(), f = (fails.get(ip) || []).filter(t => now - t < 10 * 60e3);
  if (f.length >= 30) return J(429, { error: 'Demasiadas solicitudes. Espera unos minutos.' });
  fails.set(ip, [...f, now]);
  try {
    if (b.action === 'signup' || b.action === 'recover') if (!(await captchaOk(b, e))) return J(403, { error: 'Captcha inválido. Recarga la página e inténtalo de nuevo.' });
    if (b.action === 'signup') return await signup(c, b, e);
    if (b.action === 'recover') return await recover(c, b);
    if (b.action === 'newcode') return await newcode(c, b, e);
    return J(400, { error: 'Acción no válida' });
  } catch (x) { return J(500, { error: 'Error del servidor: ' + (x.message || x) }); }
};agregar account.js
