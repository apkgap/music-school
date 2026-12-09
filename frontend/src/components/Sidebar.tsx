"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { NAV_GROUPS } from "@/lib/navigation";
import type { User } from "@/types/models";
import StatusBadge from "./StatusBadge";

interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
  currentUser: User;
  onLogout: () => void;
  loggingOut: boolean;
}

const toNavSlug = (href: string) =>
  href.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "home";

export default function Sidebar({ mobileOpen = false, onClose, currentUser, onLogout, loggingOut }: SidebarProps) {
  const pathname = usePathname();
  const [submenuPreferences, setSubmenuPreferences] = useState<
    Record<string, { pathname: string; open: boolean }>
  >({});
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    DASHBOARD: true,
    MANAGEMENT: true,
    SCHOOL_INFO: true,
    OPERATIONS: true,
    FINANCE: true,
    DEV: true,
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <>
      {mobileOpen && (
        <div
          id="music-school-sidebar-backdrop"
          className="music-school-sidebar__backdrop fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        id="music-school-sidebar"
        className={`music-school-sidebar ${mobileOpen
            ? "music-school-sidebar--open translate-x-0"
            : "music-school-sidebar--closed -translate-x-full"
          } fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-[#1e2028] bg-[#0d0e12] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0`}
      >
        {/* Brand Header */}
        <div
          id="music-school-sidebar-brand"
          className="music-school-sidebar__brand flex h-14 shrink-0 items-center justify-between border-b border-[#1e2028] px-5"
        >
          <Link
            id="music-school-sidebar-brand-link"
            href="/"
            onClick={onClose}
            className="music-school-sidebar__brand-link flex items-center gap-2.5"
          >
            <div
              id="music-school-sidebar-brand-icon"
              className="music-school-sidebar__brand-icon flex h-8 w-8 items-center justify-center rounded-lg bg-[#1b84ff]/10 text-[#1b84ff]"
            >
              <i id="music-school-sidebar-brand-icon-glyph" className="music-school-sidebar__brand-icon-glyph ri-music-2-line text-lg" />
            </div>
            <div
              id="music-school-sidebar-brand-text"
              className="music-school-sidebar__brand-text"
            >
              <p
                id="music-school-sidebar-brand-title"
                className="music-school-sidebar__brand-title text-xs lg:text-sm font-normal tracking-tight text-[#f5f5f5]"
              >
                MusicSchool
              </p>
              <p
                id="music-school-sidebar-brand-subtitle"
                className="music-school-sidebar__brand-subtitle text-xs lg:text-sm font-normal text-[#6b6e7f]"
              >
                Metronic Admin
              </p>
            </div>
          </Link>

          <button
            id="music-school-sidebar-close-btn"
            type="button"
            onClick={onClose}
            className="music-school-sidebar__close-btn flex h-8 w-8 items-center justify-center rounded-lg text-[#9a9cae] hover:bg-[#1b1d26] hover:text-[#f5f5f5] lg:hidden"
            aria-label="ปิดเมนู"
          >
            <i id="music-school-sidebar-close-icon" className="music-school-sidebar__close-icon ri-close-line text-lg" />
          </button>
        </div>

        {/* Navigation Groups */}
        <div
          id="music-school-sidebar-nav-container"
          className="music-school-sidebar__nav-container flex-1 overflow-y-auto px-3 py-4"
        >
          <nav
            id="music-school-sidebar-nav"
            className="music-school-sidebar__nav space-y-4"
            aria-label="Sidebar navigation"
          >
            {NAV_GROUPS.map((group, _idx) => {
              const isOpen = openGroups[group.id] ?? true;
              const groupSlug = group.id.toLowerCase();
              const visibleItems = group.items.filter(
                (navItem) =>
                  !navItem.roles || navItem.roles.includes(currentUser.role)
              );
              if (visibleItems.length === 0) return null;

              return (
                <div
                  key={group.id}
                  id={`music-school-sidebar-group-${groupSlug}`}
                  className="music-school-sidebar__group"
                >
                  <button
                    id={`music-school-sidebar-group-toggle-${groupSlug}`}
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className="music-school-sidebar__group-toggle mb-1.5 flex w-full items-center justify-between px-2.5 py-1 text-xs lg:text-sm font-normal uppercase tracking-wider text-[#6b6e7f] transition-colors hover:text-[#9a9cae]"
                  >
                    <span id={`music-school-sidebar-group-title-${_idx}`} className="music-school-sidebar__group-title">
                      {group.title}
                    </span>
                    <i
                      id={`music-school-sidebar-group-chevron-${_idx}`} className={`music-school-sidebar__group-chevron ri-arrow-down-s-line text-xs lg:text-sm transition-transform ${isOpen ? "rotate-0" : "-rotate-90"
                        }`}
                    />
                  </button>

                  {isOpen && (
                    <div
                      id={`music-school-sidebar-group-items-${groupSlug}`}
                      className="music-school-sidebar__items space-y-0.5"
                    >
                      {visibleItems.map((item, _idx1) => {
                        const visibleChildren = (item.children ?? []).filter(
                          (child) =>
                            !child.roles ||
                            child.roles.includes(currentUser.role)
                        );
                        const hasChildren = visibleChildren.length > 0;
                        const isChildActive =
                          hasChildren &&
                          visibleChildren.some((ch) =>
                            pathname.startsWith(ch.href)
                          );
                        const isActive =
                          item.href === "/"
                            ? pathname === "/"
                            : hasChildren
                              ? pathname.startsWith(item.href) && !isChildActive
                              : pathname.startsWith(item.href);
                        const itemSlug = toNavSlug(item.href);
                        const preference = submenuPreferences[item.href];
                        const subOpen =
                          hasChildren &&
                          (preference?.pathname === pathname
                            ? preference.open
                            : pathname === item.href || pathname.startsWith(`${item.href}/`));

                        return (
                          <div key={item.href} id={`music-school-sidebar-box-${_idx}-${_idx1}`} className="music-school-sidebar__box space-y-0.5">
                            <div id={`music-school-sidebar-box-2-${_idx}-${_idx1}`} className="music-school-sidebar__box-2 flex items-center gap-1">
                              <Link
                                id={`music-school-sidebar-item-${itemSlug}`}
                                href={item.href}
                                onClick={onClose}
                                className={`music-school-sidebar__item flex flex-1 items-center justify-between rounded-lg px-2.5 py-2 text-[13px] font-normal transition-colors ${isActive
                                    ? "music-school-sidebar__item--active bg-[#1b1d26] text-white"
                                    : "text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
                                  }`}
                              >
                                <span id={`music-school-sidebar-item-content-${_idx}-${_idx1}`} className="music-school-sidebar__item-content flex items-center gap-2.5">
                                  <i
                                    id={`music-school-sidebar-item-icon-${_idx}-${_idx1}`} className={`music-school-sidebar__item-icon ${item.icon} text-base ${isActive ? "text-[#1b84ff]" : "text-[#6b6e7f]"
                                      }`}
                                  />
                                  <span id={`music-school-sidebar-item-label-${_idx}-${_idx1}`} className="music-school-sidebar__item-label lg:text-sm text-xs">
                                    {item.label}
                                  </span>
                                </span>
                                {item.badge && (
                                  <span
                                    id={`music-school-sidebar-item-badge-${itemSlug}`}
                                    className="music-school-sidebar__item-badge rounded bg-[#1b84ff]/10 px-1.5 py-0.5 text-xs lg:text-sm font-normal text-[#1b84ff]"
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </Link>
                              {hasChildren && (
                                <button
                                  id={`music-school-sidebar-item-toggle-${itemSlug}`}
                                  type="button"
                                  aria-expanded={subOpen}
                                  aria-label={`เปิด/ปิดเมนูย่อย ${item.label}`}
                                  onClick={() =>
                                    setSubmenuPreferences((prev) => ({
                                      ...prev,
                                      [item.href]: { pathname, open: !subOpen },
                                    }))
                                  }
                                  className="music-school-sidebar__btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6b6e7f] transition-colors hover:bg-[#16181f] hover:text-[#f5f5f5]"
                                >
                                  <i
                                    id={`music-school-sidebar-icon-${_idx}-${_idx1}`} className={`music-school-sidebar__icon ri-arrow-down-s-line text-base transition-transform ${subOpen ? "rotate-0" : "-rotate-90"
                                      }`}
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>

                            {hasChildren && subOpen && (
                              <div
                                id={`music-school-sidebar-subitems-${itemSlug}`}
                                className="music-school-sidebar__box-3 ml-4 space-y-0.5 border-l border-[#1e2028] pl-2.5"
                              >
                                {visibleChildren.map((child, _idx2) => {
                                  const childActive = pathname.startsWith(
                                    child.href
                                  );
                                  const childSlug = toNavSlug(child.href);
                                  return (
                                    <Link
                                      key={child.href}
                                      id={`music-school-sidebar-item-${childSlug}`}
                                      href={child.href}
                                      onClick={onClose}
                                      className={`music-school-sidebar__item flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs lg:text-sm font-normal transition-colors ${childActive
                                          ? "music-school-sidebar__item--active bg-[#1b1d26] text-white"
                                          : "text-[#9a9cae] hover:bg-[#16181f] hover:text-[#f5f5f5]"
                                        }`}
                                    >
                                      <i
                                        id={`music-school-sidebar-item-icon-2-${_idx}-${_idx1}-${_idx2}`} className={`music-school-sidebar__item-icon ${child.icon} text-xs lg:text-sm ${childActive
                                            ? "text-[#1b84ff]"
                                            : "text-[#6b6e7f]"
                                          }`}
                                        aria-hidden="true"
                                      />
                                      <span id={`music-school-sidebar-text-${_idx}-${_idx1}-${_idx2}`} className="music-school-sidebar__text">{child.label}</span>
                                    </Link>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Footer Auth & Env Status */}
        <div
          id="music-school-sidebar-footer"
          className="music-school-sidebar__footer shrink-0 space-y-2.5 border-t border-[#1e2028] p-3"
        >
          <div
            id="music-school-sidebar-user-card"
            className="music-school-sidebar__user-card rounded-xl bg-[#16181f] p-3 text-xs lg:text-sm"
          >
            <div
              id="music-school-sidebar-user-header"
              className="music-school-sidebar__user-header flex items-center justify-between gap-2"
            >
              <span
                id="music-school-sidebar-user-name"
                className="music-school-sidebar__user-name truncate font-normal text-[#f5f5f5]"
              >
                {currentUser.full_name}
              </span>
              <StatusBadge
                id="music-school-sidebar-user-role"
                value={currentUser.role}
              />
            </div>
            <button
              id="music-school-sidebar-logout-btn"
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="music-school-sidebar__logout-btn mt-2.5 inline-flex items-center gap-1.5 text-xs lg:text-sm font-normal text-[#f8285a] hover:underline"
            >
              <i id="music-school-sidebar-logout-icon" className="music-school-sidebar__logout-icon ri-logout-box-r-line" />
              {loggingOut ? "กำลังออกจากระบบ…" : "ออกจากระบบ"}
            </button>
          </div>

          <div
            id="music-school-sidebar-env-card"
            className="music-school-sidebar__env-card rounded-lg bg-[#16181f] p-2.5 text-xs lg:text-sm text-[#6b6e7f]"
          >
            <p
              id="music-school-sidebar-env-title"
              className="music-school-sidebar__env-title flex items-center gap-1.5 font-normal text-[#9a9cae]"
            >
              <i id="music-school-sidebar-env-icon" className="music-school-sidebar__env-icon ri-server-line text-[#1b84ff]" />
              Local Dev Mode
            </p>
            <p
              id="music-school-sidebar-env-url"
              className="music-school-sidebar__env-url mt-0.5 truncate font-mono text-xs lg:text-sm"
            >
              {process.env.NEXT_PUBLIC_API_URL?.trim() ? process.env.NEXT_PUBLIC_API_URL : "same-origin (/api, /uploads)"}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
