# Contexto â€” Portal do MinistÃ©rio de MÃ­dia (IBN Teresina)

## DecisÃµes (28/11/2026)
- O portal ainda nÃ£o existe: nasce agora, e a escala Ã© o primeiro mÃ³dulo.
- Stack: Next.js 16 + Tailwind v4 + **Netlify Blobs** (dados) + **login prÃ³prio** (scrypt + cookie assinado), deploy no Netlify, cÃ³digo no GitHub (jesusgomesea/montador-escalas-midia).
  - 28/11: trocado Prisma/Postgres + Better Auth por Blobs + login prÃ³prio, para ficar tudo dentro do Netlify, sem conta de banco Ã  parte.
- PapÃ©is: **Admin** (tudo, inclusive contas) e **LÃ­der** (monta, sorteia, troca, publica e **fecha semana**). PermissÃµes em `src/lib/auth/permissoes.ts`.
- VoluntÃ¡rios **nÃ£o** fazem login por enquanto: sÃ£o cadastrados pelo admin/lÃ­der e a escala vai pelo grupo do WhatsApp (texto + imagem 1080px).
- Login por **nome de usuÃ¡rio**, sem e-mail e sem cadastro aberto. O admin cria as contas. UsuÃ¡rio gerado do nome completo: "Claudio Ribeiro Silva" â†’ `claudio.silva`; repetido â†’ `claudio.r.silva` â†’ `claudio.silva2`. O papel nÃ£o vai no nome de usuÃ¡rio.
- Quantidade de cultos por semana Ã© livre; o admin pode salvar modelos de semana.
- Troca: automÃ¡tica (o lÃ­der registra quem nÃ£o pode, o sistema sorteia o substituto e grava em `Troca`).
- Visibilidade para voluntÃ¡rios: decidir no futuro.
- Banco comeÃ§a limpo (sÃ³ testes).

## O que jÃ¡ estÃ¡ pronto neste pacote (commit inicial)
- `lib/escala/sorteio.ts` â€” lÃ³gica do app HTML em funÃ§Ãµes puras (testada).
- `lib/escala/usuario.ts` â€” gerador de usuÃ¡rio (testado).
- `lib/auth/permissoes.ts` e `lib/auth/auth-trecho.ts` â€” Better Auth com plugins `username` e `admin`.
- `prisma/escala.prisma` â€” tabelas da escala.
- `testes/escala.test.ts` â€” `node --experimental-strip-types --test testes/escala.test.ts`.
- Escrito sem internet: conferir imports/opÃ§Ãµes do Better Auth e do Prisma 7 nas versÃµes instaladas.

## PrÃ³ximos passos
1. ~~Criar o projeto Next.js e mover os arquivos para `src/`.~~ Feito.
2. ~~Camada de dados no Blobs e login.~~ Feito (`src/lib/dados`, `src/lib/auth`, tela `/login`).
3. ~~Script do primeiro admin.~~ Feito (`npm run criar-admin`).
4. ~~Semana: cultos, disponÃ­veis (comeÃ§am vazios), vagas, sortear, travar, ðŸŽ², "alguÃ©m nÃ£o pode?", publicar, fechar, modelos, texto do WhatsApp.~~ Feito (cadastro rÃ¡pido de voluntÃ¡rios dentro da semana).
   Falta: tela prÃ³pria de voluntÃ¡rios (habilidades, editar, desativar) Â· lista de trocas na tela.
   ~~Tela de usuÃ¡rios (admin): criar, papel, senha, bloquear; proteÃ§Ã£o do Ãºltimo Admin.~~ Feito (`/usuarios`).
5. ~~Visual: Liquid Glass com as cores da igreja, claro/escuro (automÃ¡tico + botÃ£o), logos em `public/marca/` (logo-tema-claro = texto preto; logo-tema-escuro = texto branco), imagem 1080Ã—1350 branca com vermelho para o WhatsApp.~~ Feito.
   Telas previstas no inÃ­cio: login Â· usuÃ¡rios (admin) Â· voluntÃ¡rios (com habilidades) Â· semana (cultos, disponÃ­veis, vagas, sortear, travar, ðŸŽ², troca) Â· saÃ­da para o WhatsApp (texto, imagem com logo).
5. Visual: identidade da igreja (branco, vermelho #CC0000/#d10000, preto em negrito, Montserrat), Liquid Glass, claro/escuro. Logos: logo-clara.png e logo-escura.png.
6. GitHub + Netlify, teste com 2â€“3 lÃ­deres.

## Prompt para colar no Claude Code
"Leia CONTEXTO.md e o cÃ³digo desta pasta. Crie o projeto do portal (Next.js + Better Auth + Prisma + Tailwind v4) com a escala como primeiro mÃ³dulo, seguindo as decisÃµes. Antes de cada etapa, me explique o que vai acontecer e me pergunte o que importa. Responda em portuguÃªs."
