import { useState } from "react";
import { supabase, SPY_URL } from "../lib/supabase";
import { AuroraCore2D } from "../components/AuroraCore2D";
import "../aurora-app.css";

/** Entrada com o mesmo e-mail e senha do SPY (mesmo projeto Supabase). */
export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) { setErro("O app não está configurado (faltam as chaves do Supabase)."); return; }
    setEnviando(true); setErro(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) setErro(error.message.toLowerCase().includes("invalid") ? "E-mail ou senha incorretos." : "Não consegui entrar agora. Tente de novo.");
    setEnviando(false);
  };

  return (
    <div className="aa-login">
      <form onSubmit={entrar}>
        <div className="aa-avatar" style={{ width: 110, height: 110 }}><AuroraCore2D mode="idle" size={110} /></div>
        <h1>Aurora</h1>
        <p>Entre com o mesmo e-mail e senha do SPY.</p>
        <input type="email" autoComplete="username" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" autoComplete="current-password" placeholder="Senha" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        {erro && <div className="aa-err">{erro}</div>}
        <button type="submit" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
        <a href={`${SPY_URL}/login`} target="_blank" rel="noreferrer">Esqueci a senha</a>
      </form>
    </div>
  );
}
