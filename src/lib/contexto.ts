import { fusoAtual } from "./tempo";

/**
 * Hora e lugar da pessoa, para a Aurora responder no tempo certo ("bom dia", "amanhã", "nesta cidade").
 * A hora vem do fuso escolhido nas preferências (ou do aparelho). A localização é opcional: só existe se a pessoa ligar em Conexões,
 * guarda só cidade e estado neste aparelho (nunca as coordenadas) e não vai para a conta.
 */
export interface Local { ativa: boolean; cidade?: string; uf?: string; em?: number }
const chave = (uid: string) => `a2_loc_${uid}`;

export const lerLocal = (uid: string): Local => { try { const v = JSON.parse(localStorage.getItem(chave(uid)) ?? "null"); return v && typeof v === "object" ? { ativa: !!v.ativa, cidade: typeof v.cidade === "string" ? v.cidade.slice(0, 60) : undefined, uf: typeof v.uf === "string" ? v.uf.slice(0, 40) : undefined, em: typeof v.em === "number" ? v.em : undefined } : { ativa: false }; } catch { return { ativa: false }; } };
export const gravarLocal = (uid: string, l: Local) => { try { localStorage.setItem(chave(uid), JSON.stringify(l)); } catch { /* sem armazenamento */ } };

/** Hora cheia (0 a 23) no fuso da pessoa. */
export const horaCheia = (d = new Date()) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: fusoAtual(), hour: "2-digit", hour12: false }).format(d)) % 24;
export const periodo = (d = new Date()) => { const h = horaCheia(d); return h < 5 ? "madrugada" : h < 12 ? "manhã" : h < 18 ? "tarde" : "noite"; };
export const saudacao = (d = new Date()) => { const h = horaCheia(d); return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite"; };

/** Uma linha que vai junto com a pergunta (a SPY repassa só o texto da mensagem à Aurora). */
export function contextoDoAparelho(uid: string, d = new Date()): string {
  const fuso = fusoAtual();
  const data = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
  const l = lerLocal(uid);
  const lugar = l.ativa && l.cidade ? ` Localização aproximada: ${l.cidade}${l.uf ? `/${l.uf}` : ""}.` : "";
  return `[Contexto automático do aparelho, use só se ajudar e não repita: agora é ${data} (${periodo(d)}), fuso ${fuso}.${lugar}]`;
}

/**
 * Pede a posição ao aparelho (com a permissão da pessoa), arredonda para ~1 km e descobre cidade e estado.
 * As coordenadas arredondadas vão a um serviço de geocodificação reversa (BigDataCloud); só cidade e estado ficam guardados.
 */
export async function descobrirLocal(): Promise<{ cidade: string; uf?: string } | { erro: string }> {
  if (!("geolocation" in navigator)) return { erro: "Este aparelho não informa a localização." };
  const pos = await new Promise<GeolocationPosition | { code: number }>((ok) => navigator.geolocation.getCurrentPosition(ok, (e) => ok({ code: e.code }), { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }));
  if (!("coords" in pos)) return { erro: pos.code === 1 ? "A localização está bloqueada. Libere em Ajustes do aparelho e tente de novo." : "Não consegui obter a localização agora." };
  const lat = pos.coords.latitude.toFixed(2), lon = pos.coords.longitude.toFixed(2);
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=pt`);
    if (!r.ok) return { erro: "Não consegui descobrir a cidade agora." };
    const j = await r.json();
    const cidade = String(j.city || j.locality || "").trim();
    if (!cidade) return { erro: "Não consegui descobrir a cidade agora." };
    return { cidade: cidade.slice(0, 60), uf: String(j.principalSubdivision || "").trim().slice(0, 40) || undefined };
  } catch { return { erro: "Sem conexão para descobrir a cidade." }; }
}

/** Texto dos anexos da próxima pergunta (lido uma vez só). Vai junto com a pergunta, sem aparecer na bolha da conversa. */
let anexosPend = "";
export const guardarAnexos = (t: string) => { anexosPend = t; };
export const consumirAnexos = () => { const t = anexosPend; anexosPend = ""; return t; };
