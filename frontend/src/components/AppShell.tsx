"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import PageSkeleton from "@/components/PageSkeleton";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { ApiRequestError, fetchAuthUser, logoutSession } from "@/lib/api";
import { clearLegacyAuth, getLoginDestination } from "@/lib/auth";
import type { User } from "@/types/models";

type SkeletonVariant = "cards" | "calendar" | "dashboard" | "detail";

function getVariantForPath(targetPath: string): SkeletonVariant {
  if (targetPath === "/") return "dashboard";
  if (targetPath === "/schedules") return "calendar";
  if (targetPath.startsWith("/students/") && targetPath !== "/students/") {
    return "detail";
  }
  return "cards";
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navigatingVariant, setNavigatingVariant] =
    useState<SkeletonVariant | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [sessionError, setSessionError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const isLogin = pathname === "/login";

  useEffect(() => {
    let active = true;
    let leaving = false;
    let requestNumber = 0;

    const expireSession = () => {
      if (leaving) return;
      leaving = true;
      setUser(null);
      if (!isLogin) {
        const next = window.location.pathname + window.location.search;
        window.location.replace("/login?next=" + encodeURIComponent(next));
      }
    };

    const validateSession = () => {
      const request = ++requestNumber;
      fetchAuthUser().then((current) => {
        if (!active || leaving || request !== requestNumber) return;
        setSessionError(false);
        if (isLogin) {
          leaving = true;
          window.location.replace(getLoginDestination());
        } else {
          setUser(current);
        }
      }).catch((error: unknown) => {
        if (!active || leaving || request !== requestNumber) return;
        if (error instanceof ApiRequestError && error.status === 401) {
          expireSession();
        } else {
          setSessionError(true);
        }
      });
    };

    clearLegacyAuth();
    validateSession();
    window.addEventListener("focus", validateSession);
    window.addEventListener("music-school:session-expired", expireSession);
    return () => {
      active = false;
      window.removeEventListener("focus", validateSession);
      window.removeEventListener("music-school:session-expired", expireSession);
    };
  }, [pathname, isLogin]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await logoutSession();
      setUser(null);
      window.location.replace("/login");
    } catch {
      setLogoutError(true);
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    setNavigatingVariant(null);
  }, [pathname]);

  useEffect(() => {
    if (!navigatingVariant) return;
    const timer = window.setTimeout(() => setNavigatingVariant(null), 8000);
    return () => window.clearTimeout(timer);
  }, [navigatingVariant]);

  const handleLinkCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    const anchor = (e.target as HTMLElement | null)?.closest("a[href]");
    if (!anchor) return;
    const hrefAttr = anchor.getAttribute("href");
    if (
      !hrefAttr ||
      hrefAttr.startsWith("#") ||
      anchor.getAttribute("target") === "_blank" ||
      anchor.hasAttribute("download")
    ) {
      return;
    }
    try {
      const url = new URL(hrefAttr, window.location.origin);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === pathname) return;
      setNavigatingVariant(getVariantForPath(url.pathname));
    } catch {
      // Ignore malformed href
    }
  };

  if (isLogin) return <main id="music-school-shell" className="music-school-shell min-h-screen px-4 pb-8">{children}</main>;
  if (sessionError) {
    return (
      <main id="music-school-shell-main" className="music-school-shell__main mx-auto max-w-md space-y-4 px-4 pt-10">
        <p role="alert" id="music-school-shell-desc" className="music-school-shell__desc text-xs lg:text-sm text-[#f5f5f5]">เชื่อมต่อระบบเพื่อตรวจสอบการเข้าสู่ระบบไม่สำเร็จ</p>
        <button type="button" onClick={() => window.location.reload()} id="music-school-shell-btn" className="music-school-shell__btn rounded-lg bg-[#1b84ff] px-4 py-2 text-xs lg:text-sm text-white">ลองอีกครั้ง</button>
      </main>
    );
  }
  if (!user) return <main id="music-school-shell-main-2" className="music-school-shell__main-2 p-4 sm:p-6"><PageSkeleton variant={getVariantForPath(pathname)} /></main>;

  return (
    <div
      id="music-school-app-shell"
      onClickCapture={handleLinkCapture}
      className="music-school-shell flex min-h-screen bg-[#0d0e12] text-[#f5f5f5]"
    >
      <Sidebar
        currentUser={user}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
      <div
        id="music-school-main-wrapper"
        className="music-school-shell__content flex min-w-0 flex-1 flex-col"
      >
        <TopBar currentUser={user} onOpenSidebar={() => setMobileOpen(true)} />
        <main
          id="music-school-main-content"
          className="music-school-shell__main flex-1 p-4 sm:p-6 lg:p-8"
        >
          {logoutError && <p role="alert" id="music-school-shell-desc-2" className="music-school-shell__desc-2 mb-4 text-xs lg:text-sm text-[#f8285a]">ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง</p>}
          {navigatingVariant ? (
            <PageSkeleton variant={navigatingVariant} />
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
