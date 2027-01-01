import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { supabase, SPY_URL } from "../lib/supabase";
import { AuroraMascote } from "../components/AuroraMascote";
import { usePrefs } from "../lib/preferencias";
import "../aurora-app.css";

const CHAVE_EMAIL = "aurora_app_email";

/** Entrada com o MESMO e-mail e senha do SPY (mesmo projeto Supabase): quem entra no SPY entra aqui. */
export default function Login() {
  const { prefs } = usePrefs();
  const [email, setEmail] = useState(() => { try { return localStorage.getItem(CHAVE_EMAIL) ?? ""; } catch { return ""; } });
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);


  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) { setErro("O app não está configurado (faltam as chaves do Supabase)."); return; }
    setEnviando(true); setErro(null); setInfo(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) {
      const m = error.message.toLowerCase();
      setErro(m.includes("invalid") ? "E-mail ou senha incorretos. Use os mesmos do SPY."
        : m.includes("confirm") ? "Confirme seu e-mail antes de entrar."
        : m.includes("rate") || m.includes("too many") ? "Muitas tentativas. Espere um minuto e tente de novo."
        : "Não consegui entrar agora. Tente de novo.");
    } else { try { localStorage.setItem(CHAVE_EMAIL, email.trim()); } catch { /* sem armazenamento: segue */ } }
    setEnviando(false);
  };

  const esqueci = async () => {
    if (!supabase) return;
    if (!email.trim()) { setErro("Digite seu e-mail acima e toque em \"Esqueci a senha\"."); return; }
    setErro(null);
    // A troca de senha é feita no SPY: é a mesma conta, então a senha nova vale nos dois.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${SPY_URL}/redefinir-senha` });
    if (error) setErro("Não consegui enviar o e-mail agora. Tente de novo."); else setInfo("Enviei um e-mail para você trocar a senha. A nova senha vale no SPY e na Aurora.");
  };

  return (
    <div className="aa-login">
      <form onSubmit={entrar}>
        <div className="aa-login-arte">
          <div className="aa-avatar" style={{ width: 200, height: 200 }}><AuroraMascote modo="idle" size={200} /></div>
          <h1>{prefs.nome}</h1>
          <span className="aa-sub">{prefs.subtitulo}</span>
        </div>
        <div className="aa-login-campos">
          <input type="email" autoComplete="username" inputMode="email" placeholder="E-mail do SPY" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <div className="aa-pass">
            <input type={ver ? "text" : "password"} autoComplete="current-password" placeholder="Senha do SPY" value={senha} onChange={(e) => setSenha(e.target.value)} required />
            <button type="button" className="aa-eye" aria-label={ver ? "Esconder a senha" : "Mostrar a senha"} onClick={() => setVer((v) => !v)}>{ver ? <EyeOff size={20} /> : <Eye size={20} />}</button>
          </div>
          {erro && <div className="aa-err" role="alert">{erro}</div>}
          {info && <div className="aa-ok" role="status">{info}</div>}
          <button type="submit" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
          <button type="button" className="aa-link" onClick={esqueci}>Esqueci a senha</button>
          <div className="aa-login-spy"><img src="/spy-icon.png" alt="" /> Mesma conta do SPY: e-mail e senha iguais</div>
        </div>
      </form>
    </div>
  );
}
