import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./co.css";
import "./redesign.css";
import "./fixes.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: false,
  preload: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.BETTER_AUTH_URL || "https://controleclinico.com"),
  title: "ControleClínico",
  applicationName: "ControleClínico",
  description: "Gestão inteligente. Cuidado organizado. Agenda, fluxo, pacientes, cirurgias e financeiro da clínica.",
  appleWebApp: { title: "ControleClínico", capable: true, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0B2C4D" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased`} suppressHydrationWarning>{children}</body>
    </html>
  );
}
