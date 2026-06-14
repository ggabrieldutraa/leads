import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Kanban as KanbanIcon, Users, ListChecks, LogOut, Shield, User as UserIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const LOGO_GREEN = "https://customer-assets.emergentagent.com/job_lead-management-26/artifacts/w8nukfbk_Logo%20Completo%20Verde.png";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/kanban", label: "Funil", icon: KanbanIcon, testid: "nav-kanban" },
  { to: "/leads", label: "Leads", icon: Users, testid: "nav-leads" },
  { to: "/tarefas", label: "Tarefas", icon: ListChecks, testid: "nav-tasks" },
];

const ROLE_LABEL = { admin: "Admin", vendedor: "Vendedor", visualizador: "Visualizador" };

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === "admin";

  return (
    <div className="min-h-screen flex bg-[#f6f1f1]">
      <aside className="w-64 bg-[#00185a] text-white flex flex-col border-r-4 border-[#00185a] sticky top-0 h-screen">
        <div className="p-6 border-b-2 border-[#0f64f8]">
          <img src={LOGO_GREEN} alt="NINJA" className="h-16 mx-auto" data-testid="sidebar-logo" />
        </div>
        <nav className="flex-1 px-3 py-6 space-y-2 overflow-y-auto">
          {NAV.map(({ to, label, icon: Icon, testid }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              data-testid={testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-md font-display text-lg uppercase tracking-wider transition-all duration-150
                ${isActive ? "bg-[#0ef3b4] text-[#00185a] shadow-[4px_4px_0px_#0f64f8]" : "text-white/90 hover:bg-[#0f64f8] hover:translate-x-1"}`
              }
            >
              <Icon strokeWidth={2.5} className="w-5 h-5" />
              {label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/admin" data-testid="nav-admin"
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-md font-display text-lg uppercase tracking-wider transition-all duration-150
                ${isActive ? "bg-[#0ef3b4] text-[#00185a] shadow-[4px_4px_0px_#0f64f8]" : "text-white/90 hover:bg-[#0f64f8] hover:translate-x-1"}`
              }
            >
              <Shield strokeWidth={2.5} className="w-5 h-5" /> Admin
            </NavLink>
          )}
          <NavLink to="/perfil" data-testid="nav-profile"
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-md font-display text-lg uppercase tracking-wider transition-all duration-150
              ${isActive ? "bg-[#0ef3b4] text-[#00185a] shadow-[4px_4px_0px_#0f64f8]" : "text-white/90 hover:bg-[#0f64f8] hover:translate-x-1"}`
            }
          >
            <UserIcon strokeWidth={2.5} className="w-5 h-5" /> Perfil
          </NavLink>
        </nav>
        <div className="p-4 border-t-2 border-[#0f64f8] space-y-2">
          <div className="text-xs uppercase tracking-widest opacity-70">Conectado como</div>
          <div className="font-display text-lg leading-tight" data-testid="user-name">{user?.name}</div>
          <div className="text-xs opacity-70 truncate">{user?.email}</div>
          <span className="inline-block text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-sm bg-[#0ef3b4] text-[#00185a]">
            {ROLE_LABEL[user?.role] || user?.role}
          </span>
          <button
            onClick={async () => { await logout(); navigate("/login"); }}
            data-testid="logout-btn"
            className="brutal-btn w-full bg-[#0ef3b4] text-[#00185a] py-2 px-3 flex items-center justify-center gap-2 text-sm uppercase tracking-wider mt-2"
          >
            <LogOut className="w-4 h-4" strokeWidth={2.5} /> Sair
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-x-hidden">{children}</main>
    </div>
  );
}
