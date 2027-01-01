import { useCallback, useRef } from "react";

/**
 * Voz da Aurora: entrada por microfone (reconhecimento de voz do navegador) e saída de áudio (toca o audioBase64 que a
 * Aurora manda de volta).
 *
 * Captação e transcrição:
 *  - aguenta pausas: só encerra depois de ~1,7 s de silêncio (e não na primeira pausa para respirar);
 *  - monta o texto a partir da lista completa de resultados a cada evento, sem duplicar quando o Chrome do Android repete o trecho anterior;
 *  - ao tocar para parar, usa também o que ainda estava "provisório", para não perder a frase;
 *  - arruma a frase (maiúscula inicial, "?" em perguntas) e entrega uma vez só;
 *  - erros viram mensagens claras (microfone bloqueado, sem microfone, sem conexão, não ouvi nada);
 *  - mede o volume do microfone (fora do iPhone, onde disputaria o áudio com o reconhecimento) para mostrar que está captando.
 */

export type ErroDeVoz = "permissao" | "sem-microfone" | "rede" | "silencio" | "indisponivel";

export const MENSAGEM_DE_ERRO_DE_VOZ: Record<ErroDeVoz, string> = {
  permissao: "O microfone está bloqueado. Libere o acesso nas permissões do navegador e tente de novo.",
  "sem-microfone": "Não encontrei um microfone neste aparelho.",
  rede: "Sem conexão para transcrever a voz. Confira a internet ou digite a mensagem.",
  silencio: "Não ouvi nada. Toque no microfone e fale de novo.",
  indisponivel: "O reconhecimento de voz falhou. Tente de novo ou digite a mensagem.",
};

const PAUSA_FINAL_MS = 1700;       // silêncio depois da última palavra que encerra a fala
const SEM_FALA_MS = 9000;          // ninguém falou nada desde que abriu
const LIMITE_MS = 60000;           // trava de segurança
const PERGUNTA = /^(quais?|qual|quando|quanto|quantos?|quantas?|como|onde|quem|por ?que|porque|o que|que|será|tem|há|existe|posso|pode|consegue|devo|vale)\b/i;

/** Arruma o texto ditado: espaços, maiúscula inicial e "?" nas perguntas óbvias. */
export function limparTranscricao(bruto: string): string {
  let t = bruto.replace(/\s+/g, " ").trim();
  if (!t) return "";
  t = t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1);
  if (!/[.!?…]$/.test(t) && PERGUNTA.test(t)) t += "?";
  return t;
}

export function useAuroraVoice(onFinalTranscript: (text: string) => void) {
  const recognitionRef = useRef<any>(null);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const encerrarRef = useRef<(() => void) | null>(null);
  const medidorRef = useRef<{ parar: () => void } | null>(null);
  const sessaoRef = useRef(0);

  const isVoiceInputSupported = () =>
    !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const getPlaybackEl = useCallback(() => {
    if (!playbackRef.current) playbackRef.current = new Audio();
    return playbackRef.current;
  }, []);

  /**
   * Política de autoplay do navegador só libera <audio>.play() dentro de um gesto do usuário.
   * A resposta da Aurora chega async, bem depois do clique — então "destravamos" o áudio aqui,
   * no próprio clique do microfone, com um play+pause mudo e silencioso.
   */
  const primeAudio = useCallback(() => {
    const el = getPlaybackEl();
    const wasMuted = el.muted;
    el.muted = true;
    el.src = "data:audio/mpeg;base64,//uQxAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAACcQCA";
    void el
      .play()
      .catch(() => undefined)
      .finally(() => {
        el.pause();
        el.muted = wasMuted;
      });
  }, [getPlaybackEl]);

  /** Medidor de volume do microfone (0 a 1), com cancelamento de eco e ruído ligados. Falha em silêncio. */
  const iniciarMedidor = useCallback((onLevel: (n: number) => void) => {
    medidorRef.current?.parar();
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios || !navigator.mediaDevices?.getUserMedia) return;
    let vivo = true, stream: MediaStream | null = null, ctx: AudioContext | null = null, timer = 0;
    const parar = () => {
      vivo = false; window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close().catch(() => undefined);
      onLevel(0);
    };
    medidorRef.current = { parar };
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then((s) => {
      if (!vivo) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      ctx = new AC();
      const an = ctx.createAnalyser(); an.fftSize = 512;
      ctx.createMediaStreamSource(s).connect(an);
      const buf = new Uint8Array(an.fftSize);
      timer = window.setInterval(() => {
        an.getByteTimeDomainData(buf);
        let soma = 0;
        for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; soma += v * v; }
        onLevel(Math.min(1, Math.sqrt(soma / buf.length) * 5));
      }, 70);
    }).catch(() => undefined);
  }, []);

  const stopPushToTalk = useCallback(() => {
    if (encerrarRef.current) encerrarRef.current();
    else recognitionRef.current?.stop();
  }, []);

  const startPushToTalk = useCallback(
    (onStart: () => void, onEnd: () => void, onInterim: (text: string) => void, onError?: (e: ErroDeVoz) => void, onLevel?: (n: number) => void) => {
      const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!Ctor) return;

      primeAudio();
      if (recognitionRef.current) { try { recognitionRef.current.abort(); } catch { /* já parado */ } }

      const minha = ++sessaoRef.current;
      const recognition = new Ctor();
      recognition.lang = "pt-BR";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let finais = "", provisorio = "", falou = false, terminou = false, enviado = false, erro: ErroDeVoz | null = null;
      let timerPausa = 0, timerSemFala = 0, timerLimite = 0;
      const limpaTimers = () => { window.clearTimeout(timerPausa); window.clearTimeout(timerSemFala); window.clearTimeout(timerLimite); };

      // fecha a sessão uma vez só: entrega o texto (se houver), avisa o erro (se houver) e desliga o medidor
      const fechar = () => {
        if (terminou) return;
        terminou = true; limpaTimers();
        if (sessaoRef.current !== minha) return; // já começou outra escuta: não mexe nela
        medidorRef.current?.parar(); medidorRef.current = null; encerrarRef.current = null;
        const texto = limparTranscricao(`${finais} ${provisorio}`);
        if (texto && !enviado) { enviado = true; onFinalTranscript(texto); }
        else if (!texto && erro) onError?.(erro);
        else if (!texto && falou === false) onError?.("silencio");
        onEnd();
      };
      // pede para parar; se o navegador não responder em 1,2 s, fecha por conta própria
      const encerrar = () => {
        limpaTimers();
        try { recognition.stop(); } catch { /* já parado */ }
        window.setTimeout(fechar, 1200);
      };
      encerrarRef.current = encerrar;

      recognition.onstart = () => {
        onStart();
        if (onLevel) iniciarMedidor(onLevel);
        timerSemFala = window.setTimeout(() => { if (!falou) encerrar(); }, SEM_FALA_MS);
        timerLimite = window.setTimeout(encerrar, LIMITE_MS);
      };

      recognition.onresult = (event: any) => {
        // a lista de resultados é cumulativa: remonta tudo a cada evento. No Chrome do Android cada resultado pode vir
        // repetindo o anterior ("resuma" / "resuma o meu dia"): nesse caso o novo substitui o antigo em vez de somar.
        let acc = "", ultimoFinal = "";
        for (let i = 0; i < event.results.length; i++) {
          const r = event.results[i];
          const t = String(r[0]?.transcript ?? "").trim();
          if (!t) continue;
          if (acc && t.toLocaleLowerCase("pt-BR").startsWith(acc.toLocaleLowerCase("pt-BR"))) acc = t;
          else acc = acc ? `${acc} ${t}` : t;
          if (r.isFinal) ultimoFinal = acc;
        }
        finais = ultimoFinal; provisorio = acc.slice(ultimoFinal.length).trim();
        if (acc) falou = true;
        onInterim(limparTranscricao(acc));
        window.clearTimeout(timerSemFala);
        window.clearTimeout(timerPausa);
        timerPausa = window.setTimeout(encerrar, PAUSA_FINAL_MS);
      };

      recognition.onerror = (ev: any) => {
        const e = String(ev?.error || "");
        if (e === "not-allowed" || e === "service-not-allowed") erro = "permissao";
        else if (e === "audio-capture") erro = "sem-microfone";
        else if (e === "network") erro = "rede";
        else if (e === "no-speech") erro = "silencio";
        else if (e !== "aborted") erro = "indisponivel";
      };
      recognition.onend = fechar;

      recognitionRef.current = recognition;
      try { recognition.start(); } catch { erro = "indisponivel"; fechar(); }
    },
    [onFinalTranscript, primeAudio, iniciarMedidor]
  );

  const playAudioBase64 = useCallback(
    (base64: string, onStart: () => void, onEnd: () => void) => {
      if (!base64) return;
      const el = getPlaybackEl();
      el.muted = false;
      el.onplay = onStart;
      el.onended = onEnd;
      el.onerror = onEnd;
      el.src = `data:audio/mpeg;base64,${base64}`;
      void el.play().catch(() => onEnd());
    },
    [getPlaybackEl]
  );

  return { isVoiceInputSupported, startPushToTalk, stopPushToTalk, playAudioBase64, primeAudio };
}
