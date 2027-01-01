import { createClient } from "@supabase/supabase-js";

const url = (import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

/** Mesmo projeto Supabase do SPY: o login é o mesmo e a RLS do banco decide o que cada pessoa vê. */
export const supabase = url && anon ? createClient(url, anon) : null;

export const SPY_URL = (import.meta.env.VITE_SPY_URL || "https://www.spycrm.com.br").replace(/\/+$/, "");

/**
 * fetch para a API do SPY com o token de login da sessão atual.
 * Em produção a chamada vai para o MESMO endereço do app (/api/...) e a Vercel repassa ao SPY (ver vercel.json),
 * então o navegador nunca faz pedido entre domínios e o SPY não precisa liberar este endereço (CORS).
 */
export async function spyFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const headers = new Headers(init.headers);
  if (session?.access_token) headers.set("Authorization", `Bearer ${session.access_token}`);
  // 60 s: abaixo do prazo do SPY (55 s) + folga; depois disso a Aurora é tratada como "demorando".
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 60000);
  try {
    return await fetch(path, { ...init, headers, signal: ctl.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Confere NO SERVIDOR se o login ainda vale. O Supabase pode apagar a sessão (ex.: saída em outro aparelho ou no SPY);
 * aí o token guardado continua "bonito" no aparelho mas é recusado (403 session_not_found). Devolve false só quando o
 * servidor recusou de verdade (não derruba a pessoa por falha de rede).
 */
export async function sessaoValida(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return false;
  const { error } = await supabase.auth.getUser();
  if (!error) return true;
  const st = (error as { status?: number }).status;
  const cod = String((error as { code?: string }).code || "");
  if (st === 401 || st === 403 || cod === "session_not_found" || cod === "bad_jwt") {
    await supabase.auth.signOut({ scope: "local" }); // só neste aparelho: não derruba o SPY de ninguém
    return false;
  }
  return true;
}
