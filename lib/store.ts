import "server-only";
import { Redis } from "@upstash/redis";
import { neon } from "@neondatabase/serverless";
import { promises as fs } from "fs";
import path from "path";
import type { Content } from "./types";

/**
 * Armazenamento dos conteúdos (usa o primeiro que estiver configurado):
 * 1. Postgres (Neon) via DATABASE_URL / POSTGRES_URL
 * 2. Upstash Redis via KV_REST_API_* ou UPSTASH_REDIS_REST_*
 * 3. Localmente, sem nenhum dos dois: arquivo .data/db.json
 */

const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const sql = pgUrl ? neon(pgUrl) : null;
let tableReady: Promise<unknown> | null = null;

function pg() {
  if (!sql) throw new Error("Postgres não configurado");
  tableReady ??= sql`
    CREATE TABLE IF NOT EXISTS aprovacao_conteudos (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      created_at BIGINT NOT NULL
    )`.catch((err) => {
    tableReady = null;
    throw err;
  });
  return tableReady.then(() => sql);
}

const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const redis = !sql && redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

/** Na Vercel o disco é somente leitura: sem banco configurado, avisa com clareza. */
function assertLocalAllowed() {
  if (process.env.VERCEL) {
    throw new Error(
      "Banco de dados não configurado. Conecte um banco Neon (Postgres) ao projeto em Storage na Vercel e faça Redeploy.",
    );
  }
}

const INDEX_KEY = "contents";
const itemKey = (id: string) => `content:${id}`;

// ---------- fallback local (arquivo) ----------
const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");

async function readDb(): Promise<Record<string, Content>> {
  assertLocalAllowed();
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8"));
  } catch {
    return {};
  }
}

async function writeDb(db: Record<string, Content>) {
  assertLocalAllowed();
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2));
}

// ---------- API ----------
export async function listContents(): Promise<Content[]> {
  if (sql) {
    const db = await pg();
    const rows = await db`SELECT data FROM aprovacao_conteudos ORDER BY created_at DESC`;
    return rows.map((r) => r.data as Content);
  }
  if (redis) {
    const ids = await redis.zrange<string[]>(INDEX_KEY, 0, -1, { rev: true });
    if (!ids.length) return [];
    const items = await redis.mget<(Content | null)[]>(...ids.map(itemKey));
    return items.filter((c): c is Content => Boolean(c));
  }
  const db = await readDb();
  return Object.values(db).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getContent(id: string): Promise<Content | null> {
  if (sql) {
    const db = await pg();
    const rows = await db`SELECT data FROM aprovacao_conteudos WHERE id = ${id}`;
    return (rows[0]?.data as Content) ?? null;
  }
  if (redis) return (await redis.get<Content>(itemKey(id))) ?? null;
  const db = await readDb();
  return db[id] ?? null;
}

export async function saveContent(content: Content): Promise<void> {
  if (sql) {
    const db = await pg();
    const data = JSON.stringify(content);
    await db`
      INSERT INTO aprovacao_conteudos (id, data, created_at)
      VALUES (${content.id}, ${data}::jsonb, ${content.createdAt})
      ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`;
    return;
  }
  if (redis) {
    await redis.set(itemKey(content.id), content);
    await redis.zadd(INDEX_KEY, { score: content.createdAt, member: content.id });
    return;
  }
  const db = await readDb();
  db[content.id] = content;
  await writeDb(db);
}

export async function deleteContent(id: string): Promise<void> {
  if (sql) {
    const db = await pg();
    await db`DELETE FROM aprovacao_conteudos WHERE id = ${id}`;
    return;
  }
  if (redis) {
    await redis.del(itemKey(id));
    await redis.zrem(INDEX_KEY, id);
    return;
  }
  const db = await readDb();
  delete db[id];
  await writeDb(db);
}

/** Blob conectado: via OIDC (BLOB_STORE_ID, padrão atual da Vercel) ou token antigo. */
export const blobEnabled = Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
