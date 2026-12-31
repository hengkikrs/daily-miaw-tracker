// Worker MiawAI: menjalankan model gratis Workers AI (10.000 neuron per hari, tanpa kartu).
// Hanya menerima permintaan dari function Vercel proyek ini. Buktinya token OIDC yang
// ditandatangani Vercel, jadi tidak ada kunci rahasia yang disimpan di mana pun.
// POST { models:[...], messages:[...] } -> { reply, model } atau { error }.

const TEAM = 'hengkikrs-projects';
const PROJECT = 'tracker-daily';
const ISSUERS = [`https://oidc.vercel.com/${TEAM}`, 'https://oidc.vercel.com'];
const MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/zai-org/glm-4.7-flash'];

const keyCache = new Map(); // issuer -> { at, keys }

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

function b64(part) {
  const bin = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function publicKey(issuer, kid) {
  let hit = keyCache.get(issuer);
  const age = hit ? Date.now() - hit.at : Infinity;
  // Kunci bisa berganti: ambil ulang tiap jam, atau saat ada kid baru (paling sering semenit sekali).
  if (age > 3600000 || (age > 60000 && !hit.keys.some((k) => k.kid === kid))) {
    const res = await fetch(`${issuer}/.well-known/jwks`);
    if (!res.ok) throw new Error('jwks');
    hit = { at: Date.now(), keys: (await res.json()).keys || [] };
    keyCache.set(issuer, hit);
  }
  return hit.keys.find((k) => k.kid === kid);
}

async function fromOurServer(req) {
  try {
    const parts = String(req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').split('.');
    if (parts.length !== 3) return false;
    const read = (part) => JSON.parse(new TextDecoder().decode(b64(part)));
    const head = read(parts[0]);
    const claims = read(parts[1]);
    const now = Date.now() / 1000;
    if (head.alg !== 'RS256' || !ISSUERS.includes(claims.iss)) return false;
    if (!String(claims.sub).startsWith(`owner:${TEAM}:project:${PROJECT}:environment:`)) return false;
    if (!(claims.exp > now) || (claims.nbf && claims.nbf > now + 60)) return false;
    const jwk = await publicKey(claims.iss, head.kid);
    if (!jwk) return false;
    const algo = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, algo, false, ['verify']);
    return await crypto.subtle.verify(algo, key, b64(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  } catch (e) {
    return false;
  }
}

export default {
  async fetch(req, env) {
    if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
    if (!(await fromOurServer(req))) return json(401, { error: 'unauthorized' });
    let body;
    try { body = await req.json(); } catch (e) { return json(400, { error: 'bad_json' }); }
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const models = (Array.isArray(body.models) ? body.models : []).filter((m) => MODELS.includes(m));
    if (!messages.length || !models.length) return json(400, { error: 'bad_request' });

    for (const model of models) {
      try {
        const out = await env.AI.run(model, {
          messages,
          max_tokens: 1200,
          temperature: 0.6,
          chat_template_kwargs: { enable_thinking: false },
        });
        const choice = out && out.choices && out.choices[0];
        const reply = String((choice && choice.message && choice.message.content) || (out && out.response) || '').trim();
        if (reply) return json(200, { reply, model });
      } catch (e) {
        const text = String((e && e.message) || e);
        console.error(model, text.slice(0, 300));
        // Jatah harian berlaku untuk semua model, jadi model cadangan tidak akan menolong.
        if (/4006|daily free allocation/i.test(text)) return json(429, { error: 'daily_quota' });
      }
    }
    return json(502, { error: 'upstream_error' });
  },
};
