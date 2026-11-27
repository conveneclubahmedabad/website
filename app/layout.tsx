import type { Metadata } from "next";
import "./globals.css";
import "./club.css";

export const metadata: Metadata = {
  title: "Convene Club — Where ideas meet",
  description: "A community for startup founders and students to share what they’re building, pitch ideas, and find mentorship.",
  icons: { icon: "/convene-logo.png" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
