# Escala de Mídia — módulo para o portal-ministerio-midia

Peças da escala que não dependem do código do portal, prontas para entrar no repositório.

| Arquivo | O que é |
|---|---|
| `lib/escala/sorteio.ts` | Lógica do sorteio do app HTML, em funções puras (sortear, 🎲 resortear vaga, troca automática, fechar semana, texto do WhatsApp) |
| `lib/escala/usuario.ts` | Gera `claudio.silva` a partir do nome completo, com regra para nomes repetidos |
| `lib/auth/permissoes.ts` | Papéis Admin e Líder com permissões segmentadas |
| `lib/auth/auth-trecho.ts` | Trecho do Better Auth: login por usuário, sem cadastro aberto |
| `prisma/escala.prisma` | Tabelas da escala (semana, culto, vaga, disponibilidade, troca, modelo) |
| `testes/escala.test.ts` | `node --experimental-strip-types --test testes/escala.test.ts` |

## Integração (quando o repositório estiver aqui)
1. Copiar `lib/escala` e `lib/auth/permissoes.ts`; juntar `auth-trecho.ts` ao `lib/auth.ts` existente.
2. Ativar os plugins `username` e `admin`, rodar `npx @better-auth/cli generate` e juntar `prisma/escala.prisma` ao schema.
3. `npx prisma migrate dev --name escala`.
4. Script de seed para criar o primeiro admin.
5. Telas: login, usuários (admin), voluntários, montar semana + sortear, troca, texto/imagem para o grupo.

## Atenção
- Escrito sem acesso à internet: conferir nomes de imports/opções do Better Auth na versão instalada.
- Usuários recebem e-mail interno `usuario@usuarios.ibnt.local` (o Better Auth exige e-mail).
- Falta escolher o Postgres de produção.
