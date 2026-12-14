import { Landmark, TrendingUp, Wallet, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: "/budget" | "/simulateur-investissement" | "/simulateur-credit";
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/budget", label: "Budget", shortLabel: "Budget", icon: Wallet },
  { href: "/simulateur-investissement", label: "Investissement", shortLabel: "Investir", icon: TrendingUp },
  { href: "/simulateur-credit", label: "Crédit", shortLabel: "Crédit", icon: Landmark },
];

export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
