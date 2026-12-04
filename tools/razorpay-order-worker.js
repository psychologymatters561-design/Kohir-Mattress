/* Kohir Mattresses: creates Razorpay orders for the website checkout.

   Why this exists: the price must be set on a server. If the browser sent the amount,
   anyone could edit it and pay ₹1. This worker reads the price from products.json itself.

   Deploy (Cloudflare Workers, free plan is enough):
     1. Create a worker, paste this file.
     2. Settings > Variables, add:
          RAZORPAY_KEY_ID      rzp_live_...        (plain text)
          RAZORPAY_KEY_SECRET  ...                 (encrypt this one)
          ALLOWED_ORIGIN       https://psychologymatters561-design.github.io   (the site's origin)
          PRODUCTS_URL         https://psychologymatters561-design.github.io/Kohir-Mattress/products.json
     3. In index.html set KOHIR_CONFIG.razorpay = { key: "rzp_live_...", orderEndpoint: "https://<worker>.workers.dev/orders" }.

   Paid orders appear in the Razorpay dashboard with the model, size, address and gift details in the notes.
   For an instant alert, add a Razorpay webhook for payment.captured to the team's email or WhatsApp tool. */

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': origin === env.ALLOWED_ORIGIN ? origin : env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/orders') return reply(404, { error: 'not_found' });
    if (origin !== env.ALLOWED_ORIGIN) return reply(403, { error: 'origin' });

    let input;
    try { input = await req.json(); } catch (e) { return reply(400, { error: 'bad_json' }); }
    const modelId = String(input.model || ''), sizeId = String(input.size || '');

    /* The price comes from products.json, with the same rules the page uses: no price while it is flagged for confirmation. */
    const res = await fetch(env.PRODUCTS_URL, { cf: { cacheTtl: 300 } });
    if (!res.ok) return reply(502, { error: 'catalogue' });
    const data = await res.json();
    const m = (data.models || []).find(x => x.id === modelId && !x.hidden);
    const flagged = m && (m.flags || []).some(f => f.confirm && f.field === 'prices.' + sizeId);
    const price = m && !m.pricesConfirm && !flagged && m.prices ? m.prices[sizeId] : null;
    if (typeof price !== 'number' || price <= 0) return reply(400, { error: 'no_price' });

    /* Razorpay notes: at most 15 keys, 256 characters each. */
    const notes = { model: modelId, size: sizeId };
    const extra = input.notes && typeof input.notes === 'object' ? input.notes : {};
    ['address', 'gift', 'gift_contact'].forEach(k => { if (extra[k]) notes[k] = String(extra[k]).slice(0, 250); });

    const rz = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Basic ' + btoa(env.RAZORPAY_KEY_ID + ':' + env.RAZORPAY_KEY_SECRET) },
      body: JSON.stringify({ amount: Math.round(price * 100), currency: 'INR', receipt: ('kohir_' + modelId + '_' + sizeId + '_' + Date.now()).slice(0, 40), notes })
    });
    if (!rz.ok) return reply(502, { error: 'razorpay' });
    const order = await rz.json();
    return reply(200, { id: order.id, amount: order.amount, currency: order.currency });
  }
};
