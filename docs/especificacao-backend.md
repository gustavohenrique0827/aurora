# Aurora 2.0: o que o app precisa do back-end do SPY

Este documento lista o que o app da Aurora (aurora.spycrm.com.br) espera do SPY para ficar completamente ligado a ele. Cada item diz o que a tela faz hoje, o que falta e o formato que o app vai chamar. Quando o endpoint existir, basta informar o endereço e o formato, e a tela é ligada.

## Convenções que o app já usa (mantidas em todos os itens)

- **Autenticação:** cabeçalho `Authorization: Bearer <access_token do Supabase>`, igual aos endpoints atuais (`/api/team/seats`, `/api/admin/team-user`).
- **Chamadas:** o app chama `/api/...` no próprio domínio, e a Vercel reescreve para `www.spycrm.com.br`. Não precisa de CORS extra.
- **Erros:** status HTTP + `{ "error": "texto em português que o app mostra como está" }`. Usar 401 para sessão vencida, 403 para falta de permissão, 409 para conflito ou limite de plano, 422 para dado inválido.
- **Escopo:** toda rota resolve a empresa pelo token. O app nunca envia `tenant_id` como fonte de verdade.
- **Permissão:** respeitar o cargo. Quem tem "restringir aos próprios dados" só age sobre o que já enxerga pelo RLS. Administrador e master não são restringidos.

---

## 1. Mover lead de etapa

**Hoje:** a tela de lead mostra a etapa, mas não deixa mudá-la.

**O que o SPY faz hoje:** `moveLead` (`DataContext.tsx`) grava só `leads.stageId` e, depois de 400 ms, recalcula a nota do lead no navegador (`triggerScoreRecalculation`). Se o destino for `s_qual` num lead SDR, cria uma notificação. Não atualiza `status` nem `pipelineId`.

**Por que um endpoint:** a Aurora poderia gravar `stageId` direto, mas a nota do lead não seria recalculada e o histórico não registraria a mudança. O endpoint centraliza isso no servidor.

```
POST /api/leads/:id/mover
{ "stageId": "<funilId>-<índice>" }

200 { "ok": true, "stageId": "...", "etapa": "Nome da etapa" }
404 lead não encontrado ou fora do escopo da pessoa
422 stageId inexistente nos funis da empresa
```

**Regras:**
- Validar que `stageId` pertence a um funil (`crm_funis`) da mesma empresa do lead.
- Respeitar o escopo "próprios dados" (a RLS de `leads` já faz isso se a escrita usar o token da pessoa).
- Recalcular a nota do lead (o que hoje roda no navegador).
- Registrar uma linha em `lead_activities` ("Moveu de X para Y", `seller` = nome de quem moveu).
- A etapa final de ganho e de perda (`status` Fechado, Perdido, `closed_at`): **decidir** se este endpoint também as trata ou se elas ficam fora da primeira versão. Não localizei onde o SPY grava `closed_at`. Confirmar com quem conhece essa regra.

---

## 2. Anexos

**Hoje:** o botão "+" do chat já abre fotos, câmera e arquivos (até 5 por mensagem, 10 MB cada), mas só arquivos de texto chegam à Aurora, dentro do texto da mensagem. Fotos, vídeos e PDF são aceitos na tela e **não são enviados**. Não existe visualizador nem anexo em lead ou tarefa.

**O que a tela precisa:** anexar arquivo ou foto a um lead, a uma tarefa e à conversa com a Aurora, e abrir o arquivo dentro do app (imagem, PDF).

```
POST /api/anexos            (multipart: arquivo + { entidade, entidadeId })
  entidade: "lead" | "tarefa" | "conversa"
  200 { "id", "nome", "tipo", "tamanho", "criadoEm" }
  413 arquivo maior que o limite    415 tipo não aceito

GET  /api/anexos?entidade=lead&entidadeId=...
  200 [ { "id", "nome", "tipo", "tamanho", "criadoEm", "autor" } ]

GET  /api/anexos/:id/url
  200 { "url": "<URL assinada>", "expiraEm": "<ISO>" }   // URL curta, 5 a 15 min

DELETE /api/anexos/:id
  200 { "ok": true }
```

**Regras:**
- Guardar no Supabase Storage num bucket **privado**. Nunca devolver URL pública permanente.
- Tabela sugerida: `anexos (id, tenant_id, entidade, entidade_id, nome, tipo, tamanho, storage_path, criado_por, created_at, deleted_at)` com RLS por empresa e pelo escopo do lead.
- Limites a definir: tamanho máximo (sugestão 20 MB) e tipos aceitos (imagem, PDF, áudio, planilha, documento).
- Já existe `server/arquivosDaEmpresa.ts` e `arquivos-clientes`. **Verificar se dá para reaproveitar** antes de criar tabela nova.

**Anexos na conversa com a Aurora (o que o "+" do chat precisa):**

Hoje `POST /api/ai/aurora-chat` repassa ao n8n só `{ message, sessionId }`. Para a Aurora ver imagem e PDF:
- Aceitar `multipart/form-data` em `POST /api/ai/aurora-chat` com `message`, `sessionId` e `arquivos[]` (o app manda no máximo 5, de até 10 MB cada), ou enviar antes por `POST /api/anexos` (`entidade: "conversa"`) e mandar só os `anexoIds` no chat.
- Repassar ao n8n imagem e PDF como binário (ou URL assinada curta) para o modelo com visão ler. Tipos que o app envia: `image/*`, `video/*`, `application/pdf`, planilhas e documentos.
- Se o tipo não for aceito, responder `415` com mensagem em português; o app mostra o texto ao usuário.
- Enquanto isso não existir, o app avisa a Aurora de que o arquivo foi anexado mas não pode ser aberto, para ela não inventar o conteúdo.

---

## 3. Criar automação

**Hoje:** a tela de Automações lista o que existe. O botão de criar não tem fluxo.

**Perguntas que só o back-end responde (preciso das respostas para desenhar o passo a passo):**
1. "Automação" no SPY é o quê? `tenant_message_triggers` (disparo de mensagem), as automações de engajamento (`/app/configuracoes/engajamento/automacoes`), os gatilhos da IA, ou workflows no n8n?
2. Quais gatilhos e ações existem hoje? Preciso da lista fechada, para a tela oferecer só o que funciona.
3. A criação passa por aprovação, como os disparos? (A Aurora não envia mensagem em massa sem aprovação.)

```
GET  /api/automacoes/modelos
  200 [ { "id", "nome", "descricao", "gatilhos": [...], "acoes": [...], "camposObrigatorios": [...] } ]

POST /api/automacoes
  { "modeloId", "nome", "gatilho": {...}, "acao": {...}, "ativar": false }
  200 { "id", "status": "rascunho" | "aguardando_aprovacao" }
  422 campos obrigatórios faltando
```

**Regras:** nasce sempre **desligada** ou aguardando aprovação. Nada dispara mensagem sem confirmação de uma pessoa.

---

## 4. Histórico de chats entre aparelhos

**Hoje:** as conversas ficam só no aparelho (`localStorage`, até 40). Trocar de celular ou abrir no computador começa do zero.

**Modelo sugerido (migração, só com ok explícito):**

```
aurora_conversas  (id, tenant_id, user_id, titulo, assunto, canal, criada_em, atualizada_em, apagada_em)
aurora_mensagens  (id, conversa_id, role, texto, blocos jsonb, criada_em)
```

RLS: cada pessoa lê e escreve só as próprias conversas (`user_id = auth.uid()`). A conversa principal tem id fixo por pessoa.

```
GET    /api/aurora/conversas                 → lista (id, titulo, assunto, atualizadaEm), mais recentes primeiro
GET    /api/aurora/conversas/:id/mensagens?antes=<ISO>&limite=50
PUT    /api/aurora/conversas/:id             { titulo?, assunto? }   (cria se não existir: idempotente)
DELETE /api/aurora/conversas/:id             (a principal não pode ser apagada → 409)
```

As mensagens novas já são gravadas por `/api/ai/aurora-chat`. O app precisa que esse endpoint aceite `conversaId` e grave pergunta e resposta na conversa. **Privacidade:** conferir com a regra já registrada de que o SPY não guarda perguntas da Aurora, só contagens. Guardar texto de conversa muda isso. Precisa de decisão e, provavelmente, de aviso na política de privacidade.

---

## 5. Notificação com o app fechado (Web Push)

**Hoje:** o app avisa sozinho só com ele aberto (consulta a cada 60 s). Com o app fechado, nada chega.

**Precisa:**
1. Chaves VAPID (geradas uma vez, guardadas como segredo no servidor; a chave pública vai para o app).
2. Guardar a inscrição de cada aparelho.
3. Um envio no servidor, disparado pelos mesmos eventos que hoje geram aviso na Aurora (aprovação aguardando, item novo do Radar, tarefa com prazo).

```
GET    /api/push/chave-publica     → { "chave": "<VAPID público>" }
POST   /api/push/inscrever         { "endpoint", "keys": { "p256dh", "auth" }, "aparelho": "iPhone" }
DELETE /api/push/inscrever         { "endpoint" }
```

Tabela: `push_inscricoes (id, tenant_id, user_id, endpoint unique, p256dh, auth, aparelho, criada_em, ultimo_envio_em)`.

**Regras de envio:**
- Respeitar as preferências da pessoa por tipo e o "não perturbar 22h às 7h". Hoje isso vive só no aparelho (`a2_np_<uid>`); para o servidor respeitar, o app passa a enviar as preferências junto (`POST /api/push/preferencias`).
- Descartar a inscrição quando o serviço de push devolver 404 ou 410.
- O conteúdo do push não leva dado sensível (nome de cliente, valor). Só um texto curto e a tela de destino (`{ tipo: "abrir", tela }`, que o service worker já entende).
- O iPhone só recebe push com o app **instalado na tela de início** (iOS 16.4 ou mais novo).

---

## 6. Cadastro de conta nova

**Hoje:** só entra quem já tem login no SPY.

**Perguntas:**
1. O cadastro cria empresa nova (tenant + plano de teste) ou só uma pessoa dentro de uma empresa existente?
2. Já existe fluxo de cadastro no SPY (página pública, Stripe, checkout)? Se existir, a Aurora deve só reaproveitá-lo.

```
POST /api/cadastro
{ "nome", "email", "senha", "empresa", "aceiteTermos": true }
  200 { "ok": true, "precisaConfirmarEmail": true }
  409 e-mail já cadastrado
  422 dado inválido
```

**Regras:** validar e-mail, exigir aceite de termos e LGPD, limitar tentativas por IP, confirmar o e-mail antes de liberar o acesso.

---

## 7. Entrada única entre SPY e Aurora (SSO)

**Hoje:** o SPY fica em `www.spycrm.com.br` e a Aurora em `aurora.spycrm.com.br`. São sessões separadas, e a pessoa entra duas vezes.

**Opção simples:** o SPY gera um link de uso único que a Aurora troca por sessão.

```
POST /api/auth/aurora-link           (no SPY, logado)  → { "url": "https://aurora.spycrm.com.br/entrar?c=<código>" }
POST /api/auth/aurora-troca          { "codigo" }      → { "access_token", "refresh_token" }
```

Código de uso único, validade de 60 s, ligado ao usuário. Alternativa: cookie de sessão no domínio `.spycrm.com.br`, mas isso exige mudar como o SPY guarda a sessão, e é mais invasivo.

---

## Ordem sugerida

| # | Item | Esforço | Depende de decisão |
|---|------|---------|--------------------|
| 1 | Mover lead de etapa | baixo | fechamento de lead (ganho e perda) |
| 2 | Anexos | médio | limites e tipos |
| 5 | Push com app fechado | médio | nenhuma técnica |
| 4 | Histórico de chats | médio | privacidade |
| 3 | Criar automação | alto | perguntas 1 a 3 |
| 7 | SSO | médio | cookie ou link |
| 6 | Cadastro de conta | alto | perguntas 1 e 2 |
