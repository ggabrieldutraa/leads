import { useEffect, useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { Shield, UserCheck, UserX, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import HowFoundManager from "@/components/HowFoundManager";

const ROLES = [
  { id: "admin", label: "Admin", color: "#0f64f8" },
  { id: "vendedor", label: "Vendedor", color: "#0ef3b4" },
  { id: "visualizador", label: "Visualizador", color: "#94a3b8" },
];
const STATUS = [
  { id: "active", label: "Ativo", color: "#0ef3b4" },
  { id: "pending", label: "Pendente", color: "#fbbf24" },
  { id: "inactive", label: "Inativo", color: "#ef4444" },
];

export default function Admin() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);

  const load = async () => {
    const { data } = await api.get("/admin/users");
    setUsers(data);
  };
  useEffect(() => { load(); }, []);

  const update = async (id, field, value) => {
    try {
      await api.patch(`/admin/users/${id}`, { [field]: value });
      toast.success("Atualizado");
      load();
    } catch (e) {
      toast.error("Erro ao atualizar");
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Excluir este usuário?")) return;
    try {
      await api.delete(`/admin/users/${id}`);
      toast.success("Usuário excluído");
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro");
    }
  };

  const pending = users.filter((u) => u.status === "pending");
  const active = users.filter((u) => u.status === "active");
  const inactive = users.filter((u) => u.status === "inactive");

  const renderRow = (u) => (
    <div key={u.id} className="flex flex-wrap items-center gap-3 p-4 border-2 border-[#00185a] rounded-md bg-white" data-testid={`admin-user-${u.id}`}>
      <div className="flex-1 min-w-[200px]">
        <div className="font-bold">{u.name} {u.id === me.id && <span className="text-xs text-[#0f64f8]">(você)</span>}</div>
        <div className="text-xs text-gray-500">{u.email}</div>
      </div>
      <select value={u.role} onChange={(e) => update(u.id, "role", e.target.value)} className="brutal-input max-w-[150px]" data-testid={`role-select-${u.id}`}>
        {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </select>
      <select value={u.status || "active"} onChange={(e) => update(u.id, "status", e.target.value)} className="brutal-input max-w-[140px]" data-testid={`status-select-${u.id}`}>
        {STATUS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      {u.status === "pending" && (
        <button onClick={() => update(u.id, "status", "active")} className="brutal-btn bg-[#0ef3b4] text-[#00185a] px-3 py-2 text-xs uppercase font-bold flex items-center gap-1" data-testid={`approve-${u.id}`}>
          <UserCheck className="w-4 h-4" /> Aprovar
        </button>
      )}
      {u.status === "active" && u.id !== me.id && (
        <button onClick={() => update(u.id, "status", "inactive")} className="brutal-btn bg-white text-[#00185a] px-3 py-2 text-xs uppercase font-bold flex items-center gap-1" data-testid={`deactivate-${u.id}`}>
          <UserX className="w-4 h-4" /> Desativar
        </button>
      )}
      {u.id !== me.id && (
        <button onClick={() => remove(u.id)} className="brutal-btn bg-red-500 text-white px-3 py-2 text-xs uppercase font-bold flex items-center gap-1" data-testid={`delete-user-${u.id}`}>
          <Trash2 className="w-4 h-4" /> Excluir
        </button>
      )}
    </div>
  );

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <header className="flex items-end gap-3">
        <Shield className="w-10 h-10 text-[#0f64f8]" strokeWidth={2.5} />
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-[#0f64f8] mb-1">PAINEL ADMIN</div>
          <h1 className="font-display text-5xl uppercase text-[#00185a] leading-none">Equipe</h1>
        </div>
      </header>

      {pending.length > 0 && (
        <section data-testid="pending-section">
          <h2 className="font-display text-2xl uppercase mb-3 text-[#00185a] flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-[#fbbf24]" />
            Aguardando Aprovação ({pending.length})
          </h2>
          <div className="space-y-3">{pending.map(renderRow)}</div>
        </section>
      )}

      <section>
        <h2 className="font-display text-2xl uppercase mb-3 text-[#00185a] flex items-center gap-2">
          <span className="inline-block w-3 h-3 rounded-full bg-[#0ef3b4]" />
          Ativos ({active.length})
        </h2>
        <div className="space-y-3">{active.map(renderRow)}</div>
      </section>

      {inactive.length > 0 && (
        <section>
          <h2 className="font-display text-2xl uppercase mb-3 text-[#00185a] flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-[#ef4444]" />
            Inativos ({inactive.length})
          </h2>
          <div className="space-y-3 opacity-70">{inactive.map(renderRow)}</div>
        </section>
      )}

      <div className="brutal-card p-4 bg-[#0ef3b4]/20 text-sm">
        <strong>Permissões:</strong> Admin (acesso total) • Vendedor (apenas seus leads) • Visualizador (vê todos, sem editar)
      </div>
    </div>
  );
}
