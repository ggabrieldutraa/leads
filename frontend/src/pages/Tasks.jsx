import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, CheckCircle2, Circle, Calendar, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [leads, setLeads] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", due_date: "", lead_id: "" });

  const load = async () => {
    const [t, l] = await Promise.all([api.get("/tasks"), api.get("/leads")]);
    setTasks(t.data);
    setLeads(l.data);
  };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    const payload = { ...form };
    if (!payload.lead_id) delete payload.lead_id;
    try {
      await api.post("/tasks", payload);
      toast.success("Tarefa criada!");
      setOpen(false);
      setForm({ title: "", description: "", due_date: "", lead_id: "" });
      load();
    } catch { toast.error("Erro ao criar tarefa"); }
  };

  const toggle = async (t) => {
    await api.patch(`/tasks/${t.id}`, { completed: !t.completed });
    load();
  };

  const remove = async (id) => {
    await api.delete(`/tasks/${id}`);
    load();
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sections = [
    { id: "overdue", label: "Atrasadas", filter: (t) => !t.completed && new Date(t.due_date) < today, color: "#ef4444" },
    { id: "today", label: "Hoje", filter: (t) => !t.completed && new Date(t.due_date).toDateString() === today.toDateString(), color: "#fbbf24" },
    { id: "upcoming", label: "Próximas", filter: (t) => !t.completed && new Date(t.due_date) > today && new Date(t.due_date).toDateString() !== today.toDateString(), color: "#0f64f8" },
    { id: "done", label: "Concluídas", filter: (t) => t.completed, color: "#0ef3b4" },
  ];

  const leadName = (id) => leads.find((l) => l.id === id)?.name || "";

  return (
    <div className="p-6 lg:p-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-[#0f64f8] mb-1">AÇÕES</div>
          <h1 className="font-display text-5xl uppercase text-[#00185a] leading-none">Tarefas</h1>
        </div>
        <button onClick={() => setOpen(true)} data-testid="new-task-btn" className="brutal-btn bg-[#0f64f8] text-white px-5 py-3 flex items-center gap-2 uppercase tracking-wider font-display">
          <Plus className="w-5 h-5" strokeWidth={3} /> Nova Tarefa
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sections.map((sec) => {
          const items = tasks.filter(sec.filter);
          return (
            <div key={sec.id} className="brutal-card p-5" data-testid={`tasks-section-${sec.id}`}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 rounded-full" style={{ background: sec.color }} />
                <h2 className="font-display text-2xl uppercase">{sec.label}</h2>
                <span className="ml-auto text-xs font-bold bg-[#e2e4e9] border-2 border-[#00185a] rounded-sm px-2 py-1">{items.length}</span>
              </div>
              <div className="space-y-2">
                {items.length === 0 ? (
                  <p className="text-sm text-gray-500">Nada por aqui.</p>
                ) : items.map((t) => (
                  <div key={t.id} className={`flex items-start gap-3 p-3 border-2 border-[#00185a] rounded-md bg-white ${t.completed ? "opacity-60" : ""}`} data-testid={`task-${t.id}`}>
                    <button onClick={() => toggle(t)} className="mt-0.5">
                      {t.completed ? <CheckCircle2 className="w-6 h-6 text-[#0ef3b4]" strokeWidth={2.5} /> : <Circle className="w-6 h-6 text-gray-400" strokeWidth={2.5} />}
                    </button>
                    <div className="flex-1">
                      <div className={`font-bold ${t.completed ? "line-through" : ""}`}>{t.title}</div>
                      {t.description && <div className="text-xs text-gray-600 mt-1">{t.description}</div>}
                      <div className="text-xs text-gray-500 mt-1 flex items-center gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(t.due_date).toLocaleDateString("pt-BR")}</span>
                        {t.lead_id && <span className="text-[#0f64f8] font-bold">↳ {leadName(t.lead_id)}</span>}
                      </div>
                    </div>
                    <button onClick={() => remove(t.id)} className="text-gray-400 hover:text-red-500" data-testid={`delete-task-${t.id}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={open} onOpenChange={(v) => !v && setOpen(false)}>
        <DialogContent className="max-w-lg border-2 border-[#00185a] shadow-[6px_6px_0px_#00185a]">
          <DialogHeader><DialogTitle className="font-display text-3xl uppercase text-[#00185a]">Nova Tarefa</DialogTitle></DialogHeader>
          <form onSubmit={create} className="space-y-3 mt-2">
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Título *</label>
              <input className="brutal-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="task-title-input" />
            </div>
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Descrição</label>
              <textarea className="brutal-input" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Data *</label>
                <input type="date" className="brutal-input" required value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} data-testid="task-date-input" />
              </div>
              <div>
                <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Lead (opcional)</label>
                <select className="brutal-input" value={form.lead_id} onChange={(e) => setForm({ ...form, lead_id: e.target.value })}>
                  <option value="">—</option>
                  {leads.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="brutal-btn bg-white text-[#00185a] px-4 py-2 uppercase tracking-wider text-sm">Cancelar</button>
              <button type="submit" className="brutal-btn bg-[#0ef3b4] text-[#00185a] px-5 py-2 uppercase tracking-wider text-sm" data-testid="task-save-btn">Salvar</button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
