import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LocaleProvider } from "@/i18n/locale-context";
import enMessages from "@/../messages/en.json";
import arMessages from "@/../messages/ar.json";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Event Organizer — Doctor Scheduler",
  description:
    "Admin dashboard for managing doctor events, scheduling, QR dispatch, and WhatsApp notifications.",
  manifest: "/manifest.json",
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
      <body className="min-h-full flex flex-col font-sans">
        <LocaleProvider messages={{ en: enMessages, ar: arMessages }}>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
