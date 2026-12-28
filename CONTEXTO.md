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
Tudo abaixo está **feito e testado** na branch `evolucao` (35 testes automáticos + teste no navegador):
- ✅ **Eventos** (conferência, acampamento…): "+ Novo evento" com nome e primeiro/último dia; programação por dia, sempre em ordem; mover entre dias; sortear, trocas, publicar, fechar como na semana. Texto do WhatsApp com o período e um título por dia; imagem com faixas vermelhas por dia (a 2ª coluna só começa no início de um dia). Painel com "Próximos eventos" e "Eventos anteriores".
- ✅ **Datas reais na semana**: "Início da semana" (opcional); os dias mostram a data ("Quarta 09/12"); o painel mostra "06/12 a 12/12".
- ✅ **Criar próxima semana igual** / **Duplicar evento**: mesma estrutura e vagas, sem pessoas, sem marcados, 7 dias depois.
- ✅ **Equilíbrio** (painel recolhível na escala): escalas de cada voluntário aqui, em quantos cultos está disponível, histórico; destaca "disponível, sem escala".
- ✅ **Trocas registradas** (painel na escala): quem saiu → quem entrou, onde, quando e quem fez.
- ✅ **Aviso de vaga sem substituto** quando "Alguém não pode?" não acha ninguém.
- ✅ **Dias habituais** (tela Voluntários): dias em que cada um costuma servir → botão "📅 Marcar pelos dias habituais" na escala (só soma, não desmarca; só usa quem configurou).
- ✅ **Painel**: escala publicada com vaga vazia aparece com "⚠ N vagas sem ninguém".
- ✅ **Tela do voluntário** (`/minha-escala`): papel **Voluntário**, com a conta ligada ao nome do cadastro. Ele vê só onde serve (data, culto, função e quem serve junto), marca em quais cultos pode servir nas escalas em rascunho e toca em "Não vou poder" para pedir troca. Na escala, o líder vê "🔁 Pedidos de troca" com "🎲 Sortear substituto" ou "Recusar", e o painel mostra "🔁 N pedidos de troca". Quem entra como voluntário cai direto na própria escala.
- ✅ **Permissões editáveis** (`/usuarios/permissoes`, só Admin): marca o que Líder e Voluntário podem, e vale na hora. "Contas" nunca sai do Admin. Tem "Restaurar padrão".
- ✅ **Minha conta** (`/conta`): cada pessoa troca a própria senha (pede a senha atual).

### Como validar
1. No computador: `git switch evolucao`, depois `npm run dev` e abra http://localhost:3000 (usa os dados locais de teste, não os do site).
2. Roteiro: criar um evento de 3 dias → adicionar programações em dias diferentes → vagas → marcar disponíveis → sortear → gerar imagem; numa semana: definir início, "Criar próxima semana igual"; em Voluntários: marcar dias habituais e usar o botão na escala; publicar e usar "Alguém não pode?".
3. Aprovado: juntar `evolucao` na `main` (o Netlify publica sozinho). Escalas antigas continuam funcionando (sem tipo = semana).

Roteiro do voluntário: em Voluntários, cadastre a pessoa → em Usuários, "+ Nova conta" com papel Voluntário e o nome dela → entre com essa conta no celular → marque "Posso" numa escala em rascunho → publique uma escala com ela → "Não vou poder" → entre como líder e atenda o pedido.

- ✅ **Troca automática** (pedido do Eluan): no "Não vou poder", se há alguém marcado no culto que faz a função, troca na hora; senão vira pedido para o líder. Em ambos os casos os líderes recebem aviso no portal (🔔 com contador no topo + "Avisos" no painel, com "Visto"/"Resolver"; somem após 30 dias).

## Evolução 2 (13/12/2026)
- ✅ **Datas em que não posso servir** (Minha escala): o voluntário marca dias ou períodos, com motivo opcional (só líderes veem). O sorteio, o 🎲, a troca automática, "Marcar todos" e "Marcar pelos dias habituais" pulam a pessoa nessas datas; no editor ela aparece riscada com ⛔ e o cadastro de Voluntários mostra as próximas datas (o líder pode tirar).
- ✅ **📆 Adicionar à agenda**: `/minha-escala/agenda` baixa um .ics com as próximas escalas (hora lida do turno, lembrete 2 h antes).
- ✅ **👍 Confirmo que vi**: o voluntário confirma cada vaga publicada; o líder vê 👍 por vaga e "N de M confirmaram". Guardado em `confirmacoes/<semana>/<vaga>` e some sozinho se a vaga trocar de pessoa.
- ✅ **📲 Lembrete pelo WhatsApp**: telefone opcional no cadastro do voluntário; na escala publicada, 📲 abre o WhatsApp com a mensagem pronta para aquela pessoa.
- ✅ **Relatório** (`/relatorio`): participação por voluntário em 30/90/180 dias (escalas, funções, disponibilidade, última e próxima), com quem está sem escala.
- ✅ **App instalável** (manifest + ícones gerados com ImageResponse) e **semanas fechadas recolhidas** no painel.
- ✅ **Gerenciador de avisos** (`/gerenciador-avisos`, Líder e Admin): a semana seguinte (segunda a domingo) como agenda: escreve-se a programação ao lado de cada dia (← Anterior / Próxima → trocam a semana), ou "📋 Colar do WhatsApp" preenche a agenda a partir do texto ("- QUARTA: Quarta Profética"). 🎬 Tem mídia já vem ligado nos cultos e marca o que precisa de escala. O texto do grupo aparece ao lado enquanto se escreve. Gera o texto para o grupo e vira sugestão de cultos: "Criar a escala da semana", "📣 Programações dos avisos" no editor e "Já criar os cultos a partir dos avisos" na Nova semana — com as vagas do culto parecido mais recente. Guardado em `quadros-avisos/<id>`. Atalho no editor: "📣 Avisos da próxima semana".
- ✅ **Contas liberáveis para o Líder** na tela Permissões. Quem não é Admin nunca cria nem mexe em Admin, nem muda o próprio papel; a tela Permissões continua só do Admin.

## Evolução 3: visual editorial (28/12/2026)
- Troca o Liquid Glass (item 5 acima) por um visual editorial: fundo sólido, linhas de 1px, muito espaço, Montserrat com hierarquia clara. Mesmas funções, textos e cores da igreja.
- **Vermelho só na ação principal e no que pede atenção.** O que está marcado (Posso, Tem mídia, funções, quem pode servir) é preto com ✓ (branco no tema escuro).
- Menu do topo com o dia a dia (Semanas, Minha escala, Avisos, Voluntários, Relatório). Minha conta, Usuários, tema e Sair ficam no menu com o nome da pessoa.
- Na escala, os pedidos de troca vêm antes dos cultos; Voluntários e Equilíbrio ficam recolhidos. Em Voluntários, toca-se no nome para abrir o cadastro.
- Peças comuns: `src/app/secao.tsx` (Secao, Alerta), `src/app/icones.tsx`, `src/app/navegacao.tsx`; estilos em `src/app/globals.css`.

## Evolução 4: autonomia da equipe (28/12/2026)
- **Falta confirmar** (painel): quem ainda não confirmou as vagas publicadas, com o lembrete do WhatsApp pronto por pessoa. Quem já pediu troca não aparece.
- **Checklist por função** (Voluntários → Funções): antes, durante e depois do culto, um item por linha. Edita quem pode mexer em Funções (Admin, por padrão). Aparece na vaga, em Minha escala; o que foi marcado fica só no aparelho.
- **Em treinamento** (cadastro do voluntário): a pessoa entra junto de quem já faz a função (`aprendizId` na vaga), nunca sozinha, nem quando falta gente. "Concluir treinamento" passa a função para as que ela faz. Vaga travada não ganha aprendiz no sorteio, só à mão. Não conta no equilíbrio; o relatório mostra à parte.
- **Lembretes automáticos** (Minha escala → Ligar lembretes): notificação do navegador às 9h, na véspera e até 3 dias antes para quem não confirmou. Sem serviço pago. `netlify/functions/lembretes.mjs` (12h UTC) chama `/api/lembretes`; as chaves são criadas sozinhas em `config/push`. No iPhone, só com o portal na tela de início.
- Ficaram para depois, por decisão do Eluan: escala que se monta sozinha e troca entre colegas.

## Evolução 5: aba POPs (28/12/2026)
- **POPs** (`/pops`): os procedimentos do ministério, sempre na versão que está valendo. Todos com conta leem; o Admin publica, atualiza e remove (dá para liberar ao Líder em Permissões).
- PDF é lido dentro do portal (`/pops/<id>`, leitor com pdf.js: rolagem, zoom e página atual); PowerPoint é baixado. Até 4 MB (limite do Netlify para envio). O nome do arquivo já preenche código, título e versão.
- Guardado no Blobs: ficha em `pops/<id>`, arquivo em `pops-arquivos/<id>/<arquivoId>`. Atualizar apaga o arquivo anterior.
- Permissão nova não nasce escondida: ajuste salvo antes de o recurso existir usa o padrão nele (`completarConfig`).

## Prompt para colar no Claude Code
"Leia CONTEXTO.md e o código desta pasta. Crie o projeto do portal (Next.js + Better Auth + Prisma + Tailwind v4) com a escala como primeiro módulo, seguindo as decisões. Antes de cada etapa, me explique o que vai acontecer e me pergunte o que importa. Responda em português."
