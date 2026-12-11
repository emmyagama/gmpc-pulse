import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AdminNav from "@/components/AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return (
    <div className="wrap wide" style={{ paddingTop: 26 }}>
      <div className="row between" style={{ marginBottom: 6 }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>GMPC PULSE · Team desk</p>
          <h2 style={{ margin: 0 }}>Consultant dashboard</h2>
        </div>
        <div className="row">
          <span className="tag">{session.role}</span>
          <span className="tiny">{session.name || session.email}</span>
        </div>
      </div>
      <AdminNav />
      {children}
    </div>
  );
}
