import { useCallback, useEffect, useState } from "react";
import { Users, UserPlus, ShieldCheck, Trash2 } from "lucide-react";
import { supabase, spyFetch } from "../lib/supabase";
import { useA2 } from "./ctx";
import { Botao, Esqueleto, Filtros, Folha, Linha, Rotulo, Topo, Vazio, ic } from "./ui";

interface Pessoa { id: string; user_id: string | null; nome: string; cargo: string | null; departamento: string | null; status: string | null }
interface Vagas { usados: number; limite: number | null }

/** Equipe e permissões: vagas do plano, pessoas e (só para administradores) adicionar e remover acessos pelo SPY. */
export function Equipe() {
  const a = useA2(); const tid = a.perfil.tenantId; const admin = !!a.perfil.isAdmin;
  const [l, setL] = useState<Pessoa[] | null>(null); const [vagas, setVagas] = useState<Vagas | null>(null); const [novo, setNovo] = useState(false);
  const carregar = useCallback(() => {
    if (!supabase || !tid) { setL([]); return; }
    void supabase.from("colaboradores").select("id,user_id,nome,cargo,departamento,status").eq("tenant_id", tid).order("nome").limit(100).then(({ data }) => setL((data ?? []) as Pessoa[]));
    void spyFetch("/api/team/seats").then((r) => (r.ok ? r.json() : null)).then((j) => setVagas(j ? { usados: j.usados, limite: j.limite } : null)).catch(() => setVagas(null));
  }, [tid]);
  useEffect(carregar, [carregar]);
  const remover = async (p: Pessoa) => {
    if (!p.user_id || !confirm(`Remover o acesso de ${p.nome}? O histórico dele (leads, notas) fica no SPY e a vaga é liberada.`)) return;
    const r = await spyFetch("/api/admin/team-user/remove", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: p.user_id }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    a.aviso(r?.ok ? `Acesso de ${p.nome} removido.` : j.error ?? "Não consegui remover agora."); if (r?.ok) carregar();
  };
  return (
    <>
      <Topo titulo="Equipe e permissões" voltar={a.voltar} fim={admin ? <button className="a2-ib" aria-label="Adicionar pessoa" onClick={() => setNovo(true)}>{ic(UserPlus, 20)}</button> : undefined} />
      <div className="a2-body">
        <div className="a2-card">
          <div style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}><span style={{ color: "var(--ink)" }}>{ic(ShieldCheck, 18)}</span>Vagas de usuário</div>
          <div className="a2-big">{vagas ? `${vagas.usados}${vagas.limite ? ` de ${vagas.limite}` : ""}` : "—"}</div>
          <span className="a2-note">{vagas ? (vagas.limite ? "Logins ativos contra o limite do seu plano." : "Logins ativos. O seu plano não tem limite de usuários.") : "Não consegui ler as vagas agora."} Fonte: SPY CRM.</span>
        </div>
        {!admin && <span className="a2-note">Só administradores adicionam ou removem pessoas. Você pode ver a equipe.</span>}
        <Rotulo>Pessoas</Rotulo>
        {l === null ? <Esqueleto n={3} /> : l.length === 0 ? <Vazio titulo="Nenhuma pessoa cadastrada" texto="A equipe vem do cadastro de colaboradores do SPY." />
          : l.map((p) => (
            <div key={p.id} className="a2-crow">
              <div className="a2-row" style={{ flex: 1, minWidth: 0 }}><span className="a2-ico">{ic(Users)}</span><span className="tx"><span className="t1">{p.nome}</span><span className="t2">{[p.cargo, p.departamento, p.status && p.status !== "Ativo" ? p.status : ""].filter(Boolean).join(" · ") || "Sem cargo informado"}</span></span></div>
              {admin && p.user_id && p.user_id !== a.perfil.id && <button className="a2-ib" aria-label={`Remover acesso de ${p.nome}`} onClick={() => void remover(p)}>{ic(Trash2, 18)}</button>}
            </div>))}
        <Botao t="s" onClick={() => a.enviarNova("Como funcionam os papéis e permissões da minha equipe?")}>Tirar dúvida de permissões com a Aurora</Botao>
      </div>
      {novo && <NovaPessoa fechar={() => setNovo(false)} feito={() => { setNovo(false); carregar(); }} />}
    </>
  );
}

function NovaPessoa({ fechar, feito }: { fechar: () => void; feito: () => void }) {
  const a = useA2(); const [nome, setNome] = useState(""); const [email, setEmail] = useState(""); const [senha, setSenha] = useState(""); const [papel, setPapel] = useState("Colaborador");
  const [env, setEnv] = useState(false); const [erro, setErro] = useState<string | null>(null);
  const ok = nome.trim() && /^\S+@\S+\.\S+$/.test(email.trim()) && senha.length >= 6;
  const criar = async () => {
    setEnv(true); setErro(null);
    const r = await spyFetch("/api/admin/team-user", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nome.trim(), email: email.trim(), password: senha, role: papel }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setEnv(false);
    if (r?.ok) { a.aviso(`${nome.trim()} foi adicionado(a). Passe o e-mail e a senha para a pessoa entrar.`); feito(); } else setErro(j.error ?? "Sem conexão. Tente de novo.");
  };
  return (
    <Folha titulo="Adicionar pessoa" fechar={fechar}>
      <span className="a2-note" style={{ fontSize: 14 }}>Cria o login no SPY, já confirmado. Conta uma vaga do plano.</span>
      <div className="a2-field"><label htmlFor="np-n">Nome</label><div className="a2-inp"><input id="np-n" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" /></div></div>
      <div className="a2-field"><label htmlFor="np-e">E-mail</label><div className="a2-inp"><input id="np-e" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></div></div>
      <div className="a2-field"><label htmlFor="np-s">Senha inicial (mínimo 6 caracteres)</label><div className="a2-inp"><input id="np-s" type="text" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="off" /></div></div>
      <Filtros itens={[{ id: "Colaborador", nome: "Colaborador" }, { id: "Administrador", nome: "Administrador" }]} valor={papel} mudar={setPapel} />
      {papel === "Administrador" && <span className="a2-note">Administradores gerenciam a empresa, cargos e permissões no SPY.</span>}
      {erro && <div className="a2-err" style={{ padding: 0 }} role="alert">{erro}</div>}
      <Botao disabled={!ok || env} onClick={() => void criar()}>{env ? "Criando…" : "Criar acesso"}</Botao>
      <Botao t="t" onClick={fechar}>Cancelar</Botao>
    </Folha>
  );
}
