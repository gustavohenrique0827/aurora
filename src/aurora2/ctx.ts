import { createContext, useContext } from "react";
import type { Perfil } from "../lib/dados";
import type { Dados2 } from "./dados2";
import type { Estado } from "./Capivara";

export type TelaId = "splash" | "perfil" | "empresas" | "conectar" | "inicio" | "conversa" | "conversas" | "voz" | "radar" | "oportunidade" | "analises" | "tarefas" | "automacoes" | "mais" | "agentes" | "playbooks" | "memoria" | "conexoes" | "uso" | "avisos" | "tarefa" | "conta" | "beneficios" | "equipe" | "empresa" | "leads" | "lead" | "propostas" | "proposta" | "reunioes" | "reuniao" | "clientes" | "cliente" | "contratos" | "contrato" | "conteudos" | "conteudo" | "implementacoes" | "implementacao" | "financeiro" | "campanhas" | "campanha" | "previsao";
export type Acao = { nome: string; fazer: string; p?: any };
export type Bloco =
  | { k: "kpis"; itens: { v: string; l: string }[] }
  | { k: "grafico"; titulo: string; barras: { n: string; v: number }[] }
  | { k: "acoes"; itens: Acao[] }
  | { k: "aprovacao" }
  | { k: "config" } | { k: "conexao" } | { k: "memoria" } | { k: "uso" } | { k: "agentes" } | { k: "empresa" }
  | { k: "tabela"; cols: string[]; linhas: string[][] }
  | { k: "chips"; itens: string[] };
export interface Msg { id: string; role: "user" | "aurora"; texto: string; blocos?: Bloco[]; estado?: Estado; novo?: boolean; ts?: number }
export interface Aviso { id: string; tipo: "aprovacao" | "insight" | "aviso" | "tarefa"; titulo: string; texto: string; quando?: string; gravidade?: string; ref?: string; lido: boolean }
export interface PrefNotif { aprovacao: boolean; insight: boolean; aviso: boolean; silencio: boolean }
export interface Conversa { id: string; titulo: string; msgs: Msg[]; canal: "App" | "WhatsApp"; ts: number; assunto?: string }
export interface Cfg { alertaRisco: boolean; resumoDiario: boolean; repescagem: boolean; aprovacaoObrigatoria: true }
export type Papel = "proprietario" | "gestor" | "vendedor" | "consultor";

export interface A2 {
  perfil: Perfil; dados: Dados2; recarregarDados: () => void; tarefas: any[]; recarregarTarefas: () => void;
  papel: Papel | null; definirPapel: (p: Papel) => void;
  ir: (t: TelaId, p?: any) => void; voltar: () => void; aba: (t: TelaId) => void; param: any;
  conv: Conversa; conversas: Conversa[]; ocupado: boolean; erro: string | null;
  enviar: (t: string) => void; enviarNova: (t: string) => void; enviarPrincipal: (t: string) => void; abrirPrincipal: () => void; menu: boolean; podeVoltar: boolean; largo: boolean; telaId: TelaId; cheia: boolean; irChat: () => void; npref: PrefNotif; mudarNpref: (p: Partial<PrefNotif>) => void; dispensar: (id: string) => void; limparAvisos: () => void; abrirAviso: (id: string) => void; reunioes: any[]; avisos: Aviso[]; naoLidos: number; lerAviso: (id: string) => void; lerTodos: () => void; notif: "ativas" | "pedir" | "bloqueada" | "indisponivel"; ativarNotif: () => void; abrirMenu: () => void; fecharMenu: () => void; fazer: (a: Acao) => void; abrirAssunto: (id: string) => void; novaConversa: () => void; abrirConversa: (id: string) => void; apagarConversa: (id: string) => void; renomearConversa: (id: string, titulo: string) => void;
  cfg: Cfg; mudarCfg: (k: keyof Cfg, v: boolean) => void;
  aviso: (m: string) => void; sair: () => void;
  apro: { id: string; d: any } | null; abrirAprovacao: (id?: string) => void; fecharAprovacao: () => void; aprovarEnviar: () => void;
  tema: "claro" | "escuro"; mudarTema: (t: "claro" | "escuro") => void;
}
export const Ctx = createContext<A2>(null as any);
export const useA2 = () => useContext(Ctx);
