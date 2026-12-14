"use client";

import { useState, useTransition } from "react";
import Carousel from "@/app/components/Carousel";
import { decide } from "@/app/decide";
import { STATUS_LABEL, type Content } from "@/lib/types";

function Post({
  content,
  index,
  total,
  onChange,
}: {
  content: Content;
  index: number;
  total: number;
  onChange: (c: Content) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const decided = content.status !== "pending";

  function submit(decision: "approved" | "rejected") {
    setError(undefined);
    startTransition(async () => {
      const res = await decide(content.id, decision, feedback);
      if (res.error) setError(res.error);
      if (res.content) {
        onChange(res.content);
        setRejecting(false);
      }
    });
  }

  return (
    <article className="post" id={`post-${index + 1}`}>
      <header className="review-head">
        <div>
          <span className="muted small">
            Conteúdo {index + 1} de {total}
          </span>
          <h2 className="h1">{content.title}</h2>
        </div>
        <span className={`badge badge-${content.status}`} style={{ marginTop: 4 }}>
          {STATUS_LABEL[content.status]}
        </span>
      </header>

      {content.media.length > 0 && <Carousel media={content.media} />}

      {content.caption && (
        <section className="caption">
          <span className="label">Legenda</span>
          <p className="caption-text">{content.caption}</p>
        </section>
      )}

      {decided ? (
        <section className={`result ${content.status}`}>
          {content.status === "approved" ? (
            <>
              <h3 className="h2">Conteúdo aprovado</h3>
              <p className="muted">Obrigado! Já recebemos sua aprovação.</p>
            </>
          ) : (
            <>
              <h3 className="h2">Conteúdo reprovado</h3>
              <p className="muted">Obrigado! Vamos ajustar e te enviar novamente.</p>
              {content.feedback && <blockquote>{content.feedback}</blockquote>}
            </>
          )}
        </section>
      ) : (
        <div className="post-decision">
          {error && <p className="error">{error}</p>}
          {rejecting ? (
            <div className="reject-box">
              <label className="label" htmlFor={`feedback-${content.id}`} style={{ display: "block", marginBottom: 6 }}>
                Por que você está reprovando?
              </label>
              <textarea
                id={`feedback-${content.id}`}
                className="textarea"
                placeholder="Descreva o que precisa mudar"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                autoFocus
              />
              <div className="reject-actions">
                <button
                  className="btn btn-outline"
                  onClick={() => {
                    setRejecting(false);
                    setError(undefined);
                  }}
                  disabled={pending}
                >
                  Voltar
                </button>
                <button className="btn" onClick={() => submit("rejected")} disabled={pending || !feedback.trim()}>
                  {pending ? "Enviando…" : "Enviar reprovação"}
                </button>
              </div>
            </div>
          ) : (
            <div className="decision-buttons">
              <button className="btn btn-outline" onClick={() => setRejecting(true)} disabled={pending}>
                Reprovar
              </button>
              <button className="btn" onClick={() => submit("approved")} disabled={pending}>
                {pending ? "Enviando…" : "Aprovar"}
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function LinkReview({ title, initial }: { title: string; initial: Content[] }) {
  const [contents, setContents] = useState(initial);
  const total = contents.length;
  const approved = contents.filter((c) => c.status === "approved").length;
  const rejected = contents.filter((c) => c.status === "rejected").length;
  const answered = approved + rejected;
  const done = total > 0 && answered === total;

  function update(next: Content) {
    setContents((prev) => prev.map((c) => (c.id === next.id ? next : c)));
    // Leva o cliente para o próximo conteúdo ainda sem resposta.
    const nextPending = contents.findIndex((c) => c.id !== next.id && c.status === "pending");
    if (nextPending >= 0) {
      setTimeout(() => {
        document.getElementById(`post-${nextPending + 1}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 350);
    }
  }

  return (
    <>
      <div className="link-bar">
        <div className="link-bar-inner">
          <div className="link-bar-text">
            <strong>{title}</strong>
            <span className="muted small">
              {answered} de {total} respondido{total === 1 ? "" : "s"}
            </span>
          </div>
          <nav className="link-dots" aria-label="Conteúdos">
            {contents.map((c, i) => (
              <a key={c.id} href={`#post-${i + 1}`} className={`dot dot-${c.status}`} title={`${i + 1}. ${c.title}`}>
                {i + 1}
              </a>
            ))}
          </nav>
        </div>
        <div className="progress" aria-hidden>
          <span style={{ width: `${total ? (answered / total) * 100 : 0}%` }} />
        </div>
      </div>

      <main className="review link-review">
        {total === 0 && (
          <div className="empty">Nenhum conteúdo neste link.</div>
        )}

        {done && (
          <section className="result approved done-card">
            <h2 className="h2">Tudo respondido. Obrigado!</h2>
            <p className="muted">
              {approved} aprovado{approved === 1 ? "" : "s"} · {rejected} reprovado{rejected === 1 ? "" : "s"}
            </p>
          </section>
        )}

        {contents.map((c, i) => (
          <Post key={c.id} content={c} index={i} total={total} onChange={update} />
        ))}
      </main>
    </>
  );
}
