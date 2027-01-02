import { supabase } from "./supabase";

/**
 * Preferências da Aurora 2.0 guardadas no próprio login (metadados do usuário no Supabase, chave `aurora2_prefs`),
 * para valerem em qualquer aparelho e sobreviverem a "limpar dados do site". Tema e aparência já têm a chave
 * `aurora_prefs` (lib/preferencias.tsx); aqui ficam os ajustes do app novo.
 * Só guarda o que é preferência: nunca chats, avisos lidos ou dados da empresa.
 */
export interface Prefs2 {
  cfg?: { alertaRisco?: boolean; resumoDiario?: boolean; repescagem?: boolean; aprovacaoObrigatoria?: boolean };
  npref?: { aprovacao?: boolean; insight?: boolean; aviso?: boolean; silencio?: boolean };
  papel?: "proprietario" | "gestor" | "vendedor" | "consultor" | null;
}
const META = "aurora2_prefs";
const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);
const so = <T extends string>(o: unknown, ks: T[]) => { const r: Partial<Record<T, boolean>> = {}; const x = (o && typeof o === "object" ? o : {}) as Record<string, unknown>; for (const k of ks) { const b = bool(x[k]); if (b !== undefined) r[k] = b; } return r; };

/** O que vem do servidor nunca é confiado às cegas: só booleanos conhecidos e um papel da lista. */
export function sanear2(o: unknown): Prefs2 {
  const x = (o && typeof o === "object" ? o : {}) as Record<string, unknown>;
  const papeis = ["proprietario", "gestor", "vendedor", "consultor"];
  return {
    cfg: so(x.cfg, ["alertaRisco", "resumoDiario", "repescagem", "aprovacaoObrigatoria"]),
    npref: so(x.npref, ["aprovacao", "insight", "aviso", "silencio"]),
    papel: typeof x.papel === "string" && papeis.includes(x.papel) ? (x.papel as Prefs2["papel"]) : null,
  };
}

export async function lerPrefs2(): Promise<Prefs2 | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getUser();
    const v = data.user?.user_metadata?.[META];
    return v && typeof v === "object" ? sanear2(v) : null;
  } catch { return null; }
}

let espera: ReturnType<typeof setTimeout> | undefined;
/** Envia depois de uma pequena espera (junta várias mudanças). Lê o cadastro na hora e mantém as outras chaves intactas. */
export function salvarPrefs2(p: Prefs2) {
  if (!supabase) return;
  clearTimeout(espera);
  espera = setTimeout(async () => {
    try {
      const { data } = await supabase!.auth.getUser();
      const atual = data.user?.user_metadata ?? {};
      await supabase!.auth.updateUser({ data: { ...atual, [META]: p } });
    } catch { /* sem rede: a cópia do aparelho continua valendo e a próxima mudança tenta de novo */ }
  }, 1500);
}
