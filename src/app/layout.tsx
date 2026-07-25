import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "mdstudio — Markdown into documents worth printing",
  description:
    "A free, fast, local-first editor that turns Markdown into typeset, print-ready PDFs. Charts, themes, headers and footers. No account, no watermark.",
};

/**
 * Applied before first paint so a dark-mode reload never flashes light.
 */
const THEME_SCRIPT = `(function(){try{
var stored=localStorage.getItem("mds-theme");
var dark=stored?stored==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
document.documentElement.dataset.theme=dark?"dark":"light";
document.documentElement.style.colorScheme=dark?"dark":"light";
}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
