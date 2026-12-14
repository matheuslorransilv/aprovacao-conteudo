import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContents, getLink } from "@/lib/store";
import LinkReview from "./LinkReview";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const link = await getLink(id);
  return { title: link ? `${link.title} · Aprovação` : "Aprovação de conteúdo" };
}

export default async function LinkPage({ params }: Props) {
  const { id } = await params;
  const link = await getLink(id);
  if (!link) notFound();
  const contents = await getContents(link.contentIds);
  return <LinkReview title={link.title} initial={contents} />;
}
