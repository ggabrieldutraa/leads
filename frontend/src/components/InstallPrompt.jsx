import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

export default function InstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferred(e);
      if (!localStorage.getItem("ninja_install_dismissed")) {
        setVisible(true);
      }
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => {
      setVisible(false);
      setDeferred(null);
    });
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!visible || !deferred) return null;

  const install = async () => {
    deferred.prompt();
    await deferred.userChoice;
    setVisible(false);
    setDeferred(null);
  };

  const dismiss = () => {
    localStorage.setItem("ninja_install_dismissed", "1");
    setVisible(false);
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 brutal-card p-4 bg-[#0ef3b4] flex items-center gap-3" data-testid="install-prompt">
      <Download className="w-6 h-6 text-[#00185a] shrink-0" strokeWidth={2.5} />
      <div className="flex-1">
        <div className="font-display text-base uppercase text-[#00185a]">Instalar NINJA</div>
        <div className="text-xs text-[#00185a]/80">Adicione à tela inicial para acesso rápido</div>
      </div>
      <button onClick={install} data-testid="install-btn"
        className="brutal-btn bg-[#00185a] text-white px-3 py-1.5 text-xs uppercase tracking-wider font-bold">
        Instalar
      </button>
      <button onClick={dismiss} className="text-[#00185a] p-1" data-testid="install-dismiss">
        <X className="w-4 h-4" strokeWidth={2.5} />
      </button>
    </div>
  );
}
