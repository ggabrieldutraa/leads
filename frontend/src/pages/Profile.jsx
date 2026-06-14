import { useState, useEffect } from "react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Mail, MessageCircle, User as UserIcon, Link as LinkIcon, Copy } from "lucide-react";

export default function Profile() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: "",
    notify_email: true,
    notify_whatsapp: false,
    whatsapp_number: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || "",
        notify_email: user.notify_email !== false,
        notify_whatsapp: !!user.notify_whatsapp,
        whatsapp_number: user.whatsapp_number || "",
      });
    }
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch("/users/me", form);
      toast.success("Preferências salvas!");
    } catch {
      toast.error("Erro ao salvar");
    }
    setSaving(false);
  };

  const captureUrl = `${window.location.origin}/captar`;

  const copyLink = () => {
    navigator.clipboard.writeText(captureUrl);
    toast.success("Link copiado!");
  };

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-3xl">
      <header className="flex items-end gap-3">
        <UserIcon className="w-10 h-10 text-[#0f64f8]" strokeWidth={2.5} />
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-[#0f64f8] mb-1">SEU PERFIL</div>
          <h1 className="font-display text-5xl uppercase text-[#00185a] leading-none">Configurações</h1>
        </div>
      </header>

      <form onSubmit={save} className="brutal-card p-6 space-y-5">
        <h2 className="font-display text-2xl uppercase text-[#00185a]">Dados</h2>
        <div>
          <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Nome</label>
          <input className="brutal-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="profile-name-input" />
        </div>
        <div>
          <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Email</label>
          <input className="brutal-input opacity-70" value={user?.email || ""} disabled />
        </div>

        <h2 className="font-display text-2xl uppercase text-[#00185a] pt-3 border-t-2 border-[#00185a]/10">
          Notificações de Tarefas
        </h2>
        <p className="text-xs text-gray-600 -mt-2">
          Receba lembretes automáticos das suas tarefas. <strong>(envio será ativado em breve — preferências já salvas)</strong>
        </p>

        <label className="flex items-center gap-3 p-3 border-2 border-[#00185a] rounded-md cursor-pointer" data-testid="notify-email-row">
          <input type="checkbox" checked={form.notify_email} onChange={(e) => setForm({ ...form, notify_email: e.target.checked })}
            className="w-5 h-5 accent-[#0ef3b4]" data-testid="notify-email-checkbox" />
          <Mail className="w-5 h-5 text-[#0f64f8]" strokeWidth={2.5} />
          <div>
            <div className="font-bold uppercase tracking-wider text-sm">Email</div>
            <div className="text-xs text-gray-500">Receber lembretes em {user?.email}</div>
          </div>
        </label>

        <label className="flex items-center gap-3 p-3 border-2 border-[#00185a] rounded-md cursor-pointer" data-testid="notify-whatsapp-row">
          <input type="checkbox" checked={form.notify_whatsapp} onChange={(e) => setForm({ ...form, notify_whatsapp: e.target.checked })}
            className="w-5 h-5 accent-[#0ef3b4]" data-testid="notify-whatsapp-checkbox" />
          <MessageCircle className="w-5 h-5 text-[#0ef3b4]" strokeWidth={2.5} />
          <div className="flex-1">
            <div className="font-bold uppercase tracking-wider text-sm">WhatsApp</div>
            <div className="text-xs text-gray-500">Lembretes diretamente no seu WhatsApp</div>
          </div>
        </label>

        {form.notify_whatsapp && (
          <div>
            <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Número de WhatsApp (com DDD)</label>
            <input className="brutal-input" placeholder="+5511999999999" value={form.whatsapp_number}
              onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} data-testid="whatsapp-input" />
          </div>
        )}

        <button type="submit" disabled={saving}
          className="brutal-btn bg-[#0ef3b4] text-[#00185a] px-5 py-3 uppercase tracking-wider font-display disabled:opacity-50" data-testid="save-profile-btn">
          {saving ? "Salvando..." : "Salvar Preferências"}
        </button>
      </form>

      <div className="brutal-card p-6 space-y-3">
        <h2 className="font-display text-2xl uppercase text-[#00185a] flex items-center gap-2">
          <LinkIcon className="w-6 h-6" /> Link de Captação
        </h2>
        <p className="text-sm text-gray-600">Compartilhe esse link no Instagram, site ou WhatsApp. Cada lead cai direto em Prospecção.</p>
        <div className="flex gap-2">
          <input className="brutal-input flex-1 font-mono text-sm" value={captureUrl} readOnly data-testid="capture-url-input" />
          <button onClick={copyLink} className="brutal-btn bg-[#0f64f8] text-white px-4 py-2 uppercase tracking-wider text-sm flex items-center gap-1" data-testid="copy-capture-link">
            <Copy className="w-4 h-4" /> Copiar
          </button>
        </div>
        <a href={captureUrl} target="_blank" rel="noreferrer" className="text-xs text-[#0f64f8] underline">
          Abrir página de captação →
        </a>
      </div>
    </div>
  );
}
