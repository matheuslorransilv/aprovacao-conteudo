import "server-only";
import { Redis } from "@upstash/redis";
import { neon } from "@neondatabase/serverless";
import { promises as fs } from "fs";
import path from "path";
import type { Content, ReviewLink } from "./types";

/**
 * Armazenamento (usa o primeiro que estiver configurado):
 * 1. Postgres (Neon) via DATABASE_URL / POSTGRES_URL
 * 2. Upstash Redis via KV_REST_API_* ou UPSTASH_REDIS_REST_*
 * 3. Localmente, sem nenhum dos dois: arquivos em .data/
 */

const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const sql = pgUrl ? neon(pgUrl) : null;

const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = !sql && redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

const DATA_DIR = path.join(process.cwd(), ".data");

/** Na Vercel o disco é somente leitura: sem banco configurado, avisa com clareza. */
function assertLocalAllowed() {
  if (process.env.VERCEL) {
    throw new Error(
      "Banco de dados não configurado. Conecte um banco Neon (Postgres) ao projeto em Storage na Vercel e faça Redeploy.",
    );
  }
}

type Item = { id: string; createdAt: number };

type CollectionConfig = {
  /** Tabela no Postgres (nome fixo, nunca vindo do usuário). */
  table: string;
  /** Prefixo das chaves e chave do índice no Redis. */
  redisPrefix: string;
  redisIndex: string;
  /** Arquivo local para testes. */
  file: string;
};

function collection<T extends Item>(cfg: CollectionConfig) {
  let tableReady: Promise<unknown> | null = null;

  async function pg() {
    if (!sql) throw new Error("Postgres não configurado");
    tableReady ??= sql
      .query(
        `CREATE TABLE IF NOT EXISTS ${cfg.table} (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          created_at BIGINT NOT NULL
        )`,
      )
      .catch((err) => {
        tableReady = null;
        throw err;
      });
    await tableReady;
    return sql;
  }

  const key = (id: string) => `${cfg.redisPrefix}${id}`;
  const filePath = path.join(DATA_DIR, cfg.file);

  async function readFile(): Promise<Record<string, T>> {
    assertLocalAllowed();
    try {
      return JSON.parse(await fs.readFile(filePath, "utf8"));
    } catch {
      return {};
    }
  }

  async function writeFile(db: Record<string, T>) {
    assertLocalAllowed();
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(db, null, 2));
  }

  return {
    async list(): Promise<T[]> {
      if (sql) {
        const db = await pg();
        const rows = await db.query(`SELECT data FROM ${cfg.table} ORDER BY created_at DESC`);
        return rows.map((r) => r.data as T);
      }
      if (redis) {
        const ids = await redis.zrange<string[]>(cfg.redisIndex, 0, -1, { rev: true });
        if (!ids.length) return [];
        const items = await redis.mget<(T | null)[]>(...ids.map(key));
        return items.filter((c): c is T => Boolean(c));
      }
      return Object.values(await readFile()).sort((a, b) => b.createdAt - a.createdAt);
    },

    async get(id: string): Promise<T | null> {
      if (sql) {
        const db = await pg();
        const rows = await db.query(`SELECT data FROM ${cfg.table} WHERE id = $1`, [id]);
        return (rows[0]?.data as T) ?? null;
      }
      if (redis) return (await redis.get<T>(key(id))) ?? null;
      return (await readFile())[id] ?? null;
    },

    /** Busca vários itens mantendo a ordem dos ids (ignora os que não existem mais). */
    async getMany(ids: string[]): Promise<T[]> {
      if (!ids.length) return [];
      let found: (T | null)[];
      if (sql) {
        const db = await pg();
        const rows = await db.query(`SELECT data FROM ${cfg.table} WHERE id = ANY($1)`, [ids]);
        const byId = new Map(rows.map((r) => [(r.data as T).id, r.data as T]));
        found = ids.map((id) => byId.get(id) ?? null);
      } else if (redis) {
        found = await redis.mget<(T | null)[]>(...ids.map(key));
      } else {
        const db = await readFile();
        found = ids.map((id) => db[id] ?? null);
      }
      return found.filter((c): c is T => Boolean(c));
    },

    async save(item: T): Promise<void> {
      if (sql) {
        const db = await pg();
        await db.query(
          `INSERT INTO ${cfg.table} (id, data, created_at) VALUES ($1, $2::jsonb, $3)
           ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
          [item.id, JSON.stringify(item), item.createdAt],
        );
        return;
      }
      if (redis) {
        await redis.set(key(item.id), item);
        await redis.zadd(cfg.redisIndex, { score: item.createdAt, member: item.id });
        return;
      }
      const db = await readFile();
      db[item.id] = item;
      await writeFile(db);
    },

    async remove(id: string): Promise<void> {
      if (sql) {
        const db = await pg();
        await db.query(`DELETE FROM ${cfg.table} WHERE id = $1`, [id]);
        return;
      }
      if (redis) {
        await redis.del(key(id));
        await redis.zrem(cfg.redisIndex, id);
        return;
      }
      const db = await readFile();
      delete db[id];
      await writeFile(db);
    },
  };
}

// Nomes mantidos iguais aos da versão anterior para não perder dados já salvos.
const contents = collection<Content>({
  table: "aprovacao_conteudos",
  redisPrefix: "content:",
  redisIndex: "contents",
  file: "db.json",
});

const links = collection<ReviewLink>({
  table: "aprovacao_links",
  redisPrefix: "link:",
  redisIndex: "links",
  file: "links.json",
});

export const listContents = contents.list;
export const getContent = contents.get;
export const getContents = contents.getMany;
export const saveContent = contents.save;
export const deleteContent = contents.remove;

export const listLinks = links.list;
export const getLink = links.get;
export const saveLink = links.save;
export const deleteLink = links.remove;

/** Blob conectado: via OIDC (BLOB_STORE_ID, padrão atual da Vercel) ou token antigo. */
export const blobEnabled = Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
