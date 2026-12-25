export const ROLES = {
  "ROLE-INTAKE": "ロット受付",
  "ROLE-JUDGE": "目視評価",
  "ROLE-TRADE": "取引",
  "ROLE-DELIVERY": "引渡し",
  "ROLE-SETTLEMENT": "照合・締め",
  APPROVER: "承認者",
  AUDITOR: "内部監査",
  "ROLE-SYS-ADMIN": "システム管理",
} as const;

export type Role = keyof typeof ROLES;
export type User = { id: string; email: string; name: string; roles: Role[] };

export const hasRole = (user: User, ...roles: Role[]) => roles.some((r) => user.roles.includes(r));
