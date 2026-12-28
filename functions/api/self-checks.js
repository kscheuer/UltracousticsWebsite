// POST /api/self-checks: the Ultracoustics GUI sends a finished Self-check report, as the
// bytes of its .bsreport file, with the box's serial number in X-Box-Serial.
// Kept in the D1 database bound as BOXES. As in boxes.js, a report is information only.
const MAX_BYTES = 200000;    // real ones are under 80 KB
const MAX_REPORTS = 2400;    // stops short of the free plan's 500 MB, so boxes.js always has room
const MAGIC = 'BROADSONIC-SELF-TEST-';

const SAVE = `
  INSERT INTO self_checks (serial, received_at, report)
  SELECT ?1, ?2, ?3 WHERE (SELECT count(*) FROM self_checks) < ?4`;

const answer = (status) => new Response(null, { status });

export async function onRequestPost({ request, env }) {
  const serial = request.headers.get('x-box-serial') ?? '';
  if (!/^[0-9A-F]{24}$/.test(serial)) return answer(400);
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return answer(413);
  const report = await request.arrayBuffer();
  if (report.byteLength > MAX_BYTES) return answer(413);
  if (new TextDecoder().decode(report.slice(0, MAGIC.length)) !== MAGIC) return answer(400);
  const now = Math.floor(Date.now() / 1000);
  const { meta } = await env.BOXES.prepare(SAVE).bind(serial, now, report, MAX_REPORTS).run();
  return answer(meta.changes ? 204 : 507);
}
