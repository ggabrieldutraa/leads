import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Link } from "react-router-dom";
import { stageLabel, stageColor, STAGES } from "@/lib/stages";
import LeadFormDialog from "@/components/LeadFormDialog";
import { Plus, Search, CheckCircle2, Circle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";

export default function Leads() {
  const { user } = useAuth();
  const readOnly = user?.role === "visualizador";
  const [leads, setLeads] = useState([]);
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("all");
  const [open, setOpen] = useState(false);

  const load = async () => {
    const { data } = await api.get("/leads");
    setLeads(data);
  };
  useEffect(() => { load(); }, []);

  const canEdit = (lead) => {
    if (user?.role === "admin") return true;
    if (user?.role === "vendedor") return lead.owner_id === user.id;
    return false;
  };

  const togglePaid = async (lead) => {
    if (!canEdit(lead)) return;
    const next = !lead.referral_paid;
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, referral_paid: next } : l)));
    try { await api.patch(`/leads/${lead.id}`, { referral_paid: next }); }
    catch { toast.error("Erro ao atualizar"); }
  };

  const filtered = leads.filter((l) => {
    const hit = (l.name + " " + (l.company || "") + " " + (l.email || "") + " " + (l.referrer_name || "")).toLowerCase().includes(q.toLowerCase());
    const s = stage === "all" || l.stage === stage;
    return hit && s;
  });

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-[#0f64f8] mb-1">BASE DE LEADS</div>
          <h1 className="font-display text-5xl uppercase text-[#00185a] leading-none">Leads</h1>
        </div>
        {!readOnly && (
          <button onClick={() => setOpen(true)} data-testid="new-lead-btn" className="brutal-btn bg-[#0f64f8] text-white px-5 py-3 flex items-center gap-2 uppercase tracking-wider font-display">
            <Plus className="w-5 h-5" strokeWidth={3} /> Novo Lead
          </button>
        )}
      </header>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#00185a]" strokeWidth={2.5} />
          <input className="brutal-input pl-10" placeholder="Buscar por nome, empresa, indicador..." value={q} onChange={(e) => setQ(e.target.value)} data-testid="lead-search-input" />
        </div>
        <select className="brutal-input max-w-[200px]" value={stage} onChange={(e) => setStage(e.target.value)} data-testid="lead-stage-filter">
          <option value="all">Todas as etapas</option>
          {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      <div className="brutal-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#00185a] text-white uppercase tracking-wider text-xs">
              <tr>
                <th className="text-left px-4 py-3">Nome</th>
                <th className="text-left px-4 py-3">Empresa</th>
                <th className="text-left px-4 py-3">Etapa</th>
                <th className="text-left px-4 py-3">Origem</th>
                <th className="text-left px-4 py-3">Indicação</th>
                <th className="text-center px-4 py-3">Pago</th>
                <th className="text-left px-4 py-3">Responsável</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-500">Nenhum lead encontrado.</td></tr>
              ) : filtered.map((l) => (
                <tr key={l.id} className="border-t-2 border-[#00185a]/10 hover:bg-[#0ef3b4]/10" data-testid={`leads-row-${l.id}`}>
                  <td className="px-4 py-3">
                    <Link to={`/leads/${l.id}`} className="font-bold text-[#00185a] hover:text-[#0f64f8]">{l.name}</Link>
                    <div className="text-xs text-gray-500">{l.email}</div>
                  </td>
                  <td className="px-4 py-3">{l.company || "—"}</td>
                  <td className="px-4 py-3">
                    <span className="inline-block px-2 py-1 rounded-sm border-2 border-[#00185a] text-xs font-bold uppercase" style={{ background: stageColor(l.stage) }}>
                      {stageLabel(l.stage)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">{l.how_found || "—"}</td>
                  <td className="px-4 py-3">{l.referrer_name || "—"}</td>
                  <td className="px-4 py-3 text-center">
                    {l.referrer_name ? (
                      <button onClick={() => togglePaid(l)} data-testid={`leads-toggle-paid-${l.id}`} disabled={!canEdit(l)}>
                        {l.referral_paid ? <CheckCircle2 className="w-6 h-6 text-[#0ef3b4] mx-auto" strokeWidth={2.5} /> : <Circle className="w-6 h-6 text-gray-400 mx-auto" strokeWidth={2.5} />}
                      </button>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs">{l.owner_name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <LeadFormDialog open={open} onClose={() => setOpen(false)} onCreated={load} />
    </div>
  );
}
