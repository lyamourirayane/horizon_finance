import type { Metadata, Viewport } from "next";
import { Fragment_Mono, Inter } from "next/font/google";
import { BottomNav } from "@/components/layout/bottom-nav";
import { AuthBootstrap } from "@/components/auth/auth-bootstrap";
import { SiteHeader } from "@/components/layout/site-header";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { SkipLink } from "@/components/layout/skip-link";
import { TooltipProvider } from "@/components/ui/tooltip";
import { localeInitScript } from "@/lib/i18n/locale-store";
import { themeInitScript } from "@/lib/stores/theme-store";
import "./globals.css";

/** Une seule famille pour le texte et les titres : Inter variable (axe opsz → coupe Display automatique en grand). */
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], axes: ["opsz"], display: "swap" });
/** Police « machine à écrire » (libellés techniques, effet de frappe). */
const fragmentMono = Fragment_Mono({ variable: "--font-fragment-mono", subsets: ["latin", "latin-ext"], weight: "400", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Horizon", template: "%s · Horizon" },
  description: "Track your spending. Project your wealth. Budget, savings and loan simulators in Moroccan dirhams.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${fragmentMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: localeInitScript }} />
      </head>
      <body className="min-h-dvh">
        <LocaleProvider>
          <SkipLink />
          <TooltipProvider>
            <AuthBootstrap />
            <SiteHeader />
            <main id="contenu" className="mx-auto w-full max-w-6xl px-4 pb-24 pt-24 sm:px-6 md:px-8 md:pb-16 md:pt-32">
              {children}
            </main>
            <BottomNav />
          </TooltipProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
