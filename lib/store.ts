import "server-only";
import { Redis } from "@upstash/redis";
import { promises as fs } from "fs";
import path from "path";
import type { Content } from "./types";

/**
 * Armazenamento dos conteúdos.
 * - Em produção (Vercel): Upstash Redis, via variáveis KV_REST_API_* ou UPSTASH_REDIS_REST_*.
 * - Localmente, sem essas variáveis: arquivo .data/db.json.
 */

const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

if (!redis && process.env.VERCEL) {
  console.warn(
    "[aprovacao] Redis não configurado: conecte um banco Upstash Redis no painel da Vercel (Storage).",
  );
}

const INDEX_KEY = "contents";
const itemKey = (id: string) => `content:${id}`;

// ---------- fallback local (arquivo) ----------
const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");

async function readDb(): Promise<Record<string, Content>> {
  try {
    return JSON.parse(await fs.readFile(DB_FILE, "utf8"));
  } catch {
    return {};
  }
}

async function writeDb(db: Record<string, Content>) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2));
}

// ---------- API ----------
export async function listContents(): Promise<Content[]> {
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
  if (redis) return (await redis.get<Content>(itemKey(id))) ?? null;
  const db = await readDb();
  return db[id] ?? null;
}

export async function saveContent(content: Content): Promise<void> {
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
  if (redis) {
    await redis.del(itemKey(id));
    await redis.zrem(INDEX_KEY, id);
    return;
  }
  const db = await readDb();
  delete db[id];
  await writeDb(db);
}

export const blobEnabled = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
