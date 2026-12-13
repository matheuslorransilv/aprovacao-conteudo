import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/lib/store";
import Review from "./Review";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const content = await getContent(id);
  return { title: content ? `${content.title} · Aprovação` : "Aprovação de conteúdo" };
}

export default async function ClientPage({ params }: Props) {
  const { id } = await params;
  const content = await getContent(id);
  if (!content) notFound();
  return <Review initial={content} />;
}
