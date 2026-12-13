import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { blobEnabled, listContents } from "@/lib/store";
import { STATUS_LABEL, type Status } from "@/lib/types";
import LoginForm from "./LoginForm";
import ContentForm from "./ContentForm";
import CopyLink from "./CopyLink";
import DeleteButton from "./DeleteButton";
import { logout } from "./actions";

export const dynamic = "force-dynamic";

const FILTERS: { value?: Status; label: string }[] = [
  { label: "Todos" },
  { value: "pending", label: "Aguardando" },
  { value: "approved", label: "Aprovados" },
  { value: "rejected", label: "Reprovados" },
];

const fmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; novo?: string }>;
}) {
  if (!(await isAdmin())) return <LoginForm />;

  const { status, novo } = await searchParams;
  const all = await listContents();
  const items = status ? all.filter((c) => c.status === status) : all;
  const count = (s?: Status) => (s ? all.filter((c) => c.status === s).length : all.length);

  return (
    <main className="admin">
      <div className="admin-top">
        <div>
          <h1 className="h1" style={{ margin: 0 }}>Conteúdos</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            Crie um conteúdo, copie o link e envie para o cliente.
          </p>
        </div>
        <form action={logout}>
          <button className="btn btn-sm btn-ghost">Sair</button>
        </form>
      </div>

      {novo !== undefined ? (
        <section className="panel">
          <div className="panel-head">
            <h2 className="h2">Novo conteúdo</h2>
            <Link href="/admin" className="btn btn-sm btn-ghost">Fechar</Link>
          </div>
          <ContentForm blobEnabled={blobEnabled} />
        </section>
      ) : (
        <div style={{ marginBottom: 28 }}>
          <Link href="/admin?novo" className="btn">+ Novo conteúdo</Link>
        </div>
      )}

      <nav className="filters">
        {FILTERS.map((f) => (
          <Link
            key={f.label}
            href={f.value ? `/admin?status=${f.value}` : "/admin"}
            className="chip"
            aria-current={status === f.value ? "page" : undefined}
          >
            {f.label} · {count(f.value)}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <div className="empty">Nenhum conteúdo por aqui.</div>
      ) : (
        <div className="list">
          {items.map((c) => {
            const cover = c.media[0];
            return (
              <article className="row" key={c.id}>
                <div className="row-media">
                  {cover?.type === "video" ? (
                    <video src={`${cover.url}#t=0.1`} muted playsInline preload="metadata" />
                  ) : cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover.url} alt="" />
                  ) : null}
                </div>
                <div className="row-main">
                  <div className="row-title">
                    <strong>{c.title}</strong>
                    <span className={`badge badge-${c.status}`}>{STATUS_LABEL[c.status]}</span>
                    {c.media.length > 1 && <span className="muted small">{c.media.length} mídias</span>}
                  </div>
                  {c.caption && <p className="row-caption">{c.caption}</p>}
                  {c.status === "rejected" && c.feedback && (
                    <p className="row-feedback"><strong>Motivo:</strong> {c.feedback}</p>
                  )}
                  <span className="muted small">
                    Criado em {fmt.format(c.createdAt)}
                    {c.decidedAt ? ` · Respondido em ${fmt.format(c.decidedAt)}` : ""}
                  </span>
                  <div className="row-actions">
                    <CopyLink path={`/c/${c.id}`} />
                    <a href={`/c/${c.id}`} target="_blank" className="btn btn-sm btn-outline">Abrir</a>
                    <Link href={`/admin/editar/${c.id}`} className="btn btn-sm btn-outline">Editar</Link>
                    <DeleteButton id={c.id} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
