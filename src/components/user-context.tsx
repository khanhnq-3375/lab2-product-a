"use client";

import { createContext, useContext, type ReactNode } from "react";
import { hasRole, type Role, type User } from "@/lib/roles";
import { canOpen } from "@/lib/screen-access";

const UserContext = createContext<User | null>(null);

export function UserProvider({ user, children }: { user: User; children: ReactNode }) {
  return <UserContext value={user}>{children}</UserContext>;
}

export function useUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("UserProvider is missing");
  return { ...user, can: (...roles: Role[]) => hasRole(user, ...roles), canOpen: (href: string) => canOpen(user, href) };
}
