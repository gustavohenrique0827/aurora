import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { definirTempo, fusoDoAparelho, fusoValido } from "./tempo";

/**
 * Preferências da Aurora. Ficam guardadas no próprio login (metadados do usuário no Supabase, chave `aurora_prefs`),
 * então valem em qualquer aparelho; neste aparelho há uma cópia para abrir sem esperar a rede.
 */
export interface Prefs {
  nome: string;          // como a assistente se chama
  subtitulo: string;
  cor: string;
  tema: "auto" | "claro" | "escuro";   // aparência: segue o aparelho, clara ou escura
  chamar: string;        // como a assistente chama a pessoa
  funcao: string;        // o que a pessoa faz (vendas, gestão, marketing...), para a Aurora falar a língua dela
  fuso: string;          // fuso horário (IANA)
  hora24: boolean;
  densidade: "confortavel" | "compacto";
  telaInicial: "chat" | "checklist" | "ideias";
  onboarding: "pendente" | "feito";  // a conversa de configuração inicial
  pose: string;          // legado (a Aurora agora fica sempre em pé e reta)
}
export const PADRAO: Prefs = { nome: "Aurora", subtitulo: "Inteligência Comercial", cor: "verde", tema: "escuro", chamar: "", funcao: "", fuso: fusoDoAparelho(), hora24: true, densidade: "confortavel", telaInicial: "chat", onboarding: "pendente", pose: "auto" };

export const CORES = [
  { id: "roxo", nome: "Roxo", cor: "#8b5cf6" },
  { id: "azul", nome: "Azul", cor: "#3b82f6" },
  { id: "rosa", nome: "Rosa", cor: "#ec4899" },
  { id: "verde", nome: "Verde-água", cor: "#14b8a6" },
  { id: "laranja", nome: "Laranja", cor: "#f97316" },
];

const META = "aurora_prefs";
const cacheDe = (uid: string) => `aurora_prefs_v2:${uid}`;
const ULTIMO = "aurora_ultimo_usuario";
const LEGADO = "aurora_prefs_v1";

/** Aceita só valores válidos; qualquer coisa estranha volta ao padrão (o que vem do servidor nunca é confiado às cegas). */
export function sanear(o: unknown): Prefs {
  const b = PADRAO;
  if (!o || typeof o !== "object") return { ...b };
  const x = o as Record<string, unknown>;
  const txt = (v: unknown, max: number, def: string) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : def);
  return {
    nome: txt(x.nome, 14, b.nome) || b.nome,
    subtitulo: typeof x.subtitulo === "string" ? x.subtitulo.trim().slice(0, 32) : b.subtitulo,
    cor: CORES.some((c) => c.id === x.cor) ? (x.cor as string) : b.cor,
    tema: x.tema === "claro" || x.tema === "auto" ? x.tema : "escuro",
    chamar: txt(x.chamar, 20, ""),
    funcao: txt(x.funcao, 40, ""),
    fuso: fusoValido(x.fuso) ? (x.fuso as string) : b.fuso,
    hora24: typeof x.hora24 === "boolean" ? x.hora24 : b.hora24,
    densidade: x.densidade === "compacto" ? "compacto" : "confortavel",
    telaInicial: x.telaInicial === "checklist" || x.telaInicial === "ideias" ? x.telaInicial : "chat",
    onboarding: x.onboarding === "feito" ? "feito" : "pendente",
    pose: typeof x.pose === "string" ? x.pose.slice(0, 12) : b.pose,
  };
}
const ler = (chave: string): unknown => { try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : null; } catch { return null; } };

interface Ctx { prefs: Prefs; pronto: boolean; mudar: (p: Partial<Prefs>) => void; restaurar: () => void }
const Contexto = createContext<Ctx>({ prefs: PADRAO, pronto: true, mudar: () => {}, restaurar: () => {} });
export const usePrefs = () => useContext(Contexto);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const ultimo = localStorage.getItem(ULTIMO);
    return ultimo ? sanear(ler(cacheDe(ultimo))) : PADRAO;
  });
  const [pronto, setPronto] = useState(!supabase);
  const uidRef = useRef<string | null>(null);
  const enviadoRef = useRef<string | null>(null);   // último JSON que o servidor tem
  const atualRef = useRef(prefs);
  atualRef.current = prefs;

  // tempo antes dos filhos desenharem: datas e horas já saem no fuso certo
  definirTempo({ fuso: prefs.fuso, hora24: prefs.hora24 });

  useEffect(() => {
    if (!supabase) return;
    const aplicar = (s: { user: { id: string; user_metadata?: Record<string, unknown> } } | null) => {
      if (!s) return;
      const uid = s.user.id;
      const remoto = s.user.user_metadata?.[META];
      if (uid !== uidRef.current) {
        uidRef.current = uid;
        const primeiraVez = !localStorage.getItem(ULTIMO);
        localStorage.setItem(ULTIMO, uid);
        const local = ler(cacheDe(uid)) ?? (primeiraVez ? ler(LEGADO) : null);
        const base = remoto ? sanear(remoto) : local ? sanear(local) : PADRAO;
        enviadoRef.current = remoto ? JSON.stringify(sanear(remoto)) : null;
        setPrefs(base);
        setPronto(true);
        return;
      }
      // mesma pessoa: só adota o que veio do servidor se não houver mudança local esperando para ser enviada
      if (remoto) {
        const j = JSON.stringify(sanear(remoto));
        if (j !== enviadoRef.current && JSON.stringify(atualRef.current) === enviadoRef.current) { enviadoRef.current = j; setPrefs(sanear(remoto)); }
      }
    };
    supabase.auth.getSession().then(({ data }) => { if (data.session) aplicar(data.session as never); else setPronto(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => aplicar(s as never));
    return () => data.subscription.unsubscribe();
  }, []);

  // reflexos na tela + cópia neste aparelho + envio ao login (com uma pequena espera para juntar várias mudanças)
  // tema: "auto" acompanha o aparelho e reage se ele mudar
  useEffect(() => {
    const escuro = window.matchMedia("(prefers-color-scheme: dark)");
    const aplicar = () => {
      const t = prefs.tema === "auto" ? (escuro.matches ? "escuro" : "claro") : prefs.tema;
      document.documentElement.dataset.tema = t;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "claro" ? "#f3f6f8" : "#0b1118");
      document.body.style.background = t === "claro" ? "#f3f6f8" : "#0b1118";
    };
    aplicar();
    try { localStorage.setItem("aurora_tema", prefs.tema); } catch { /* sem armazenamento */ }
    if (prefs.tema !== "auto") return;
    escuro.addEventListener("change", aplicar);
    return () => escuro.removeEventListener("change", aplicar);
  }, [prefs.tema]);

  useEffect(() => {
    document.documentElement.dataset.cor = prefs.cor;
    document.documentElement.dataset.densidade = prefs.densidade;
    document.title = `${prefs.nome}${prefs.subtitulo ? ` ${prefs.subtitulo}` : ""}`;
    const uid = uidRef.current;
    if (!uid) return;
    const json = JSON.stringify(prefs);
    try { localStorage.setItem(cacheDe(uid), json); } catch { /* sem armazenamento */ }
    if (!pronto || !supabase || json === enviadoRef.current) return;
    const t = window.setTimeout(() => {
      const antes = enviadoRef.current;
      enviadoRef.current = json;
      supabase!.auth.updateUser({ data: { [META]: prefs } }).then(({ error }) => { if (error) enviadoRef.current = antes; }).catch(() => { enviadoRef.current = antes; });
    }, 700);
    return () => window.clearTimeout(t);
  }, [prefs, pronto]);

  // sem "sanear" aqui: quem digita precisa poder apagar o campo; o que chega do servidor ou do aparelho passa por sanear()
  const mudar = useCallback((p: Partial<Prefs>) => setPrefs((a) => ({ ...a, ...p })), []);
  const restaurar = useCallback(() => setPrefs({ ...PADRAO, onboarding: "feito" }), []);
  const v = useMemo(() => ({ prefs, pronto, mudar, restaurar }), [prefs, pronto, mudar, restaurar]);
  return <Contexto.Provider value={v}>{children}</Contexto.Provider>;
}
