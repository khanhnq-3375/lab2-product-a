import type { Participant } from "./types";

export const KINDS = ["卸売業者", "仲卸", "売買参加者", "買出人"] as const;
export const BASIS: Record<string, string> = { 卸売業者: "市場登録", 仲卸: "許可", 売買参加者: "承認", 買出人: "取引地点登録" };

export function qualificationLabel(p: Pick<Participant, "qualification_status" | "days_left">): string {
  if (!p.qualification_status) return "未登録";
  return p.qualification_status === "有効" && (p.days_left ?? 0) < 0 ? "期限切れ" : p.qualification_status;
}
