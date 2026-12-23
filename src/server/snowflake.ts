/**
 * Snowflake connection layer using the official `snowflake-sdk` driver.
 *
 * Mirrors the old Streamlit `get_sf_session()` cached resource: a single
 * shared connection created lazily from .env credentials, reused across
 * requests, with transparent reconnect if it drops.
 */

import snowflake, { Connection } from "snowflake-sdk";
import { loadConfig, type SnowflakeConfig } from "./config";

snowflake.configure({ logLevel: "ERROR" });

let connection: Connection | null = null;
let connecting: Promise<Connection> | null = null;
let connectAttemptId = 0;

/** Connect-phase timeout: fail quickly with a clear error (defaults to 20s). */
const CONNECT_TIMEOUT_MS = Number(
  process.env.SNOWFLAKE_CONNECT_TIMEOUT_MS ?? 20000
);

/**
 * Return the private key material for SNOWFLAKE_JWT key-pair authentication.
 * The key is stored as a string (SNOWFLAKE_PRIVATE_KEY: multi-line PEM or a
 * single line with \n escapes, already normalised by the config loader) - no
 * key file is read from disk.
 */
function loadPrivateKey(cfg: SnowflakeConfig): {
  privateKey?: string;
  privateKeyPass?: string;
} {
  if (cfg.privateKey) {
    return { privateKey: cfg.privateKey, privateKeyPass: cfg.privateKeyPassphrase };
  }
  return {};
}

function connectOnce(): Promise<Connection> {
  const cfg = loadConfig().snowflake;

  const params: snowflake.ConnectionOptions = {
    account: cfg.account,
    username: cfg.username,
    role: cfg.role,
    warehouse: cfg.warehouse,
    database: cfg.database,
    schema: cfg.schema,
    // Keeps the idle session alive (old CLIENT_SESSION_KEEP_ALIVE)
    clientSessionKeepAlive: cfg.clientSessionKeepAlive,
    clientSessionKeepAliveHeartbeatFrequency: 900,
  };

  if (cfg.password) {
    params.password = cfg.password;
  }
  if (cfg.authenticator) {
    params.authenticator = cfg.authenticator;
  }
  if (cfg.authenticator?.toUpperCase() === "SNOWFLAKE_JWT" || cfg.privateKey) {
    const key = loadPrivateKey(cfg);
    if (key.privateKey) params.privateKey = key.privateKey;
    if (key.privateKeyPass) params.privateKeyPass = key.privateKeyPass;
  }

  return new Promise((resolve, reject) => {
    const conn = snowflake.createConnection(params);
    conn.connect((err) => {
      if (err) {
        reject(
          new Error(
            `Snowflake connection failed: ${err.message}. ` +
              (cfg.authenticator?.toUpperCase() === "SNOWFLAKE_JWT"
                ? "Check the key-pair credentials (SNOWFLAKE_PRIVATE_KEY) and that the user's public key is set in Snowflake."
                : "Check your SNOWFLAKE_* credentials in .env.")
          )
        );
      } else {
        resolve(conn);
      }
    });
  });
}

async function getConnection(): Promise<Connection> {
  if (connection) return connection;
  const attemptId = ++connectAttemptId;
  if (!connecting) {
    connecting = connectOnce()
      .then((conn) => {
        // Only adopt the connection if this attempt is still current
        // (an abandoned attempt may resolve after a timeout).
        if (attemptId === connectAttemptId) {
          connection = conn;
        }
        return conn;
      })
      .catch((err) => {
        if (attemptId === connectAttemptId) {
          connecting = null;
        }
        throw err;
      });
  }
  // Race the connect attempt against a hard timeout so that unreachable
  // credentials fail fast with a clear message instead of hanging forever.
  return Promise.race([
    connecting,
    new Promise<never>((_, reject) =>
      setTimeout(() => {
        if (attemptId === connectAttemptId) {
          connecting = null;
        }
        reject(
          new Error(
            `Snowflake connection timed out after ${CONNECT_TIMEOUT_MS / 1000}s. ` +
              "Check SNOWFLAKE_ACCOUNT / network access in .env " +
              "(you can raise the limit with SNOWFLAKE_CONNECT_TIMEOUT_MS)."
          )
        );
      }, CONNECT_TIMEOUT_MS)
    ),
  ]);
}

export interface SqlRow {
  [column: string]: unknown;
}

/**
 * Execute a SQL statement and return rows as plain JS objects.
 * Cast columns explicitly in SQL (CAST(...) AS VARCHAR / AS NUMBER / AS BOOLEAN)
 * so values arrive as strings / numbers / booleans.
 */
export async function executeSql(
  sqlText: string,
  binds?: unknown[]
): Promise<SqlRow[]> {
  const conn = await getConnection();
  return new Promise((resolve, reject) => {
    conn.execute({
      sqlText,
      binds: binds as snowflake.Binds | undefined,
      fetchAsString: ["Number", "Boolean"],
      complete: (err, _stmt, rows: unknown[] | undefined) => {
        if (err) {
          // Connection-level failures: drop the cached connection so the
          // next call reconnects (mirrors Streamlit session recovery).
          const msg = String(err.message ?? "");
          if (
            msg.includes("Session no longer exists") ||
            msg.includes("Connection was closed") ||
            msg.includes("connection is closed") ||
            msg.includes("250006") ||
            msg.includes("250001")
          ) {
            connection = null;
          }
          reject(new Error(`Snowflake SQL error: ${msg}`));
        } else {
          resolve((rows ?? []) as SqlRow[]);
        }
      },
    });
  });
}

/** Escape single quotes for direct (non-bound) SQL string literals. */
export function escapeSql(text: string | null | undefined): string {
  if (text === null || text === undefined) return "";
  return String(text).replace(/'/g, "''");
}
