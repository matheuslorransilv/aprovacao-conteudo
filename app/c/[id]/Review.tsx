"use client";

import { useState, useTransition } from "react";
import Carousel from "@/app/components/Carousel";
import { STATUS_LABEL, type Content } from "@/lib/types";
import { decide } from "@/app/decide";

export default function Review({ initial }: { initial: Content }) {
  const [content, setContent] = useState(initial);
  const [rejecting, setRejecting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(decision: "approved" | "rejected") {
    setError(undefined);
    startTransition(async () => {
      const res = await decide(content.id, decision, feedback);
      if (res.error) setError(res.error);
      if (res.content) {
        setContent(res.content);
        setRejecting(false);
      }
    });
  }

  const decided = content.status !== "pending";

  return (
    <>
      <main className="review" style={{ paddingBottom: decided ? 48 : rejecting ? 320 : undefined }}>
        <header className="review-head">
          <div>
            <span className="muted small">Aprovação de conteúdo</span>
            <h1 className="h1">{content.title}</h1>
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

        {decided && (
          <section className={`result ${content.status}`}>
            {content.status === "approved" ? (
              <>
                <h2 className="h2">Conteúdo aprovado</h2>
                <p className="muted">Obrigado! Já recebemos sua aprovação.</p>
              </>
            ) : (
              <>
                <h2 className="h2">Conteúdo reprovado</h2>
                <p className="muted">Obrigado! Vamos ajustar e te enviar novamente.</p>
                {content.feedback && <blockquote>{content.feedback}</blockquote>}
              </>
            )}
          </section>
        )}
      </main>

      {!decided && (
        <div className="decision-bar">
          <div className="decision-inner">
            {error && <p className="error">{error}</p>}
            {rejecting ? (
              <div className="reject-box">
                <label className="label" htmlFor="feedback" style={{ display: "block", marginBottom: 6 }}>
                  Por que você está reprovando?
                </label>
                <textarea
                  id="feedback"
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
        </div>
      )}
    </>
  );
}
