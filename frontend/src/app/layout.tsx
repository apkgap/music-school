import type { Metadata } from "next";
import "@fontsource/kanit/300.css";
import "@fontsource/kanit/400.css";
import "remixicon/fonts/remixicon.css";
import AppShell from "@/components/AppShell";
import ConfirmProvider from "@/components/ui/ConfirmDialog";
import "./globals.css";

export const metadata: Metadata = {
  title: "Music School Management System",
  description: "ระบบบริหารจัดการโรงเรียนสอนดนตรี",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("music-school:theme");var r=document.documentElement;if(t==="light"||t==="dark"){r.classList.remove("dark","light");r.classList.add(t);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      id="music-school-html"
      lang="th"
      className="music-school-html dark"
      suppressHydrationWarning
    >
      <head id="music-school-html-head" className="music-school-html__head">
        <script id="music-school-html-script" className="music-school-html__script" dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        id="music-school-body"
        className="music-school-body min-h-screen bg-[#0d0e12] text-xs font-light text-[#f5f5f5] antialiased lg:text-sm"
      >
        <ConfirmProvider>
          <AppShell>{children}</AppShell>
        </ConfirmProvider>
      </body>
    </html>
  );
}
