import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { Nav } from "@/components/nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI T-Shirt Asset Generator",
  description: "Generate mockups, model photos, and videos for gothic t-shirt designs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-muted/30 text-foreground">
        <div className="min-h-screen lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
          <Nav />
          <main className="min-w-0 px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
        <Toaster />
      </body>
    </html>
  );
}
