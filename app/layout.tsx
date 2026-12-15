import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { BottomNav } from "@/components/layout/bottom-nav";
import { AuthBootstrap } from "@/components/auth/auth-bootstrap";
import { SiteHeader } from "@/components/layout/site-header";
import { TooltipProvider } from "@/components/ui/tooltip";
import { themeInitScript } from "@/lib/stores/theme-store";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Horizon", template: "%s · Horizon" },
  description: "Pilotez vos dépenses. Projetez votre patrimoine.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-dvh">
        <a
          href="#contenu"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm"
        >
          Aller au contenu
        </a>
        <TooltipProvider>
          <AuthBootstrap />
          <SiteHeader />
          <main id="contenu" className="mx-auto w-full max-w-6xl px-4 pb-24 pt-20 sm:px-6 md:pb-12 md:pt-24">
            {children}
          </main>
          <BottomNav />
        </TooltipProvider>
      </body>
    </html>
  );
}
