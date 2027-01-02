/** Fuso e formato de hora do app. Vêm das preferências (ver preferencias.tsx) e valem para todas as datas e horas mostradas. */
export const FUSO_PADRAO = "America/Sao_Paulo";
let cfg = { fuso: FUSO_PADRAO, hora24: true };

export const fusoValido = (f: unknown): f is string => {
  if (typeof f !== "string" || !f) return false;
  try { new Intl.DateTimeFormat("pt-BR", { timeZone: f }); return true; } catch { return false; }
};
export const fusoAtual = () => cfg.fuso;
export const definirTempo = (c: Partial<typeof cfg>) => {
  cfg = { fuso: fusoValido(c.fuso) ? c.fuso : cfg.fuso, hora24: c.hora24 ?? cfg.hora24 };
};

/** "2027-01-01" no fuso da pessoa (serve para comparar dias). */
export const dia = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: cfg.fuso });
/** "14:30" ou "02:30 PM", conforme a preferência. */
export const hora = (d: Date | string) => new Date(d).toLocaleTimeString("pt-BR", { timeZone: cfg.fuso, hour: "2-digit", minute: "2-digit", hour12: !cfg.hora24 });
/** "01/01" */
export const diaMes = (d: Date | string) => new Date(d).toLocaleDateString("pt-BR", { timeZone: cfg.fuso, day: "2-digit", month: "2-digit" });
/** "qui., 01/01" */
export const diaSemanaMes = (d: Date | string) => new Date(d).toLocaleDateString("pt-BR", { timeZone: cfg.fuso, weekday: "short", day: "2-digit", month: "2-digit" });
/** Fuso do aparelho (para a opção "usar o do meu aparelho"). */
export const fusoDoAparelho = () => { try { const f = Intl.DateTimeFormat().resolvedOptions().timeZone; return fusoValido(f) ? f : FUSO_PADRAO; } catch { return FUSO_PADRAO; } };
