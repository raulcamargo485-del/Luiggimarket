// Diagnóstico de conexiones (lo usa el botón «Probar todo» del CMS). NUNCA devuelve llaves ni secretos: solo sí/no.
// Variables de Netlify: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (obligatorias) · TURNSTILE_SECRET, NTFY_TOPIC, NTFY_TOKEN, NTFY_SERVER, ACCOUNT_EMAIL_DOMAIN (opcionales)
const J = (s, b) => ({ statusCode: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(b) });
const roleOf = k => { try { return JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString()).role || ''; } catch { return /^sb_secret_/.test(k) ? 'service_role' : ''; } };
const TABLES = ['settings', 'orders', 'order_private_details', 'account_recovery', 'coupons', 'chat_messages', 'user_stickers', 'dm_threads', 'dm_messages'];

exports.handler = async () => {
  const E = process.env, url = String(E.SUPABASE_URL || '').trim().replace(/\/+$/, ''), K = String(E.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const out = {
    env: { SUPABASE_URL: !!url, SUPABASE_SERVICE_ROLE_KEY: !!K, TURNSTILE_SECRET: !!E.TURNSTILE_SECRET, NTFY_TOPIC: !!E.NTFY_TOPIC, ACCOUNT_EMAIL_DOMAIN: !!E.ACCOUNT_EMAIL_DOMAIN },
    host: '', keyRole: K ? roleOf(K) : '', reachable: false, tables: {}, schema: 0,
  };
  try { out.host = new URL(url).host; } catch { out.host = ''; }
  if (!url || !K || !out.host) return J(200, out);
  const h = { apikey: K, Authorization: 'Bearer ' + K };
  const get = async path => { try { const r = await fetch(url + '/rest/v1/' + path, { headers: h, signal: AbortSignal.timeout(7000) }); return { s: r.status, j: r.ok ? await r.json().catch(() => null) : null }; } catch { return { s: 0, j: null }; } };
  const v = await get('settings?select=value&key=eq.schema_version&limit=1');
  out.reachable = v.s > 0; out.status = v.s;
  out.schema = Number(v.j?.[0]?.value) || 0;
  await Promise.all(TABLES.map(async t => { out.tables[t] = (await get(t + '?select=*&limit=1')).s === 200; }));
  return J(200, out);
};
agregar health.js
