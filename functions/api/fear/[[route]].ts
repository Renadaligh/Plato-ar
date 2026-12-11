import { getAdmin } from '../../_admin';
import { logAdmin } from '../../_audit';
import { sniff } from '../../_img';
import { body, json, type Ctx, type Env } from '../../_lib';
import { sameOrigin, sha256 } from '../../_auth';
import { BOARD_COLORS, DISC_MESSAGE_LIMIT } from '../../../src/fear/config';
import { CELLS, IP_FACTOR, board, bump, cells, cleanName, cleanPixels, cleanText, closed, countDone, ensure, numbers, pixelsOut, readSponsors, usedToday, validLabel, visitor } from '../../_fear';

/** The birthday page API (/api/fear/…). Visitors have no account: a device cookie + a hashed address apply the limits. Admin routes need the admin dashboard login. */
type V = Awaited<ReturnType<typeof visitor>>;
const reply = (v: V, data: unknown, status = 200) => { const r = json(data, status); if (v.setCookie) r.headers.append('set-cookie', v.setCookie); return r; };
const PHOTO_MAX = 3 * 1024 * 1024;
const TEAM_ROW = 'team'; // the team code lives in fear_board (k='team', done = sha256 of the code; '' = off), so no extra table
const codeHash = (code: string) => sha256('fear-team:' + code);
const teamToken = (hash: string) => sha256('fear-team-token:' + hash);
/** True when the request carries a valid team token ("Authorization: Team <token>"). Changing or disabling the code makes every old token stop working. */
async function isTeam(request: Request, env: Env): Promise<boolean> {
  const m = /^Team ([0-9a-f]{64})$/.exec(request.headers.get('authorization') ?? '');
  if (!m) return false;
  const row = await env.DB.prepare('SELECT done FROM fear_board WHERE k = ?').bind(TEAM_ROW).first<{ done: string }>();
  return !!row?.done && (await teamToken(row.done)) === m[1];
}
const photoKey = (url: string) => /^\/api\/img\/([0-9a-f-]{36}\.(?:png|jpg|webp|gif))$/.exec(url)?.[1] ?? '';

async function leftToday(env: Env, v: V, perDay: number) {
  const [d, i] = await Promise.all([usedToday(env, 'd:' + v.dev), usedToday(env, 'i:' + v.ip)]);
  return Math.max(0, Math.min(perDay - d, perDay * IP_FACTOR - i));
}

export const onRequest = async ({ request, env }: Ctx) => {
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/api\/fear\/?/, '').split('/').filter(Boolean);
  const method = request.method;
  const v = await visitor(request);
  try {
    await ensure(env);
  } catch { return reply(v, { error: 'database' }, 500); }
  if (method !== 'GET' && method !== 'HEAD' && !sameOrigin(request)) return reply(v, { error: 'forbidden' }, 403);
  const [a, b2] = parts;

  // ── public reads ───────────────────────────────────────────
  if (method === 'GET' && a === 'sponsors') return reply(v, await readSponsors(env));
  if (method === 'GET' && a === 'discs') {
    const { results } = await env.DB.prepare('SELECT id, name, message, label, pixels, photo, cursed, created_at FROM fear_discs WHERE status = \'live\' ORDER BY created_at ASC LIMIT 300').all<{ id: string; name: string; message: string; label: string; pixels: string; photo: string; cursed: number; created_at: number }>();
    return reply(v, results.map((r) => ({ id: r.id, name: r.name, message: r.message, label: r.label, pixels: pixelsOut(r.pixels), photo: r.photo || null, cursed: !!r.cursed })));
  }
  if (method === 'GET' && a === 'board') {
    const bd = await board(env);
    // an admin may preview the finished picture before the birthday (?preview=1 with the dashboard login)
    const adm = url.searchParams.get('preview') === '1' ? ((await getAdmin(request, env)) || (await isTeam(request, env))) : null;
    const full = closed() || !!adm || false;
    return reply(v, { cells: cells(bd.done, full), done: countDone(bd.done), total: CELLS, locked: !!bd.locked, closed: closed(), perDay: bd.per_day, left: await leftToday(env, v, bd.per_day), full });
  }
  if (method === 'GET' && a === 'picture') {
    const bd = await board(env);
    if (closed() || bd.locked) return reply(v, { numbers: [] });
    return reply(v, { numbers: numbers() });
  }
  if (method === 'GET' && a === 'me') {
    const bd = await board(env);
    const r = await env.DB.prepare('SELECT status FROM fear_discs WHERE device = ? LIMIT 1').bind(v.dev).first<{ status: string }>();
    return reply(v, { disc: !!r, left: await leftToday(env, v, bd.per_day), perDay: bd.per_day });
  }

  // ── visitor writes ─────────────────────────────────────────
  // A disc carries a drawing, a photo, a message, or any combination of the three — burning a disc
  // and dropping a memory used to be two separate features/routes; a photo is what the old /memory
  // route (now gone) used to be for, so it arrives the same way that did: multipart form data, not
  // JSON, since it may carry a binary file.
  if (method === 'POST' && a === 'disc') {
    let name = '', message = '', label = '', cursed = false, pixels: string | null = null, file: Blob | null = null;
    try {
      const f = await request.formData();
      name = cleanName(f.get('name'), 14); message = cleanText(f.get('message'), DISC_MESSAGE_LIMIT);
      label = typeof f.get('label') === 'string' ? (f.get('label') as string) : '';
      cursed = f.get('cursed') === '1';
      const rawPixels = f.get('pixels');
      if (typeof rawPixels === 'string' && rawPixels) { try { pixels = cleanPixels(JSON.parse(rawPixels)); } catch { return reply(v, { error: 'invalid' }, 400); } }
      const p = f.get('photo'); if (p && typeof p !== 'string' && (p as Blob).size > 0) file = p as Blob;
    } catch { return reply(v, { error: 'invalid' }, 400); }
    if (!name || !validLabel(label)) return reply(v, { error: 'invalid' }, 400);
    if (!pixels && !file && !message) return reply(v, { error: 'invalid' }, 400); // a disc needs a drawing, a photo or a message — at least one
    if (await env.DB.prepare('SELECT 1 AS x FROM fear_discs WHERE device = ? LIMIT 1').bind(v.dev).first()) return reply(v, { error: 'already' }, 409);
    const nk = name.toLowerCase();
    if (await env.DB.prepare('SELECT 1 AS x FROM fear_discs WHERE name_key = ? AND status != \'removed\' LIMIT 1').bind(nk).first()) return reply(v, { error: 'name_taken' }, 409);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM fear_discs WHERE ip = ?').bind(v.ip).first<{ n: number }>();
    if ((n?.n ?? 0) >= 6) return reply(v, { error: 'ip_limit' }, 429);
    let photo = '';
    if (file) {
      if (file.size > PHOTO_MAX) return reply(v, { error: 'too-large' }, 413);
      if (!env.IMAGES) return reply(v, { error: 'storage-not-configured' }, 500);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = sniff(bytes);
      if (!kind) return reply(v, { error: 'unsupported' }, 415);
      const key = `${crypto.randomUUID()}.${kind.ext}`;
      await env.IMAGES.put(key, bytes, { httpMetadata: { contentType: kind.type } });
      photo = `/api/img/${key}`;
    }
    await env.DB.prepare('INSERT INTO fear_discs (id, name, name_key, message, label, pixels, photo, cursed, status, device, ip, created_at) VALUES (?,?,?,?,?,?,?,?,\'pending\',?,?,?)')
      .bind(crypto.randomUUID().slice(0, 12), name, nk, message, label, pixels ?? '', photo, cursed ? 1 : 0, v.dev, v.ip, Date.now()).run();
    return reply(v, { ok: true });
  }
  if (method === 'POST' && a === 'paint') {
    const x = await body(request);
    const index = Number(x.index), colour = Number(x.colour);
    if (!Number.isInteger(index) || index < 0 || index >= CELLS || !Number.isInteger(colour) || !BOARD_COLORS[colour]) return reply(v, { ok: false, reason: 'invalid' }, 400);
    const bd = await board(env);
    if (closed()) return reply(v, { ok: false, reason: 'locked' });
    if (bd.locked) return reply(v, { ok: false, reason: 'locked' });
    if (bd.done[index] === '1') return reply(v, { ok: false, reason: 'done' });
    const need = numbers()[index];
    if (need !== colour) return reply(v, { ok: false, reason: 'wrong', needs: need });
    if ((await leftToday(env, v, bd.per_day)) <= 0) return reply(v, { ok: false, reason: 'limit' });
    // the pixel is taken only if it is still empty (two people tapping the same pixel: one wins)
    const res = await env.DB.prepare('UPDATE fear_board SET done = substr(done, 1, ?) || \'1\' || substr(done, ?) WHERE k = \'main\' AND substr(done, ?, 1) = \'0\'').bind(index, index + 2, index + 1).run() as { meta?: { changes?: number } };
    if (res.meta && res.meta.changes === 0) return reply(v, { ok: false, reason: 'done' });
    await Promise.all([bump(env, 'd:' + v.dev), bump(env, 'i:' + v.ip)]);
    return reply(v, { ok: true });
  }

  // ── team code login (event staff without a dashboard account) ──
  if (method === 'POST' && a === 'team-login') {
    if (!sameOrigin(request)) return reply(v, { error: 'forbidden' }, 403);
    const key = 'tl:' + v.ip;
    if ((await usedToday(env, key)) >= 10) return reply(v, { error: 'too-many' }, 429); // 10 wrong codes a day per address
    const x = await body(request);
    const code = typeof x.code === 'string' ? x.code.trim().slice(0, 60) : '';
    const row = await env.DB.prepare('SELECT done FROM fear_board WHERE k = ?').bind(TEAM_ROW).first<{ done: string }>();
    if (!code || !row?.done || (await codeHash(code)) !== row.done) { await bump(env, key); return reply(v, { error: 'invalid' }, 401); }
    return reply(v, { token: await teamToken(row.done) });
  }

  // ── admin (dashboard login) or team (team code) ────────────
  if (a === 'admin') {
    const adm = await getAdmin(request, env);
    const team = adm ? false : await isTeam(request, env);
    if (!adm && !team) return reply(v, { error: 'unauthorized' }, 401);
    if (adm?.mustChange) return reply(v, { error: 'must_change' }, 403);
    const owner = !!adm; // true for a dashboard-account login; kept only for the activity log's actor name below — no action in this route is gated on it any more (dashboard admins and the team have identical permissions here, including the team code itself)
    const log = (act: string, d: string) => logAdmin(env, adm ? adm.username : 'fear-team', 'fear.' + act, d).catch(() => undefined);
    if (b2 === 'sponsors') {
      if (method === 'POST') {
        const x = await body(request);
        const name = typeof x.name === 'string' ? x.name.trim().slice(0, 30) : '';
        const amount = typeof x.amount === 'string' && x.amount.trim() !== '' || typeof x.amount === 'number' ? Number(x.amount) : NaN;
        if (!name || !Number.isSafeInteger(amount) || amount < 0 || amount > 1e12) return reply(v, { error: 'invalid sponsor' }, 400);
        if (typeof x.id === 'string' && x.id) {
          await env.DB.prepare('UPDATE fear_sponsors SET name = ?, amount = ? WHERE id = ?').bind(name, amount, x.id).run();
        } else {
          await env.DB.prepare('INSERT INTO fear_sponsors (id, name, amount, created_at) VALUES (?, ?, ?, ?)').bind(crypto.randomUUID(), name, amount, Date.now()).run();
        }
        await log('sponsor-save', name);
      } else if (method === 'DELETE') {
        const id = url.searchParams.get('id');
        if (!id) return reply(v, { error: 'id required' }, 400);
        await env.DB.prepare('DELETE FROM fear_sponsors WHERE id = ?').bind(id).run();
        await log('sponsor-delete', id);
      } else if (method === 'PUT') {
        const x = await body(request);
        const unit = (typeof x.unit === 'string' ? x.unit.trim().slice(0, 12) : '') || 'Coins';
        await env.DB.prepare("INSERT INTO fear_settings (k, v) VALUES ('sponsor_unit', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(unit).run();
        await log('sponsor-unit', unit);
      } else return reply(v, { error: 'method not allowed' }, 405);
      return reply(v, await readSponsors(env));
    }
    if (method === 'GET' && b2 === 'list') {
      const d = await env.DB.prepare('SELECT id, name, message, label, pixels, photo, cursed, status, device, created_at FROM fear_discs ORDER BY created_at DESC LIMIT 500').all<{ id: string; name: string; message: string; label: string; pixels: string; photo: string; cursed: number; status: string; device: string; created_at: number }>();
      const items = d.results
        .map((r) => ({ kind: 'disc' as const, id: r.id, name: r.name, message: r.message, label: r.label, pixels: pixelsOut(r.pixels), photo: r.photo || null, cursed: !!r.cursed, status: r.status, who: r.device.slice(0, 6), createdAt: r.created_at }))
        .sort((p, q) => q.createdAt - p.createdAt);
      const bd = await board(env);
      // teamOn is no longer admin-only to see: the Team access panel (code rotation included) is shown
      // to everyone signed in here, so everyone needs the real current value, not a hidden one.
      const teamRow = await env.DB.prepare('SELECT done FROM fear_board WHERE k = ?').bind(TEAM_ROW).first<{ done: string }>();
      return reply(v, { role: owner ? 'admin' : 'team', teamOn: !!teamRow?.done, items, board: { cells: cells(bd.done, true).map((n, i) => (bd.done[i] === '1' ? n : 0)), full: cells(bd.done, true), done: countDone(bd.done), total: CELLS, locked: !!bd.locked, perDay: bd.per_day } });
    }
    if (method === 'POST') {
      const x = await body(request);
      const kind = x.kind === 'disc' ? 'fear_discs' : '';
      const id = typeof x.id === 'string' ? x.id.slice(0, 40) : '';
      if (b2 === 'status' && kind && id && (x.status === 'live' || x.status === 'pending' || x.status === 'removed')) {
        await env.DB.prepare(`UPDATE ${kind} SET status = ? WHERE id = ?`).bind(x.status, id).run();
        await log('status', `${x.kind} ${id} → ${x.status}`);
        return reply(v, { ok: true });
      }
      if (b2 === 'delete' && kind && id) {
        const r = await env.DB.prepare('SELECT photo FROM fear_discs WHERE id = ?').bind(id).first<{ photo: string }>(); const k = photoKey(r?.photo ?? ''); if (k && env.IMAGES) await env.IMAGES.delete(k).catch(() => undefined);
        await env.DB.prepare(`DELETE FROM ${kind} WHERE id = ?`).bind(id).run();
        await log('delete', `${x.kind} ${id}`);
        return reply(v, { ok: true });
      }
      if (b2 === 'team-code') { // set, change or switch off the team code — anyone signed in here can, admin or team alike (stored only as a hash)
        const c = typeof x.code === 'string' ? x.code.trim() : '';
        if (c && (c.length < 6 || c.length > 40)) return reply(v, { error: 'invalid' }, 400);
        await env.DB.prepare('INSERT INTO fear_board (k, done, locked, per_day) VALUES (?, ?, 0, 0) ON CONFLICT(k) DO UPDATE SET done = excluded.done').bind(TEAM_ROW, c ? await codeHash(c) : '').run();
        await log('team-code', c ? 'set' : 'off');
        return reply(v, { ok: true });
      }
      if (b2 === 'clear') { // bulk delete of discs: only = removed | everything
        const onlyRemoved = x.only === 'removed';
        const where = onlyRemoved ? ' WHERE status = \'removed\'' : '';
        const { results } = await env.DB.prepare(`SELECT photo FROM fear_discs${where}`).all<{ photo: string }>();
        for (const r of results) { const k = photoKey(r.photo); if (k && env.IMAGES) await env.IMAGES.delete(k).catch(() => undefined); }
        await env.DB.prepare(`DELETE FROM fear_discs${where}`).run();
        await log('clear', onlyRemoved ? 'removed only' : 'everything');
        return reply(v, { ok: true });
      }
      if (b2 === 'board') {
        if (x.reset === true) { await env.DB.prepare('UPDATE fear_board SET done = ? WHERE k = \'main\'').bind('0'.repeat(CELLS)).run(); await env.DB.prepare('DELETE FROM fear_usage').run(); await log('board', 'reset (picture + daily limits)'); }
        if (x.complete === true) { await env.DB.prepare('UPDATE fear_board SET done = ? WHERE k = \'main\'').bind('1'.repeat(CELLS)).run(); await log('board', 'completed'); }
        if (typeof x.locked === 'boolean') { await env.DB.prepare('UPDATE fear_board SET locked = ? WHERE k = \'main\'').bind(x.locked ? 1 : 0).run(); await log('board', x.locked ? 'locked' : 'unlocked'); }
        if (x.perDay !== undefined) { const n = Math.floor(Number(x.perDay)); if (n >= 1 && n <= 500) { await env.DB.prepare('UPDATE fear_board SET per_day = ? WHERE k = \'main\'').bind(n).run(); await log('board', `pixels per day ${n}`); } }
        return reply(v, { ok: true });
      }
      if (b2 === 'reset-limits') { // lets the team test again: forget who already burned a disc / painted today
        await env.DB.prepare('DELETE FROM fear_usage').run();
        if (x.discs === true) await env.DB.prepare('UPDATE fear_discs SET device = \'\', ip = \'\'').run();
        await log('reset-limits', x.discs === true ? 'daily pixels + one-disc limit' : 'daily pixels');
        return reply(v, { ok: true });
      }
    }
    return reply(v, { error: 'not-found' }, 404);
  }
  return reply(v, { error: 'not-found' }, 404);
};
