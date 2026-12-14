import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken } from "@vercel/blob";
import { NextResponse } from "next/server";
import { isValidSession, SESSION_COOKIE } from "@/lib/auth";

const ALLOWED_TYPES = ["image/*", "video/*"];
const MAX_SIZE = 500 * 1024 * 1024; // 500 MB

// Gera uma URL assinada para o navegador enviar o arquivo direto ao Vercel Blob
// (permite vídeos grandes, sem passar pelo limite de 4,5 MB das funções).
// Funciona tanto com o Blob conectado via OIDC (BLOB_STORE_ID) quanto com
// o token antigo (BLOB_READ_WRITE_TOKEN).
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadPresignedBody;
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);

  // Não usamos o aviso de "upload concluído"; só aceitamos pedidos de URL assinada.
  if (body?.type !== "blob.generate-presigned-url") {
    return NextResponse.json({ error: "Requisição inválida" }, { status: 400 });
  }

  try {
    const json = await handleUploadPresigned({
      body,
      request,
      // Exigida pelo SDK, mas só serve para validar o aviso de upload concluído,
      // que este app não usa (sem onUploadCompleted nenhum callback é registrado).
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || "nao-utilizado",
      getSignedToken: async () => {
        if (!isValidSession(cookie)) throw new Error("Não autorizado");
        const token = await issueSignedToken({
          operations: ["put"],
          validUntil: Date.now() + 15 * 60 * 1000,
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: MAX_SIZE,
        });
        return {
          token,
          urlOptions: {
            allowedContentTypes: ALLOWED_TYPES,
            maximumSizeInBytes: MAX_SIZE,
            addRandomSuffix: true,
          },
        };
      },
    });
    return NextResponse.json(json);
  } catch (error) {
    console.error("[upload]", error);
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
