import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Toaster } from "sonner";
import { isStaticPreview } from "@/lib/preview";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "YourStory AI", template: "%s · YourStory AI" },
  description: "Turn your resume and GitHub work into a portfolio you control.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Render per request so the Content-Security-Policy nonce can be applied.
  // The static preview has no server, so it has no nonce either.
  if (!isStaticPreview) await connection();
  return (
    <html lang="en" className={fontVariables}>
      <body>
        {children}
        <Toaster position="bottom-center" toastOptions={{ style: { fontFamily: "var(--font-sans)" } }} />
      </body>
    </html>
  );
}
