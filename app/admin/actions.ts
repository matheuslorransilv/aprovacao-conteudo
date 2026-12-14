"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { adminPassword, isAdmin, safeEqual, sessionToken, SESSION_COOKIE } from "@/lib/auth";
import { deleteContent, deleteLink, getContent, getLink, saveContent, saveLink } from "@/lib/store";
import { newId } from "@/lib/id";
import type { Media } from "@/lib/types";

export type FormState = { error?: string } | undefined;

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const password = adminPassword();
  if (!password) return { error: "Defina a variável ADMIN_PASSWORD na Vercel." };
  const typed = String(formData.get("password") ?? "");
  if (!safeEqual(typed, password)) return { error: "Senha incorreta." };

  (await cookies()).set(SESSION_COOKIE, sessionToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/admin");
}

function parseMedia(raw: FormDataEntryValue | null): Media[] {
  try {
    const list = JSON.parse(String(raw ?? "[]"));
    if (!Array.isArray(list)) return [];
    return list
      .filter((m) => m && typeof m.url === "string" && (m.type === "image" || m.type === "video"))
      .map((m) => ({ url: m.url, type: m.type }));
  } catch {
    return [];
  }
}

export async function saveContentAction(_: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "Sessão expirada. Entre novamente." };

  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const caption = String(formData.get("caption") ?? "").trim();
  const media = parseMedia(formData.get("media"));

  if (!title) return { error: "Dê um nome para o conteúdo." };
  if (!media.length) return { error: "Adicione pelo menos uma imagem ou vídeo." };

  if (id) {
    const existing = await getContent(id);
    if (!existing) return { error: "Conteúdo não encontrado." };
    // Ao editar, o conteúdo volta para "Aguardando" e o mesmo link pode ser reenviado.
    await saveContent({
      ...existing,
      title,
      caption,
      media,
      status: "pending",
      feedback: undefined,
      decidedAt: undefined,
    });
  } else {
    await saveContent({
      id: newId(),
      title,
      caption,
      media,
      status: "pending",
      createdAt: Date.now(),
    });
  }

  revalidatePath("/admin");
  redirect("/admin");
}

export async function deleteContentAction(formData: FormData) {
  if (!(await isAdmin())) return;
  const id = String(formData.get("id") ?? "");
  if (id) await deleteContent(id);
  revalidatePath("/admin");
}

function parseIds(raw: FormDataEntryValue | null): string[] {
  try {
    const list = JSON.parse(String(raw ?? "[]"));
    return Array.isArray(list) ? [...new Set(list.filter((x) => typeof x === "string"))] : [];
  } catch {
    return [];
  }
}

export async function saveLinkAction(_: FormState, formData: FormData): Promise<FormState> {
  if (!(await isAdmin())) return { error: "Sessão expirada. Entre novamente." };

  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const contentIds = parseIds(formData.get("contentIds"));

  if (!title) return { error: "Dê um nome para o link." };
  if (!contentIds.length) return { error: "Selecione pelo menos um conteúdo." };

  if (id) {
    const existing = await getLink(id);
    if (!existing) return { error: "Link não encontrado." };
    await saveLink({ ...existing, title, contentIds });
  } else {
    await saveLink({ id: newId(), title, contentIds, createdAt: Date.now() });
  }

  revalidatePath("/admin");
  redirect("/admin?aba=links");
}

export async function deleteLinkAction(formData: FormData) {
  if (!(await isAdmin())) return;
  const id = String(formData.get("id") ?? "");
  if (id) await deleteLink(id);
  revalidatePath("/admin");
}
