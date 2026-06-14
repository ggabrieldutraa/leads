import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "@/lib/api";
import { stageLabel, stageColor, formatBRL, STAGES } from "@/lib/stages";
import { ArrowLeft, Mail, Phone, Building2, Gift, CheckCircle2, Circle, Trash2, Pencil } from "lucide-react";
import LeadFormDialog from "@/components/LeadFormDialog";
import { toast } from "sonner";

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lead, setLead] = useState(null);
  const [notes, setNotes] = useState([]);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);

  const load = async () => {
    const [l, n] = await Promise.all([
      api.get(`/leads/${id}`),
      api.get(`/leads/${id}/notes`),
    ]);
    setLead(l.data);
    setNotes(n.data);
  };

  useEffect(() => { load(); }, [id]);

  const addNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    await api.post(`/leads/${id}/notes`, { content: note });
    setNote("");
    load();
  };

  const updateStage = async (stage) => {
    await api.patch(`/leads/${id}`, { stage });
    load();
    toast.success(`Movido para ${stageLabel(stage)}`);
  };

  const togglePaid = async () => {
    await api.patch(`/leads/${id}`, { referral_paid: !lead.referral_paid });
    load();
  };

  const remove = async () => {
    if (!window.confirm("Excluir este lead?")) return;
    await api.delete(`/leads/${id}`);
    toast.success("Lead excluído");
    navigate("/leads");
  };

  if (!lead) return <div className="p-10 font-display text-2xl text-[#00185a]">CARREGANDO...</div>;

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <Link to="/leads" className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider hover:text-[#0f64f8]" data-testid="back-to-leads">
        <ArrowLeft className="w-4 h-4" /> Voltar
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-[#0f64f8] mb-1">LEAD</div>
          <h1 className="font-display text-5xl uppercase text-[#00185a] leading-none" data-testid="lead-detail-name">{lead.name}</h1>
          {lead.company && <div className="text-lg text-gray-600 mt-1">{lead.company}</div>}
        </div>
        <div className="flex gap-2">
          <button onClick={() => setEditing(true)} className="brutal-btn bg-white text-[#00185a] px-4 py-2 flex items-center gap-2 uppercase tracking-wider text-sm" data-testid="edit-lead-btn">
            <Pencil className="w-4 h-4" /> Editar
          </button>
          <button onClick={remove} className="brutal-btn bg-red-500 text-white px-4 py-2 flex items-center gap-2 uppercase tracking-wider text-sm" data-testid="delete-lead-btn">
            <Trash2 className="w-4 h-4" /> Excluir
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Info */}
        <div className="brutal-card p-6 space-y-4">
          <h2 className="font-display text-xl uppercase">Informações</h2>
          {lead.email && <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-[#0f64f8]" /> {lead.email}</div>}
          {lead.phone && <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#0f64f8]" /> {lead.phone}</div>}
          {lead.company && <div className="flex items-center gap-2"><Building2 className="w-4 h-4 text-[#0f64f8]" /> {lead.company}</div>}
          <div className="pt-2 border-t-2 border-[#00185a]/10">
            <div className="text-xs uppercase tracking-wider text-gray-500 mb-1">Valor</div>
            <div className="font-display text-3xl text-[#0f64f8]">{formatBRL(lead.value)}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-gray-500 mb-2">Etapa</div>
            <select value={lead.stage} onChange={(e) => updateStage(e.target.value)} className="brutal-input" data-testid="lead-detail-stage-select">
              {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          {lead.referrer_name && (
            <div className="pt-3 border-t-2 border-[#00185a]/10">
              <div className="text-xs uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1"><Gift className="w-3 h-3" /> Indicação</div>
              <div className="font-bold">{lead.referrer_name}</div>
              <button onClick={togglePaid} className="mt-2 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wider" data-testid="detail-toggle-paid">
                {lead.referral_paid
                  ? <><CheckCircle2 className="w-5 h-5 text-[#0ef3b4]" strokeWidth={2.5} /> Pago</>
                  : <><Circle className="w-5 h-5 text-gray-400" strokeWidth={2.5} /> Marcar como pago</>}
              </button>
            </div>
          )}
          <div className="text-xs text-gray-500 pt-2 border-t-2 border-[#00185a]/10">
            Responsável: <strong>{lead.owner_name || "—"}</strong>
          </div>
        </div>

        {/* Timeline */}
        <div className="lg:col-span-2 brutal-card p-6">
          <h2 className="font-display text-xl uppercase mb-4">Histórico de Interações</h2>
          <form onSubmit={addNote} className="flex gap-2 mb-6">
            <input className="brutal-input flex-1" placeholder="Registrar interação ou nota..." value={note} onChange={(e) => setNote(e.target.value)} data-testid="note-input" />
            <button type="submit" className="brutal-btn bg-[#0ef3b4] text-[#00185a] px-4 uppercase tracking-wider text-sm" data-testid="add-note-btn">Adicionar</button>
          </form>

          {notes.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhuma interação ainda. Registre o primeiro contato!</p>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => (
                <div key={n.id} className="border-l-4 border-[#0f64f8] pl-4 py-2" data-testid={`note-${n.id}`}>
                  <div className="text-xs text-gray-500 mb-1">
                    <strong className="text-[#00185a]">{n.user_name}</strong> • {new Date(n.created_at).toLocaleString("pt-BR")}
                  </div>
                  <div>{n.content}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <LeadFormDialog open={editing} onClose={() => setEditing(false)} onCreated={load} initial={lead} />
    </div>
  );
}
