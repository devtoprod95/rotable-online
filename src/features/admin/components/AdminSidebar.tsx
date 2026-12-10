"use client";

import Link from "next/link";
import { adminFetch } from "@/features/admin/lib/admin-fetch";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AdminBrand } from "@/features/admin/components/AdminBrand";
import { AdminPushToggle } from "@/features/push/components/AdminPushToggle";
import { AdminConfirm } from "@/shared/components/admin/AdminModal";
import type { AdminMenuItem } from "@/features/admin/domain/admin-pages";


/** 접은 상태를 브라우저에 저장하는 키. 루트 레이아웃(app/admin/layout.tsx)의 초기 스크립트도 같은 키를 읽는다. */
const FOLD_KEY = "admin.sidebar";

/** 왼쪽 세로 메뉴(Tabler navbar-vertical). 데스크톱은 접을 수 있고, 작은 화면에서는 위쪽 버튼으로 펼친다. */
export function AdminSidebar({ menus, name, username, unread }: { menus: AdminMenuItem[]; name: string; username: string; unread: number }) {
  const pathname              = usePathname();
  const [open, setOpen]       = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [opened, setOpened]   = useState<Record<string, boolean>>({}); // 묶음 메뉴·구분 제목을 직접 열고 닫은 기록. 없으면 현재 페이지가 안에 있을 때만 열린다(기본은 접힘).

  const home: AdminMenuItem  = { label: "대시보드", icon: "dashboard", href: "/admin" };
  // 구분 제목(section)이 같은 항목끼리 한 묶음으로 보여 준다. 대시보드는 제목 없이 맨 위.
  const sections             = menus.reduce<{ title: string; items: AdminMenuItem[] }[]>((acc, item) => {
    const title = item.section ?? "";
    const last  = acc[acc.length - 1];

    if (last !== undefined && last.title === title) {
      last.items.push(item);
    } else {
      acc.push({ title, items: [item] });
    }

    return acc;
  }, []);
  const active               = (href: string | undefined): boolean => href !== undefined && (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  /** html 의 data-bs-sidebar 를 바꾸면 Tabler CSS 가 폭과 글씨 숨김을 처리한다. */
  function toggleFold() {
    const html   = document.documentElement;
    const folded = html.getAttribute("data-bs-sidebar") === "folded";

    if (folded) {
      html.removeAttribute("data-bs-sidebar");
      localStorage.removeItem(FOLD_KEY);
    } else {
      html.setAttribute("data-bs-sidebar", "folded");
      localStorage.setItem(FOLD_KEY, "folded");
    }
  }

  async function logout() {
    setBusy(true);

    try {
      await adminFetch("/api/admin/logout", { method: "POST" });
    } finally {
      // 화면을 통째로 넘겨 확인 창이 "로그아웃 중…"으로 남지 않게 한다. 요청이 실패해도 로그인 화면으로 보낸다.
      window.location.replace("/admin/login");
    }
  }

  function renderItem(item: AdminMenuItem) {
    if (item.children === undefined) {
      return (
        <li key={item.href} className={"nav-item" + (active(item.href) ? " active" : "")}>
          <Link href={item.href ?? "/admin"} className="nav-link" title={item.label} onClick={() => setOpen(false)}>
            <span className="nav-link-icon d-md-none d-lg-inline-block">
              <i className={`ti ti-${item.icon} fs-2`} />
            </span>
            <span className="nav-link-title">{item.label}</span>
          </Link>
        </li>
      );
    }

    const inside = item.children.some((c) => active(c.href));
    const isOpen = opened[item.label] ?? inside;

    return (
      <li key={item.label} className={"nav-item adm-group" + (inside ? " active" : "")}>
        <button
          type="button"
          className="nav-link adm-group-toggle"
          aria-expanded={isOpen}
          title={item.label}
          onClick={() => setOpened({ ...opened, [item.label]: !isOpen })}
        >
          <span className="nav-link-icon d-md-none d-lg-inline-block">
            <i className={`ti ti-${item.icon} fs-2`} />
          </span>
          <span className="nav-link-title">{item.label}</span>
          <i className={"ti ti-chevron-down adm-chevron" + (isOpen ? " open" : "")} />
        </button>
        <ul className={"adm-subnav" + (isOpen ? " show" : "")}>{item.children.map(renderItem)}</ul>
      </li>
    );
  }

  return (
    <aside className="navbar navbar-vertical navbar-expand-lg">
      <div className="container-fluid">
        <button type="button" className="navbar-toggler" aria-label="메뉴 열기" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="navbar-toggler-icon" />
        </button>
        {/* 로고 오른쪽(접으면 로고 아래)에 메뉴 접기 버튼. 넓은 화면에서만 보인다 */}
        <div className="navbar-brand navbar-brand-autodark adm-brand-row">
          <AdminBrand />
          <button type="button" className="btn btn-icon btn-sm btn-ghost-secondary adm-fold-btn" title="메뉴 접기·펼치기" aria-label="메뉴 접기·펼치기" onClick={toggleFold}>
            <i className="ti ti-layout-sidebar-left-collapse fs-2 adm-fold-icon-collapse" />
            <i className="ti ti-layout-sidebar-left-expand fs-2 adm-fold-icon-expand" />
          </button>
        </div>

        <div className={"collapse navbar-collapse" + (open ? " show" : "")}>
          <div className="adm-nav-body">
            <ul className="navbar-nav">{renderItem(home)}</ul>
            {sections.map((s) => {
              // 제목이 있는 묶음(회원 · 소개, 결제, 시스템, 기타)은 기본으로 접어 두고, 지금 페이지가 안에 있으면 연다. 직접 열고 닫으면 opened 가 우선한다.
              const key    = `section:${s.title}`;
              const inside = s.items.some((item) => active(item.href) || (item.children ?? []).some((c) => active(c.href)));
              const isOpen = s.title === "" || (opened[key] ?? inside);

              return (
                <div key={s.title}>
                  {s.title !== "" ? (
                    <button type="button" className="adm-nav-label adm-section-toggle" aria-expanded={isOpen} onClick={() => setOpened({ ...opened, [key]: !isOpen })}>
                      {s.title}
                      <i className={"ti ti-chevron-down adm-chevron" + (isOpen ? " open" : "")} />
                    </button>
                  ) : null}
                  <ul className={"navbar-nav adm-section-items" + (isOpen ? " show" : "")}>{s.items.map(renderItem)}</ul>
                </div>
              );
            })}
          </div>

          <div className="adm-sidebar-footer">
            <div className="adm-me">
              <span className="adm-me-avatar" aria-hidden="true">
                {name.slice(0, 1)}
              </span>
              <span className="adm-me-text" style={{ minWidth: 0 }}>
                <div className="adm-me-name">{name}</div>
                <div className="adm-me-sub">{username}</div>
              </span>
              <Link href="/admin/notifications" className="btn btn-icon btn-ghost-secondary adm-me-bell" title={unread > 0 ? `알림 목록 (안 읽은 알림 ${unread}개)` : "알림 목록"} aria-label={unread > 0 ? `알림 목록 (안 읽은 알림 ${unread}개)` : "알림 목록"} onClick={() => setOpen(false)}>
                <i className="ti ti-bell fs-2" />
                {unread > 0 ? <span className="adm-me-bell-dot" aria-hidden="true" /> : null}
              </Link>
            </div>
            <div className="adm-sidebar-actions">
              <AdminPushToggle />
              <a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-sm adm-open-user" title="사용자 페이지 (새 창)">
                <i className="ti ti-external-link" />
                <span className="adm-btn-label ms-1">사용자 페이지</span>
              </a>
              <button type="button" className="btn btn-sm" title="로그아웃" onClick={() => setConfirm(true)}>
                <i className="ti ti-logout" />
                <span className="adm-btn-label ms-1">로그아웃</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <AdminConfirm
        open={confirm}
        title="로그아웃 할까요?"
        confirmText={busy ? "로그아웃 중…" : "로그아웃"}
        busy={busy}
        onConfirm={logout}
        onClose={() => setConfirm(false)}
      />
    </aside>
  );
}
