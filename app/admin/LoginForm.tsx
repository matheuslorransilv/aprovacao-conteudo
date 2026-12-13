"use client";

import { useActionState } from "react";
import { login } from "./actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="center-screen">
      <form action={action} className="narrow">
        <h1 className="h1">Painel de aprovação</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 24 }}>
          Entre com a senha para gerenciar os conteúdos.
        </p>
        {state?.error && <p className="error">{state.error}</p>}
        <div className="field">
          <label className="label" htmlFor="password">Senha</label>
          <input className="input" id="password" name="password" type="password" autoFocus required />
        </div>
        <button className="btn btn-block" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
