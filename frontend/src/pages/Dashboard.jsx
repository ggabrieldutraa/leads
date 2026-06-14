import { useEffect, useState } from "react";
import api from "@/lib/api";
import { STAGES, stageLabel, stageColor, formatBRL } from "@/lib/stages";
import { TrendingUp, Target, DollarSign, Trophy, Gift, Users } from "lucide-react";
import { Link } from "react-router-dom";

export default function Dashboard() {
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    api.get("/dashboard/metrics").then((r) => setMetrics(r.data));
  }, []);

  if (!metrics) {
    return <div className="p-10 font-display text-2xl text-[#00185a]">CARREGANDO MÉTRICAS...</div>;
  }

  const kpis = [
    { label: "Leads Totais", value: metrics.total_leads, icon: Users, accent: "#0f64f8", testid: "kpi-total-leads" },
    { label: "Conversão", value: `${metrics.conversion_rate}%`, icon: TrendingUp, accent: "#0ef3b4", testid: "kpi-conversion" },
    { label: "Valor em Funil", value: formatBRL(metrics.total_value), icon: Target, accent: "#0f64f8", testid: "kpi-pipeline-value" },
    { label: "Fechado (R$)", value: formatBRL(metrics.won_value), icon: Trophy, accent: "#0ef3b4", testid: "kpi-won-value" },
    { label: "Indicações a Pagar", value: metrics.pending_referral_payouts, icon: Gift, accent: "#fbbf24", testid: "kpi-pending-referrals" },
    { label: "Vendas Fechadas", value: metrics.by_stage.fechado || 0, icon: DollarSign, accent: "#0ef3b4", testid: "kpi-wins" },
  ];

  return (
    <div className="p-8 lg:p-10 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] text-[#0f64f8] mb-1">PAINEL NINJA</div>
          <h1 className="font-display text-5xl uppercase text-[#00185a] leading-none" data-testid="dashboard-title">
            Sala de Guerra
          </h1>
        </div>
        <Link to="/kanban" className="brutal-btn bg-[#0ef3b4] text-[#00185a] px-5 py-3 uppercase tracking-wider font-display" data-testid="goto-kanban-btn">
          Abrir Funil →
        </Link>
      </header>

      {/* KPI grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {kpis.map((k, i) => (
          <div key={k.label} className="brutal-card p-6 rise" style={{ animationDelay: `${i * 60}ms` }} data-testid={k.testid}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs uppercase tracking-widest text-gray-500 font-bold">{k.label}</div>
              <div className="p-2 rounded-md" style={{ background: k.accent }}>
                <k.icon className="w-5 h-5 text-[#00185a]" strokeWidth={2.5} />
              </div>
            </div>
            <div className="font-display text-5xl text-[#00185a] leading-none">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Funnel breakdown */}
        <div className="brutal-card p-6">
          <h2 className="font-display text-2xl uppercase mb-4 text-[#00185a]">Funil por Etapa</h2>
          <div className="space-y-3">
            {STAGES.map((s) => {
              const count = metrics.by_stage[s.id] || 0;
              const pct = metrics.total_leads ? (count / metrics.total_leads) * 100 : 0;
              return (
                <div key={s.id} data-testid={`funnel-${s.id}`}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-bold uppercase tracking-wide">{s.label}</span>
                    <span className="font-display text-lg">{count}</span>
                  </div>
                  <div className="h-3 bg-[#e2e4e9] border-2 border-[#00185a] rounded-sm overflow-hidden">
                    <div className="h-full transition-all duration-500" style={{ width: `${pct}%`, background: s.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Team leaderboard */}
        <div className="brutal-card p-6">
          <h2 className="font-display text-2xl uppercase mb-4 text-[#00185a]">Ranking da Equipe</h2>
          {metrics.team.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum lead ainda. Hora de caçar! 🥷</p>
          ) : (
            <div className="space-y-2">
              {metrics.team.map((t, i) => (
                <div key={t.name} className="flex items-center gap-3 p-3 border-2 border-[#00185a] rounded-md bg-white" data-testid={`team-row-${i}`}>
                  <div className={`font-display text-2xl w-10 h-10 rounded-md flex items-center justify-center ${i === 0 ? "bg-[#0ef3b4] text-[#00185a]" : "bg-[#e2e4e9] text-[#00185a]"}`}>
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <div className="font-bold">{t.name}</div>
                    <div className="text-xs text-gray-500">{t.total} leads • {t.won} fechados</div>
                  </div>
                  <div className="font-display text-xl text-[#0f64f8]">{formatBRL(t.value)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top referrers */}
      <div className="brutal-card p-6">
        <h2 className="font-display text-2xl uppercase mb-4 text-[#00185a]">Top Indicações</h2>
        {metrics.top_referrers.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma indicação registrada.</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {metrics.top_referrers.map((r, i) => (
              <div key={r.name} className="brutal-card px-4 py-3 flex items-center gap-3" data-testid={`referrer-${i}`}>
                <div className="font-display text-2xl text-[#0f64f8]">{r.count}</div>
                <div className="font-bold uppercase tracking-wide">{r.name}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
