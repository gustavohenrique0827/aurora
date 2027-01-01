import { useState } from "react";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import { supabase, SPY_URL } from "../lib/supabase";
import { CapivaraPequena } from "./Capivara";
import { Botao, ic } from "./ui";
import "./a2.css";

/** Entrada com o mesmo e-mail e senha do SPY. */
export default function Login2() {
  const [email, setEmail] = useState(() => { try { return localStorage.getItem("aurora_app_email") ?? ""; } catch { return ""; } });
  const [senha, setSenha] = useState(""); const [ver, setVer] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null); const [env, setEnv] = useState(false);
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault(); if (!supabase) { setErro("O app não está configurado (faltam as chaves do Supabase)."); return; }
    setEnv(true); setErro(null); setInfo(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) { const m = error.message.toLowerCase(); setErro(m.includes("invalid") ? "E-mail ou senha incorretos. Use os mesmos do SPY." : m.includes("confirm") ? "Confirme seu e-mail antes de entrar." : m.includes("rate") || m.includes("too many") ? "Muitas tentativas. Espere um minuto e tente de novo." : "Não consegui entrar agora. Tente de novo."); }
    else { try { localStorage.setItem("aurora_app_email", email.trim()); } catch { /* segue */ } }
    setEnv(false);
  };
  const esqueci = async () => {
    if (!supabase) return; if (!email.trim()) { setErro("Digite seu e-mail acima e toque em \"Esqueci a senha\"."); return; }
    setErro(null); const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${SPY_URL}/redefinir-senha` });
    if (error) setErro("Não consegui enviar o e-mail agora. Tente de novo."); else setInfo("Enviei um e-mail para trocar a senha. A nova senha vale no SPY e na Aurora.");
  };
  const oauth = async (provider: "google" | "azure") => {
    if (!supabase) return; setErro(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin } });
    if (error) setErro(`Entrar com ${provider === "google" ? "Google" : "Microsoft"} ainda não está ligado nesta conta. Use e-mail e senha do SPY.`);
  };
  return (
    <div className="a2"><div className="a2-frame" style={{ overflowY: "auto" }}>
      <form className="a2-form" style={{ paddingTop: "calc(28px + env(safe-area-inset-top))", flex: 1 }} onSubmit={entrar}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, marginBottom: 8 }}>
          <div className="a2-gcard" style={{ width: 84, height: 84, borderRadius: 24 }}><CapivaraPequena tamanho={72} /></div>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>Entrar na Aurora</h1>
          <p className="a2-muted" style={{ margin: 0 }}>Acesse sua conta para continuar.</p>
        </div>
        <div className="a2-field"><label htmlFor="a2e">E-mail</label><div className="a2-inp">{ic(Mail, 18)}<input id="a2e" type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div></div>
        <div className="a2-field"><label htmlFor="a2s">Senha</label><div className="a2-inp">{ic(Lock, 18)}<input id="a2s" type={ver ? "text" : "password"} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
          <button type="button" className="a2-ib" style={{ width: 36, height: 36 }} aria-label={ver ? "Esconder a senha" : "Mostrar a senha"} onClick={() => setVer((v) => !v)}>{ic(ver ? EyeOff : Eye, 18)}</button></div></div>
        {erro && <div className="a2-err" style={{ padding: 0 }} role="alert">{erro}</div>}
        {info && <div className="a2-muted" role="status">{info}</div>}
        <Botao type="submit" disabled={env}>{env ? "Entrando…" : "Entrar"}</Botao>
        <Botao type="button" t="t" className="a2-ul" onClick={esqueci}>Esqueci minha senha</Botao>
        <div className="a2-or">ou</div>
        <Botao type="button" t="s" onClick={() => void oauth("google")}>Continuar com Google</Botao>
        <Botao type="button" t="s" onClick={() => void oauth("azure")}>Continuar com Microsoft</Botao>
      </form>
    </div></div>
  );
}
