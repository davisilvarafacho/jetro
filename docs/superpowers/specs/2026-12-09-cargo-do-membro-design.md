# Cargo do membro — design curto

## Intenção

Registrar o cargo eclesiástico de cada membro: **Membro**, **Pastor** ou **Presbítero**. É um dado interno: só a equipe define, na tela de membros. A pessoa não escolhe o cargo no auto-cadastro.

## Objetivos

- Coluna nova em `Member`, com "Membro" como padrão. Os registros que já existem passam a ser "Membro".
- Campo "Cargo" no drawer de membros (criar e editar).
- Coluna "Cargo" na tabela de `/membros`.

## Fora do escopo

- Parâmetros do sistema: fica para depois.
- Filtro por cargo, cargo no painel do membro e regras que dependam do cargo.

## Anti-objetivo

- O auto-cadastro público (`/cadastro`) não pode receber nem alterar o cargo: um cadastro aberto não pode criar um "pastor".

## Abordagens

1. **Inteiro com constantes em TS (escolhida).** `position Int @default(1)` e `src/lib/member-positions.ts` com `MEMBER_POSITION = { Member: 1, Pastor: 2, Elder: 3 }`, os rótulos e um type guard. É o padrão do projeto (`GROUP_ROLE`, `EVENT_ROLE`, `OCCURRENCE_KIND`), funciona no SQLite e se traduz direto para `choices` no Django.
2. Texto livre ou string com os nomes: não segue o padrão e permite valores inválidos.
3. Tabela de cargos: só faz sentido se a igreja for cadastrar cargos novos, o que não foi pedido.

## Como fica

- **Schema:** `position Int @default(1)` em `Member`, com uma migração.
- **Constantes:** `src/lib/member-positions.ts` (rótulos: Membro, Pastor, Presbítero).
- **Validação:** o cargo **não** entra em `memberDataSchema` (`src/lib/member-data.ts`), que é compartilhado com `/cadastro`. Ele é lido à parte em `saveMember` (`src/app/(app)/membros/actions.ts`), do mesmo jeito que `parcaId`.
- **Leitura:** `position` entra no select de `MemberRow` (`src/lib/members.ts`).
- **Drawer:** um `Select` obrigatório "Cargo" com as três opções, vindo como "Membro" num membro novo. Fica perto do campo de parça, fora de `MemberDataFields`.
- **Grid:** coluna "Cargo" logo depois de "Membro".
- **Seed:** os membros gerados ficam com o padrão. Uns poucos pastores e presbíteros ajudam a ver a coluna (decisão minha, fácil de tirar).

## Fica com quem implementar

- A posição exata do campo no drawer e o estilo do texto na coluna, seguindo o que já existe.
