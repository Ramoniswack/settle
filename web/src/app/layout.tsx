import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "settle — split bills with friends, settle up in fewer payments",
    template: "%s · settle",
  },
  description:
    "Free bill splitter for trips, flatmates and dinners. Split equally, by shares or exact amounts, see who owes whom, and settle up in the fewest payments. No sign-up; your data stays on your phone.",
  applicationName: "settle",
  keywords: ["split bills", "bill splitter", "splitwise alternative", "expense splitter", "trip expenses", "flatmates", "Nepal"],
  openGraph: {
    title: "settle — split bills with friends",
    description: "Add who paid what, get the fewest payments to settle up. No sign-up.",
    type: "website",
  },
  appleWebApp: { capable: true, title: "settle", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7faf9" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1715" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors closeButton />
        <ServiceWorker />
      </body>
    </html>
  );
}
