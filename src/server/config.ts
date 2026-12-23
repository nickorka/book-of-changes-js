/**
 * Application configuration loaded from environment variables (.env).
 *
 * This replaces the old `streamlit/assets/sf_connection.json` credentials file.
 * All Snowflake connection credentials now come exclusively from .env /
 * environment variables. The module validates the configuration at startup
 * (fail fast): if anything is missing the process exits immediately with a
 * clear error listing every missing variable.
 *
 * Two authentication methods are supported:
 *   1. Password auth:      SNOWFLAKE_PASSWORD
 *   2. Key-pair (JWT) auth: SNOWFLAKE_PRIVATE_KEY (the PEM key itself, stored
 *                           as a string in .env / the environment) + optional
 *                           SNOWFLAKE_PRIVATE_KEY_PASSPHRASE, with
 *                           SNOWFLAKE_AUTHENTICATOR=SNOWFLAKE_JWT.
 *      Exactly one of the two methods must be configured; when a private key
 *      is present and no authenticator is set, SNOWFLAKE_JWT is assumed.
 *
 * Migration path from the old file:
 *   If you still have the previous `sf_connection.json`, you can either
 *   1. copy its `snowflake_connection` fields into the SNOWFLAKE_* variables
 *      below (including `authenticator`, `private_key` (the PEM string),
 *      `private_key_passphrase` and `CLIENT_SESSION_KEEP_ALIVE`), or
 *   2. set SF_CONNECTION_JSON to the full JSON content of that file
 *      ({"snowflake_connection": {...}} or just {...}) and the app will pick
 *      it up automatically - key-pair fields included. SNOWFLAKE_* variables
 *      always win over the JSON.
 */

export interface SnowflakeConfig {
  account: string;
  username: string;
  /** Password for the basic SNOWFLAKE authenticator. Undefined for key-pair auth. */
  password?: string;
  /** Authenticator id: SNOWFLAKE (default), SNOWFLAKE_JWT, OAUTH, ... */
  authenticator?: string;
  /** The PEM private key itself, stored as a string (SNOWFLAKE_JWT key-pair auth). */
  privateKey?: string;
  /** Passphrase to decrypt an encrypted private key, if required. */
  privateKeyPassphrase?: string;
  role?: string;
  warehouse?: string;
  database?: string;
  schema?: string;
  /** Keep the session alive (old CLIENT_SESSION_KEEP_ALIVE). Default true. */
  clientSessionKeepAlive: boolean;
}

export interface AppConfig {
  snowflake: SnowflakeConfig;
  /** Default language used when cookie/browser language is not supported. */
  fallbackLang: string;
  /** Enable the Streamlit-style debug state panel in the sidebar. */
  debug: boolean;
  /** Server port (Next.js standalone/container). */
  port: number;
}

interface JsonConn {
  account?: string;
  user?: string;
  username?: string;
  password?: string;
  authenticator?: string;
  private_key?: string;
  private_key_passphrase?: string;
  private_key_pass?: string;
  role?: string;
  warehouse?: string;
  database?: string;
  schema?: string;
  client_session_keep_alive?: string | boolean;
  CLIENT_SESSION_KEEP_ALIVE?: string | boolean;
}

/** Parse the legacy sf_connection.json payload, if provided via env. */
function parseLegacyJson(): JsonConn {
  const raw = process.env.SF_CONNECTION_JSON;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as
      | { snowflake_connection?: JsonConn }
      | JsonConn;
    const conn =
      "snowflake_connection" in parsed && parsed.snowflake_connection
        ? parsed.snowflake_connection
        : (parsed as JsonConn);
    return conn ?? {};
  } catch {
    throw new Error(
      "[config] SF_CONNECTION_JSON is set but is not valid JSON. " +
        "Provide the full content of the legacy sf_connection.json file."
    );
  }
}

function env(name: string): string | undefined {
  const value = process.env[name];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toBool(value: string | boolean | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "boolean") return value;
  return ["true", "1", "yes", "on"].includes(value.trim().toLowerCase());
}

/** Normalize a PEM private key value. */
function normalizePem(value: string): string {
  // Support single-line PEM values with literal \n escapes (common when the
  // key is stored in one-line env vars or secrets managers) as well as real
  // multi-line .env values.
  return value.includes("\\n") ? value.replace(/\\n/g, "\n") : value;
}

let cached: AppConfig | null = null;

/**
 * Validate and load configuration. Throws (crashes the app at boot) when
 * required variables are missing. Cached after the first successful load.
 */
export function loadConfig(): AppConfig {
  if (cached) return cached;

  const legacy = parseLegacyJson();

  // --- Identity (always required) ------------------------------------------
  const missing: string[] = [];
  const hasAccount = env("SNOWFLAKE_ACCOUNT") !== undefined || legacy.account !== undefined;
  const hasUsername =
    env("SNOWFLAKE_USERNAME") !== undefined ||
    (legacy.user ?? legacy.username) !== undefined;
  if (!hasAccount) missing.push("SNOWFLAKE_ACCOUNT");
  if (!hasUsername) missing.push("SNOWFLAKE_USERNAME");

  // --- Credentials: password OR private key --------------------------------
  const password = env("SNOWFLAKE_PASSWORD") ?? legacy.password;
  const privateKeyRaw = env("SNOWFLAKE_PRIVATE_KEY") ?? legacy.private_key;
  const privateKey = privateKeyRaw ? normalizePem(privateKeyRaw) : undefined;
  const privateKeyPassphrase =
    env("SNOWFLAKE_PRIVATE_KEY_PASSPHRASE") ??
    legacy.private_key_passphrase ??
    legacy.private_key_pass;

  const hasPassword = password !== undefined;
  const hasPrivateKey = privateKey !== undefined;

  if (!hasPassword && !hasPrivateKey && missing.length === 0) {
    throw new Error(
      "Missing Snowflake credentials: provide either\n" +
        "  - SNOWFLAKE_PASSWORD (password authentication), or\n" +
        "  - SNOWFLAKE_PRIVATE_KEY (the PEM key itself, stored as a string in " +
        ".env / the environment) with optional SNOWFLAKE_PRIVATE_KEY_PASSPHRASE " +
        "(key-pair / JWT auth).\n" +
        "Copy .env.example to .env and fill in your Snowflake connection " +
        "credentials (previously stored in assets/sf_connection.json)."
    );
  }

  const authenticator =
    env("SNOWFLAKE_AUTHENTICATOR") ?? legacy.authenticator;

  if (
    authenticator &&
    authenticator.toUpperCase() === "SNOWFLAKE_JWT" &&
    !hasPrivateKey
  ) {
    throw new Error(
      "SNOWFLAKE_AUTHENTICATOR=SNOWFLAKE_JWT requires key-pair credentials: " +
        "set SNOWFLAKE_PRIVATE_KEY to the PEM key itself (stored as a string)."
    );
  }

  if (missing.length > 0) {
    throw new Error(
      "Missing required environment variables: " +
        missing.join(", ") +
        "\n" +
        "Copy .env.example to .env and fill in your Snowflake connection " +
        "credentials (previously stored in assets/sf_connection.json)."
    );
  }

  cached = {
    snowflake: {
      account: env("SNOWFLAKE_ACCOUNT") ?? legacy.account ?? "",
      username:
        env("SNOWFLAKE_USERNAME") ?? legacy.user ?? legacy.username ?? "",
      password,
      // Key-pair material present without an explicit authenticator -> JWT.
      authenticator:
        authenticator ??
        (hasPrivateKey && !hasPassword ? "SNOWFLAKE_JWT" : undefined),
      privateKey,
      privateKeyPassphrase,
      role: env("SNOWFLAKE_ROLE") ?? legacy.role,
      warehouse: env("SNOWFLAKE_WAREHOUSE") ?? legacy.warehouse,
      database: env("SNOWFLAKE_DATABASE") ?? legacy.database,
      schema: env("SNOWFLAKE_SCHEMA") ?? legacy.schema,
      clientSessionKeepAlive:
        toBool(env("SNOWFLAKE_CLIENT_SESSION_KEEP_ALIVE")) ??
        toBool(legacy.client_session_keep_alive) ??
        toBool(legacy.CLIENT_SESSION_KEEP_ALIVE) ??
        true,
    },
    fallbackLang: env("APP_FALLBACK_LANG") ?? "ru",
    debug: (env("APP_DEBUG") ?? "false").toLowerCase() === "true",
    port: Number(env("PORT") ?? 3000),
  };
  return cached;
}
