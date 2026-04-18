import type { Metadata } from "next";
import { Lora, Work_Sans } from "next/font/google";
import { AuthProvider } from "@/features/auth/AuthProvider";
import "./globals.css";

const heading = Lora({
  subsets: ["latin"],
  variable: "--font-heading",
});

const body = Work_Sans({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "Smart Voting System",
  description: "Secure digital voting with role-separated operator and voter portals.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${heading.variable} ${body.variable}`}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
