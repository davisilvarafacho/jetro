# Ordenação dos Grids por ID Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fazer os cinco grids principais exibirem registros por `id` decrescente sem quebrar a paginação infinita.

**Architecture:** Cada consulta de grid terá sua própria ordem e cursor por ID. Cursors de seletores e listas internas continuarão usando nome ou nome da pessoa.

**Tech Stack:** Next.js 16 App Router, Server Functions, Prisma 7, React, TypeScript, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-02-grids-por-id-design.md`

## Global Constraints

- Alterar somente os cinco grids principais definidos na especificação.
- Preservar ordenações por nome, papel ou carga em seletores, drawers e painéis internos.
- Manter a paginação infinita consistente com a ordem `id desc`.
- Preservar as alterações locais pré-existentes no painel de Ministérios.

## Review Focus

- A segunda página de cada grid deve continuar a partir do menor ID recebido.
- Busca filtrada de membros deve manter `id desc` dentro do filtro.
- Duas aulas no mesmo dia devem seguir a ordem de ID, sem usar a data como cursor.
- Alterações em seletores não devem receber acidentalmente o cursor do grid.
- A página inicial e a carga incremental devem usar a mesma ordenação.

### Task 1: Consultas paginadas dos grids

**Files:**
- Modify: `src/lib/members.ts`
- Modify: `src/lib/groups.ts`
- Modify: `src/lib/courses.ts`
- Modify: `src/lib/lessons.ts`

**Interfaces:**
- Produces grid-specific cursors with `id: number` for the list page functions.
- Preserves `MemberCursor`, `GroupCursor`, and `CourseCursor` for name-ordered selectors and detail lists.

- [ ] Add ID-based cursor types and change each grid query to `orderBy: { id: 'desc' }`.
- [ ] Change each `after` predicate to `id: { lt: after.id }`.
- [ ] Keep all selector and detail-list query orders unchanged.
- [ ] Run `pnpm lint` and inspect the changed query signatures.

### Task 2: Server action schemas and grid clients

**Files:**
- Modify: `src/app/(app)/membros/actions.ts`
- Modify: `src/app/(app)/lookups.ts`
- Modify: `src/app/(app)/membros/members-view.tsx`
- Modify: `src/app/(app)/ministerios/ministries-view.tsx`
- Modify: `src/app/(app)/celulas/cells-view.tsx`
- Modify: `src/app/(app)/cursos/courses-view.tsx`
- Modify: `src/app/(app)/aulas/lessons-view.tsx`

**Interfaces:**
- Consumes the grid cursor types from Task 1.
- Produces server calls that send only the last row's ID for each grid.

- [ ] Update Zod schemas for member, group, course, and lesson grid cursors.
- [ ] Update each infinite-list callback to pass `{ id: last.id }`.
- [ ] Keep selector callbacks passing their existing name/person cursors.
- [ ] Run `pnpm lint`.

### Task 3: Full verification

**Files:**
- No additional files.

- [ ] Run `pnpm lint`.
- [ ] Run `pnpm build`.
- [ ] Review `git diff` and verify only intended grid ordering and cursor changes are present, with pre-existing local changes preserved.
