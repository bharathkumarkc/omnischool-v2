import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useLogout, useGetIdentity } from "@refinedev/core";
import {
  LayoutDashboard, Bus, GraduationCap, Inbox, Sparkles, Users,
  MessageCircle, Network, LogOut, MapPin,
} from "lucide-react";
import type { AuthProfile } from "../lib/api";
import { cn } from "./ui/primitives";

const NAV = [
  { to: "/dashboard",        label: "Dashboard",     icon: LayoutDashboard },
  { to: "/leads",            label: "Admissions",    icon: Inbox },
  { to: "/students",         label: "Students",      icon: Users },
  { to: "/gradebook",        label: "Gradebook",     icon: GraduationCap },
  { to: "/doubts",           label: "Doubts",        icon: MessageCircle },
  { to: "/lesson-plans",     label: "Lesson Plans",  icon: Sparkles },
  { to: "/course-graph",     label: "Course Graph",  icon: Network },
  { to: "/transport/vehicles", label: "Vehicles",    icon: Bus },
  { to: "/transport/live",     label: "Live Map",    icon: MapPin },
];

export function Layout() {
  const { mutate: logout } = useLogout();
  const { data: profile } = useGetIdentity<AuthProfile>();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-60 border-r bg-white px-3 py-4 flex flex-col">
        <div className="px-2 pb-6">
          <h1 className="text-lg font-semibold tracking-tight">OmniSchool</h1>
          <p className="text-xs text-slate-500">Admin · {profile?.schoolId?.slice(0, 8) ?? "—"}</p>
        </div>
        <nav className="flex-1 space-y-0.5">
          {NAV.map((n) => {
            const active = pathname === n.to || pathname.startsWith(n.to + "/");
            return (
              <Link
                key={n.to}
                to={n.to}
                className={cn(
                  "flex items-center gap-2 px-2 py-2 text-sm rounded-md transition",
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100",
                )}
              >
                <n.icon size={16}
                  className={active ? "text-white" : "text-slate-500"} />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <button
          onClick={() => logout(undefined, { onSuccess: () => navigate("/login") })}
          className="flex items-center gap-2 px-2 py-2 text-sm rounded-md hover:bg-slate-100 text-slate-600"
        >
          <LogOut size={16} /> Sign out
        </button>
      </aside>
      <main className="flex-1 overflow-y-auto bg-slate-50">
        <Outlet />
      </main>
    </div>
  );
}
