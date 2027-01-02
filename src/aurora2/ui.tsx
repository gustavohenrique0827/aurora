import type { ReactNode } from "react";
import { ExternalLink, Menu, Share2, ArrowLeft, ChevronRight, Plus, Mic, Send, Bell, Check } from "lucide-react";
import { useA2 } from "./ctx";
import { CapivaraPequena, type Estado } from "./Capivara";
import { SPY_URL } from "../lib/supabase";

export const SW = 1.8;
export const ic = (I: any, s = 22) => <I size={s} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" aria-hidden />;

export function Topo({ titulo, sub, voltar, fim, semSino }: { titulo: string; sub?: string; voltar?: () => void; fim?: ReactNode; semSino?: boolean }) {
  const a = useA2();
  const volta = a.cheia ? (a.podeVoltar ? a.voltar : undefined) : voltar;
  return (
    <div className="a2-top">
      {volta ? <button className="a2-ib" onClick={volta} aria-label="Voltar">{ic(ArrowLeft)}</button>
        : a.cheia ? <button className="a2-ib" onClick={a.abrirMenu} aria-label="Abrir menu">{ic(Menu)}</button> : null}
      {a.cheia && <span className="av"><CapivaraPequena tamanho={32} /></span>}
      <h1>{titulo}{sub && <span className="sub">{sub}</span>}</h1>
      {fim}
      {a.cheia && !semSino && <button className="a2-ib a2-bell" aria-label={a.naoLidos ? `Avisos, ${a.naoLidos} novos` : "Avisos"} onClick={() => a.ir("avisos")}>{ic(Bell, 20)}{a.naoLidos > 0 && <i className="a2-dot">{a.naoLidos > 9 ? "9+" : a.naoLidos}</i>}</button>}
    </div>
  );
}
export function Botao({ t = "p", pequeno, ...r }: { t?: "p" | "s" | "t"; pequeno?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...r} className={`a2-btn ${t}${pequeno ? " sm" : ""} ${r.className ?? ""}`} />;
}
/** Abre uma tela do SPY em outra aba/janela. Só leva para o SPY, não grava nada. */
export function LinkSpy({ caminho, children, t = "s" }: { caminho: string; children: ReactNode; t?: "p" | "s" | "t" }) {
  return <a className={`a2-btn ${t}`} href={`${SPY_URL}${caminho}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>{children}{ic(ExternalLink, 16)}</a>;
}
export function Filtros<T extends string>({ itens, valor, mudar }: { itens: { id: T; nome: string }[]; valor: T; mudar: (v: T) => void }) {
  return <div className="a2-chips" role="tablist">{itens.map((i) => <button key={i.id} role="tab" aria-selected={valor === i.id} className={`a2-chip${valor === i.id ? " on" : ""}`} onClick={() => mudar(i.id)}>{i.nome}</button>)}</div>;
}
export function Linha({ icone, t1, t2, fim, onClick, tag, on }: { icone?: any; t1: string; t2?: string; fim?: ReactNode; onClick?: () => void; tag?: string; on?: boolean }) {
  const corpo = (
    <>
      {icone && <span className="a2-ico">{ic(icone)}</span>}
      <span className="tx"><span className="t1">{t1}</span>{t2 && <span className="t2">{t2}</span>}</span>
      {tag && <span className="a2-tag">{tag}</span>}
      {fim ?? (onClick && <span className="chev">{ic(ChevronRight, 20)}</span>)}
    </>
  );
  return onClick ? <button className={`a2-row${on ? " a2-pick on" : ""}`} onClick={onClick}>{corpo}</button> : <div className="a2-row">{corpo}</div>;
}
export function Toggle({ on, mudar, nome }: { on: boolean; mudar: (v: boolean) => void; nome: string }) {
  return <button role="switch" aria-checked={on} aria-label={nome} className="a2-sw" onClick={() => mudar(!on)} />;
}
export function Medidor({ pct }: { pct: number }) { return <div className="a2-meter" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>; }
export function Vazio({ titulo, texto, estado = "inatividade", acao }: { titulo: string; texto: string; estado?: Estado; acao?: ReactNode }) {
  return <div className="a2-hero" style={{ padding: "32px 24px" }}><CapivaraPequena estado={estado as any} tamanho={72} /><h3 style={{ fontSize: 18, fontWeight: 700 }}>{titulo}</h3><p>{texto}</p>{acao}</div>;
}

/** Campo de mensagem: cápsula com anexo, texto, microfone e envio redondo. Fica sempre visível nas telas de conversa e na Início. */
export function Capsula({ valor, mudar, enviar, ocupado, placeholder = "Pergunte à Aurora...", voz, anexar }: { valor: string; mudar: (v: string) => void; enviar: () => void; ocupado?: boolean; placeholder?: string; voz?: () => void; anexar?: () => void }) {
  const pode = !!valor.trim() && !ocupado;
  return (
    <form className="a2-cap" onSubmit={(e) => { e.preventDefault(); if (pode) enviar(); }}>
      <div className="field">
        <button type="button" className="ib" aria-label="Anexar" onClick={anexar}>{ic(Plus)}</button>
        <textarea rows={1} value={valor} placeholder={placeholder} aria-label="Mensagem para a Aurora" onChange={(e) => mudar(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (pode) enviar(); } }} />
        <button type="button" className="ib" aria-label="Falar" onClick={voz}>{ic(Mic)}</button>
        <button type="submit" className="send" aria-label="Enviar" disabled={!pode}>{ic(Send, 20)}</button>
      </div>
    </form>
  );
}
export function Folha({ fechar, children, titulo }: { fechar: () => void; children: ReactNode; titulo: string }) {
  return (
    <div className="a2-scrim" onClick={fechar}>
      <div className="a2-sheet" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />{children}
      </div>
    </div>
  );
}
export const real = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
export const compacto = (n: number) => (Math.abs(n) >= 1e6 ? `R$ ${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : Math.abs(n) >= 1e4 ? `R$ ${Math.round(n / 1e3)} mil` : real(n));

/** Cabeçalho das telas de conversa: voltar, capivara pequena, nome, estado e sino. */
export function TopoChat({ sub, voltar, sino, estado, compartilhar, abrirMenu }: { abrirMenu?: () => void; sub: string; voltar?: () => void; sino?: () => void; estado?: Estado; compartilhar?: () => void }) {
  return (
    <div className="a2-top">
      {voltar ? <button className="a2-ib" onClick={voltar} aria-label="Voltar">{ic(ArrowLeft)}</button> : <button className="a2-ib" onClick={abrirMenu} aria-label="Abrir menu">{ic(Menu)}</button>}
      <span className="av"><CapivaraPequena estado={estado} tamanho={40} /></span>
      <div className="tt"><b>Aurora</b><span>{sub}</span></div>
      {compartilhar && <button className="a2-ib" aria-label="Compartilhar conversa" onClick={compartilhar}>{ic(Share2, 20)}</button>}
      <button className="a2-ib" aria-label="Avisos" onClick={sino}>{ic(Bell, 20)}</button>
    </div>
  );
}
export const Radio = ({ on }: { on: boolean }) => <span className={`a2-rad${on ? " on" : ""}`} aria-hidden />;
export const Caixa = ({ on }: { on: boolean }) => <span className={`a2-cb${on ? " on" : ""}`} aria-hidden>{on && ic(Check, 16)}</span>;
export const Rotulo = ({ children }: { children: ReactNode }) => <div className="a2-lbl">{children}</div>;
export const Esqueleto = ({ n = 3 }: { n?: number }) => <>{Array.from({ length: n }, (_, i) => <div key={i} className="a2-sk" aria-hidden />)}</>;
export const Erro = ({ texto, de_novo }: { texto: string; de_novo: () => void }) => <Vazio titulo="Algo falhou" texto={texto} estado="alerta" acao={<Botao pequeno onClick={de_novo}>Tentar de novo</Botao>} />;
