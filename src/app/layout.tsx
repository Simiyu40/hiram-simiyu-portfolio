import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { identity } from "@/data/contact";

import "./globals.css";

const instrumentSerif = localFont({
  src: "./fonts/InstrumentSerif-Regular-latin.woff2",
  weight: "400",
  style: "normal",
  display: "swap",
  variable: "--font-instrument-serif",
  adjustFontFallback: "Times New Roman",
  preload: true,
});

const spaceGrotesk = localFont({
  src: "./fonts/SpaceGrotesk-Variable-latin.woff2",
  weight: "300 700",
  style: "normal",
  display: "swap",
  variable: "--font-space-grotesk",
  adjustFontFallback: "Arial",
  preload: false,
});

const themeInitScript = `(function(){try{var t=localStorage.getItem("hiram-theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t)}}catch(e){}})();`;

// First-visit welcome: only `/` redirects, once per session, pre-paint.
// No-JS clients never execute this; WelcomePortraitMount on `/welcome` marks
// the session (including client-side arrivals) so "Enter portfolio" and later
// home visits never bounce back.
const welcomeInitScript = `(function(){try{if(location.pathname==="/"&&!sessionStorage.getItem("hiram-atrium-seen")){sessionStorage.setItem("hiram-atrium-seen","1");location.replace("/welcome")}}catch(e){}})();`;

export const metadata: Metadata = {
  title: {
    default: `${identity.name} — ${identity.roles[0]}`,
    template: `%s — ${identity.name}`,
  },
  description: `${identity.name} is a ${identity.roles.join(", ")} based in ${identity.location.display}. Verified case studies and public GitHub repository records.`,
  authors: [{ name: identity.name }],
  applicationName: `${identity.name} Portfolio`,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#07090D" },
    { media: "(prefers-color-scheme: light)", color: "#F4EEE2" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      className={`${instrumentSerif.variable} ${spaceGrotesk.variable}`}
      lang="en"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: welcomeInitScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
