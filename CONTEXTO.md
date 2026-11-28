# Contexto — Portal do Ministério de Mídia (IBN Teresina)

## Decisões (28/11/2026)
- O portal ainda não existe: nasce agora, e a escala é o primeiro módulo.
- Stack: Next.js 16 + Tailwind v4 + **Netlify Blobs** (dados) + **login próprio** (scrypt + cookie assinado), deploy no Netlify, código no GitHub (jesusgomesea/montador-escalas-midia).
  - 28/11: trocado Prisma/Postgres + Better Auth por Blobs + login próprio, para ficar tudo dentro do Netlify, sem conta de banco à parte.
- Papéis: **Admin** (tudo, inclusive contas) e **Líder** (monta, sorteia, troca, publica e **fecha semana**). Permissões em `src/lib/auth/permissoes.ts`.
- Voluntários **não** fazem login por enquanto: são cadastrados pelo admin/líder e a escala vai pelo grupo do WhatsApp (texto + imagem 1080px).
- Login por **nome de usuário**, sem e-mail e sem cadastro aberto. O admin cria as contas. Usuário gerado do nome completo: "Claudio Ribeiro Silva" → `claudio.silva`; repetido → `claudio.r.silva` → `claudio.silva2`. O papel não vai no nome de usuário.
- Quantidade de cultos por semana é livre; o admin pode salvar modelos de semana.
- Troca: automática (o líder registra quem não pode, o sistema sorteia o substituto e grava em `Troca`).
- Visibilidade para voluntários: decidir no futuro.
- Banco começa limpo (só testes).

## O que já está pronto neste pacote (commit inicial)
- `lib/escala/sorteio.ts` — lógica do app HTML em funções puras (testada).
- `lib/escala/usuario.ts` — gerador de usuário (testado).
- `lib/auth/permissoes.ts` e `lib/auth/auth-trecho.ts` — Better Auth com plugins `username` e `admin`.
- `prisma/escala.prisma` — tabelas da escala.
- `testes/escala.test.ts` — `node --experimental-strip-types --test testes/escala.test.ts`.
- Escrito sem internet: conferir imports/opções do Better Auth e do Prisma 7 nas versões instaladas.

## Próximos passos
1. ~~Criar o projeto Next.js e mover os arquivos para `src/`.~~ Feito.
2. ~~Camada de dados no Blobs e login.~~ Feito (`src/lib/dados`, `src/lib/auth`, tela `/login`).
3. ~~Script do primeiro admin.~~ Feito (`npm run criar-admin`).
4. ~~Semana: cultos, disponíveis (começam vazios), vagas, sortear, travar, 🎲, "alguém não pode?", publicar, fechar, modelos, texto do WhatsApp.~~ Feito (cadastro rápido de voluntários dentro da semana).
   ~~Tela de usuários (admin): criar, papel, senha, bloquear; proteção do último Admin.~~ Feito (`/usuarios`).
   ~~Funções cadastradas (só Admin) e tela de Voluntários (funções de cada um, ativo/inativo); vagas escolhidas da lista; sorteio respeita as funções.~~ Feito.
5. ~~Visual: Liquid Glass com as cores da igreja, claro/escuro (automático + botão), logos em `public/marca/` (logo-tema-claro = texto preto; logo-tema-escuro = texto branco), imagem 1080×1350 branca com vermelho para o WhatsApp.~~ Feito. Desempenho: desfoque só no topo.
6. ~~GitHub + Netlify.~~ No ar. Falta: teste com 2–3 líderes.

## Evolução (autonomia dada em 28/11; desenvolvido na branch `evolucao`, validar antes de ir para `main`)
Tudo abaixo está **feito e testado** na branch `evolucao` (28 testes automáticos + teste no navegador):
- ✅ **Eventos** (conferência, acampamento…): "+ Novo evento" com nome e primeiro/último dia; programação por dia, sempre em ordem; mover entre dias; sortear, trocas, publicar, fechar como na semana. Texto do WhatsApp com o período e um título por dia; imagem com faixas vermelhas por dia (a 2ª coluna só começa no início de um dia). Painel com "Próximos eventos" e "Eventos anteriores".
- ✅ **Datas reais na semana**: "Início da semana" (opcional); os dias mostram a data ("Quarta 09/12"); o painel mostra "06/12 a 12/12".
- ✅ **Criar próxima semana igual** / **Duplicar evento**: mesma estrutura e vagas, sem pessoas, sem marcados, 7 dias depois.
- ✅ **Equilíbrio** (painel recolhível na escala): escalas de cada voluntário aqui, em quantos cultos está disponível, histórico; destaca "disponível, sem escala".
- ✅ **Trocas registradas** (painel na escala): quem saiu → quem entrou, onde, quando e quem fez.
- ✅ **Aviso de vaga sem substituto** quando "Alguém não pode?" não acha ninguém.
- ✅ **Dias habituais** (tela Voluntários): dias em que cada um costuma servir → botão "📅 Marcar pelos dias habituais" na escala (só soma, não desmarca; só usa quem configurou).
- ✅ **Painel**: escala publicada com vaga vazia aparece com "⚠ N vagas sem ninguém".

### Como validar
1. No computador: `git switch evolucao`, depois `npm run dev` e abra http://localhost:3000 (usa os dados locais de teste, não os do site).
2. Roteiro: criar um evento de 3 dias → adicionar programações em dias diferentes → vagas → marcar disponíveis → sortear → gerar imagem; numa semana: definir início, "Criar próxima semana igual"; em Voluntários: marcar dias habituais e usar o botão na escala; publicar e usar "Alguém não pode?".
3. Aprovado: juntar `evolucao` na `main` (o Netlify publica sozinho). Escalas antigas continuam funcionando (sem tipo = semana).

### Decisões que ficaram para você
- Visibilidade para voluntários (link público só de leitura da escala publicada?).
- Se o tema que não persiste no site continuar acontecendo: endereço do site + aparelho/navegador para eu reproduzir.

## Prompt para colar no Claude Code
"Leia CONTEXTO.md e o código desta pasta. Crie o projeto do portal (Next.js + Better Auth + Prisma + Tailwind v4) com a escala como primeiro módulo, seguindo as decisões. Antes de cada etapa, me explique o que vai acontecer e me pergunte o que importa. Responda em português."
