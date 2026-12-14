import { NextResponse } from "next/server";
import { del, issueSignedToken, put } from "@vercel/blob";
import { isAdmin } from "@/lib/auth";

// Diagnóstico chamado quando um upload falha: testa o Vercel Blob de verdade
// e devolve uma mensagem clara sobre o que precisa ser ajustado na Vercel.
export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ message: "Sua sessão expirou. Saia e entre de novo no painel." });
  }

  if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({
      message:
        "O armazenamento de mídias não está configurado. Na Vercel, abra Storage, conecte um Blob store (acesso Public) a este projeto e faça Redeploy.",
    });
  }

  try {
    const blob = await put("diagnostico/teste.txt", "ok", { access: "public", addRandomSuffix: true });
    await del(blob.url).catch(() => {});
    await issueSignedToken({ operations: ["put"] });
  } catch (error) {
    const detail = (error as Error).message ?? "";
    if (/private/i.test(detail)) {
      return NextResponse.json({
        message:
          "Seu Blob store foi criado como Private. Crie um novo Blob store com acesso Public, conecte ao projeto (desconecte o antigo) e faça Redeploy.",
        detail,
      });
    }
    if (/suspended/i.test(detail)) {
      return NextResponse.json({ message: "Seu Blob store está suspenso na Vercel. Verifique o plano/limites.", detail });
    }
    if (/OIDC is enabled/i.test(detail)) {
      return NextResponse.json({
        message:
          "O Blob não está liberado para este ambiente. Em Storage, abra o Blob store e conecte-o também ao ambiente Production (e Preview), depois faça Redeploy.",
        detail,
      });
    }
    if (/not.?found|does not exist|access denied|token|credentials/i.test(detail)) {
      return NextResponse.json({
        message:
          "O token do Blob é inválido ou o store foi removido. Reconecte o Blob store ao projeto em Storage e faça Redeploy.",
        detail,
      });
    }
    return NextResponse.json({ message: `Erro no Vercel Blob: ${detail}`, detail });
  }

  return NextResponse.json({
    message:
      "O armazenamento está funcionando. Tente enviar o arquivo de novo; se falhar outra vez, verifique sua conexão ou o tamanho do arquivo (máx. 500 MB).",
  });
}
