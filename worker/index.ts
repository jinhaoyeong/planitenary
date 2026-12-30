/**
 * The small server behind the app on Cloudflare. It keeps one shared copy of
 * the trips in a D1 database so both phones see the same plans, budget,
 * lists, documents and photos, and it checks the passcode so nobody else can
 * read or change them. Everything that isn't under /api is the app itself.
 */

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Set with `npx wrangler secret put PASSCODE`. Never in the code. */
  PASSCODE?: string;
}

const COOKIE = 'ot_session';
const SESSION_SECONDS = 400 * 24 * 60 * 60; // browsers keep a cookie 400 days at most
const RENEW_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

// Guessing: 8 wrong tries per address every 15 minutes, 60 from everywhere an hour.
const IP_LIMIT = 8;
const IP_WINDOW_MS = 15 * 60 * 1000;
const GLOBAL_LIMIT = 60;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;

const CHUNK_BYTES = 1_000_000; // D1 keeps at most 2 MB in one value
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_DOC_CHARS = 1_900_000;
const DOCS_PER_PAGE = 40;

const KEY_PATTERN = /^[A-Za-z0-9_.:-]{1,200}$/;
const FILE_ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
const MIME_PATTERN = /^[\w.+-]+\/[\w.+-]+$/;
// Types a browser would run as a page; these are only ever downloaded.
const ACTIVE_TYPES = /html|xml|svg|javascript/i;

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

/* ─── small crypto helpers ─── */

const encoder = new TextEncoder();

const toBase64Url = (bytes: ArrayBuffer | Uint8Array) => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let text = '';
  for (const byte of view) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const sha256 = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)));

const sameBytes = (a: Uint8Array, b: Uint8Array) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
};

/* ─── sessions: a signed cookie, no table to look up ─── */

let signingKey: Promise<CryptoKey> | null = null;

/** A random key made once and kept in the database, so cookies can't be forged. */
const getSigningKey = (env: Env) => {
  if (!signingKey) {
    signingKey = (async () => {
      const fresh = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
      await env.DB.prepare('INSERT OR IGNORE INTO settings (name, value) VALUES (?1, ?2)').bind('session-key', fresh).run();
      const row = await env.DB.prepare('SELECT value FROM settings WHERE name = ?1').bind('session-key').first<{ value: string }>();
      if (!row) throw new Error('No session key');
      return crypto.subtle.importKey('raw', encoder.encode(row.value), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    })().catch((error) => {
      signingKey = null;
      throw error;
    });
  }
  return signingKey;
};

/** Changes whenever the passcode does, which signs everyone out. */
const passcodeTag = async (passcode: string) => toBase64Url((await sha256(`our-trips:${passcode}`)).slice(0, 12));

const sign = async (env: Env, text: string) =>
  toBase64Url(await crypto.subtle.sign('HMAC', await getSigningKey(env), encoder.encode(text)));

const issueSession = async (env: Env, passcode: string) => {
  const issued = Date.now().toString(36);
  const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(12)));
  const body = `${issued}.${nonce}`;
  return `${body}.${await sign(env, `${body}.${await passcodeTag(passcode)}`)}`;
};

/** When the session was made, or null if the cookie is missing, forged or from an old passcode. */
const readSession = async (request: Request, env: Env): Promise<number | null> => {
  if (!env.PASSCODE) return null;
  const cookie = request.headers.get('cookie') ?? '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!match) return null;
  const [issued, nonce, signature] = match[1].split('.');
  if (!issued || !nonce || !signature) return null;
  const expected = await sign(env, `${issued}.${nonce}.${await passcodeTag(env.PASSCODE)}`);
  if (!sameBytes(encoder.encode(expected), encoder.encode(signature))) return null;
  const issuedAt = parseInt(issued, 36);
  if (!Number.isFinite(issuedAt) || Date.now() - issuedAt > SESSION_SECONDS * 1000) return null;
  return issuedAt;
};

const sessionCookie = (request: Request, value: string) => {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/api; Max-Age=${SESSION_SECONDS}; HttpOnly; SameSite=Strict${secure}`;
};

/* ─── unlocking ─── */

const unlock = async (request: Request, env: Env) => {
  if (!env.PASSCODE) return json({ error: 'not-set-up' }, 503);

  let passcode = '';
  try {
    const body = (await request.json()) as { passcode?: unknown };
    passcode = typeof body.passcode === 'string' ? body.passcode.slice(0, 64) : '';
  } catch {
    return json({ error: 'bad-request' }, 400);
  }

  const ip = request.headers.get('cf-connecting-ip') ?? 'local';
  const now = Date.now();
  await env.DB.prepare('DELETE FROM unlock_attempts WHERE at < ?1').bind(now - GLOBAL_WINDOW_MS).run();
  const counts = await env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM unlock_attempts WHERE ip = ?1 AND at > ?2) AS mine,
       (SELECT MIN(at) FROM unlock_attempts WHERE ip = ?1 AND at > ?2) AS mineOldest,
       (SELECT COUNT(*) FROM unlock_attempts WHERE at > ?3) AS everyone,
       (SELECT MIN(at) FROM unlock_attempts WHERE at > ?3) AS everyoneOldest`,
  ).bind(ip, now - IP_WINDOW_MS, now - GLOBAL_WINDOW_MS).first<{ mine: number; mineOldest: number | null; everyone: number; everyoneOldest: number | null }>();

  const mine = counts?.mine ?? 0;
  const everyone = counts?.everyone ?? 0;
  if (mine >= IP_LIMIT || everyone >= GLOBAL_LIMIT) {
    const until = mine >= IP_LIMIT
      ? (counts?.mineOldest ?? now) + IP_WINDOW_MS
      : (counts?.everyoneOldest ?? now) + GLOBAL_WINDOW_MS;
    const retryAfter = Math.max(1, Math.ceil((until - now) / 1000));
    return json({ error: 'too-many', retryAfter }, 429, { 'retry-after': String(retryAfter) });
  }

  const right = sameBytes(await sha256(passcode), await sha256(env.PASSCODE));
  if (!right) {
    await env.DB.prepare('INSERT INTO unlock_attempts (ip, at) VALUES (?1, ?2)').bind(ip, now).run();
    return json({ error: 'wrong', triesLeft: Math.max(0, IP_LIMIT - mine - 1) }, 401);
  }

  await env.DB.prepare('DELETE FROM unlock_attempts WHERE ip = ?1').bind(ip).run();
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request, await issueSession(env, env.PASSCODE)) });
};

/* ─── shared lists ─── */

const listDocs = async (url: URL, env: Env) => {
  const after = Math.max(0, parseInt(url.searchParams.get('after') ?? '0', 10) || 0);
  const { results } = await env.DB.prepare(
    'SELECT key, value, version, seq FROM docs WHERE seq > ?1 ORDER BY seq LIMIT ?2',
  ).bind(after, DOCS_PER_PAGE + 1).all<{ key: string; value: string | null; version: number; seq: number }>();
  const more = results.length > DOCS_PER_PAGE;
  const docs = more ? results.slice(0, DOCS_PER_PAGE) : results;
  return json({ docs, last: docs.length ? docs[docs.length - 1].seq : after, more });
};

const saveDoc = async (key: string, request: Request, env: Env) => {
  let value: string | null;
  let baseVersion: number;
  try {
    const body = (await request.json()) as { value?: unknown; baseVersion?: unknown };
    value = typeof body.value === 'string' ? body.value : null;
    baseVersion = typeof body.baseVersion === 'number' && Number.isFinite(body.baseVersion) ? body.baseVersion : 0;
  } catch {
    return json({ error: 'bad-request' }, 400);
  }
  if (value !== null && value.length > MAX_DOC_CHARS) return json({ error: 'too-big' }, 413);

  // One statement, so two phones saving at once can't both win: the second
  // finds the version moved on and gets the newer copy back to merge with.
  const saved = await env.DB.prepare(
    `INSERT INTO docs (key, value, version, seq, updated_at)
       VALUES (?1, ?2, 1, (SELECT IFNULL(MAX(seq), 0) + 1 FROM docs), ?3)
     ON CONFLICT (key) DO UPDATE SET
       value = excluded.value,
       version = docs.version + 1,
       seq = excluded.seq,
       updated_at = excluded.updated_at
     WHERE docs.version = ?4
     RETURNING version, seq`,
  ).bind(key, value, Date.now(), baseVersion).first<{ version: number; seq: number }>();

  if (saved) return json({ version: saved.version, seq: saved.seq });

  const current = await env.DB.prepare('SELECT value, version FROM docs WHERE key = ?1').bind(key).first<{ value: string | null; version: number }>();
  return json({ error: 'conflict', value: current?.value ?? null, version: current?.version ?? 0 }, 409);
};

/* ─── files ─── */

const putFile = async (id: string, request: Request, env: Env) => {
  const existing = await env.DB.prepare('SELECT size FROM files WHERE id = ?1').bind(id).first();
  if (existing) return json({ ok: true });

  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MAX_FILE_BYTES) return json({ error: 'too-big' }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) return json({ error: 'empty' }, 400);
  if (bytes.byteLength > MAX_FILE_BYTES) return json({ error: 'too-big' }, 413);

  const rawType = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const contentType = MIME_PATTERN.test(rawType) ? rawType : 'application/octet-stream';
  const chunks = Math.ceil(bytes.byteLength / CHUNK_BYTES);

  const statements: D1PreparedStatement[] = [];
  for (let idx = 0; idx < chunks; idx += 1) {
    const piece = bytes.subarray(idx * CHUNK_BYTES, Math.min(bytes.byteLength, (idx + 1) * CHUNK_BYTES));
    statements.push(env.DB.prepare('INSERT OR REPLACE INTO file_chunks (file_id, idx, data) VALUES (?1, ?2, ?3)').bind(id, idx, piece));
  }
  // The file only shows up once every piece is in.
  statements.push(env.DB.prepare(
    'INSERT OR REPLACE INTO files (id, content_type, size, chunks, created_at) VALUES (?1, ?2, ?3, ?4, ?5)',
  ).bind(id, contentType, bytes.byteLength, chunks, Date.now()));
  await env.DB.batch(statements);
  return json({ ok: true }, 201);
};

const getFile = async (id: string, env: Env) => {
  const file = await env.DB.prepare('SELECT content_type, size, chunks FROM files WHERE id = ?1').bind(id)
    .first<{ content_type: string; size: number; chunks: number }>();
  if (!file) return json({ error: 'not-found' }, 404);

  let next = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const index = next;
      if (index >= file.chunks) {
        controller.close();
        return;
      }
      next += 1;
      const row = await env.DB.prepare('SELECT data FROM file_chunks WHERE file_id = ?1 AND idx = ?2').bind(id, index)
        .first<{ data: ArrayBuffer | number[] }>();
      if (!row) {
        controller.error(new Error('Missing piece'));
        return;
      }
      controller.enqueue(row.data instanceof ArrayBuffer ? new Uint8Array(row.data) : new Uint8Array(row.data));
    },
  });

  const active = ACTIVE_TYPES.test(file.content_type);
  return new Response(stream, {
    headers: {
      'content-type': active ? 'application/octet-stream' : file.content_type,
      'content-length': String(file.size),
      'cache-control': 'private, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      ...(active ? { 'content-disposition': 'attachment' } : {}),
    },
  });
};

const deleteFile = async (id: string, env: Env) => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM files WHERE id = ?1').bind(id),
    env.DB.prepare('DELETE FROM file_chunks WHERE file_id = ?1').bind(id),
  ]);
  return json({ ok: true });
};

/* ─── routing ─── */

const handleApi = async (request: Request, env: Env, url: URL): Promise<Response> => {
  const path = url.pathname;
  const method = request.method;

  // Only this site's own pages may change anything. (While developing, the
  // app's dev server passes requests on, so the host it asked for counts.)
  const origin = request.headers.get('origin');
  if (method !== 'GET' && method !== 'HEAD' && origin && origin !== url.origin) {
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {
      // not an address
    }
    if (!originHost || originHost !== request.headers.get('host')) return json({ error: 'forbidden' }, 403);
  }

  if (path === '/api/unlock' && method === 'POST') return unlock(request, env);

  const issuedAt = await readSession(request, env);
  if (issuedAt === null) return json({ error: env.PASSCODE ? 'locked' : 'not-set-up' }, env.PASSCODE ? 401 : 503);

  let response: Response;
  if (path === '/api/session' && method === 'GET') {
    response = json({ ok: true });
  } else if (path === '/api/docs' && method === 'GET') {
    response = await listDocs(url, env);
  } else if (path.startsWith('/api/docs/') && method === 'PUT') {
    const key = decodeURIComponent(path.slice('/api/docs/'.length));
    response = KEY_PATTERN.test(key) ? await saveDoc(key, request, env) : json({ error: 'bad-key' }, 400);
  } else if (path.startsWith('/api/files/')) {
    const id = path.slice('/api/files/'.length);
    if (!FILE_ID_PATTERN.test(id)) response = json({ error: 'bad-id' }, 400);
    else if (method === 'GET' || method === 'HEAD') response = await getFile(id, env);
    else if (method === 'PUT') response = await putFile(id, request, env);
    else if (method === 'DELETE') response = await deleteFile(id, env);
    else response = json({ error: 'not-found' }, 404);
  } else {
    response = json({ error: 'not-found' }, 404);
  }

  // Keep a phone that's in use signed in, a week at a time.
  if (Date.now() - issuedAt > RENEW_AFTER_MS && env.PASSCODE) {
    response = new Response(response.body, response);
    response.headers.append('set-cookie', sessionCookie(request, await issueSession(env, env.PASSCODE)));
  }
  return response;
};

/** Only what isn't among the app's files gets here: a page to open, or a file of another version. */
const openPage = async (request: Request, env: Env, url: URL): Promise<Response> => {
  const isPage = (request.method === 'GET' || request.method === 'HEAD')
    && !/\.[a-z0-9]+$/i.test(url.pathname)
    && (request.headers.get('sec-fetch-mode') === 'navigate' || (request.headers.get('accept') ?? '').includes('text/html'));
  if (isPage) return env.ASSETS.fetch(new Request(new URL('/', url), request));
  return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return openPage(request, env, url);
    try {
      return await handleApi(request, env, url);
    } catch (error) {
      console.error(error);
      return json({ error: 'server' }, 500);
    }
  },
};
