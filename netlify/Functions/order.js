// Crea pedidos en servidor: verifica captcha (Turnstile), llama a create_order con service_role y avisa por ntfy.
// Variables de entorno (Netlify → Site settings): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, [TURNSTILE_SECRET], [NTFY_TOPIC, NTFY_TOKEN, NTFY_SERVER]
const J = (s, b) => ({ statusCode: s, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const KEYS = ['p_items','p_delivery','p_name','p_phone','p_email','p_address','p_bank','p_acct_type','p_acct_number','p_holder','p_receipt_url','p_honeypot','p_coupon'];
exports.handler = async e => {
  if (e.httpMethod === 'GET') return J(200, { ok: true });
  if (e.httpMethod !== 'POST') return J(405, { error: 'Método no permitido' });
  let b; try { b = JSON.parse(e.body || '{}'); } catch { return J(400, { error: 'JSON inválido' }); }
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: K, TURNSTILE_SECRET, NTFY_TOPIC, NTFY_TOKEN, NTFY_SERVER } = process.env;
  if (!SUPABASE_URL || !K) return J(500, { error: 'Servidor sin configurar' });
  if (TURNSTILE_SECRET) {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: TURNSTILE_SECRET, response: String(b.captcha || ''), remoteip: e.headers['x-nf-client-connection-ip'] || '' }) });
    if (!(await r.json()).success) return J(403, { error: 'Captcha inválido' });
  }
  const args = Object.fromEntries(KEYS.filter(k => k in b).map(k => [k, b[k]]));
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/create_order', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) return J(400, { error: (j && j.message) || 'No se pudo crear el pedido' });
  if (NTFY_TOPIC) { // el aviso solo lleva el código (nada sensible); tópico aleatorio + token Bearer en el servidor
    await fetch((NTFY_SERVER || 'https://ntfy.sh') + '/' + NTFY_TOPIC, { method: 'POST', headers: { Title: 'Nuevo pedido LuiggyMarket', ...(NTFY_TOKEN ? { Authorization: 'Bearer ' + NTFY_TOKEN } : {}) }, body: 'Pedido ' + j + ' por validar en el CMS' }).catch(() => {});
  }
  return J(200, { code: j });
};
agregar order.js
