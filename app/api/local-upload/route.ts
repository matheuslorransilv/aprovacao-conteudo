import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { isAdmin } from "@/lib/auth";
import { newId } from "@/lib/id";

// Upload apenas para testes locais (sem Vercel Blob configurado).
const DIR = path.join(process.cwd(), ".data", "uploads");

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif",
  ".webp": "image/webp", ".avif": "image/avif", ".mp4": "video/mp4", ".mov": "video/quicktime",
  ".webm": "video/webm",
};

export async function POST(request: Request) {
  if (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL) {
    return new NextResponse("Armazenamento de mídias não configurado (Vercel Blob).", { status: 400 });
  }
  if (!(await isAdmin())) return new NextResponse("Não autorizado", { status: 401 });

  const file = (await request.formData()).get("file");
  if (!(file instanceof File)) return new NextResponse("Arquivo ausente", { status: 400 });

  const ext = path.extname(file.name).toLowerCase() || ".bin";
  const name = `${newId(12)}${ext}`;
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/api/local-upload?f=${name}` });
}

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get("f") ?? "";
  if (!/^[\w-]+\.\w+$/.test(name)) return new NextResponse("Not found", { status: 404 });
  try {
    const data = await fs.readFile(path.join(DIR, name));
    return new NextResponse(data, {
      headers: { "Content-Type": MIME[path.extname(name)] ?? "application/octet-stream" },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
