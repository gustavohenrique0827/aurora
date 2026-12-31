import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/** Personalização da Aurora neste aparelho: nome, subtítulo, pose e cor. Fica guardada no navegador. */
export interface Prefs { nome: string; subtitulo: string; pose: string; cor: string }
export const PADRAO: Prefs = { nome: "Aurora", subtitulo: "Inteligência Comercial", pose: "auto", cor: "roxo" };

export const CORES = [
  { id: "roxo", nome: "Roxo", cor: "#8b5cf6" },
  { id: "azul", nome: "Azul", cor: "#3b82f6" },
  { id: "rosa", nome: "Rosa", cor: "#ec4899" },
  { id: "verde", nome: "Verde-água", cor: "#14b8a6" },
  { id: "laranja", nome: "Laranja", cor: "#f97316" },
];
export const POSES = [
  { id: "auto", nome: "Automático", dica: "Ela troca de gesto sozinha" },
  { id: "acena", nome: "Acenando", dica: "Balança como quem dá oi" },
  { id: "danca", nome: "Dançando", dica: "Remexe no ritmo" },
  { id: "flutua", nome: "Flutuando", dica: "Paira leve no ar" },
  { id: "espia", nome: "Espiando", dica: "Se inclina curiosa" },
  { id: "pula", nome: "Pulando", dica: "Pulinhos de alegria" },
  { id: "gira", nome: "Girando", dica: "Dá voltas" },
  { id: "parada", nome: "Parada", dica: "Só respira e pisca" },
];
const CHAVE = "aurora_prefs_v1";

function ler(): Prefs {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || "{}") }; } catch { return PADRAO; }
}

const Ctx = createContext<{ prefs: Prefs; mudar: (p: Partial<Prefs>) => void; restaurar: () => void }>({ prefs: PADRAO, mudar: () => {}, restaurar: () => {} });
export const usePrefs = () => useContext(Ctx);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(ler);
  useEffect(() => { try { localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch { /* sem armazenamento */ } }, [prefs]);
  useEffect(() => { document.documentElement.dataset.cor = prefs.cor; }, [prefs.cor]);
  useEffect(() => { document.title = `${prefs.nome}${prefs.subtitulo ? ` ${prefs.subtitulo}` : ""}`; }, [prefs.nome, prefs.subtitulo]);
  const mudar = useCallback((p: Partial<Prefs>) => setPrefs((a) => ({ ...a, ...p })), []);
  const restaurar = useCallback(() => setPrefs(PADRAO), []);
  const v = useMemo(() => ({ prefs, mudar, restaurar }), [prefs, mudar, restaurar]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
