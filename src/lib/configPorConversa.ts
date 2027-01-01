import { CORES, type Prefs } from "./preferencias";
import { fusoDoAparelho } from "./tempo";

/**
 * Configuração da Aurora por conversa: entende frases como "me chama de Gu", "muda a cor para azul" ou "fuso de Manaus"
 * e conduz a conversa de boas-vindas. Tudo roda no aparelho (nada disso vai para a IA nem para o servidor do SPY).
 * Só reconhece frases curtas e claras de configuração; qualquer outra coisa segue normalmente para a Aurora.
 */

/** minúsculas, sem acento, sem pontuação das pontas, espaços simples (o tamanho do texto não muda: dá para fatiar o original). */
export function normalizar(t: string): string {
  return t.normalize("NFC").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
const limpo = (t: string) => normalizar(t).replace(/[.!,;:…\s]+$/g, "").replace(/^[\s,]+/, "");

export interface FusoInfo { id: string; nome: string; apelidos: string[] }
export const FUSOS: FusoInfo[] = [
  { id: "America/Sao_Paulo", nome: "Brasília (SP, RJ, MG, Sul, GO, DF, ES)", apelidos: ["brasilia", "sao paulo", "rio de janeiro", "belo horizonte", "minas gerais", "curitiba", "florianopolis", "porto alegre", "goiania", "vitoria", "distrito federal"] },
  { id: "America/Manaus", nome: "Manaus (AM, RR)", apelidos: ["manaus", "amazonas", "boa vista", "roraima"] },
  { id: "America/Cuiaba", nome: "Cuiabá (MT)", apelidos: ["cuiaba", "mato grosso"] },
  { id: "America/Campo_Grande", nome: "Campo Grande (MS)", apelidos: ["campo grande", "mato grosso do sul"] },
  { id: "America/Fortaleza", nome: "Fortaleza (CE, RN, PI, MA, PB)", apelidos: ["fortaleza", "ceara", "natal", "teresina", "sao luis", "maranhao", "joao pessoa", "paraiba"] },
  { id: "America/Recife", nome: "Recife (PE, AL)", apelidos: ["recife", "pernambuco", "maceio", "alagoas"] },
  { id: "America/Bahia", nome: "Salvador (BA, SE)", apelidos: ["salvador", "bahia", "aracaju", "sergipe"] },
  { id: "America/Belem", nome: "Belém (PA, AP, TO)", apelidos: ["belem", "macapa", "amapa", "palmas", "tocantins"] },
  { id: "America/Porto_Velho", nome: "Porto Velho (RO)", apelidos: ["porto velho", "rondonia"] },
  { id: "America/Rio_Branco", nome: "Rio Branco (AC)", apelidos: ["rio branco", "acre"] },
  { id: "America/Noronha", nome: "Fernando de Noronha", apelidos: ["noronha"] },
  // fora do Brasil (o app já usa o fuso do aparelho; estes servem para quem quer fixar outro)
  { id: "Europe/Lisbon", nome: "Lisboa (Portugal)", apelidos: ["lisboa", "portugal", "porto"] },
  { id: "Europe/London", nome: "Londres (Reino Unido)", apelidos: ["londres", "reino unido", "inglaterra"] },
  { id: "Europe/Madrid", nome: "Madri (Espanha)", apelidos: ["madri", "madrid", "espanha", "barcelona"] },
  { id: "Europe/Paris", nome: "Paris (França)", apelidos: ["paris", "franca"] },
  { id: "Europe/Rome", nome: "Roma (Itália)", apelidos: ["roma", "italia", "milao"] },
  { id: "Europe/Berlin", nome: "Berlim (Alemanha)", apelidos: ["berlim", "alemanha"] },
  { id: "America/New_York", nome: "Nova York / Miami (EUA, costa leste)", apelidos: ["nova york", "new york", "miami", "orlando", "boston", "costa leste"] },
  { id: "America/Chicago", nome: "Chicago / Texas (EUA, centro)", apelidos: ["chicago", "texas", "dallas", "houston"] },
  { id: "America/Los_Angeles", nome: "Los Angeles (EUA, costa oeste)", apelidos: ["los angeles", "california", "sao francisco", "san francisco", "costa oeste"] },
  { id: "America/Toronto", nome: "Toronto (Canadá)", apelidos: ["toronto", "canada"] },
  { id: "America/Argentina/Buenos_Aires", nome: "Buenos Aires (Argentina)", apelidos: ["buenos aires", "argentina"] },
  { id: "America/Asuncion", nome: "Assunção (Paraguai)", apelidos: ["assuncao", "paraguai", "ciudad del este"] },
  { id: "America/Montevideo", nome: "Montevidéu (Uruguai)", apelidos: ["montevideu", "uruguai"] },
  { id: "America/Santiago", nome: "Santiago (Chile)", apelidos: ["santiago", "chile"] },
  { id: "Asia/Tokyo", nome: "Tóquio (Japão)", apelidos: ["toquio", "japao"] },
  { id: "Asia/Dubai", nome: "Dubai (Emirados)", apelidos: ["dubai", "emirados"] },
];
export const nomeDoFuso = (id: string) => FUSOS.find((f) => f.id === id)?.nome ?? id.replace(/_/g, " ").split("/").pop() ?? id;

const achaFuso = (n: string): FusoInfo | null => {
  const todos = FUSOS.flatMap((f) => f.apelidos.map((a) => ({ f, a }))).sort((x, y) => y.a.length - x.a.length);
  for (const { f, a } of todos) if (new RegExp(`(^|[^a-z])${a}([^a-z]|$)`).test(n)) return f;
  return null;
};
const achaCor = (n: string): string | null => {
  const m = n.match(/\b(roxo|roxa|lilas|violeta|azul|rosa|pink|verde|turquesa|laranja)\b/);
  if (!m) return null;
  return { roxo: "roxo", roxa: "roxo", lilas: "roxo", violeta: "roxo", azul: "azul", rosa: "rosa", pink: "rosa", verde: "verde", turquesa: "verde", laranja: "laranja" }[m[1]] ?? null;
};
const nomeDaCor = (id: string) => CORES.find((c) => c.id === id)?.nome.toLowerCase() ?? id;

/** Nome digitado pela pessoa: sem aspas, sem ponto final, até 20 caracteres, com ao menos uma letra. */
const NAO_E_NOME = /\b(para|pra|ate|quando|amanha|hoje|ontem|depois|reuniao|tarefa|cliente|lead|email|e-mail|mensagem|whatsapp|proposta|funil|agora|la|as|às)\b/;
const nomeLimpo = (bruto: string, max: number): string | null => {
  const t = bruto.replace(/["“”'`]/g, "").replace(/[.!…]+$/g, "").replace(/\s+/g, " ").trim().slice(0, max).trim();
  if (!/\p{L}/u.test(t) || /\d/.test(t) || t.split(" ").length > 3) return null;
  if (NAO_E_NOME.test(normalizar(t)) || /^(o|a|os|as|um|uma) /i.test(t)) return null;
  return t;
};

export interface Resposta {
  texto: string;
  opcoes?: string[];
  mudancas?: Partial<Prefs>;
  acao?: "desfazer" | "restaurar" | "reiniciar";
  proxima?: Etapa;   // depois desta resposta a Aurora já faz esta pergunta (ex.: "moro fora do país" → em qual cidade?)
}

const VERBO = /\b(muda|mude|mudar|trocar|troca|troque|coloca|coloque|deixa|deixe|quero|usa|use|usar|altera|altere|define|defina|prefiro|gostaria|bota|bote)\b/;
const DESFAZER = ["Desfazer"];

/** Frases de configuração a qualquer momento. Devolve null quando não é configuração (aí o texto vai para a Aurora). */
export function comando(texto: string, p: Prefs): Resposta | null {
  const o = texto.normalize("NFC").trim();
  if (!o || o.length > 90 || o.includes("?")) return null;
  const n = normalizar(o);
  const nl = limpo(o);

  if (/^(desfaz|desfazer|volta|voltar|cancela|cancelar)( isso| a ultima mudanca| a mudanca)?$/.test(nl)) return { texto: "", acao: "desfazer" };
  if (/^(restaura|restaurar|reseta|resetar|volta|voltar)\s+(?:(?:tudo|o|ao|pro|para|a|as|padrao|padroes|configuracoes)\s*)+$/.test(nl) && /padrao|padroes|tudo/.test(nl)) return { texto: "", acao: "restaurar" };
  if (/^(configurar|configuracao|vamos configurar|quero configurar|refazer( a)? configuracao|refazer as configuracoes|comecar a configuracao)$/.test(nl)) return { texto: "", acao: "reiniciar" };
  if (/^(minhas )?(configuracoes|preferencias)( atuais)?$/.test(nl) || nl === "como estou configurado") {
    return { texto: resumo(p), opcoes: ["Refazer a configuração"] };
  }
  if (/^(ajuda|o que voce configura|o que posso configurar|o que da para configurar|comandos)$/.test(nl)) return { texto: ajuda(), opcoes: ["Refazer a configuração"] };

  // como a Aurora chama a pessoa
  let m = nl.match(/^(?:(?:pode|por favor)\s+)*me\s+(?:chama|chame|chamar)(?:\s+(?:de|por))?\s+(.+)$/) ?? nl.match(/^meu (?:nome|apelido)\s+(?:e|eh|sera)\s+(.+)$/);
  if (m && !/^(de |por )$/.test(m[1])) {
    const ini = nl.length - m[1].length;
    const nome = nomeLimpo(o.slice(ini, ini + m[1].length), 20);
    if (nome) return { texto: `Combinado! A partir de agora eu te chamo de ${nome}.`, mudancas: { chamar: nome }, opcoes: DESFAZER };
  }
  // o que a pessoa faz
  m = nl.match(/^(?:eu\s+)?(?:trabalho\s+(?:com|como|em)|sou|minha funcao e|atuo\s+(?:com|como|em))\s+(.+)$/);
  if (m && m[1].split(" ").length <= 5 && !/\d/.test(m[1])) {
    const ini = nl.length - m[1].length; const f = nomeLimpo(o.slice(ini, ini + m[1].length), 40);
    if (f) return { texto: `Anotado: você trabalha com ${f}.`, mudancas: { funcao: f }, opcoes: DESFAZER };
  }
  // nome da própria assistente
  m = nl.match(/^(?:(?:a partir de agora|agora)\s+)?(?:seu nome (?:agora )?(?:e|sera|vai ser)|(?:voce|vc) (?:agora )?(?:se chama|vai se chamar|e a)|(?:vou|vamos|quero|quer) te chamar de|te chamo de|(?:muda|mude|troca|troque|altera|altere) (?:o )?seu nome (?:para|pra))\s+(.+)$/);
  if (m) {
    const ini = nl.length - m[1].length;
    const nome = nomeLimpo(o.slice(ini, ini + m[1].length), 14);
    if (nome) return { texto: `Adorei! Agora me chamo ${nome}.`, mudancas: { nome }, opcoes: DESFAZER };
  }
  m = nl.match(/^(?:muda|mude|troca|troque|altera|altere)\s+(?:o\s+)?(?:seu\s+)?(?:subtitulo|slogan)\s+(?:para|pra)\s+(.+)$/);
  if (m) {
    const ini = nl.length - m[1].length;
    const sub = nomeLimpo(o.slice(ini, ini + m[1].length), 32);
    if (sub) return { texto: `Pronto, o subtítulo agora é "${sub}".`, mudancas: { subtitulo: sub }, opcoes: DESFAZER };
  }
  // cor
  const cor = achaCor(n);
  if (cor && (/\b(cor|tema|visual|app|aplicativo|sistema|tudo)\b/.test(n) || VERBO.test(n))) {
    return { texto: `Feito! Agora o app está em ${nomeDaCor(cor)}.`, mudancas: { cor }, opcoes: DESFAZER };
  }
  // aparência: claro, escuro ou automático
  if (/\b(modo|tema|aparencia|fundo|visual|app|aplicativo|tela|interface)\b/.test(n) || (VERBO.test(n) && n.split(/\s+/).length <= 4)) {
    if (/\b(escuro|noturno|dark)\b/.test(n)) return { texto: "Pronto, modo escuro ligado.", mudancas: { tema: "escuro" }, opcoes: DESFAZER };
    if (/\b(claro|branco|light)\b/.test(n) && !/\b(roxo|azul|rosa|verde|laranja)\b/.test(n)) return { texto: "Pronto, modo claro ligado.", mudancas: { tema: "claro" }, opcoes: DESFAZER };
    if (/\bautomatic[oa]\b|\b(do|de)\s+(aparelho|celular|sistema)\b/.test(n) && /\b(modo|tema|aparencia)\b/.test(n)) return { texto: "Certo! A aparência agora acompanha o seu aparelho: clara de dia, escura à noite, se ele estiver assim.", mudancas: { tema: "auto" }, opcoes: DESFAZER };
  }
  // mora fora do país: só então perguntamos o fuso
  if (/\b(moro|estou|to|vivo|resido|fico|mudei|mudando)\b/.test(n) && /\b(fora do (pais|brasil)|exterior|outro pais|gringa)\b/.test(n)) {
    return { texto: "Entendi! Em qual cidade ou país você está? Assim ajusto as datas e horários para o seu relógio.", proxima: "fuso", opcoes: ["Lisboa", "Nova York", "Londres", "Usar o do meu aparelho", PULAR] };
  }
  // fuso
  if (/\b(fuso|horario|hora)\b.*\b(aparelho|celular|computador|dispositivo|automatico)\b/.test(n)) {
    const id = fusoDoAparelho();
    return { texto: `Pronto! Uso o fuso do seu aparelho (${nomeDoFuso(id)}).`, mudancas: { fuso: id }, opcoes: DESFAZER };
  }
  if (/\b(fuso|horario|hora|estou|moro|fico|to|sou)\b/.test(n)) {
    const f = achaFuso(n);
    if (f && (/\b(fuso|horario|hora)\b/.test(n) || /\b(estou|moro|fico|to|sou)\s+(em|de|na|no|da|do)\b/.test(n))) {
      return { texto: `Certo! Agora uso o horário de ${f.nome}. As datas e horas do Checklist e das reuniões já seguem esse fuso.`, mudancas: { fuso: f.id }, opcoes: DESFAZER };
    }
  }
  // formato de hora
  m = n.match(/\b(24|12)\s*(?:h|hs|horas?)\b/);
  if (m && /\b(formato|hora|horas|horario|relogio|usa|use|usar|quero|prefiro|mostra|mostre|coloca|deixa)\b/.test(n)) {
    const h24 = m[1] === "24";
    return { texto: h24 ? "Pronto! Horários no formato 24 horas (14:30)." : "Pronto! Horários no formato 12 horas (02:30 PM).", mudancas: { hora24: h24 }, opcoes: DESFAZER };
  }
  // densidade das listas
  if (/\b(compact[oa]s?|dens[oa]s?)\b/.test(n) && (VERBO.test(n) || /\b(modo|lista|listas|visual|layout)\b/.test(n))) {
    return { texto: "Pronto, deixei as listas mais compactas.", mudancas: { densidade: "compacto" }, opcoes: DESFAZER };
  }
  if (/\b(confortavel|confortaveis|espacad[oa]s?|espacos[oa]s?|normal)\b/.test(n) && (VERBO.test(n) || /\b(modo|lista|listas|visual|layout)\b/.test(n))) {
    return { texto: "Pronto, as listas voltaram ao espaçamento confortável.", mudancas: { densidade: "confortavel" }, opcoes: DESFAZER };
  }
  // tela inicial
  m = n.match(/\b(?:abr(?:a|ir|e)|inici(?:ar|e)|comec(?:ar|e))\b.*\b(?:no|na|nas|nos|em|pelo|pela|com)\s+(?:o\s+|a\s+|as\s+|os\s+)?(checklist|ideias|conversa|chat|tarefas)\b/);
  if (m) {
    const t = m[1] === "checklist" || m[1] === "tarefas" ? "checklist" : m[1] === "ideias" ? "ideias" : "chat";
    return { texto: `Combinado! Da próxima vez o app abre ${t === "chat" ? "na conversa" : t === "checklist" ? "no Checklist" : "nas Ideias"}.`, mudancas: { telaInicial: t }, opcoes: DESFAZER };
  }
  return null;
}

export function resumo(p: Prefs): string {
  return [
    "Suas configurações agora:",
    `• Eu me chamo ${p.nome}${p.subtitulo ? ` (${p.subtitulo})` : ""}`,
    `• Eu te chamo de ${p.chamar || "(ainda não escolhido)"}${p.funcao ? `, e você trabalha com ${p.funcao}` : ""}`,
    `• Cor: ${nomeDaCor(p.cor)}, aparência ${p.tema === "auto" ? "automática (do aparelho)" : p.tema === "claro" ? "clara" : "escura"}`,
    `• Fuso: ${nomeDoFuso(p.fuso)}, horário ${p.hora24 ? "24 horas" : "12 horas"}`,
    `• Listas: ${p.densidade === "compacto" ? "compactas" : "confortáveis"}`,
    `• Ao abrir: ${p.telaInicial === "chat" ? "conversa" : p.telaInicial === "checklist" ? "Checklist" : "Ideias"}`,
  ].join("\n");
}
export function ajuda(): string {
  return [
    "Posso mudar isto só com uma frase:",
    "• \"Me chama de Gu\"",
    "• \"Seu nome agora é Luna\"",
    "• \"Muda a cor para azul\" (roxo, azul, rosa, verde ou laranja)",
    "• \"Modo claro\", \"modo escuro\" ou \"tema automático\"",
    "• \"Fuso de Manaus\" ou \"Usar o fuso do meu aparelho\"",
    "• \"Usar horário de 12 horas\" ou \"24 horas\"",
    "• \"Deixa as listas compactas\"",
    "• \"Abrir no Checklist\"",
    "• \"Minhas configurações\", \"Desfazer\" ou \"Restaurar o padrão\"",
  ].join("\n");
}

// ── conversa de boas-vindas ──
export type Etapa = "chamar" | "funcao" | "nomeia" | "cor" | "tema" | "fuso" | "tela";
export const ORDEM: Etapa[] = ["chamar", "funcao", "nomeia", "cor", "tema", "tela"];
export const PULAR = "Pular por agora";

const FUNCOES = ["Vendas", "Gestão da equipe", "Dono(a) da empresa", "Marketing", "Financeiro"];
export function pergunta(e: Etapa, primeiroNomeSpy: string, nomeIA = "Aurora"): { texto: string; opcoes: string[] } {
  const i = ORDEM.indexOf(e);
  const passo = i >= 0 ? `Passo ${i + 1} de ${ORDEM.length} · ` : "";
  switch (e) {
    case "chamar": return { texto: `${passo}Como você quer que eu te chame?`, opcoes: [...(primeiroNomeSpy ? [primeiroNomeSpy] : []), PULAR] };
    case "funcao": return { texto: `${passo}O que você faz no dia a dia? Assim eu falo a sua língua e guardo isso no seu perfil.`, opcoes: [...FUNCOES, PULAR] };
    case "nomeia": return { texto: `${passo}E como você quer me chamar? Posso continuar ${nomeIA} ou ter o nome que você preferir.`, opcoes: [`Manter ${nomeIA}`, PULAR] };
    case "cor": return { texto: `${passo}Qual cor você prefere para o app? Já aplico para você ver.`, opcoes: [...CORES.map((c) => c.nome), PULAR] };
    case "tema": return { texto: `${passo}Prefere o app claro, escuro ou que acompanhe o seu aparelho?`, opcoes: ["Escuro", "Claro", "Automático", PULAR] };
    case "tela": return { texto: `${passo}Quando abrir o app, o que quer ver primeiro?`, opcoes: ["Conversa", "Checklist", "Ideias", PULAR] };
    case "fuso": return { texto: "Em qual cidade ou país você está?", opcoes: ["Lisboa", "Nova York", "Londres", "Usar o do meu aparelho", PULAR] };
  }
}

export type ResultadoEtapa =
  | { tipo: "ok"; mudancas: Partial<Prefs>; eco: string }
  | { tipo: "pular" }
  | { tipo: "repetir"; dica: string }
  | { tipo: "desvio" };

/** Interpreta a resposta da pessoa à pergunta da etapa. "desvio" = ela perguntou outra coisa: a conversa de boas-vindas encerra e a pergunta vai para a Aurora. */
export function responder(e: Etapa, texto: string, p: Prefs): ResultadoEtapa {
  const o = texto.normalize("NFC").trim();
  const nl = limpo(o);
  if (/^(pular|pula|depois|mais tarde|agora nao|tanto faz|pode deixar|deixa assim|sem preferencia|nao quero|nao precisa)( por agora| isso| essa)?$/.test(nl)) return { tipo: "pular" };
  const longo = o.length > 60 || nl.split(" ").length > 8 || o.includes("?");
  switch (e) {
    case "chamar": {
      if (longo) return { tipo: "desvio" };
      const m = nl.match(/^(?:pode\s+)?me\s+(?:chama|chame|chamar)(?:\s+(?:de|por))?\s+(.+)$/) ?? nl.match(/^meu (?:nome|apelido)\s+(?:e|eh)\s+(.+)$/);
      const bruto = m ? o.slice(nl.length - m[1].length, nl.length) : o;
      if (!m && nl.split(" ").length > 3) return { tipo: "desvio" };
      const nome = nomeLimpo(bruto, 20);
      return nome ? { tipo: "ok", mudancas: { chamar: nome }, eco: `Prazer, ${nome}!` } : { tipo: "repetir", dica: "Não entendi o nome. Pode escrever só como quer ser chamado?" };
    }
    case "cor": {
      const c = achaCor(normalizar(o));
      if (c) return { tipo: "ok", mudancas: { cor: c }, eco: `Ficou ${nomeDaCor(c)}.` };
      return longo ? { tipo: "desvio" } : { tipo: "repetir", dica: "Escolha uma das cores: roxo, azul, rosa, verde-água ou laranja." };
    }
    case "tema": {
      if (/escur|noturn|dark/.test(nl)) return { tipo: "ok", mudancas: { tema: "escuro" }, eco: "Modo escuro." };
      if (/clar|branc|light/.test(nl)) return { tipo: "ok", mudancas: { tema: "claro" }, eco: "Modo claro." };
      if (/auto|aparelho|celular|sistema/.test(nl)) return { tipo: "ok", mudancas: { tema: "auto" }, eco: "A aparência vai acompanhar o seu aparelho." };
      return longo ? { tipo: "desvio" } : { tipo: "repetir", dica: "Escolha Escuro, Claro ou Automático." };
    }
    case "fuso": {
      if (/\b(aparelho|celular|computador|dispositivo|automatico)\b/.test(nl)) { const id = fusoDoAparelho(); return { tipo: "ok", mudancas: { fuso: id }, eco: `Uso o fuso do seu aparelho (${nomeDoFuso(id)}).` }; }
      const f = achaFuso(normalizar(o));
      if (f) return { tipo: "ok", mudancas: { fuso: f.id }, eco: `Horário de ${f.nome}.` };
      return longo ? { tipo: "desvio" } : { tipo: "repetir", dica: "Não reconheci essa cidade. Toque em uma das opções, diga sua capital ou escolha \"Usar o do meu aparelho\"." };
    }
    case "funcao": {
      if (o.length > 60 || nl.split(" ").length > 6 || o.includes("?")) return { tipo: "desvio" };
      const m = nl.match(/^(?:eu\s+)?(?:trabalho\s+(?:com|como|em)|sou|atuo\s+(?:com|como|em))\s+(.+)$/);
      const f = nomeLimpo(m ? o.slice(nl.length - m[1].length, nl.length) : o, 40);
      return f ? { tipo: "ok", mudancas: { funcao: f }, eco: `Anotado: ${f}.` } : { tipo: "repetir", dica: "Pode escolher uma das opções ou escrever em poucas palavras, por exemplo: vendas, marketing." };
    }
    case "nomeia": {
      if (/^(manter|manter a?\s?\w+|mantem|continua|pode continuar|fica assim|esta bom|ta bom|aurora)$/.test(nl) || /^manter /.test(nl)) return { tipo: "ok", mudancas: {}, eco: `Continuo sendo ${p.nome || "a Aurora"}.` };
      if (o.length > 40 || nl.split(" ").length > 6 || o.includes("?")) return { tipo: "desvio" };
      const m = nl.match(/^(?:pode ser|seu nome (?:e|sera)|te chamo de|quero te chamar de|vou te chamar de|(?:voce )?(?:se chama|vai se chamar))\s+(.+)$/);
      const nome = nomeLimpo(m ? o.slice(nl.length - m[1].length, nl.length) : o, 14);
      return nome ? { tipo: "ok", mudancas: { nome }, eco: `Adorei! Agora me chamo ${nome}.` } : { tipo: "repetir", dica: "Escolha um nome curto, de até 14 letras, ou toque em manter." };
    }
    case "tela": {
      if (/checklist|tarefa/.test(nl)) return { tipo: "ok", mudancas: { telaInicial: "checklist" }, eco: "Vou abrir no Checklist." };
      if (/ideia/.test(nl)) return { tipo: "ok", mudancas: { telaInicial: "ideias" }, eco: "Vou abrir nas Ideias." };
      if (/conversa|chat|falar/.test(nl)) return { tipo: "ok", mudancas: { telaInicial: "chat" }, eco: "Vou abrir na conversa." };
      return longo ? { tipo: "desvio" } : { tipo: "repetir", dica: "Escolha Conversa, Checklist ou Ideias." };
    }
  }
}

export const boasVindas = (nomeSpy: string, nomeIA: string) =>
  `Oi${nomeSpy ? `, ${nomeSpy}` : ""}! Eu sou a ${nomeIA}. Antes de começar, vamos deixar tudo do seu jeito? São só 6 perguntinhas rápidas, e depois você muda o que quiser falando comigo.`;

export const fechamento = (p: Prefs, pulou: boolean) =>
  `${pulou ? "Tudo bem, a gente ajusta depois." : `Tudo pronto${p.chamar ? `, ${p.chamar}` : ""}!`} Para mudar qualquer coisa é só me pedir, por exemplo: "muda a cor para azul", "me chama de Gu" ou "fuso de Manaus". Digite "ajuda" para ver tudo que eu sei configurar. Agora me diga: como posso te ajudar?`;
