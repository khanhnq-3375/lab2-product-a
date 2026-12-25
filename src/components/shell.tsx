"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { enter } from "@/lib/client";
import { ROLES, type Role } from "@/lib/roles";
import { useUser } from "./user-context";

const MENU: { group: string; items: { href: string; label: string; roles?: Role[] }[] }[] = [
  { group: "", items: [{ href: "/", label: "ホーム" }] },
  { group: "ロット", items: [{ href: "/lots", label: "ロット一覧" }, { href: "/lots/new", label: "ロット受付登録", roles: ["ROLE-INTAKE"] }] },
  {
    group: "取引",
    items: [
      { href: "/trades/new", label: "相対取引登録", roles: ["ROLE-TRADE"] },
      { href: "/seri/new", label: "せり結果登録", roles: ["ROLE-TRADE"] },
      { href: "/trades", label: "取引一覧" },
    ],
  },
  { group: "引渡し", items: [{ href: "/deliveries", label: "引渡し一覧" }] },
  {
    group: "照合・訂正",
    items: [
      { href: "/settlement", label: "日次照合表" },
      { href: "/settlement/close", label: "業務日締め", roles: ["ROLE-SETTLEMENT"] },
      { href: "/corrections", label: "訂正申請" },
    ],
  },
  { group: "参加者", items: [{ href: "/participants", label: "参加者一覧" }, { href: "/participants/expiring", label: "失効間近・失効済み" }] },
  {
    group: "管理",
    items: [
      { href: "/accounts", label: "アカウント", roles: ["ROLE-SYS-ADMIN"] },
      { href: "/audit", label: "監査ログ", roles: ["AUDITOR", "ROLE-SYS-ADMIN"] },
    ],
  },
];

const HREFS = MENU.flatMap((g) => g.items.map((i) => i.href));
const activeHref = (path: string) =>
  HREFS.filter((h) => path === h || (h !== "/" && path.startsWith(`${h}/`))).sort((a, b) => b.length - a.length)[0];

export function Shell({ children }: { children: ReactNode }) {
  const user = useUser();
  const active = activeHref(usePathname());
  const [open, setOpen] = useState(false);
  const groups = MENU.map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || user.can(...i.roles)) })).filter((g) => g.items.length);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    enter("/login");
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="bg-deep text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <div className="flex items-center justify-between px-4 py-3 lg:py-5">
          <Link href="/" className="leading-tight font-bold">
            桜水産市場
            <span className="block text-xs font-normal text-[#b9d0da]">業務支援システム（試作版）</span>
          </Link>
          <button type="button" className="min-h-11 rounded-md border border-[#5d7f8e] px-4 lg:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
            メニュー
          </button>
        </div>
        <nav id="menu" aria-label="メインメニュー" className={`px-2 pb-4 lg:block ${open ? "" : "hidden"}`}>
          {groups.map((g) => (
            <div key={g.group} className="mb-3">
              {g.group && <p className="px-3 pt-1 pb-1 text-xs text-[#9dbac7]">{g.group}</p>}
              {g.items.map((i) => (
                <Link
                  key={i.href} href={i.href} onClick={() => setOpen(false)} aria-current={active === i.href ? "page" : undefined}
                  className={`flex min-h-10 items-center rounded-md px-3 ${active === i.href ? "bg-white font-bold text-deep" : "hover:bg-[#1b4659]"}`}
                >
                  {i.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 border-b border-line bg-panel px-4 py-2 text-sm lg:px-8">
          <span className="font-bold">{user.name}</span>
          <span className="text-muted">{user.roles.map((r) => ROLES[r]).join("・") || "役割なし"}</span>
          <button type="button" className="link min-h-9" onClick={logout}>ログアウト</button>
        </div>
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
