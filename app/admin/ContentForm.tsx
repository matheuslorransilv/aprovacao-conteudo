"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { uploadPresigned } from "@vercel/blob/client";
import { saveContentAction } from "./actions";
import type { Content, Media } from "@/lib/types";

type Item = Media & { key: string; uploading?: boolean; preview?: string };

let counter = 0;
const key = () => `m${Date.now()}-${counter++}`;

async function uploadFile(file: File, blobEnabled: boolean): Promise<string> {
  if (blobEnabled) {
    const safeName = file.name.normalize("NFD").replace(/[^\w.-]+/g, "-");
    const blob = await uploadPresigned(`conteudos/${safeName}`, file, {
      access: "public",
      handleUploadUrl: "/api/upload",
      multipart: file.size > 20 * 1024 * 1024,
    });
    return blob.url;
  }
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/local-upload", { method: "POST", body });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()).url;
}

async function diagnose(err: unknown): Promise<string> {
  const msg = err instanceof Error ? err.message : String(err);
  if (/content type|contentType/i.test(msg)) return "Formato de arquivo não permitido. Use imagem ou vídeo.";
  if (/too large|file size|maximumSize/i.test(msg)) return "Arquivo grande demais (máximo de 500 MB).";
  try {
    const res = await fetch("/api/upload/check", { cache: "no-store" });
    const data = await res.json();
    if (data?.message) return data.message;
  } catch {}
  return msg || "Tente novamente.";
}

export default function ContentForm({
  content,
  blobEnabled,
}: {
  content?: Content;
  blobEnabled: boolean;
}) {
  const [state, action, pending] = useActionState(saveContentAction, undefined);
  const [items, setItems] = useState<Item[]>(
    () => content?.media.map((m) => ({ ...m, key: key() })) ?? [],
  );
  const [uploadError, setUploadError] = useState<string>();
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploading = items.some((i) => i.uploading);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(undefined);
    const list = Array.from(files).filter(
      (f) => f.type.startsWith("image/") || f.type.startsWith("video/"),
    );
    const pendingItems: (Item & { file: File })[] = list.map((file) => ({
      key: key(),
      url: "",
      type: file.type.startsWith("video/") ? "video" : "image",
      uploading: true,
      preview: URL.createObjectURL(file),
      file,
    }));
    setItems((prev) => [...prev, ...pendingItems.map(({ file: _f, ...rest }) => rest)]);

    await Promise.all(
      pendingItems.map(async (p) => {
        try {
          const url = await uploadFile(p.file, blobEnabled);
          setItems((prev) =>
            prev.map((i) => (i.key === p.key ? { ...i, url, uploading: false } : i)),
          );
        } catch (err) {
          console.error(err);
          const reason = await diagnose(err);
          setUploadError(`Não foi possível enviar "${p.file.name}". ${reason}`);
          setItems((prev) => prev.filter((i) => i.key !== p.key));
        }
      }),
    );
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(k: string) {
    setItems((prev) => prev.filter((i) => i.key !== k));
  }

  function move(k: string, dir: -1 | 1) {
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.key === k);
      const to = idx + dir;
      if (idx < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[to]] = [next[to], next[idx]];
      return next;
    });
  }

  const media: Media[] = items.filter((i) => !i.uploading).map(({ url, type }) => ({ url, type }));
  const error = uploadError ?? state?.error;

  return (
    <form action={action}>
      {content && <input type="hidden" name="id" value={content.id} />}
      <input type="hidden" name="media" value={JSON.stringify(media)} />

      {error && <p className="error">{error}</p>}

      <div className="field">
        <label className="label" htmlFor="title">Nome do conteúdo</label>
        <input
          className="input"
          id="title"
          name="title"
          placeholder="Ex.: Post Black Friday — Cliente X"
          defaultValue={content?.title}
          required
        />
      </div>

      <div className="field">
        <span className="label">Imagens ou vídeos</span>
        <label
          className={`dropzone${drag ? " drag" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            addFiles(e.dataTransfer.files);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            onChange={(e) => addFiles(e.target.files)}
          />
          <span>
            <strong style={{ color: "var(--fg)" }}>Clique para escolher</strong> ou arraste os arquivos aqui
            <br />
            Mais de um arquivo vira carrossel
          </span>
        </label>

        {items.length > 0 && (
          <div className="thumbs">
            {items.map((i, idx) => (
              <div className="thumb" key={i.key}>
                {i.type === "video" ? (
                  <video src={i.preview ?? i.url} muted playsInline preload="metadata" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.preview ?? i.url} alt="" />
                )}
                {i.uploading ? (
                  <div className="thumb-loading" style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,.7)" }}>
                    Enviando…
                  </div>
                ) : (
                  <>
                    <button type="button" className="thumb-remove" onClick={() => remove(i.key)} aria-label="Remover">
                      ×
                    </button>
                    {items.length > 1 && (
                      <button
                        type="button"
                        className="thumb-tag"
                        style={{ border: 0, cursor: idx > 0 ? "pointer" : "default" }}
                        onClick={() => move(i.key, -1)}
                        title={idx > 0 ? "Mover para a esquerda" : undefined}
                      >
                        {idx > 0 ? "← " : ""}
                        {idx + 1}
                      </button>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="field">
        <label className="label" htmlFor="caption">Legenda</label>
        <textarea
          className="textarea"
          id="caption"
          name="caption"
          placeholder="Escreva a legenda do post"
          defaultValue={content?.caption}
          rows={8}
        />
      </div>

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
        {content && (
          <Link href="/admin" className="btn btn-outline">
            Cancelar
          </Link>
        )}
        <button className="btn" disabled={pending || uploading}>
          {uploading
            ? "Aguardando envio…"
            : pending
              ? "Salvando…"
              : content
                ? content.status === "pending"
                  ? "Salvar alterações"
                  : "Salvar e reenviar para aprovação"
                : "Criar e gerar link"}
        </button>
      </div>
    </form>
  );
}
