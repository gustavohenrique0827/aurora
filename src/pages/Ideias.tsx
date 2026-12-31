import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ExternalLink, Lightbulb, Pencil, Plus } from "lucide-react";
import { criarIdeia, editarIdeia, listarIdeias, moverIdeia, type Perfil } from "../lib/dados";

interface Props { perfil: Perfil; avisar: (m: string) => void; abrirNoSpy: (rota: string) => void }

/** Ideias = coluna "Ideias" do quadro de Marketing do SPY. Criar, editar e mandar para produção grava no SPY. */
export default function Ideias({ perfil, avisar, abrirNoSpy }: Props) {
  const [lista, setLista] = useState<any[] | null>(null);
  const [titulo, setTitulo] = useState("");
  const [desc, setDesc] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [eT, setET] = useState("");
  const [eD, setED] = useState("");

  const [area, setArea] = useState("Todas");
  const plataformas = useMemo(() => ["Todas", ...Array.from(new Set((lista ?? []).map((i) => i.platform || "Instagram")))], [lista]);
  const visiveis = (lista ?? []).filter((i) => area === "Todas" || (i.platform || "Instagram") === area);
  const carregar = async () => { if (perfil.tenantId) setLista(await listarIdeias(perfil.tenantId)); else setLista([]); };
  useEffect(() => { void carregar(); }, [perfil.tenantId]);

  const adicionar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || salvando) return;
    setSalvando(true);
    const erro = await criarIdeia(perfil, titulo.trim(), desc.trim());
    setSalvando(false);
    if (erro) { avisar(erro); return; }
    setTitulo(""); setDesc(""); await carregar();
  };
  const salvarEdicao = async (id: string) => {
    if (!eT.trim()) return;
    const erro = await editarIdeia(id, eT.trim(), eD.trim());
    if (erro) { avisar(erro); return; }
    setEditando(null); await carregar();
  };
  const produzir = async (id: string) => {
    const antes = lista; setLista((l) => (l ?? []).filter((x) => x.id !== id));
    const erro = await moverIdeia(id, "producao");
    if (erro) { setLista(antes); avisar(erro); } else avisar("Ideia enviada para \"Em Produção\" no SPY.");
  };

  return (
    <div className="aa-view">
      <div className="aa-view-in">
        <form className="aa-add col" onSubmit={adicionar}>
          <div className="aa-add-linha">
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nova ideia…" aria-label="Título da ideia" maxLength={160} />
            <button type="submit" disabled={!titulo.trim() || salvando} aria-label="Adicionar ideia"><Plus size={22} /></button>
          </div>
          {titulo.trim() && <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descrição (opcional)" rows={2} aria-label="Descrição da ideia" />}
        </form>
        {lista === null && <div className="aa-vazio"><p>Carregando…</p></div>}
        {lista?.length === 0 && <div className="aa-vazio"><Lightbulb size={34} /><p>Nenhuma ideia ainda. Anote a primeira acima.</p></div>}
        {plataformas.length > 2 && (
          <div className="aa-areas" role="tablist" aria-label="Área das ideias">
            {plataformas.map((p) => <button key={p} role="tab" aria-selected={area === p} className={area === p ? "on" : ""} onClick={() => setArea(p)}>{p}<em>{p === "Todas" ? (lista ?? []).length : (lista ?? []).filter((i) => (i.platform || "Instagram") === p).length}</em></button>)}
          </div>
        )}
        <div className="aa-cards">
          {visiveis.map((i) => (
            <article key={i.id} className="aa-card">
              {editando === i.id ? (
                <>
                  <input value={eT} onChange={(e) => setET(e.target.value)} aria-label="Título" maxLength={160} />
                  <textarea value={eD} onChange={(e) => setED(e.target.value)} rows={3} aria-label="Descrição" />
                  <div className="aa-card-acoes"><button onClick={() => salvarEdicao(i.id)}>Salvar</button><button className="sec" onClick={() => setEditando(null)}>Cancelar</button></div>
                </>
              ) : (
                <>
                  <h4>{i.title}</h4>
                  {i.description && i.description !== "Sem descrição." && <p>{i.description}</p>}
                  <div className="aa-card-acoes">
                    <span className="aa-chip">{i.platform || "Instagram"}</span>
                    <button className="sec" aria-label="Editar ideia" onClick={() => { setEditando(i.id); setET(i.title); setED(i.description === "Sem descrição." ? "" : i.description ?? ""); }}><Pencil size={15} /> Editar</button>
                    <button onClick={() => produzir(i.id)}>Produzir <ArrowRight size={15} /></button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
        <button className="aa-spylink" onClick={() => abrirNoSpy("/app/marketing")}><ExternalLink size={16} /> Ver o quadro de Marketing no SPY</button>
      </div>
    </div>
  );
}
