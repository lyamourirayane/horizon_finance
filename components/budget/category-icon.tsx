import {
  Baby, Banknote, Bitcoin, Book, Briefcase, Building2, Bus, Car, ChartCandlestick, ChartPie, CircleDollarSign, Coffee,
  Dog, Droplets, Dumbbell, Ellipsis, Film, Fuel, Gamepad2, Gift, GraduationCap, HandCoins, HeartPulse, House, Landmark,
  Laptop, Music, Palette, PiggyBank, Pill, Plane, Receipt, Repeat, Shirt, ShoppingBag, ShoppingCart, Smartphone,
  Sparkles, Ticket, TrendingUp, Tv, Users, Utensils, Wallet, Wifi, Wrench, Zap, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Jeu d'icônes curé : on stocke une clé courte (persistée), jamais le composant.
 * Importer tout lucide-react ferait exploser le bundle.
 */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  home: House, "shopping-cart": ShoppingCart, coffee: Coffee, utensils: Utensils, car: Car, bus: Bus, fuel: Fuel,
  plane: Plane, "heart-pulse": HeartPulse, pill: Pill, repeat: Repeat, wifi: Wifi, smartphone: Smartphone, tv: Tv,
  "shopping-bag": ShoppingBag, shirt: Shirt, gift: Gift, gamepad: Gamepad2, film: Film, music: Music, ticket: Ticket,
  dumbbell: Dumbbell, users: Users, baby: Baby, dog: Dog, "graduation-cap": GraduationCap, book: Book, zap: Zap,
  droplets: Droplets, wrench: Wrench, receipt: Receipt, palette: Palette, sparkles: Sparkles, ellipsis: Ellipsis,
  candlestick: ChartCandlestick, "chart-pie": ChartPie, "piggy-bank": PiggyBank, bitcoin: Bitcoin, landmark: Landmark,
  "trending-up": TrendingUp, building: Building2, "hand-coins": HandCoins, briefcase: Briefcase, laptop: Laptop,
  banknote: Banknote, wallet: Wallet, dollar: CircleDollarSign,
};

export const ICON_KEYS = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ icon, className }: { icon: string; className?: string }) {
  const Icon = CATEGORY_ICONS[icon] ?? Ellipsis;
  return <Icon className={cn("size-4", className)} aria-hidden="true" />;
}

/** Pastille ronde colorée avec l'icône de la catégorie. */
export function CategoryBadge({ icon, color, className }: { icon: string; color: string; className?: string }) {
  return (
    <span
      className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-md", className)}
      style={{ backgroundColor: `color-mix(in oklab, ${color} 16%, transparent)`, color }}
    >
      <CategoryIcon icon={icon} className="size-3.5" />
    </span>
  );
}
