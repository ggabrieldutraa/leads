import { useEffect, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import confetti from "canvas-confetti";
import api from "@/lib/api";
import { STAGES } from "@/lib/stages";
import LeadFormDialog from "@/components/LeadFormDialog";
import { Plus, CheckCircle2, Circle } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";

export default function Kanban() {
  const { user } = useAuth();
  const readOnly = user?.role === "visualizador";
  const [leads, setLeads] = useState([]);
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

  const onDragEnd = async (result) => {
    if (!result.destination) return;
    const { draggableId, destination, source } = result;
    if (destination.droppableId === source.droppableId) return;
    const lead = leads.find((l) => l.id === draggableId);
    if (!lead || !canEdit(lead)) {
      toast.error("Sem permissão para mover este lead");
      return;
    }
    const newStage = destination.droppableId;
    const oldLeads = leads;
    setLeads((prev) => prev.map((l) => (l.id === draggableId ? { ...l, stage: newStage } : l)));
    try {
      await api.patch(`/leads/${draggableId}`, { stage: newStage });
      if (newStage === "fechado") {
        confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 }, colors: ["#0ef3b4", "#0f64f8", "#00185a"] });
        toast.success("🥷 VITÓRIA! Contrato fechado!");
      }
    } catch {
      setLeads(oldLeads);
      toast.error("Não foi possível mover o lead.");
    }
  };

  const togglePaid = async (lead) => {
    if (!canEdit(lead)) return;
    const next = !lead.referral_paid;
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, referral_paid: next } : l)));
    try { await api.patch(`/leads/${lead.id}`, { referral_paid: next }); }
    catch { toast.error("Erro ao atualizar"); }
  };

  return (
    <div className="p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-[#0f64f8] mb-1">FUNIL DE VENDAS</div>
          <h1 className="font-display text-5xl uppercase text-[#00185a] leading-none">Kanban</h1>
        </div>
        {!readOnly && (
          <button onClick={() => setOpen(true)} data-testid="new-lead-btn" className="brutal-btn bg-[#0f64f8] text-white px-5 py-3 flex items-center gap-2 uppercase tracking-wider font-display">
            <Plus className="w-5 h-5" strokeWidth={3} /> Novo Lead
          </button>
        )}
      </header>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-6">
          {STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage.id);
            return (
              <Droppable key={stage.id} droppableId={stage.id} isDropDisabled={readOnly}>
                {(provided, snapshot) => (
                  <div ref={provided.innerRef} {...provided.droppableProps}
                    className={`min-w-[300px] w-[300px] rounded-md p-3 transition-colors ${snapshot.isDraggingOver ? "bg-[#0ef3b4]/30" : "bg-[#e2e4e9]"}`}
                    data-testid={`lane-${stage.id}`}>
                    <div className="flex items-center justify-between mb-3 px-1">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ background: stage.color }} />
                        <h3 className="font-display text-lg uppercase">{stage.label}</h3>
                      </div>
                      <div className="text-xs font-bold bg-white border-2 border-[#00185a] rounded-sm px-2 py-1">{stageLeads.length}</div>
                    </div>

                    <div className="space-y-3 min-h-[60px]">
                      {stageLeads.map((lead, idx) => (
                        <Draggable key={lead.id} draggableId={lead.id} index={idx} isDragDisabled={!canEdit(lead)}>
                          {(p, snap) => (
                            <div ref={p.innerRef} {...p.draggableProps} {...p.dragHandleProps}
                              className={`brutal-card p-3 ${snap.isDragging ? "rotate-1" : ""}`} data-testid={`lead-card-${lead.id}`}>
                              <Link to={`/leads/${lead.id}`} className="block">
                                <div className="font-bold text-[#00185a] mb-1 line-clamp-1">{lead.name}</div>
                                {lead.company && <div className="text-xs text-gray-600 line-clamp-1">{lead.company}</div>}
                                {lead.how_found && (
                                  <div className="mt-2 inline-block text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-sm bg-[#e2e4e9] border border-[#00185a]">
                                    {lead.how_found}
                                  </div>
                                )}
                              </Link>
                              {lead.how_found === "Indicação" && lead.referrer_name && (
                                <div className="mt-2 pt-2 border-t-2 border-dashed border-[#00185a]/30 flex items-center justify-between">
                                  <div className="text-xs">
                                    <div className="text-gray-500">Indicação:</div>
                                    <div className="font-bold">{lead.referrer_name}</div>
                                  </div>
                                  <button onClick={() => togglePaid(lead)} title={lead.referral_paid ? "Pago" : "Marcar como pago"} className="p-1" data-testid={`toggle-paid-${lead.id}`} disabled={!canEdit(lead)}>
                                    {lead.referral_paid ? <CheckCircle2 className="w-6 h-6 text-[#0ef3b4]" strokeWidth={2.5} /> : <Circle className="w-6 h-6 text-gray-400" strokeWidth={2.5} />}
                                  </button>
                                </div>
                              )}
                              <div className="mt-2 text-[10px] text-gray-500">{lead.owner_name}</div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  </div>
                )}
              </Droppable>
            );
          })}
        </div>
      </DragDropContext>

      <LeadFormDialog open={open} onClose={() => setOpen(false)} onCreated={load} />
    </div>
  );
}
