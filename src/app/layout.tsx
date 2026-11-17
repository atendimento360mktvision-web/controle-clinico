import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./co.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "ControleClínico",
  description: "Gestão de clínicas: agenda, fluxo, pacientes, orçamentos e retornos.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.variable} antialiased`}>{children}</body>
    </html>
  );
}
