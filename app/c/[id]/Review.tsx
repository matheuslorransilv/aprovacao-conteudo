"use client";

import { useRef, useState, useTransition } from "react";
import { STATUS_LABEL, type Content } from "@/lib/types";
import { decide } from "./actions";

function Carousel({ media }: { media: Content["media"] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const many = media.length > 1;

  function go(i: number) {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
  }

  return (
    <>
      <div className="carousel">
        <div
          className="carousel-track"
          ref={trackRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {media.map((m, i) => (
            <div className="carousel-slide" key={i}>
              {m.type === "video" ? (
                <video src={m.url} controls playsInline preload="metadata" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt={`Mídia ${i + 1}`} />
              )}
            </div>
          ))}
        </div>
        {many && (
          <>
            <span className="carousel-count">
              {index + 1}/{media.length}
            </span>
            {index > 0 && (
              <button className="carousel-nav prev" onClick={() => go(index - 1)} aria-label="Anterior">
                ‹
              </button>
            )}
            {index < media.length - 1 && (
              <button className="carousel-nav next" onClick={() => go(index + 1)} aria-label="Próxima">
                ›
              </button>
            )}
          </>
        )}
      </div>
      {many && (
        <div className="carousel-dots">
          {media.map((_, i) => (
            <button key={i} aria-current={i === index} aria-label={`Ir para ${i + 1}`} onClick={() => go(i)} />
          ))}
        </div>
      )}
    </>
  );
}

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
