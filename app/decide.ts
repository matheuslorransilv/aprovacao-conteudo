"use server";

import { revalidatePath } from "next/cache";
import { getContent, saveContent } from "@/lib/store";
import type { Content } from "@/lib/types";

export type DecisionResult = { error?: string; content?: Content };

export async function decide(
  id: string,
  decision: "approved" | "rejected",
  feedback?: string,
): Promise<DecisionResult> {
  const content = await getContent(id);
  if (!content) return { error: "Conteúdo não encontrado." };
  if (content.status !== "pending") return { content };

  const reason = (feedback ?? "").trim();
  if (decision === "rejected" && !reason) {
    return { error: "Conte pra gente o motivo da reprovação." };
  }

  const updated: Content = {
    ...content,
    status: decision,
    feedback: decision === "rejected" ? reason.slice(0, 5000) : undefined,
    decidedAt: Date.now(),
  };
  await saveContent(updated);
  revalidatePath("/admin");
  revalidatePath("/l/[id]", "page");
  return { content: updated };
}
