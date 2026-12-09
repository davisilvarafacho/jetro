# Link da ficha do membro na inChurch — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guardar o ID da inChurch no membro e abrir sua ficha no painel a partir do detalhe no Jetro.

**Architecture:** Adicionar uma coluna opcional e única ao modelo `Member`, persistir seu valor pelo formulário administrativo compartilhado de criação/edição e expor o valor no detalhe do membro. O botão usa o ID remoto para montar o link da ficha inChurch e permanece desabilitado até o vínculo ser preenchido.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, Mantine 9, Prisma 7, SQLite.

**Spec:** `docs/superpowers/specs/2026-12-09-link-membro-inchurch-design.md`

## Global Constraints

- O ID inChurch é distinto do ID local e é um inteiro positivo opcional.
- O campo aparece no formulário administrativo de criar/editar membro, não no auto-cadastro público.
- Não adicionar chamadas à API inChurch nem exigir credenciais.
- Preservar alterações locais não commitadas; a migração deve ser aditiva.

## Review Focus

- Campo vazio em cadastro novo ou edição: persistir `null` e manter o botão desabilitado.
- ID não positivo, não inteiro ou fora do intervalo seguro: rejeitar com erro no campo.
- Entrada incompleta no campo: preservar o texto para que a validação no servidor rejeite, sem apagar o valor existente.
- ID já associado a outro membro: rejeitar sem sobrescrever o vínculo existente.
- Colisão concorrente de unicidade: consultar CPF e ID remoto após `P2002` para apontar o campo correspondente.
- ID válido: a ficha deve abrir usando o ID remoto, sem usar o ID local.
- Migração: registros existentes permanecem válidos e sem vínculo.

---

### Task 1: Persistir e editar o ID inChurch

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261209210000_link_membro_inchurch/migration.sql`
- Modify: `src/app/(app)/membros/actions.ts`
- Modify: `src/app/(app)/membros/member-drawer.tsx`
- Modify: `src/lib/members.ts`
- Generate: `src/generated/prisma/`

**Interfaces:**
- Produces: `MemberRow.inChurchId: number | null`, available to the detail page and edit drawer.
- Form field name: `inChurchId`; empty input stores `null`; duplicate IDs return a field-level validation error.

- [x] Add `inChurchId Int? @unique` to `Member` and an additive SQLite migration with a nullable integer column and unique index.
- [x] Regenerate the Prisma client and include `inChurchId` in the member selection and row mapping.
- [x] Parse `inChurchId` as an optional positive safe integer in `saveMember`, reject duplicates, and return field errors without disturbing CPF errors.
- [x] Add an optional numeric-keyboard text field labeled “ID do cadastro na inChurch” to the shared administrative create/edit form.
- [x] Run ESLint on the changed TypeScript files and `pnpm build`; expected: both exit with code 0. (The repository-wide `pnpm lint` also ran but fails on two pre-existing `no-explicit-any` findings in `.superpowers/sdd/2026-12-09-eventos-acontecimentos-plan/repro-calendar2.ts`.)

### Task 2: Add the direct inChurch link to the member detail

**Files:**
- Modify: `src/app/(app)/membros/[id]/page.tsx`
- Modify: `src/app/(app)/membros/[id]/member-panel.module.css`

**Interfaces:**
- Consumes: `member.inChurchId` from Task 1.
- URL pattern: `https://admin.inchurch.com.br/pessoas/membros/detalhe/{inChurchId}`.

- [x] Add an “Abrir na inChurch” button beside the existing edit action; use a real external anchor that opens a new tab with `rel="noopener noreferrer"` when an ID exists.
- [x] Disable the button when no ID exists and show a short hint to fill the field in the member form.
- [x] Adjust the detail header actions for narrow screens without changing the existing edit flow.
- [x] Run ESLint on the changed TypeScript files and `pnpm build`; expected: both exit with code 0. (The repository-wide `pnpm lint` also ran but fails on two pre-existing `no-explicit-any` findings in `.superpowers/sdd/2026-12-09-eventos-acontecimentos-plan/repro-calendar2.ts`.)

### Review and final verification

- [x] Fix review findings: preserve incomplete numeric input for server validation and identify concurrent CPF/inChurch ID conflicts by rechecking both unique fields after `P2002`.
- [x] Re-run targeted ESLint, `pnpm build`, and `git diff --check`; all passed after the review fixes.
