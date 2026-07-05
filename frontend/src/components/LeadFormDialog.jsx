import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STAGES } from "@/lib/stages";
import api from "@/lib/api";
import { toast } from "sonner";

const empty = {
  name: "", email: "", phone: "", company: "",
  stage: "prospeccao", how_found: "", referrer_name: "", referral_paid: false,
};

export default function LeadFormDialog({ open, onClose, onCreated, initial = null }) {
  const [form, setForm] = useState(initial || empty);
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState([]);
  const isEdit = !!initial;

  useEffect(() => { setForm(initial || empty); }, [initial, open]);

  useEffect(() => {
    if (open) api.get("/settings/how-found").then((r) => setOptions(r.data)).catch(() => {});
  }, [open]);

  const requiresReferrer = options.find((o) => o.label === form.how_found)?.requires_referrer;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!requiresReferrer) {
        payload.referrer_name = "";
        payload.referral_paid = false;
      }
      if (isEdit) {
        await api.patch(`/leads/${initial.id}`, payload);
        toast.success("Lead atualizado");
      } else {
        await api.post("/leads", payload);
        toast.success("Lead criado!");
      }
      onCreated && onCreated();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erro ao salvar lead");
    } finally {
      setSaving(false);
    }
  };

  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-xl border-2 border-[#00185a] shadow-[6px_6px_0px_#00185a] max-h-[90vh] overflow-y-auto" data-testid="lead-form-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl uppercase text-[#00185a]">
            {isEdit ? "Editar Lead" : "Novo Lead"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3 mt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Nome *</label>
              <input className="brutal-input" required value={form.name} onChange={upd("name")} data-testid="lead-name-input" />
            </div>
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Email</label>
              <input type="email" className="brutal-input" value={form.email} onChange={upd("email")} data-testid="lead-email-input" />
            </div>
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Telefone</label>
              <input className="brutal-input" value={form.phone} onChange={upd("phone")} data-testid="lead-phone-input" />
            </div>
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Empresa</label>
              <input className="brutal-input" value={form.company} onChange={upd("company")} data-testid="lead-company-input" />
            </div>
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Etapa</label>
              <select className="brutal-input" value={form.stage} onChange={upd("stage")} data-testid="lead-stage-select">
                {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Como nos encontrou?</label>
              <select className="brutal-input" value={form.how_found} onChange={upd("how_found")} data-testid="lead-how-found-select">
                <option value="">Selecione...</option>
                {options.map((o) => <option key={o.label} value={o.label}>{o.label}</option>)}
              </select>
            </div>
            {requiresReferrer && (
              <>
                <div className="col-span-2">
                  <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Quem indicou? *</label>
                  <input className="brutal-input" value={form.referrer_name} onChange={upd("referrer_name")} placeholder="Nome de quem fez a indicação" data-testid="lead-referrer-input" required />
                </div>
                <div className="col-span-2 flex items-center gap-2 pt-1">
                  <input type="checkbox" id="referral_paid" checked={!!form.referral_paid}
                    onChange={(e) => setForm({ ...form, referral_paid: e.target.checked })}
                    className="w-5 h-5 accent-[#0ef3b4]" data-testid="lead-referral-paid-checkbox" />
                  <label htmlFor="referral_paid" className="font-bold uppercase tracking-wider text-sm">Indicação paga</label>
                </div>
              </>
            )}
          </div>
          <div className="flex gap-3 justify-end pt-3">
            <button type="button" onClick={onClose} className="brutal-btn bg-white text-[#00185a] px-4 py-2 uppercase tracking-wider text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="brutal-btn bg-[#0ef3b4] text-[#00185a] px-5 py-2 uppercase tracking-wider text-sm disabled:opacity-50" data-testid="lead-save-btn">
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
