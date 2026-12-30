# Aurora App

Aplicativo (web + celular instalável) da Aurora. É **separado do SPY**, mas **ligado a ele**:

| Ligação | Como |
|---|---|
| Login | Mesmo projeto Supabase do SPY (mesmo e-mail e senha) |
| Permissões | A RLS do banco decide tarefas e reuniões que a pessoa vê |
| Aurora | `POST {VITE_SPY_URL}/api/ai/aurora-chat` com o token de login; o SPY repassa ao n8n |

## Rodar
```
cp .env.example .env   # preencher VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (iguais às do SPY)
npm install
npm run dev            # http://localhost:5180
```

## Publicar (Vercel)
1. Importar este repositório; variáveis: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (as mesmas do SPY).
2. O `vercel.json` repassa `/api/*` para o SPY (spycrm.com.br), então **não precisa liberar CORS no SPY**. Se o SPY mudar de endereço, altere o `destination` ali.
3. Instalar: Android/computador pelo menu do navegador; iPhone em Compartilhar > Adicionar à Tela de Início.

Só chave pública (anon) entra neste projeto. Nunca coloque service role, chave do n8n ou do WhatsApp aqui.
