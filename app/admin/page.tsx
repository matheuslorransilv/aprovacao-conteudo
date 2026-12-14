import Link from "next/link";
import { isAdmin } from "@/lib/auth";
import { blobEnabled, listContents, listLinks } from "@/lib/store";
import { STATUS_LABEL, type Content, type Status } from "@/lib/types";
import LoginForm from "./LoginForm";
import ContentForm from "./ContentForm";
import LinkForm from "./LinkForm";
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

function Cover({ content }: { content?: Content }) {
  const cover = content?.media[0];
  if (!cover) return null;
  return cover.type === "video" ? (
    <video src={`${cover.url}#t=0.1`} muted playsInline preload="metadata" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={cover.url} alt="" />
  );
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; novo?: string; aba?: string }>;
}) {
  if (!(await isAdmin())) return <LoginForm />;

  const { status, novo, aba } = await searchParams;
  const tab = aba === "links" ? "links" : "conteudos";
  const [all, links] = await Promise.all([listContents(), listLinks()]);
  const byId = new Map(all.map((c) => [c.id, c]));

  return (
    <main className="admin">
      <div className="admin-top">
        <div>
          <h1 className="h1" style={{ margin: 0 }}>Aprovação de conteúdo</h1>
          <p className="muted small" style={{ margin: "4px 0 0" }}>
            {tab === "links"
              ? "Junte vários conteúdos em um só link para o cliente aprovar de uma vez."
              : "Crie um conteúdo, copie o link e envie para o cliente."}
          </p>
        </div>
        <form action={logout}>
          <button className="btn btn-sm btn-ghost">Sair</button>
        </form>
      </div>

      <nav className="tabs">
        <Link href="/admin" aria-current={tab === "conteudos" ? "page" : undefined}>
          Conteúdos <span>{all.length}</span>
        </Link>
        <Link href="/admin?aba=links" aria-current={tab === "links" ? "page" : undefined}>
          Links com vários <span>{links.length}</span>
        </Link>
      </nav>

      {tab === "conteudos" ? (
        <ContentsTab all={all} status={status} novo={novo} />
      ) : (
        <>
          {novo !== undefined ? (
            <section className="panel">
              <div className="panel-head">
                <h2 className="h2">Novo link com vários conteúdos</h2>
                <Link href="/admin?aba=links" className="btn btn-sm btn-ghost">Fechar</Link>
              </div>
              <LinkForm contents={all} />
            </section>
          ) : (
            <div style={{ marginBottom: 28 }}>
              <Link href="/admin?aba=links&novo" className="btn">+ Novo link com vários</Link>
            </div>
          )}

          {links.length === 0 ? (
            <div className="empty">Nenhum link criado ainda.</div>
          ) : (
            <div className="list">
              {links.map((l) => {
                const items = l.contentIds.map((id) => byId.get(id)).filter((c): c is Content => Boolean(c));
                const approved = items.filter((c) => c.status === "approved").length;
                const rejected = items.filter((c) => c.status === "rejected").length;
                const pending = items.length - approved - rejected;
                return (
                  <article className="row" key={l.id}>
                    <div className="row-media stack">
                      <Cover content={items[0]} />
                      {items.length > 1 && <span className="stack-count">{items.length}</span>}
                    </div>
                    <div className="row-main">
                      <div className="row-title">
                        <strong>{l.title}</strong>
                        {items.length > 0 && pending === 0 && (
                          <span className={`badge ${rejected ? "badge-rejected" : "badge-approved"}`}>Respondido</span>
                        )}
                      </div>
                      <span className="muted small">
                        {items.length} conteúdo{items.length === 1 ? "" : "s"} · {approved} aprovado{approved === 1 ? "" : "s"} ·{" "}
                        {rejected} reprovado{rejected === 1 ? "" : "s"} · {pending} aguardando
                      </span>
                      {items.length > 0 && (
                        <div className="progress" aria-hidden>
                          <span style={{ width: `${((approved + rejected) / items.length) * 100}%` }} />
                        </div>
                      )}
                      {items
                        .filter((c) => c.status === "rejected" && c.feedback)
                        .map((c) => (
                          <p className="row-feedback" key={c.id}>
                            <strong>{c.title}:</strong> {c.feedback}
                          </p>
                        ))}
                      <span className="muted small">Criado em {fmt.format(l.createdAt)}</span>
                      <div className="row-actions">
                        <CopyLink path={`/l/${l.id}`} />
                        <a href={`/l/${l.id}`} target="_blank" className="btn btn-sm btn-outline">Abrir</a>
                        <Link href={`/admin/links/${l.id}`} className="btn btn-sm btn-outline">Editar</Link>
                        <DeleteButton id={l.id} kind="link" />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}

function ContentsTab({ all, status, novo }: { all: Content[]; status?: string; novo?: string }) {
  const items = status ? all.filter((c) => c.status === status) : all;
  const count = (s?: Status) => (s ? all.filter((c) => c.status === s).length : all.length);

  return (
    <>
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
          {items.map((c) => (
            <article className="row" key={c.id}>
              <div className="row-media">
                <Cover content={c} />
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
          ))}
        </div>
      )}
    </>
  );
}
