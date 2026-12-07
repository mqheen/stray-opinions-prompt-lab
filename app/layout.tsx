import type { Metadata } from "next";
import { Bricolage_Grotesque, JetBrains_Mono, Nunito_Sans } from "next/font/google";
import "./globals.css";

// Same families and weights as stray-opinions; the mono face is only for prompts and slugs.
const display = Bricolage_Grotesque({ subsets: ["latin"], weight: "800", variable: "--font-display" });
const body = Nunito_Sans({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Stray Opinions Prompt Lab",
  description: "Build, reorder and run prompt chains for the Stray Opinions app",
};

// Runs before first paint so the saved theme is applied with no flash.
// "system" (or nothing saved) follows prefers-color-scheme.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'&&t!=='system')t='system';var d=t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;document.documentElement.dataset.theme=d;document.documentElement.dataset.themePref=t;}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
