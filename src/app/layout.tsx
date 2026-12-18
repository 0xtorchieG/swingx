import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { CoralReef } from "@/components/atmosphere/CoralReef";
import { AppShell } from "@/components/shell/AppShell";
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
  title: "SwingX — When everything clicks.",
  description:
    "The collective intelligence platform. An organizational coordination interface for people, capabilities, and relationships.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <CoralReef />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
