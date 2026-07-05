import { useState, useEffect } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";

const LOGO_GREEN = "https://customer-assets.emergentagent.com/job_lead-management-26/artifacts/w8nukfbk_Logo%20Completo%20Verde.png";

export default function Captacao() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "", how_found: "", referrer_name: "", message: "" });
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState([]);

  useEffect(() => {
    api.get("/settings/how-found").then((r) => setOptions(r.data)).catch(() => {});
  }, []);

  const requiresReferrer = options.find((o) => o.label === form.how_found)?.requires_referrer;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/public/leads", form);
      setSent(true);
      toast.success("Recebemos seu contato!");
    } catch {
      toast.error("Erro ao enviar. Tente novamente.");
    }
    setLoading(false);
  };

  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (sent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#00185a] p-6">
        <div className="brutal-card p-10 max-w-lg text-center space-y-4 bg-[#0ef3b4]">
          <CheckCircle2 className="w-20 h-20 mx-auto text-[#00185a]" strokeWidth={2.5} />
          <h1 className="font-display text-4xl uppercase text-[#00185a]">Recebido!</h1>
          <p className="text-[#00185a] font-bold">Em breve um especialista NINJA entrará em contato com você.</p>
          <button onClick={() => { setSent(false); setForm({ name: "", email: "", phone: "", company: "", how_found: "", referrer_name: "", message: "" }); }}
            className="brutal-btn bg-[#00185a] text-white px-5 py-2 uppercase tracking-wider text-sm" data-testid="captacao-new-btn">
            Enviar outro
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#00185a] text-white">
      <div className="max-w-4xl mx-auto p-6 lg:p-12 grid lg:grid-cols-2 gap-12 items-center min-h-screen">
        <div className="space-y-6">
          <img src={LOGO_GREEN} alt="NINJA" className="h-24" />
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[#0ef3b4] mb-3">FALE COM A GENTE</div>
            <h1 className="font-display text-5xl xl:text-7xl uppercase leading-none">
              Vamos<br />trabalhar<br /><span className="text-[#0ef3b4]">juntos?</span>
            </h1>
          </div>
          <p className="text-lg opacity-90">Preencha o formulário e nossa equipe entrará em contato em breve.</p>
        </div>

        <form onSubmit={submit} className="brutal-card p-6 lg:p-8 bg-white text-[#00185a] space-y-3" data-testid="captacao-form">
          <h2 className="font-display text-3xl uppercase">Quero falar com a equipe</h2>
          <div>
            <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Nome *</label>
            <input className="brutal-input" required value={form.name} onChange={upd("name")} data-testid="cap-name-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Email</label>
              <input type="email" className="brutal-input" value={form.email} onChange={upd("email")} data-testid="cap-email-input" />
            </div>
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Telefone *</label>
              <input className="brutal-input" required value={form.phone} onChange={upd("phone")} data-testid="cap-phone-input" />
            </div>
          </div>
          <div>
            <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Empresa</label>
            <input className="brutal-input" value={form.company} onChange={upd("company")} data-testid="cap-company-input" />
          </div>
          <div>
            <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Como nos encontrou? *</label>
            <select className="brutal-input" required value={form.how_found} onChange={upd("how_found")} data-testid="cap-how-found-select">
              <option value="">Selecione...</option>
              {options.map((o) => <option key={o.label} value={o.label}>{o.label}</option>)}
            </select>
          </div>
          {requiresReferrer && (
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Quem indicou? *</label>
              <input className="brutal-input" required value={form.referrer_name} onChange={upd("referrer_name")} data-testid="cap-referrer-input" />
            </div>
          )}
          <div>
            <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Mensagem</label>
            <textarea className="brutal-input" rows={3} value={form.message} onChange={upd("message")} data-testid="cap-message-input" />
          </div>
          <button type="submit" disabled={loading}
            className="brutal-btn w-full bg-[#0ef3b4] text-[#00185a] py-3 uppercase tracking-wider text-lg font-display disabled:opacity-50" data-testid="cap-submit-btn">
            {loading ? "Enviando..." : "Enviar"}
          </button>
        </form>
      </div>
    </div>
  );
}
