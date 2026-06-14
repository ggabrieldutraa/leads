import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import api, { formatApiError } from "@/lib/api";
import { toast } from "sonner";

const LOGO_DARK = "https://customer-assets.emergentagent.com/job_lead-management-26/artifacts/0xjlv740_Logo%20sem%20espa%C3%A7o%20azul%20escuro.png";

export default function Login() {
  const { login } = useAuth();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingMsg, setPendingMsg] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setPendingMsg("");
    if (mode === "login") {
      const res = await login(email, password);
      if (!res.ok) toast.error(res.error);
      else toast.success("Bem-vindo de volta!");
    } else {
      try {
        const { data } = await api.post("/auth/register", { name, email, password });
        setPendingMsg(data.message || "Cadastro enviado!");
        toast.success("Cadastro enviado para aprovação");
        setMode("login");
      } catch (e) {
        toast.error(formatApiError(e.response?.data?.detail));
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#f6f1f1]">
      <div className="relative hidden lg:flex flex-col justify-between p-12 bg-[#00185a] text-white overflow-hidden">
        <div className="absolute -top-20 -left-20 w-96 h-96 rounded-full bg-[#0f64f8] opacity-30 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-[480px] h-[480px] rounded-full bg-[#0ef3b4] opacity-10 blur-3xl" />
        <div className="relative">
          <div className="text-xs uppercase tracking-[0.3em] text-[#0ef3b4] mb-3">CRM NINJA</div>
          <h1 className="font-display text-6xl xl:text-7xl uppercase leading-none">
            Caçe.<br />Conquiste.<br /><span className="text-[#0ef3b4]">Converta.</span>
          </h1>
        </div>
        <div className="relative space-y-6">
          <div className="text-xl font-display uppercase tracking-wide opacity-90">
            Acompanhe cada lead. Celebre cada contrato.
          </div>
          <div className="grid grid-cols-3 gap-4 max-w-md">
            {["FUNIL", "METAS", "EQUIPE"].map((l) => (
              <div key={l} className="bg-[#0f64f8] border-2 border-[#0ef3b4] rounded-md p-3 text-center font-display text-lg uppercase">{l}</div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <img src={LOGO_DARK} alt="NINJA" className="h-20 mb-8" />
          <h2 className="font-display text-4xl uppercase mb-2 text-[#00185a]" data-testid="login-title">
            {mode === "login" ? "Entrar" : "Criar conta"}
          </h2>
          <p className="text-sm text-gray-600 mb-6">
            {mode === "login" ? "Acesse o painel da equipe" : "Cadastro será analisado por um admin"}
          </p>

          {pendingMsg && (
            <div className="brutal-card p-4 mb-4 bg-[#0ef3b4]/30 text-[#00185a] text-sm font-bold" data-testid="pending-msg">
              ✓ {pendingMsg}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Nome</label>
                <input className="brutal-input" value={name} onChange={(e) => setName(e.target.value)} required data-testid="register-name-input" />
              </div>
            )}
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Email</label>
              <input type="email" className="brutal-input" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="login-email-input" />
            </div>
            <div>
              <label className="text-xs uppercase font-bold tracking-wider mb-1 block">Senha</label>
              <input type="password" className="brutal-input" value={password} onChange={(e) => setPassword(e.target.value)} required data-testid="login-password-input" />
            </div>
            <button type="submit" disabled={loading} data-testid="login-submit-btn"
              className="brutal-btn w-full bg-[#0f64f8] hover:bg-[#00185a] text-white py-3 uppercase tracking-wider text-lg font-display disabled:opacity-50">
              {loading ? "..." : mode === "login" ? "Entrar" : "Solicitar acesso"}
            </button>
          </form>

          <button onClick={() => { setMode(mode === "login" ? "register" : "login"); setPendingMsg(""); }}
            data-testid="toggle-auth-mode"
            className="mt-6 text-sm text-[#0f64f8] hover:text-[#00185a] underline underline-offset-4">
            {mode === "login" ? "Não tem conta? Solicitar acesso" : "Já tem conta? Entrar"}
          </button>
        </div>
      </div>
    </div>
  );
}
