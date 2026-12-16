import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Мои карточки",
  description: "Карточки с drag-and-drop, редактированием и JSON",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
