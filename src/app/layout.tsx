import type { Metadata } from "next";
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
  title: "ControleClínico",
  description: "Gestão de clínicas: agenda, fluxo, pacientes, orçamentos e retornos.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased`} suppressHydrationWarning>{children}</body>
    </html>
  );
}
