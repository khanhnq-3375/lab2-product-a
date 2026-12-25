"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useUser } from "./user-context";

/** A link, or plain text when the user may not open the target screen. */
export function ScreenLink({ href, className = "", children }: { href: string; className?: string; children: ReactNode }) {
  return useUser().canOpen(href) ? <Link className={`link ${className}`} href={href}>{children}</Link> : <span className={className}>{children}</span>;
}
