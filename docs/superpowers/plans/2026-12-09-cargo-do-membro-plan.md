# Cargo do membro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registrar o cargo de cada membro (Membro, Pastor ou Presbítero), editável só no drawer interno de membros e visível como coluna na lista de membros.

**Architecture:** `Member.position Int @default(1)`, com códigos e rótulos em `src/lib/member-positions.ts`, no molde de `group-roles.ts`. O cargo fica fora de `memberDataSchema`, que é compartilhado com o auto-cadastro público. Ele é lido à parte em `saveMember`, como já acontece com `parcaId`.

**Tech Stack:** Next.js 16 (App Router, Server Actions), React 19, Mantine 9, Prisma 7 + SQLite, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-09-cargo-do-membro-design.md`

## Global Constraints

- Códigos fixos: `1` = Membro, `2` = Pastor, `3` = Presbítero. O padrão no banco é `1`.
- `/cadastro` (`src/app/cadastro/*`) e `src/lib/member-data.ts` **não** mudam.
- Dependências só via pnpm. Este plano não precisa de dependência nova.
- Interface em português. O modelo e a coluna se chamam `position`; na tela, "Cargo".
- **Não commitar.** A árvore tem trabalho não commitado de outras sessões nos mesmos arquivos (`schema.prisma`, `members.ts`, `members-view.tsx`, `actions.ts`). Só verificar; commits só quando o usuário pedir.
- O projeto não tem framework de testes. "Teste" aqui é: `pnpm exec tsc --noEmit`, `pnpm lint`, scripts de verificação no scratchpad (`pnpm exec tsx --env-file=.env <caminho absoluto>`, rodados da raiz do repo) e conferência no navegador. Scripts de verificação limpam o que criam.

## Review Focus

- Formulário forjado com `position` = `9`, `abc` ou vazio → erro no campo "Cargo", nada é gravado (teste na Task 2).
- POST do auto-cadastro com um campo `position=2` extra → o membro é criado com cargo `1` (teste na Task 2: `parseMemberData` não devolve `position`).
- Editar um pastor sem mexer no cargo → ele continua pastor, porque o drawer vem preenchido com o valor atual (teste no navegador na Task 2).
- Membros que já existiam antes da migração → todos com cargo `1` (teste na Task 1).
- Rodar `pnpm seed` duas vezes → não multiplica pastores e presbíteros (teste na Task 1).

---

### Task 1: Schema, migração, constantes e seed

**Files:**
- Modify: `prisma/schema.prisma` (model `Member`)
- Create: `prisma/migrations/<timestamp>_cargo_do_membro/` (gerada)
- Create: `src/lib/member-positions.ts`
- Modify: `scripts/seed.ts`

**Interfaces:**
- Produces: `MEMBER_POSITION = { Member: 1, Pastor: 2, Elder: 3 } as const`; `type MemberPosition = 1 | 2 | 3`; `MEMBER_POSITIONS: MemberPosition[]` (na ordem 1, 2, 3); `positionLabel(position: MemberPosition): string`; `isMemberPosition(value: unknown): value is MemberPosition`.

- [ ] **Step 1: Escrever o script de verificação** `<scratchpad>/check-position.ts`. Ele faz assert de:
  - `positionLabel(1) === 'Membro'`, `positionLabel(2) === 'Pastor'`, `positionLabel(3) === 'Presbítero'`;
  - `isMemberPosition(2) === true`, e `false` para `0`, `4`, `'2'`, `NaN` e `null`;
  - `await prisma.member.count({ where: { position: { notIn: [1, 2, 3] } } }) === 0`.
- [ ] **Step 2: Rodar e ver falhar.** O módulo ainda não existe.
- [ ] **Step 3: Implementar.**
  - Em `Member`, colocar `position Int @default(1)` logo depois de `lastName`, com o comentário `// Cargo: 1 = membro, 2 = pastor, 3 = presbítero (src/lib/member-positions.ts).`
  - Rodar `pnpm db:migrate --name cargo_do_membro` e depois `pnpm exec prisma generate`, porque o Prisma 7 não regenera o client na migração.
  - Criar `member-positions.ts` no molde de `group-roles.ts`.
  - No seed, criar `seedPositions()`, chamada em `main` depois de `seedMembersAndGroups`. Se algum membro já tiver `position != 1`, ela pula com log. Se não, marca os 3 primeiros ids como Pastor e os 5 seguintes como Presbítero.
- [ ] **Step 4: Rodar o script de verificação, depois `pnpm seed` duas vezes.** O script tem que passar. Na segunda vez, o seed loga que pulou os cargos. Conferir com `count({ where: { position: 2 } }) === 3`.

---

### Task 2: Gravar, editar e listar o cargo

**Files:**
- Modify: `src/lib/members.ts` (`MemberRow`, `memberSelect`, e o select da listagem, se for outro)
- Modify: `src/app/(app)/membros/actions.ts` (`Field`, `saveMember`)
- Modify: `src/app/(app)/membros/member-drawer.tsx`
- Modify: `src/app/(app)/membros/members-view.tsx`

**Interfaces:**
- Consumes: as constantes da Task 1.
- Produces: `MemberRow.position: MemberPosition`; o campo de formulário `position` (string `'1' | '2' | '3'`); `Field` passa a incluir `'position'`.

- [ ] **Step 1: Escrever o script de verificação** `<scratchpad>/check-position-form.ts`. Ele faz assert de que `parseMemberData` com um `FormData` válido mais `position=2` devolve `data` **sem** a chave `position`. Isso garante que o auto-cadastro não grava cargo.
- [ ] **Step 2: Rodar.** Deve passar já agora e continuar passando: é uma trava contra regressão, não um teste de comportamento novo.
- [ ] **Step 3: Implementar.**
  - `members.ts`: incluir `position` no tipo e no select, convertendo com `isMemberPosition(...) ? v : MEMBER_POSITION.Member`.
  - `saveMember`: `const position = Number(formData.get('position'))`. Se `!isMemberPosition(position)`, preencher `errors.position = 'Escolha o cargo'`. Incluir `position` em `data`.
  - Drawer: um novo grupo com o título "Igreja", antes de "Cuidado", contendo um `Select` do Mantine com `label="Cargo"`, `name="position"`, `required`, `allowDeselect={false}` e as opções de `MEMBER_POSITIONS`/`positionLabel`. O estado é controlado: começa com `String(member?.position ?? 1)` e usa `touch('position')` e `errorFor('position')`, como o parça.
  - Grid: um `Table.Th` "Cargo" logo depois de "Membro", e uma célula com `positionLabel(m.position)` em texto simples.
- [ ] **Step 4: Verificar.** `pnpm exec tsc --noEmit` e `pnpm lint` sem erros novos. No navegador (`/membros`), conferir:
  - a coluna "Cargo" aparece e os membros do seed estão como Pastor e Presbítero;
  - um membro novo vem com "Membro" e grava assim;
  - mudar um membro para Presbítero funciona: aparece na lista e, ao reabrir, o drawer mostra Presbítero;
  - editar só o telefone de um pastor mantém Pastor;
  - um POST forjado com `position=9` devolve o erro no campo (via script chamando a validação, ou alterando o valor do input pelo DevTools).
  - `/cadastro` continua sem o campo e cria membros com cargo `1`.
