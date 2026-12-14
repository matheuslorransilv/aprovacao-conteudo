"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { saveLinkAction } from "./actions";
import { STATUS_LABEL, type Content, type ReviewLink } from "@/lib/types";

export default function LinkForm({ link, contents }: { link?: ReviewLink; contents: Content[] }) {
  const [state, action, pending] = useActionState(saveLinkAction, undefined);
  // A ordem de seleção define a ordem em que o cliente vê os conteúdos.
  const [selected, setSelected] = useState<string[]>(
    () => link?.contentIds.filter((id) => contents.some((c) => c.id === id)) ?? [],
  );

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <form action={action}>
      {link && <input type="hidden" name="id" value={link.id} />}
      <input type="hidden" name="contentIds" value={JSON.stringify(selected)} />

      {state?.error && <p className="error">{state.error}</p>}

      <div className="field">
        <label className="label" htmlFor="link-title">Nome do link</label>
        <input
          className="input"
          id="link-title"
          name="title"
          placeholder="Ex.: Cliente X — Posts da semana"
          defaultValue={link?.title}
          required
        />
      </div>

      <div className="field">
        <span className="label">
          Conteúdos do link{selected.length ? ` · ${selected.length} selecionado${selected.length > 1 ? "s" : ""}` : ""}
        </span>
        <span className="muted small">O cliente vê os conteúdos na ordem em que você selecionar.</span>
        {contents.length === 0 ? (
          <div className="empty">Crie conteúdos primeiro para montar um link.</div>
        ) : (
          <div className="pick-list">
            {contents.map((c) => {
              const order = selected.indexOf(c.id);
              const cover = c.media[0];
              return (
                <label key={c.id} className={`pick${order >= 0 ? " on" : ""}`}>
                  <input type="checkbox" checked={order >= 0} onChange={() => toggle(c.id)} />
                  <span className="pick-order">{order >= 0 ? order + 1 : ""}</span>
                  <span className="pick-media">
                    {cover?.type === "video" ? (
                      <video src={`${cover.url}#t=0.1`} muted playsInline preload="metadata" />
                    ) : cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cover.url} alt="" />
                    ) : null}
                  </span>
                  <span className="pick-title">{c.title}</span>
                  <span className={`badge badge-${c.status}`}>{STATUS_LABEL[c.status]}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
        {link && (
          <Link href="/admin?aba=links" className="btn btn-outline">
            Cancelar
          </Link>
        )}
        <button className="btn" disabled={pending || !selected.length}>
          {pending ? "Salvando…" : link ? "Salvar link" : "Criar link"}
        </button>
      </div>
    </form>
  );
}
