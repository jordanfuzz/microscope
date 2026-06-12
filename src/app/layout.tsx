import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Microscope",
  description: "Author a Microscope-style history.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main className="page">{children}</main>
      </body>
    </html>
  );
}
