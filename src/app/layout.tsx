import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RetornoBox",
  description: "Gestão de devoluções e retornos",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
