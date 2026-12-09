import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Asisten Datasheet IoT",
  description: "Pemeriksa spesifikasi dan kompatibilitas komponen dari datasheet untuk perancangan sistem IoT",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
