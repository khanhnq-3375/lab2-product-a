import { hasRole, type Role, type User } from "./roles";

/** Who may open each screen. The menu, pages, links and API routes all read this table. SCR-05 is open to every user. */
export const VIEWERS = {
  "SCR-03": ["ROLE-SYS-ADMIN"],
  "SCR-04": ["ROLE-SYS-ADMIN"],
  "SCR-06": ["ROLE-TRADE", "ROLE-SYS-ADMIN"],
  "SCR-07": ["ROLE-SYS-ADMIN"],
  "SCR-08": ["ROLE-SYS-ADMIN"],
  "SCR-09": ["ROLE-TRADE", "ROLE-SYS-ADMIN"],
  "SCR-10": ["ROLE-INTAKE", "ROLE-JUDGE", "ROLE-TRADE"],
  "SCR-11": ["ROLE-INTAKE"],
  "SCR-12": ["ROLE-JUDGE"],
  "SCR-13": ["ROLE-INTAKE", "ROLE-JUDGE", "ROLE-TRADE"],
  "SCR-16": ["ROLE-TRADE", "ROLE-SETTLEMENT", "AUDITOR"],
  "SCR-17": ["ROLE-TRADE"],
  "SCR-18": ["ROLE-TRADE", "ROLE-SETTLEMENT", "AUDITOR"],
  "SCR-20": ["ROLE-TRADE"],
  "SCR-22": ["ROLE-DELIVERY", "APPROVER"],
  "SCR-23": ["ROLE-DELIVERY", "APPROVER"],
  "SCR-25": ["ROLE-SETTLEMENT"],
  "SCR-26": ["ROLE-SETTLEMENT"],
  "SCR-31": ["ROLE-TRADE", "ROLE-SETTLEMENT", "APPROVER"],
  "SCR-32": ["ROLE-TRADE", "ROLE-SETTLEMENT"],
  "SCR-33": ["ROLE-TRADE", "ROLE-SETTLEMENT", "APPROVER"],
  "SCR-45": ["ROLE-SYS-ADMIN", "AUDITOR"],
} satisfies Record<string, Role[]>;

export type Screen = keyof typeof VIEWERS;

const PATHS: [RegExp, Screen][] = [
  [/^\/accounts$/, "SCR-03"],
  [/^\/accounts\/[^/]+$/, "SCR-04"],
  [/^\/participants$/, "SCR-06"],
  [/^\/participants\/expiring$/, "SCR-09"],
  [/^\/participants\/[^/]+$/, "SCR-07"],
  [/^\/participants\/[^/]+\/qualification$/, "SCR-08"],
  [/^\/lots$/, "SCR-10"],
  [/^\/lots\/new$/, "SCR-11"],
  [/^\/lots\/[^/]+$/, "SCR-13"],
  [/^\/lots\/[^/]+\/evaluation$/, "SCR-12"],
  [/^\/trades$/, "SCR-16"],
  [/^\/trades\/new$/, "SCR-17"],
  [/^\/trades\/[^/]+$/, "SCR-18"],
  [/^\/seri\/new$/, "SCR-20"],
  [/^\/deliveries$/, "SCR-22"],
  [/^\/deliveries\/[^/]+$/, "SCR-23"],
  [/^\/settlement$/, "SCR-25"],
  [/^\/settlement\/close$/, "SCR-26"],
  [/^\/corrections$/, "SCR-31"],
  [/^\/corrections\/new$/, "SCR-32"],
  [/^\/corrections\/[^/]+$/, "SCR-33"],
  [/^\/audit$/, "SCR-45"],
];

export const viewers = (...screens: Screen[]): Role[] => [...new Set<Role>(screens.flatMap((s) => VIEWERS[s]))];

/** A path missing from the table is refused, so a new page stays closed until it is listed. */
export function canOpen(user: User, href: string): boolean {
  const path = href.split("?")[0];
  if (path === "/") return true;
  const screen = PATHS.find(([pattern]) => pattern.test(path))?.[1];
  return screen !== undefined && hasRole(user, ...VIEWERS[screen]);
}
