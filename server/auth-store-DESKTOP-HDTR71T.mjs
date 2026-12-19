import pg from "pg";

const { Pool } = pg;
const internalDatabaseUrl =
  process.env.DATABASE_INTERNAL_URL?.trim() ||
  (process.env.RENDER ? process.env.DATABASE_URL?.trim() : "");
const externalDatabaseUrl =
  process.env.DATABASE_EXTERNAL_URL?.trim() ||
  (!process.env.RENDER ? process.env.DATABASE_URL?.trim() : "");
const databaseUrls = [
  ...new Set(
    [
      internalDatabaseUrl,
      externalDatabaseUrl,
      process.env.DATABASE_URL?.trim(),
    ].filter(Boolean),
  ),
];
const pools = databaseUrls.map(
  (connectionString) =>
    new Pool({
      connectionString,
      ssl:
        process.env.DATABASE_SSL === "false"
          ? false
          : { rejectUnauthorized: false },
      max: 10,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    }),
);
let activePool = pools[0] ?? null;
export const persistentAuth = Boolean(activePool);

async function withDatabase(operation) {
  if (!activePool)
    throw new Error("PostgreSQL authentication is not configured.");
  let startIndex = pools.indexOf(activePool);
  for (let offset = 0; offset < pools.length; offset += 1) {
    const pool = pools[(startIndex + offset) % pools.length];
    try {
      const result = await operation(pool);
      activePool = pool;
      return result;
    } catch (error) {
      if (offset === pools.length - 1) throw error;
    }
  }
  throw new Error("PostgreSQL authentication is unavailable.");
}

export async function initializeAuthStore() {
  if (!activePool) return;
  await withDatabase((pool) =>
    pool.query(`
    CREATE TABLE IF NOT EXISTS auth_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      phone_number TEXT,
      interests JSONB NOT NULL DEFAULT '[]'::jsonb,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `),
  );
  await withDatabase((pool) =>
    pool.query(
      "ALTER TABLE auth_users ADD COLUMN IF NOT EXISTS interests JSONB NOT NULL DEFAULT '[]'::jsonb",
    ),
  );
  await withDatabase((pool) =>
    pool.query(
      "ALTER TABLE auth_users ADD COLUMN IF NOT EXISTS phone_number TEXT",
    ),
  );
  await withDatabase((pool) =>
    pool.query(`
    CREATE TABLE IF NOT EXISTS auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    );
  `),
  );
  await withDatabase((pool) =>
    pool.query(
      "CREATE INDEX IF NOT EXISTS auth_sessions_expires_idx ON auth_sessions(expires_at)",
    ),
  );
  await withDatabase((pool) =>
    pool.query(`
    CREATE TABLE IF NOT EXISTS prompt_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      prompt TEXT NOT NULL,
      output JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `),
  );
  await withDatabase((pool) =>
    pool.query(
      "ALTER TABLE prompt_history ADD COLUMN IF NOT EXISTS output JSONB",
    ),
  );
  await withDatabase((pool) =>
    pool.query(
      "CREATE INDEX IF NOT EXISTS prompt_history_user_created_idx ON prompt_history(user_id, created_at DESC)",
    ),
  );
  await withDatabase((pool) =>
    pool.query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `),
  );
  await withDatabase((pool) =>
    pool.query(
      "CREATE INDEX IF NOT EXISTS password_reset_user_idx ON password_reset_tokens(user_id)",
    ),
  );
}

export async function ensureDemoAccount(user) {
  if (!activePool) return;
  await withDatabase((pool) =>
    pool.query(
      `INSERT INTO auth_users (id, email, name, role, interests, password_salt, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name,
       role = EXCLUDED.role,
       interests = EXCLUDED.interests,
       password_salt = EXCLUDED.password_salt,
       password_hash = EXCLUDED.password_hash`,
      [
        user.id,
        user.email,
        user.name,
        user.role,
        JSON.stringify(user.interests ?? []),
        user.password.salt,
        user.password.hash,
      ],
    ),
  );
}

export async function findAuthUserByEmail(email) {
  if (!activePool) return null;
  const result = await withDatabase((pool) =>
    pool.query(
      "SELECT id, email, name, role, interests, password_salt, password_hash FROM auth_users WHERE email = $1",
      [email],
    ),
  );
  return result.rows[0] ?? null;
}

export async function createPasswordResetToken(tokenHash, userId, expiresAt) {
  await withDatabase((pool) =>
    pool.query(
      `WITH cleared AS (
         DELETE FROM password_reset_tokens
         WHERE user_id = $2 OR expires_at <= NOW()
         RETURNING token_hash
       )
       INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
       VALUES ($1, $2, to_timestamp($3 / 1000.0))`,
      [tokenHash, userId, expiresAt],
    ),
  );
}

export async function deletePasswordResetToken(tokenHash) {
  await withDatabase((pool) =>
    pool.query("DELETE FROM password_reset_tokens WHERE token_hash = $1", [
      tokenHash,
    ]),
  );
}

export async function resetPasswordWithToken(
  tokenHash,
  passwordSalt,
  passwordHash,
) {
  const result = await withDatabase((pool) =>
    pool.query(
      `WITH consumed AS (
         DELETE FROM password_reset_tokens
         WHERE token_hash = $1 AND expires_at > NOW()
         RETURNING user_id
       ), updated_user AS (
         UPDATE auth_users
         SET password_salt = $2, password_hash = $3
         FROM consumed
         WHERE auth_users.id = consumed.user_id
         RETURNING auth_users.id
       ), removed_sessions AS (
         DELETE FROM auth_sessions
         WHERE user_id IN (SELECT id FROM updated_user)
         RETURNING user_id
       )
       SELECT id FROM updated_user`,
      [tokenHash, passwordSalt, passwordHash],
    ),
  );
  return Boolean(result.rows[0]);
}

export async function createAuthUser(user) {
  if (!activePool)
    throw new Error("PostgreSQL authentication is not configured.");
  await withDatabase((pool) =>
    pool.query(
      `INSERT INTO auth_users (id, email, name, role, phone_number, interests, password_salt, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        user.id,
        user.email,
        user.name,
        user.role,
        user.phoneNumber ?? null,
        JSON.stringify(user.interests ?? []),
        user.password.salt,
        user.password.hash,
      ],
    ),
  );
  return user;
}

export async function createAuthSession(sessionId, userId, expiresAt) {
  if (!activePool) return;
  await withDatabase((pool) =>
    pool.query(
      "INSERT INTO auth_sessions (id, user_id, expires_at) VALUES ($1, $2, to_timestamp($3 / 1000.0))",
      [sessionId, userId, expiresAt],
    ),
  );
}

export async function findAuthSession(sessionId) {
  if (!activePool) return null;
  const result = await withDatabase((pool) =>
    pool.query(
      `SELECT s.id, s.expires_at, u.id AS user_id, u.name, u.role
     FROM auth_sessions s
     JOIN auth_users u ON u.id = s.user_id
     WHERE s.id = $1`,
      [sessionId],
    ),
  );
  const row = result.rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await withDatabase((pool) =>
      pool.query("DELETE FROM auth_sessions WHERE id = $1", [sessionId]),
    );
    return null;
  }
  return { id: row.user_id, name: row.name, role: row.role };
}

export async function createPromptHistoryEntry(id, userId, prompt, output) {
  const result = await withDatabase((pool) =>
    pool.query(
      `INSERT INTO prompt_history (id, user_id, prompt, output)
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING id, prompt, output, created_at`,
      [id, userId, prompt, output === null ? null : JSON.stringify(output)],
    ),
  );
  const row = result.rows[0];
  return {
    id: row.id,
    prompt: row.prompt,
    output: row.output ?? null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function listPromptHistory(userId) {
  const result = await withDatabase((pool) =>
    pool.query(
      `SELECT id, prompt, output, created_at
       FROM prompt_history
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId],
    ),
  );
  return result.rows.map((row) => ({
    id: row.id,
    prompt: row.prompt,
    output: row.output ?? null,
    createdAt: new Date(row.created_at).toISOString(),
  }));
}

export async function deleteAuthSession(sessionId) {
  if (!sessionId) return;
  if (activePool) {
    await withDatabase((pool) =>
      pool.query("DELETE FROM auth_sessions WHERE id = $1", [sessionId]),
    );
  }
}

export async function closeAuthStore() {
  await Promise.all(pools.map((pool) => pool.end()));
}
