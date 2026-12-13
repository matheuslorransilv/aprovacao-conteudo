import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { blobEnabled, getContent } from "@/lib/store";
import ContentForm from "../../ContentForm";

export const dynamic = "force-dynamic";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) redirect("/admin");
  const { id } = await params;
  const content = await getContent(id);
  if (!content) notFound();

  return (
    <main className="admin">
      <div className="admin-top">
        <h1 className="h1" style={{ margin: 0 }}>Editar conteúdo</h1>
        <Link href="/admin" className="btn btn-sm btn-ghost">Voltar</Link>
      </div>
      {content.status === "rejected" && content.feedback && (
        <p className="row-feedback" style={{ marginBottom: 20 }}>
          <strong>Motivo da reprovação:</strong> {content.feedback}
        </p>
      )}
      {content.status !== "pending" && (
        <p className="muted small" style={{ marginTop: 0 }}>
          Ao salvar, o conteúdo volta para &quot;Aguardando&quot; e o cliente pode responder de novo pelo mesmo link.
        </p>
      )}
      <section className="panel">
        <ContentForm content={content} blobEnabled={blobEnabled} />
      </section>
    </main>
  );
}
