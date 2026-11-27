import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Providers from "@/components/Providers";
import { BOARD_ART } from "@/lib/assets";
import "./globals.css";

export const metadata: Metadata = {
  title: "Two Towers",
  description: "Board strategy prototype: Human vs Bot",
};

const themeInit = `try{var t=localStorage.getItem('two-towers.theme');document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark')}catch(e){}`;
const boardArt = {
  "--board-2d": `url("${BOARD_ART["2d"]}")`,
  "--board-3d": `url("${BOARD_ART["3d"]}")`,
} as CSSProperties;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning className="m-0 min-h-full antialiased" style={boardArt}>
      <body className="m-0 flex min-h-full justify-center bg-[image:var(--bg-gradient)] text-fg">
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
