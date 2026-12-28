// Runs before everything under /api/: only the Ultracoustics GUI may send here.
// The GUI holds the key; this is its SHA-256, so the key itself is not in this public
// repository. It is in every copy of the app, so it shows a request came from the app, not
// from which box. To replace a key, list both until customers have the new GUI.
const KEYS = ['0b3de11eaee10f9224bed658a7f07268ab2d6f55448d660217419d32eb2117b1'];

export async function onRequest({ request, next }) {
  const key = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  const hex = [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return KEYS.includes(hex) ? next() : new Response(null, { status: 401 });
}
