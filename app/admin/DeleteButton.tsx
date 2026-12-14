"use client";

import { deleteContentAction, deleteLinkAction } from "./actions";

export default function DeleteButton({ id, kind = "content" }: { id: string; kind?: "content" | "link" }) {
  const isLink = kind === "link";
  return (
    <form
      action={isLink ? deleteLinkAction : deleteContentAction}
      onSubmit={(e) => {
        const msg = isLink
          ? "Excluir este link? Os conteúdos continuam salvos, mas o link deixa de funcionar."
          : "Excluir este conteúdo? O link deixará de funcionar.";
        if (!confirm(msg)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-sm btn-ghost">Excluir</button>
    </form>
  );
}
