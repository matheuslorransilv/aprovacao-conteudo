"use client";

import { deleteContentAction } from "./actions";

export default function DeleteButton({ id }: { id: string }) {
  return (
    <form
      action={deleteContentAction}
      onSubmit={(e) => {
        if (!confirm("Excluir este conteúdo? O link deixará de funcionar.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-sm btn-ghost">Excluir</button>
    </form>
  );
}
