"use client";

import Link from "next/link";
import { ArrowUpRight, Leaf, LogOut } from "lucide-react";
import type { AdminTab } from "../admin-data";
import OwnerRecoveryReview from "./OwnerRecoveryReview";
import SessionManager from "./SessionManager";
import { tabIcons } from "../admin-data";

interface AdminSidebarProps {
  tabs: AdminTab[];
  role: string;
  view: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  onLogout: () => void;
}

export default function AdminSidebar({
  tabs,
  role,
  view,
  onTabChange,
  onLogout,
}: AdminSidebarProps) {
  return (
    <aside className="admin-sidebar">
      <Link className="brand" href="/bn">
        <Leaf />
        <span>
          gram bazaar<small>BUSINESS WORKSPACE</small>
        </span>
      </Link>
      <p className="eyebrow">MANAGE YOUR BUSINESS</p>
      <nav aria-label="Business workspace">
        {tabs.map((name) => {
          const Icon = tabIcons[name];
          return (
            <button
              key={name}
              aria-current={view === name ? "page" : undefined}
              className={view === name ? "active" : ""}
              onClick={() => onTabChange(name)}
            >
              <Icon size={19} />
              {name}
            </button>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        <SessionManager onSignedOut={onLogout} />
        {role === "owner" && <OwnerRecoveryReview />}
        <span className="badge">Development edition</span>
        <p>Demo catalogue · real local records</p>
        <Link href="/en">
          Visit storefront <ArrowUpRight size={16} />
        </Link>
        <button onClick={onLogout}>
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </aside>
  );
}
