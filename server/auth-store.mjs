import pg from "pg";

const { Pool } = pg;
const internalDatabaseUrl =
  process.env.DATABASE_INTERNAL_URL?.trim() ||
  (process.env.RENDER ? process.env.DATABASE_URL?.trim() : "");
const externalDatabaseUrl =
  process.env.DATABASE_EXTERNAL_URL?.trim() ||
  (!process.env.RENDER ? process.env.DATABASE_URL?.trim() : "");
const databaseUrls = [...new Set([internalDatabaseUrl, externalDatabaseUrl, process.env.DATABASE_URL?.trim()].filter(Boolean))];
const pools = databaseUrls.map((connectionString) =>
  new Pool({
      connectionString,
      ssl:
        process.env.DATABASE_SSL === "false"
          ? false
          : { rejectUnauthorized: false },
      max: 10,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
    }),
);
let activePool = pools[0] ?? null;
export const persistentAuth = Boolean(activePool);

async function withDatabase(operation) {
  if (!activePool) throw new Error("PostgreSQL authentication is not configured.");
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
  await withDatabase((pool) => pool.query(`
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
  `));
  await withDatabase((pool) => pool.query(
    "ALTER TABLE auth_users ADD COLUMN IF NOT EXISTS interests JSONB NOT NULL DEFAULT '[]'::jsonb",
  ));
  await withDatabase((pool) => pool.query(
    "ALTER TABLE auth_users ADD COLUMN IF NOT EXISTS phone_number TEXT",
  ));
  await withDatabase((pool) => pool.query(`
    CREATE TABLE IF NOT EXISTS auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    );
  `));
  await withDatabase((pool) => pool.query(
    "CREATE INDEX IF NOT EXISTS auth_sessions_expires_idx ON auth_sessions(expires_at)",
  ));
  await withDatabase((pool) => pool.query(`
    CREATE TABLE IF NOT EXISTS prompt_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      prompt TEXT NOT NULL,
      output JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `));
  await withDatabase((pool) => pool.query(
    "ALTER TABLE prompt_history ADD COLUMN IF NOT EXISTS output JSONB",
  ));
  await withDatabase((pool) => pool.query(
    "CREATE INDEX IF NOT EXISTS prompt_history_user_created_idx ON prompt_history(user_id, created_at DESC)",
  ));
  await withDatabase((pool) => pool.query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `));
  await withDatabase((pool) => pool.query(
    "CREATE INDEX IF NOT EXISTS password_reset_user_idx ON password_reset_tokens(user_id)",
  ));
  await withDatabase((pool) => pool.query(`
    CREATE TABLE IF NOT EXISTS developer_connections (
      client_id TEXT PRIMARY KEY REFERENCES auth_users(id) ON DELETE CASCADE,
      developer_id TEXT NOT NULL UNIQUE REFERENCES auth_users(id) ON DELETE CASCADE,
      connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `));
  await withDatabase((pool) => pool.query(`
    CREATE TABLE IF NOT EXISTS client_prompt_requests (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      developer_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      deadline TEXT NOT NULL DEFAULT '',
      budget TEXT NOT NULL DEFAULT '',
      reference_links JSONB NOT NULL DEFAULT '[]'::jsonb,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'responded')),
      developer_reply TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      responded_at TIMESTAMPTZ
    );
  `));
  await withDatabase((pool) => pool.query(
    "CREATE INDEX IF NOT EXISTS client_prompt_requests_developer_created_idx ON client_prompt_requests(developer_id, created_at DESC)",
  ));
  await withDatabase((pool) => pool.query(
    "CREATE INDEX IF NOT EXISTS client_prompt_requests_client_created_idx ON client_prompt_requests(client_id, created_at DESC)",
  ));
}

export async function ensureDemoAccount(user) {
  if (!activePool) return;
  await withDatabase((pool) => pool.query(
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
  ));
}

export async function findAuthUserByEmail(email) {
  if (!activePool) return null;
  const result = await withDatabase((pool) => pool.query(
    "SELECT id, email, name, role, phone_number, interests, password_salt, password_hash FROM auth_users WHERE email = $1",
    [email],
  ));
  return result.rows[0] ?? null;
}

export async function createAuthUser(user) {
  if (!activePool) throw new Error("PostgreSQL authentication is not configured.");
  await withDatabase((pool) => pool.query(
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
  ));
  return user;
}

export async function createAuthSession(sessionId, userId, expiresAt) {
  if (!activePool) return;
  await withDatabase((pool) => pool.query(
    "INSERT INTO auth_sessions (id, user_id, expires_at) VALUES ($1, $2, to_timestamp($3 / 1000.0))",
    [sessionId, userId, expiresAt],
  ));
}

export async function createPasswordResetToken(tokenHash, userId, expiresAt) {
  await withDatabase((pool) => pool.query(
    `WITH cleared AS (
       DELETE FROM password_reset_tokens
       WHERE user_id = $2 OR expires_at <= NOW()
       RETURNING token_hash
     )
     INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
     VALUES ($1, $2, to_timestamp($3 / 1000.0))`,
    [tokenHash, userId, expiresAt],
  ));
}

export async function deletePasswordResetToken(tokenHash) {
  await withDatabase((pool) => pool.query(
    "DELETE FROM password_reset_tokens WHERE token_hash = $1",
    [tokenHash],
  ));
}

export async function resetPasswordWithToken(
  tokenHash,
  passwordSalt,
  passwordHash,
) {
  const result = await withDatabase((pool) => pool.query(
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
     ), removed_tokens AS (
       DELETE FROM password_reset_tokens
       WHERE user_id IN (SELECT id FROM updated_user)
       RETURNING user_id
     ), removed_sessions AS (
       DELETE FROM auth_sessions
       WHERE user_id IN (SELECT id FROM updated_user)
       RETURNING user_id
     )
     SELECT id FROM updated_user`,
    [tokenHash, passwordSalt, passwordHash],
  ));
  return Boolean(result.rows[0]);
}

export async function findAuthSession(sessionId) {
  if (!activePool) return null;
  const result = await withDatabase((pool) => pool.query(
    `SELECT s.id, s.expires_at, u.id AS user_id, u.name, u.role, u.phone_number
     FROM auth_sessions s
     JOIN auth_users u ON u.id = s.user_id
     WHERE s.id = $1`,
    [sessionId],
  ));
  const row = result.rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await withDatabase((pool) => pool.query("DELETE FROM auth_sessions WHERE id = $1", [sessionId]));
    return null;
  }
  return {
    id: row.user_id,
    name: row.name,
    role: row.role,
    phoneNumber: row.phone_number,
  };
}

export async function getDeveloperConnection(userId, role) {
  const result = await withDatabase((pool) =>
    pool.query(
      `SELECT developer.name AS developer_name,
              developer.phone_number AS developer_phone_number,
              client.name AS client_name
       FROM developer_connections connection
       JOIN auth_users developer ON developer.id = connection.developer_id
       JOIN auth_users client ON client.id = connection.client_id
       WHERE ${role === "client" ? "connection.client_id" : "connection.developer_id"} = $1`,
      [userId],
    ),
  );
  const row = result.rows[0];
  if (!row) return { developer: null, client: null };
  return {
    developer:
      role === "client"
        ? {
            name: row.developer_name,
            phoneNumber: row.developer_phone_number,
          }
        : null,
    client: role === "client" ? null : { name: row.client_name },
  };
}

export async function connectClientToDeveloper(clientId, phoneNumber) {
  return withDatabase(async (pool) => {
    const connection = await pool.connect();
    try {
      await connection.query("BEGIN");
      const clientResult = await connection.query(
        "SELECT id FROM auth_users WHERE id = $1 AND role = 'client' FOR UPDATE",
        [clientId],
      );
      if (!clientResult.rows.length) {
        await connection.query("ROLLBACK");
        return { status: "client-not-found" };
      }

      const developers = await connection.query(
        `SELECT id, name, phone_number
         FROM auth_users
         WHERE role IN ('developer', 'freelancer')
           AND phone_number = $1
         ORDER BY id
         FOR UPDATE`,
        [phoneNumber],
      );
      if (!developers.rows.length) {
        await connection.query("ROLLBACK");
        return { status: "not-found" };
      }
      if (developers.rows.length > 1) {
        await connection.query("ROLLBACK");
        return { status: "ambiguous" };
      }

      const developer = developers.rows[0];
      const assigned = await connection.query(
        "SELECT client_id FROM developer_connections WHERE developer_id = $1",
        [developer.id],
      );
      if (
        assigned.rows.length &&
        assigned.rows[0].client_id !== clientId
      ) {
        await connection.query("ROLLBACK");
        return { status: "busy" };
      }

      await connection.query(
        `INSERT INTO developer_connections (client_id, developer_id)
         VALUES ($1, $2)
         ON CONFLICT (client_id) DO UPDATE
         SET developer_id = EXCLUDED.developer_id, connected_at = NOW()`,
        [clientId, developer.id],
      );
      await connection.query("COMMIT");
      return {
        status: "connected",
        developer: {
          name: developer.name,
          phoneNumber: developer.phone_number,
        },
      };
    } catch (error) {
      await connection.query("ROLLBACK");
      throw error;
    } finally {
      connection.release();
    }
  });
}

export async function disconnectClientFromDeveloper(clientId) {
  return withDatabase(async (pool) => {
    const connection = await pool.connect();
    try {
      await connection.query("BEGIN");
      const clientResult = await connection.query(
        "SELECT id FROM auth_users WHERE id = $1 AND role = 'client' FOR UPDATE",
        [clientId],
      );
      if (!clientResult.rows.length) {
        await connection.query("ROLLBACK");
        return false;
      }
      const result = await connection.query(
        "DELETE FROM developer_connections WHERE client_id = $1",
        [clientId],
      );
      await connection.query("COMMIT");
      return result.rowCount > 0;
    } catch (error) {
      await connection.query("ROLLBACK");
      throw error;
    } finally {
      connection.release();
    }
  });
}

function promptRequestFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    deadline: row.deadline,
    budget: row.budget,
    references: row.reference_links ?? [],
    status: row.status,
    developerReply: row.developer_reply ?? null,
    createdAt: new Date(row.created_at).toISOString(),
    respondedAt: row.responded_at
      ? new Date(row.responded_at).toISOString()
      : null,
    ...(typeof row.client_name === "string"
      ? { clientName: row.client_name }
      : {}),
  };
}

export async function createClientPromptRequest(request) {
  const result = await withDatabase((pool) => pool.query(
    `INSERT INTO client_prompt_requests (
       id, client_id, developer_id, title, prompt, deadline, budget, reference_links
     )
     SELECT $1, $2, developer_id, $3, $4, $5, $6, $7::jsonb
     FROM developer_connections
     WHERE client_id = $2
     RETURNING id, title, prompt, deadline, budget, reference_links, status,
               developer_reply, created_at, responded_at`,
    [
      request.id,
      request.clientId,
      request.title,
      request.prompt,
      request.deadline,
      request.budget,
      JSON.stringify(request.references),
    ],
  ));
  return result.rows[0] ? promptRequestFromRow(result.rows[0]) : null;
}

export async function listClientPromptRequests(clientId) {
  const result = await withDatabase((pool) => pool.query(
    `SELECT id, title, prompt, deadline, budget, reference_links, status,
            developer_reply, created_at, responded_at
     FROM client_prompt_requests
     WHERE client_id = $1
     ORDER BY created_at DESC`,
    [clientId],
  ));
  return result.rows.map(promptRequestFromRow);
}

export async function listDeveloperPromptRequests(developerId) {
  const result = await withDatabase((pool) => pool.query(
    `SELECT request.id, request.title, request.prompt, request.deadline,
            request.budget, request.reference_links, request.status,
            request.developer_reply, request.created_at, request.responded_at,
            client.name AS client_name
     FROM client_prompt_requests request
     JOIN auth_users client ON client.id = request.client_id
     WHERE request.developer_id = $1
     ORDER BY request.created_at DESC`,
    [developerId],
  ));
  return result.rows.map(promptRequestFromRow);
}

export async function respondToClientPromptRequest(developerId, requestId, reply) {
  const result = await withDatabase((pool) => pool.query(
    `UPDATE client_prompt_requests
     SET developer_reply = $3, status = 'responded', responded_at = NOW()
     WHERE id = $1 AND developer_id = $2
     RETURNING id, title, prompt, deadline, budget, reference_links, status,
               developer_reply, created_at, responded_at`,
    [requestId, developerId, reply],
  ));
  return result.rows[0] ? promptRequestFromRow(result.rows[0]) : null;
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
    await withDatabase((pool) => pool.query("DELETE FROM auth_sessions WHERE id = $1", [sessionId]));
  }
}

export async function closeAuthStore() {
  await Promise.all(pools.map((pool) => pool.end()));
}
