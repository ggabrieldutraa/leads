import { useEffect, useState } from "react";
import api from "@/lib/api";
import { toast } from "sonner";
import { Plus, Trash2, GripVertical, Save } from "lucide-react";

export default function HowFoundManager() {
  const [options, setOptions] = useState([]);
  const [original, setOriginal] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await api.get("/settings/how-found");
    setOptions(data);
    setOriginal(JSON.stringify(data));
  };
  useEffect(() => { load(); }, []);

  const dirty = JSON.stringify(options) !== original;

  const add = () => setOptions([...options, { label: "", requires_referrer: false }]);

  const remove = (idx) => setOptions(options.filter((_, i) => i !== idx));

  const update = (idx, key, value) => {
    setOptions(options.map((o, i) => (i === idx ? { ...o, [key]: value } : o)));
  };

  const move = (idx, dir) => {
    const ni = idx + dir;
    if (ni < 0 || ni >= options.length) return;
    const arr = [...options];
    [arr[idx], arr[ni]] = [arr[ni], arr[idx]];
    setOptions(arr);
  };

  const save = async () => {
    const cleaned = options.filter((o) => o.label.trim());
    if (cleaned.length === 0) {
      toast.error("Adicione pelo menos uma opção");
      return;
    }
    setSaving(true);
    try {
      await api.put("/admin/settings/how-found", { options: cleaned });
      toast.success("Opções atualizadas!");
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro ao salvar");
    }
    setSaving(false);
  };

  return (
    <section className="brutal-card p-6" data-testid="how-found-manager">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-2xl uppercase text-[#00185a]">Opções "Como nos encontrou?"</h2>
          <p className="text-xs text-gray-500 mt-1">Personalize as origens disponíveis no cadastro de leads e na página pública de captação.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={add} className="brutal-btn bg-[#0f64f8] text-white px-3 py-2 text-sm uppercase tracking-wider flex items-center gap-1" data-testid="add-how-found-btn">
            <Plus className="w-4 h-4" /> Adicionar
          </button>
          <button onClick={save} disabled={!dirty || saving}
            className="brutal-btn bg-[#0ef3b4] text-[#00185a] px-3 py-2 text-sm uppercase tracking-wider flex items-center gap-1 disabled:opacity-40"
            data-testid="save-how-found-btn">
            <Save className="w-4 h-4" /> {saving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {options.length === 0 && (
          <p className="text-sm text-gray-500 italic">Nenhuma opção cadastrada.</p>
        )}
        {options.map((opt, idx) => (
          <div key={idx} className="flex flex-wrap items-center gap-2 p-3 border-2 border-[#00185a] rounded-md bg-white" data-testid={`how-found-row-${idx}`}>
            <div className="flex flex-col">
              <button onClick={() => move(idx, -1)} disabled={idx === 0} className="text-[#00185a] disabled:opacity-20 leading-none" data-testid={`move-up-${idx}`}>▲</button>
              <button onClick={() => move(idx, 1)} disabled={idx === options.length - 1} className="text-[#00185a] disabled:opacity-20 leading-none" data-testid={`move-down-${idx}`}>▼</button>
            </div>
            <GripVertical className="w-4 h-4 text-gray-400" />
            <input
              className="brutal-input flex-1 min-w-[180px]"
              value={opt.label}
              onChange={(e) => update(idx, "label", e.target.value)}
              placeholder="Nome da origem (ex.: TikTok)"
              data-testid={`how-found-label-${idx}`}
            />
            <label className="flex items-center gap-2 text-xs uppercase font-bold tracking-wider cursor-pointer px-2">
              <input
                type="checkbox"
                checked={!!opt.requires_referrer}
                onChange={(e) => update(idx, "requires_referrer", e.target.checked)}
                className="w-5 h-5 accent-[#0ef3b4]"
                data-testid={`how-found-requires-${idx}`}
              />
              Exige "Quem indicou?"
            </label>
            <button onClick={() => remove(idx)} className="brutal-btn bg-red-500 text-white p-2" data-testid={`how-found-remove-${idx}`}>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-4 text-xs text-gray-600 bg-[#0ef3b4]/20 border-2 border-[#00185a] rounded-md p-3">
        💡 Marque <strong>"Exige Quem indicou?"</strong> para origens onde o lead deve informar quem o indicou (campos extras aparecem no formulário).
      </div>
    </section>
  );
}
