import { useEffect, useState } from "react";
import { Bell, Sun, Lock, LogOut, HelpCircle, UserRound } from "lucide-react";
import { supabase, SPY_URL } from "../lib/supabase";
import { useA2 } from "./ctx";
import { Botao, Linha, Rotulo, Topo, ic } from "./ui";

/** Conta, aparência, notificações, segurança e ajuda. */
export function Conta() {
  const a = useA2(); const [email, setEmail] = useState("");
  useEffect(() => { void supabase?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); }, []);
  const trocarSenha = async () => {
    if (!supabase || !email) { a.aviso("Não encontrei o seu e-mail."); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${SPY_URL}/redefinir-senha` });
    a.aviso(error ? "Não consegui enviar o e-mail agora." : `Enviei um e-mail para ${email} com o link para trocar a senha.`);
  };
  const sairTodos = async () => { if (confirm("Sair da Aurora em todos os aparelhos?")) { await supabase?.auth.signOut({ scope: "global" }); } };
  const notif = { ativas: "Ativadas", pedir: "Desativadas", bloqueada: "Bloqueadas no aparelho", indisponivel: "Indisponíveis aqui" }[a.notif];
  return (
    <>
      <Topo titulo="Conta e segurança" voltar={a.voltar} />
      <div className="a2-body">
        <Linha icone={UserRound} t1={a.perfil.nome || "Você"} t2={`${email || "Sem e-mail"} · ${a.dados.empresa?.nome ?? "Sem empresa"}`} />
        <Rotulo>Aparência</Rotulo>
        <Linha icone={Sun} t1="Tema" t2={a.tema === "claro" ? "Claro" : "Escuro"} onClick={() => a.mudarTema(a.tema === "claro" ? "escuro" : "claro")} />
        <Rotulo>Notificações</Rotulo>
        <Linha icone={Bell} t1="Pop-ups do celular" t2={notif} onClick={a.notif === "pedir" ? a.ativarNotif : () => a.ir("avisos")} />
        <Rotulo>Segurança</Rotulo>
        <Linha icone={Lock} t1="Trocar senha" t2="Envio um link para o seu e-mail. Vale no SPY e na Aurora." onClick={() => void trocarSenha()} />
        <Linha icone={LogOut} t1="Sair em todos os aparelhos" t2="Encerra a sessão em todo lugar" onClick={() => void sairTodos()} />
        <Rotulo>Ajuda</Rotulo>
        <Linha icone={HelpCircle} t1="Falar com a Aurora sobre o app" t2="Tire dúvidas ou peça ajuda pelo chat" onClick={() => a.enviarNova("Preciso de ajuda para usar o aplicativo")} />
        <Botao t="t" onClick={a.sair}>Sair</Botao>
      </div>
    </>
  );
}
