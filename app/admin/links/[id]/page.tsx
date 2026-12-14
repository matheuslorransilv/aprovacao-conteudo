import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { getLink, listContents } from "@/lib/store";
import LinkForm from "../../LinkForm";

export const dynamic = "force-dynamic";

export default async function EditLinkPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) redirect("/admin");
  const { id } = await params;
  const [link, contents] = await Promise.all([getLink(id), listContents()]);
  if (!link) notFound();

  return (
    <main className="admin">
      <div className="admin-top">
        <h1 className="h1" style={{ margin: 0 }}>Editar link</h1>
        <Link href="/admin?aba=links" className="btn btn-sm btn-ghost">Voltar</Link>
      </div>
      <p className="muted small" style={{ marginTop: 0 }}>
        O endereço do link não muda: o cliente vê as alterações no mesmo link.
      </p>
      <section className="panel">
        <LinkForm link={link} contents={contents} />
      </section>
    </main>
  );
}
