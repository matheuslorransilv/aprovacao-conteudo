# Aprovação de conteúdo

Plataforma simples para o cliente aprovar ou reprovar posts (imagem, vídeo ou carrossel + legenda) por um link, sem cadastro.

- **`/admin`**: painel protegido por senha. Crie o conteúdo, envie as mídias, escreva a legenda e copie o link.
- **`/c/<id>`**: tela do cliente. Ele vê as mídias e a legenda e clica em **Aprovar** ou **Reprovar** (a reprovação exige um motivo).
- **Links com vários** (aba no painel): junte vários conteúdos em um só link (`/l/<id>`). O cliente aprova ou reprova cada um, vendo o progresso no topo.
- Ao editar um conteúdo reprovado, ele volta para "Aguardando" e o **mesmo link** pode ser reenviado.

Next.js · fonte Satoshi (Fontshare) · Vercel Blob (mídias) · Neon Postgres ou Upstash Redis (dados).

## Publicar na Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe este repositório e clique em **Deploy**.
2. No projeto, vá em **Storage** e conecte:
   - **Blob**: crie um Blob store com acesso **Public**. Isso cria a variável `BLOB_READ_WRITE_TOKEN`.
   - **Banco de dados**: **Neon** (Postgres, plano gratuito), que cria `DATABASE_URL`. Também funciona com **Upstash for Redis** (`KV_REST_API_URL` / `KV_REST_API_TOKEN`).
     A plataforma cria sozinha a tabela `aprovacao_conteudos`, então pode usar um banco Neon que você já tenha.
3. Em **Settings → Environment Variables**, adicione `ADMIN_PASSWORD` com a senha do painel.
4. Faça **Redeploy** para aplicar as variáveis.
5. Acesse `https://seu-projeto.vercel.app/admin`.

## Rodar localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000/admin. A senha é `admin`. Sem as variáveis da Vercel, os dados ficam em `.data/` (só para testes).
