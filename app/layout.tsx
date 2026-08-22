import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./catalog.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://festisland.com.br"),
  title: "Fest Island Fantasias | Catálogo 2026",
  description: "Catálogo de fantasias Fest Island para lojistas e representantes.",
  icons: { icon: "/logo-festisland.png", shortcut: "/logo-festisland.png" },
  openGraph: {
    title: "Fest Island Fantasias | Catálogo 2026",
    description: "Conheça as coleções e monte seu pedido direto para a fábrica.",
    images: [{ url: "/og-vibrante.webp", width: 1200, height: 630, alt: "Fest Island Fantasias - Catálogo 2026" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Fest Island Fantasias | Catálogo 2026",
    description: "Conheça as coleções e monte seu pedido direto para a fábrica.",
    images: ["/og-vibrante.webp"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body></html>;
}

