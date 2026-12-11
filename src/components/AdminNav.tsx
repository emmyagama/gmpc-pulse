"use client";

import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Analytics" },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/bank", label: "Question bank" },
  { href: "/admin/team", label: "Team" },
  { href: "/admin/audit", label: "Audit log" },
];

export default function AdminNav() {
  const path = usePathname();
  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  };
  return (
    <div className="tab-row" style={{ marginTop: 14 }}>
      {LINKS.map((l) => (
        <a key={l.href} href={l.href} className={`tab ${path === l.href ? "active" : ""}`} style={{ textDecoration: "none" }}>
          {l.label}
        </a>
      ))}
      <span style={{ flex: 1 }} />
      <button className="tab" onClick={logout} style={{ color: "var(--red)" }}>Sign out</button>
    </div>
  );
}
