import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { identity } from "@/data/contact";

import "./globals.css";

const themeInitScript = `(function(){try{var t=localStorage.getItem("hiram-theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t)}}catch(e){}})();`;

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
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
