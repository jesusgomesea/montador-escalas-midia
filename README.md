# Portal do Ministério de Mídia — IBN Teresina

Portal interno dos líderes de mídia. Primeiro módulo: **escala de voluntários** — semanas e **eventos** (conferência, acampamento), sorteio respeitando funções e dias habituais, trocas registradas, equilíbrio e saída para o WhatsApp (texto e imagem 1080×1350).

**Stack:** Next.js 16 · Tailwind v4 · Netlify Blobs (dados) · login próprio (usuário + senha) · deploy no Netlify.

## Rodando no computador

Precisa do Node.js 22 ou mais novo.

```powershell
npm install
copy .env.example .env   # depois troque o SESSAO_SECRET por um valor aleatório
npm run criar-admin      # cria a primeira conta de Admin (pergunta nome e senha)
npm run dev              # abre em http://localhost:3000
```

`npm run dev` sobe o Next e um **Blobs local**: os dados de desenvolvimento ficam em `.blobs-local/` (fora do Git). Apague a pasta para começar do zero.

| Comando | O que faz |
|---|---|
| `npm run dev` | Next + Blobs local |
| `npm test` | Testes (sorteio, armazém, contas, login, permissões) |
| `npm run lint` | ESLint |
| `npm run criar-admin` | Cria uma conta Admin pelo terminal |

## Onde está cada coisa

| Caminho | O que é |
|---|---|
| `src/lib/escala/sorteio.ts` | Lógica do sorteio em funções puras (sortear, 🎲 resortear vaga, troca automática, fechar semana, texto do WhatsApp) |
| `src/lib/escala/usuario.ts` | Gera `claudio.silva` a partir do nome completo, com regra para nomes repetidos |
| `src/lib/dados/armazem.ts` | Camada sobre o Netlify Blobs, com gravação condicional (ninguém apaga o que o outro salvou) |
| `src/lib/dados/usuarios.ts` | Contas de acesso (admin, líderes e voluntários) |
| `src/lib/escala/minha.ts` | O que o voluntário vê de si (próximas vagas, escalas que ainda valem) |
| `src/lib/escala/agenda.ts` | Arquivo .ics de "Adicionar à agenda" |
| `src/lib/escala/relatorio.ts` | Contas do relatório de participação (`/relatorio`) |
| `src/lib/escala/avisos-semana.ts` | Avisos da semana: lê o texto do WhatsApp, gera o texto e sugere cultos |
| `src/lib/dados/quadros-avisos.ts` | Guarda os avisos e cria na escala os cultos sugeridos (com vagas) |
| `src/lib/escala/pendencias.ts` | Quem falta confirmar e os lembretes do dia |
| `src/lib/escala/checklist.ts` | Checklist de cada função |
| `src/lib/dados/notificacoes.ts` | Aparelhos com lembrete ligado e envio das notificações |
| `netlify/functions/lembretes.mjs` | Tarefa diária (9h em Teresina) que dispara os lembretes |
| `src/lib/auth/` | Senhas (scrypt), sessão em cookie assinado, limite de tentativas, papéis e permissões |
| `src/proxy.ts` | Manda quem não tem sessão para `/login` |
| `scripts/` | `dev`, `criar-admin` e o servidor local do Blobs |

## Login e permissões

- Sem cadastro aberto: só o Admin cria contas, na tela **Usuários** (`/usuarios`). O login é o nome de usuário (`claudio.silva`, sugerido a partir do nome), sem e-mail.
- Na tela Usuários o Admin cria contas, muda o papel, liga a conta a um voluntário do cadastro, troca senhas e bloqueia/desbloqueia. Ninguém bloqueia ou rebaixa a si mesmo, e o último Admin ativo é protegido.
- **Admin:** tudo, inclusive contas e permissões. **Líder:** monta, sorteia, troca, publica e fecha a escala; cadastra e edita voluntários.
  **Voluntário:** a conta é ligada ao nome dele no cadastro; vê só a própria escala em **Minha escala** (`/minha-escala`), marca em quais cultos pode servir (escalas em rascunho) e toca em "Não vou poder". Se alguém marcado como disponível naquele culto faz a função da vaga, a **troca é automática** e os líderes recebem um aviso (🔔 no topo e "Avisos" no painel). Se não houver ninguém, vira um pedido que o líder resolve na escala ("🎲 Sortear substituto" ou "Recusar").
- **Permissões** (`/usuarios/permissoes`, só Admin): marca o que o Líder e o Voluntário podem, e o ajuste vale na hora. "Contas" nunca sai do Admin. O padrão está em `src/lib/auth/permissoes.ts`, e o ajuste fica em `config/permissoes` no Blobs ("Restaurar padrão" apaga o ajuste).
- Todo mundo troca a própria senha em **Minha conta** (`/conta`).
- Cinco senhas erradas seguidas travam o usuário por 15 minutos. Trocar a senha, bloquear a conta ou mudar o papel derruba as sessões abertas dela.

## Produção (Netlify)

- No Netlify, o Blobs já vem configurado: não precisa de banco nem de conta extra. Cada push na `main` publica.
- Variáveis do site (Site configuration → Environment variables):
  - `SESSAO_SECRET` (obrigatória, 32+ caracteres).
  - `PRIMEIRO_ACESSO_CODIGO` (12+ caracteres): liga a página `/primeiro-acesso`, que cria o primeiro Admin. Ela some ao ser usada e trava para sempre; depois a variável pode ser apagada.
  - `BLOBS_LOJA=portal-previa` **só no contexto Deploy Previews**, para prévias de outras branches não tocarem nos dados reais.
- Alternativa para criar um Admin: `npm run criar-admin` com `NETLIFY_SITE_ID` e `NETLIFY_AUTH_TOKEN` no `.env`.

Decisões e próximos passos: [CONTEXTO.md](CONTEXTO.md).
