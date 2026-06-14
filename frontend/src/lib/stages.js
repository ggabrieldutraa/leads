export const STAGES = [
  { id: "prospeccao", label: "Prospecção", color: "#94a3b8" },
  { id: "contato", label: "Contato", color: "#0f64f8" },
  { id: "proposta", label: "Proposta", color: "#fbbf24" },
  { id: "negociacao", label: "Negociação", color: "#f97316" },
  { id: "fechado", label: "Fechado", color: "#0ef3b4" },
  { id: "perdido", label: "Perdido", color: "#ef4444" },
];

export const stageLabel = (id) => STAGES.find((s) => s.id === id)?.label || id;
export const stageColor = (id) => STAGES.find((s) => s.id === id)?.color || "#94a3b8";

export const formatBRL = (v) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v) || 0);
