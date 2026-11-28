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
   Falta: tela própria de voluntários (habilidades, editar, desativar) · lista de trocas na tela.
   ~~Tela de usuários (admin): criar, papel, senha, bloquear; proteção do último Admin.~~ Feito (`/usuarios`).
5. ~~Visual: Liquid Glass com as cores da igreja, claro/escuro (automático + botão), logos em `public/marca/` (logo-tema-claro = texto preto; logo-tema-escuro = texto branco), imagem 1080×1350 branca com vermelho para o WhatsApp.~~ Feito.
   Telas previstas no início: login · usuários (admin) · voluntários (com habilidades) · semana (cultos, disponíveis, vagas, sortear, travar, 🎲, troca) · saída para o WhatsApp (texto, imagem com logo).
5. Visual: identidade da igreja (branco, vermelho #CC0000/#d10000, preto em negrito, Montserrat), Liquid Glass, claro/escuro. Logos: logo-clara.png e logo-escura.png.
6. GitHub + Netlify, teste com 2–3 líderes.

## Prompt para colar no Claude Code
"Leia CONTEXTO.md e o código desta pasta. Crie o projeto do portal (Next.js + Better Auth + Prisma + Tailwind v4) com a escala como primeiro módulo, seguindo as decisões. Antes de cada etapa, me explique o que vai acontecer e me pergunte o que importa. Responda em português."
