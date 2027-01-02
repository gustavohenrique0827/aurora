import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { Menu, Share2, ArrowLeft, ChevronRight, Plus, Mic, Send, Bell, Check, Image, FileText, Camera, X } from "lucide-react";
import { useA2 } from "./ctx";
import { guardarAnexos } from "../lib/contexto";
import { CapivaraPequena, type Estado } from "./Capivara";

export const SW = 1.8;
export const ic = (I: any, s = 22) => <I size={s} strokeWidth={SW} strokeLinecap="round" strokeLinejoin="round" aria-hidden />;

export function Topo({ titulo, sub, voltar, fim, semSino }: { titulo: string; sub?: string; voltar?: () => void; fim?: ReactNode; semSino?: boolean }) {
  const a = useA2();
  const volta = a.cheia ? (a.podeVoltar ? a.voltar : undefined) : voltar;
  return (
    <div className="a2-top">
      {volta ? <button className="a2-ib" onClick={volta} aria-label="Voltar">{ic(ArrowLeft)}</button>
        : a.cheia && !a.largo ? <button className="a2-ib" onClick={a.abrirMenu} aria-label="Abrir menu">{ic(Menu)}</button> : null}
      {a.cheia && <span className="av"><CapivaraPequena tamanho={32} /></span>}
      <h1>{a.cheia ? <><span className="marca">Aurora</span><span className="sec">{titulo}{sub ? ` · ${sub}` : ""}</span></> : <>{titulo}{sub && <span className="sub">{sub}</span>}</>}</h1>
      {fim}
      {a.cheia && !semSino && <button className="a2-ib a2-bell" aria-label={a.naoLidos ? `Avisos, ${a.naoLidos} novos` : "Avisos"} onClick={() => a.ir("avisos")}>{ic(Bell, 20)}{a.naoLidos > 0 && <i className="a2-dot">{a.naoLidos > 9 ? "9+" : a.naoLidos}</i>}</button>}
    </div>
  );
}
export function Botao({ t = "p", pequeno, ...r }: { t?: "p" | "s" | "t"; pequeno?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...r} className={`a2-btn ${t}${pequeno ? " sm" : ""} ${r.className ?? ""}`} />;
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
const TEXTO_OK = /\.(txt|csv|md|json|tsv|log|xml|html?)$/i;
const MAX_ARQ = 5, MAX_BYTES = 10 * 1024 * 1024, MAX_TEXTO = 30_000;
const tipoDe = (f: File) => f.type.startsWith("image/") ? "imagem" : f.type.startsWith("video/") ? "vídeo" : /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name) ? "PDF" : "arquivo";
const legivel = (f: File) => f.type.startsWith("text/") || TEXTO_OK.test(f.name);

export function Capsula({ valor, mudar, enviar, ocupado, placeholder = "Pergunte à Aurora...", voz }: { valor: string; mudar: (v: string) => void; enviar: (textoFinal: string) => void; ocupado?: boolean; placeholder?: string; voz?: () => void }) {
  const a = useA2();
  const [arqs, setArqs] = useState<File[]>([]); const [folha, setFolha] = useState(false);
  const fotos = useRef<HTMLInputElement>(null), cam = useRef<HTMLInputElement>(null), docs = useRef<HTMLInputElement>(null);
  const pode = (!!valor.trim() || arqs.length > 0) && !ocupado;
  const escolher = (fs: FileList | null) => {
    setFolha(false); if (!fs) return;
    const ok: File[] = []; let recusou = 0;
    for (const f of Array.from(fs)) { if (f.size > MAX_BYTES || arqs.length + ok.length >= MAX_ARQ) recusou++; else ok.push(f); }
    if (ok.length) setArqs((l) => [...l, ...ok]);
    if (recusou) a.aviso(`Até ${MAX_ARQ} arquivos por mensagem, de até 10 MB cada.`);
  };
  const enviarTudo = async () => {
    if (!pode) return;
    let extra = ""; const nomes: string[] = []; const fechados: string[] = [];
    for (const f of arqs) {
      nomes.push(f.name);
      if (legivel(f) && extra.length < MAX_TEXTO * 2) { try { extra += `\n\n[Conteúdo do arquivo ${f.name}]\n${(await f.text()).slice(0, MAX_TEXTO)}`; } catch { fechados.push(`${f.name} (${tipoDe(f)})`); } }
      else fechados.push(`${f.name} (${tipoDe(f)})`);
    }
    guardarAnexos((fechados.length ? `\n\n[A pessoa anexou ${fechados.join(", ")}, mas você ainda não consegue abrir esse tipo de arquivo. Diga isso com clareza e peça o conteúdo em texto, sem inventar o que há nele.]` : "") + extra);
    enviar(valor.trim() + (nomes.length ? `${valor.trim() ? "\n\n" : ""}📎 ${nomes.join(", ")}` : ""));
    setArqs([]);
  };
  return (
    <>
      <form className="a2-cap" onSubmit={(e) => { e.preventDefault(); void enviarTudo(); }}>
        {arqs.length > 0 && <div className="a2-anexos">{arqs.map((f, i) => (
          <span key={i} className="a2-anexo" title={legivel(f) ? "A Aurora lê o texto deste arquivo" : "A Aurora ainda não consegue abrir este tipo de arquivo"}>
            {ic(f.type.startsWith("image/") ? Image : FileText, 14)}<i>{f.name}</i>{!legivel(f) && <em>ainda não lido</em>}
            <button type="button" aria-label={`Remover ${f.name}`} onClick={() => setArqs((l) => l.filter((_, k) => k !== i))}>{ic(X, 14)}</button>
          </span>))}</div>}
        <div className="field">
          <button type="button" className="ib" aria-label="Anexar" onClick={() => setFolha(true)}>{ic(Plus)}</button>
          <textarea rows={1} value={valor} placeholder={placeholder} aria-label="Mensagem para a Aurora" onChange={(e) => mudar(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviarTudo(); } }} />
          <button type="button" className="ib" aria-label="Falar" onClick={voz}>{ic(Mic)}</button>
          <button type="submit" className="send" aria-label="Enviar" disabled={!pode}>{ic(Send, 20)}</button>
        </div>
      </form>
      <input ref={fotos} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { escolher(e.target.files); e.target.value = ""; }} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { escolher(e.target.files); e.target.value = ""; }} />
      <input ref={docs} type="file" multiple hidden onChange={(e) => { escolher(e.target.files); e.target.value = ""; }} />
      {folha && <Folha titulo="Anexar" fechar={() => setFolha(false)}>
        <h2 style={{ fontSize: 18, margin: "4px 0 10px" }}>Anexar</h2>
        <Linha icone={Image} t1="Fotos e vídeos" t2="Da galeria do aparelho" onClick={() => fotos.current?.click()} />
        <Linha icone={Camera} t1="Câmera" t2="Tirar uma foto agora" onClick={() => cam.current?.click()} />
        <Linha icone={FileText} t1="Arquivos" t2="PDF, planilha, texto e outros" onClick={() => docs.current?.click()} />
        <span className="a2-note" style={{ fontSize: 12 }}>A Aurora já lê arquivos de texto (txt, csv, json). Fotos, PDF e outros tipos são aceitos aqui, mas ela só vai conseguir abri-los quando o back-end liberar.</span>
      </Folha>}
    </>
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
    <div className="a2-top a2-top-chat">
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

/** Consulta que falhou: avisa a pessoa (em vez de mostrar uma lista vazia como se não houvesse dados) e devolve true. */
export const falha = (erro: unknown): boolean => { if (erro) window.dispatchEvent(new Event("a2-falha")); return !!erro; };

/** Estado de erro de uma lista: `marcar(error)` registra a falha, `tentar()` limpa e recarrega. */
export function useFalha(setL: (v: null) => void) {
  const [erro, setErro] = useState(false); const [tent, setTent] = useState(0);
  const marcar = (e: unknown) => { setErro(!!e); return falha(e); };
  const tentar = () => { setL(null); setErro(false); setTent((n) => n + 1); };
  return { erro, marcar, tentar, tent };
}
