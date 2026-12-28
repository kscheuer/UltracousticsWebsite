// POST /api/boxes: the Ultracoustics GUI reports which firmware a box runs.
// Keeps one row per box in the D1 database bound as BOXES. The key (_middleware.js) can
// be dug out of the app, so a row is information only: nothing may act on it.
const MAX_BYTES = 1000;
const VERSION = /^[\w.+-]{1,40}$/;

const SAVE = `
  INSERT INTO boxes (serial, main, v1550, v638, read_at, first_seen, last_seen)
  VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
  ON CONFLICT (serial) DO UPDATE SET
    main  = iif(excluded.read_at >= read_at, excluded.main, main),
    v1550 = iif(excluded.read_at >= read_at, excluded.v1550, v1550),
    v638  = iif(excluded.read_at >= read_at, excluded.v638, v638),
    read_at = max(excluded.read_at, read_at),
    last_seen = excluded.last_seen`;

const answer = (status) => new Response(null, { status });

export async function onRequestPost({ request, env }) {
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return answer(413);
  const text = await request.text();
  if (text.length > MAX_BYTES) return answer(413);
  let report;
  try {
    report = JSON.parse(text);
  } catch {
    return answer(400);
  }
  const { schema, serial, firmware, read_at } = report ?? {};
  if (schema !== 1 || typeof serial !== 'string' || !/^[0-9A-F]{24}$/.test(serial)
      || !Number.isInteger(read_at) || read_at < 0) return answer(400);
  const versions = ['main', '1550', '638'].map((board) => firmware?.[board] ?? null);
  if (!versions.every((v) => v === null || (typeof v === 'string' && VERSION.test(v)))) {
    return answer(400);
  }
  const now = Math.floor(Date.now() / 1000);
  // A computer whose clock is ahead must not hold back later reads
  await env.BOXES.prepare(SAVE).bind(serial, ...versions, Math.min(read_at, now), now).run();
  return answer(204);
}
