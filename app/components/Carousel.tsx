"use client";

import { useRef, useState } from "react";
import type { Content } from "@/lib/types";

export default function Carousel({ media }: { media: Content["media"] }) {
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
