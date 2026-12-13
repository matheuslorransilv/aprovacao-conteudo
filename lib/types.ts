export type MediaType = "image" | "video";

export type Media = {
  url: string;
  type: MediaType;
};

export type Status = "pending" | "approved" | "rejected";

export type Content = {
  id: string;
  title: string;
  caption: string;
  media: Media[];
  status: Status;
  feedback?: string;
  createdAt: number;
  decidedAt?: number;
};

export const STATUS_LABEL: Record<Status, string> = {
  pending: "Aguardando",
  approved: "Aprovado",
  rejected: "Reprovado",
};
