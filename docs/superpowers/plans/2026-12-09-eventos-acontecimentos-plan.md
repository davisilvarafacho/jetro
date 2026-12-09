# Eventos e Acontecimentos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cadastrar eventos com chamada (Participou/Serviu), um painel por evento e um histórico completo no painel do membro, tudo apoiado numa tabela central `Occurrence`.

**Architecture:** `Event` guarda o evento; `Occurrence` guarda tudo o que acontece com um membro (presença em evento ou fato isolado), com `eventId` opcional e data/hora copiadas para cada linha. O painel do evento e o histórico do membro leem só de `Occurrence`. Telas seguem os moldes existentes: `/aulas` (lista + gaveta + chamada paginada), `/ministerios/[id]` (painel) e `/membros/[id]` (seções).

**Tech Stack:** Next.js 16 (App Router, Server Actions), React 19, Mantine 9 (+ `@mantine/dates`), Prisma 7 + SQLite, Zod, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-09-eventos-acontecimentos-design.md`

## Global Constraints

- Data e hora sempre em campos separados; nunca um `DateTime` combinado. Data "só dia" via `src/lib/date-only.ts` (`parseDateOnly`, `toDateOnly`, `formatDateOnly`, `todayDateOnly`); hora como texto `HH:MM` 24h.
- Ler o guia relevante em `node_modules/next/dist/docs/` antes de escrever código Next (exigência do `AGENTS.md`). Confirmar APIs do Mantine 9.8 (ex.: `TimeInput`, `Modal`) no Context7 antes de usá-las.
- Dependências só via pnpm; não editar `package.json` à mão. Este plano não precisa de dependência nova.
- Toda Server Action e lookup chama `requireUser()` e valida a entrada (Zod nos lookups, leitura defensiva nos formulários), como as existentes.
- Interface em português, seguindo `DESIGN.md` e os módulos CSS das telas irmãs.
- Modelos em inglês (`Event`, `Occurrence`); na tela, "Evento" e "Acontecimento".
- **Não commitar.** A árvore tem trabalho não commitado de outra sessão (grids por id, painel de ministério) nos mesmos arquivos (`lookups.ts`, `members.ts`, `lessons.ts`…). Ao fim de cada tarefa, só verificar; commits só quando o usuário pedir.
- O projeto não tem framework de testes. "Teste" aqui é: `pnpm exec tsc --noEmit`, `pnpm lint`, scripts de verificação no scratchpad (rodados da raiz do repo com `pnpm exec tsx --env-file=.env <caminho absoluto>`, importando módulos do projeto por caminho absoluto) e conferência no navegador (Playwright apontando para o Chromium instalado). Scripts de verificação limpam o que criam.

## Review Focus

- Mudar a data ou a hora de um evento já com chamada → todos os acontecimentos dele passam a ter a nova data/hora (teste na Task 2).
- A mesma pessoa adicionada duas vezes, ou removida e readicionada no mesmo rascunho, ou adicionada quando já estava numa página não carregada → uma única linha por pessoa no evento, com o último papel escolhido (teste na Task 2).
- Histórico com vários itens no mesmo dia, alguns sem hora, atravessando a fronteira de página de 20 → nenhum item repetido nem pulado, sem hora por último no dia (teste na Task 5).
- Hora `24:00`, `7:5`, `12:60` ou vazia no evento → erro no campo; vazia no isolado → aceita e grava `null` (teste na Task 1).
- Excluir o evento tira o item do histórico do membro; excluir um membro com acontecimentos não é bloqueado e apaga os acontecimentos dele (testes nas Tasks 2 e 5).

---

### Task 1: Schema, migration e constantes

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_eventos_acontecimentos/` (gerada)
- Create: `src/lib/occurrence-kinds.ts`
- Create: `src/lib/time-of-day.ts`

**Interfaces:**
- Produces:
  - Modelos `Event` e `Occurrence` exatamente como na seção "Modelo de dados" da spec; `Member.occurrences Occurrence[]`.
  - `OCCURRENCE_KIND = { Event: 1, Isolated: 2 } as const`
  - `EVENT_ROLE = { Served: 1, Attended: 2 } as const`; `type EventRole = 1 | 2`; `eventRoleLabel(role: EventRole): string` (`'Serviu'`, `'Participou'`); `isEventRole(value: unknown): value is EventRole`.
  - `parseTimeOfDay(value: string): string | null`: aceita só `^([01]\d|2[0-3]):[0-5]\d$`, devolve o próprio texto ou `null`.

- [ ] **Step 1: Escrever o script de verificação** `<scratchpad>/check-time.ts`, que importa `parseTimeOfDay`, `isEventRole` e `eventRoleLabel` e faz assert de:
  - `parseTimeOfDay('19:30') === '19:30'`, `parseTimeOfDay('00:00') === '00:00'`, `parseTimeOfDay('23:59') === '23:59'`
  - `null` para `'24:00'`, `'7:5'`, `'07:5'`, `'12:60'`, `''`, `' 19:30'`
  - `isEventRole(1)`, `isEventRole(2)` verdadeiros; `isEventRole(3)`, `isEventRole('1')` falsos
  - `eventRoleLabel(1) === 'Serviu'`, `eventRoleLabel(2) === 'Participou'`
- [ ] **Step 2: Rodar e ver falhar** (módulos inexistentes).
- [ ] **Step 3: Implementar** o schema, os dois módulos e rodar `pnpm db:migrate --name eventos_acontecimentos` (gera a migration e o client).
- [ ] **Step 4: Verificar.** O script passa; `pnpm exec tsc --noEmit` sem erros; a migration contém `CREATE UNIQUE INDEX` para `(eventId, memberId)` e as FKs com `ON DELETE CASCADE`.

---

### Task 2: Regras de evento no servidor (lista, chamada, salvar, excluir, painel)

**Files:**
- Create: `src/lib/events.ts`
- Create: `src/app/(app)/eventos/actions.ts`
- Modify: `src/app/(app)/lookups.ts` (novos lookups)
- Modify: `src/lib/members.ts` (`LinkTarget` e `linkedAmong` aceitam `'event'`)

**Interfaces:**
- Consumes: Task 1 (`OCCURRENCE_KIND`, `EVENT_ROLE`, `isEventRole`, `parseTimeOfDay`, modelos).
- Produces (em `src/lib/events.ts`):
  - `type EventRow = { id: number; title: string; description: string | null; date: string /* YYYY-MM-DD */; time: string; present: number }`
  - `type EventCursor = { id: number }`
  - `listEventsPage(q: string, after?: EventCursor): Promise<Page<EventRow>>`: filtra por `title contains`, `id desc`, `PAGE_SIZE`; `present` por `groupBy` só dos ids da página (como `listLessonsPage`).
  - `getEventRow(id: number): Promise<EventRow | null>`
  - `type EventCallRow = { member: PersonRef; role: EventRole }`
  - `listEventCallPage(eventId: number, after?: MemberCursor): Promise<Page<EventCallRow>>`: presentes por nome, mesmo cursor de `listAttendancePage`.
  - `type EventCallChanges = { set: { memberId: number; role: EventRole }[]; remove: number[] }`
  - `parseEventCallField(raw: FormDataEntryValue | null): EventCallChanges`: mesmo comportamento de `parseGroupChangesField` (item inválido descartado; JSON inválido vira vazio), com `isEventRole`.
  - `applyEventCall(tx: Tx, event: { id: number; date: Date; time: string }, changes: EventCallChanges): Promise<void>`: `remove` apaga; cada `set` faz upsert por `eventId_memberId` (cria com `kind: Event`, data e hora do evento; atualiza o `role`); ids de membro inexistentes são ignorados; depois, `updateMany` de `date`/`time` em todas as ocorrências do evento.
  - `type EventPanelData = { event: EventRow; attended: number; served: number; servers: PersonRef[] }`; `getEventPanel(id: number): Promise<EventPanelData | null>`: `attended` = todas as ocorrências do evento; `served` e `servers` (por nome) = as com `role = Served`.
- Produces (em `src/app/(app)/eventos/actions.ts`):
  - `type EventFormState = { ok?: boolean; errors?: Partial<Record<'title' | 'date' | 'time', string>> }`
  - `saveEvent(prev: EventFormState, formData: FormData): Promise<EventFormState>`: campos `id?`, `title`, `description`, `date`, `time`, `callChanges` (JSON). Mensagens: `'Informe o título'`, `'Informe uma data válida'`, `'Informe a hora no formato HH:MM'`. Descrição vazia grava `null`. Grava evento + `applyEventCall` numa transação; `revalidatePath('/eventos')`, `revalidatePath('/eventos/[id]', 'page')` e `revalidatePath('/membros/[id]', 'page')`.
  - `deleteEvent(id: number): Promise<void>`: `deleteMany` (cascata leva as ocorrências), mesmos `revalidatePath`.
- Produces (em `lookups.ts`): `loadEvents(search: string, after?: { id: number }): Promise<Page<EventRow>>` e `loadEventCall(eventId: number, after?: MemberCursor): Promise<Page<EventCallRow>>`; o `linkedTo.kind` do `memberSearch` aceita `'event'`.

- [ ] **Step 1: Escrever o script de verificação** `<scratchpad>/check-events.ts`, que usa `prisma` e as funções de `src/lib/events.ts` dentro de `prisma.$transaction` (as Server Actions exigem sessão; o script testa a camada de `lib`). Ele cria 3 membros de teste e um evento com data `2026-12-20` e hora `19:00`, e faz assert de:
  - `applyEventCall` com `set` A=Served, B=Attended e `set` duplicado de B=Served → 2 linhas; B com `role = 1`; ambas com `kind = 1`, data `2026-12-20` e hora `'19:00'`.
  - Segundo `applyEventCall` com `remove: [A]` e `set` C=Attended → A sai e C entra.
  - `set` com `memberId` inexistente (ex.: `999999999`) → ignorado, sem erro.
  - Depois de mudar a data/hora do evento para `2026-12-21`/`20:30` e chamar `applyEventCall` com mudanças vazias → todas as ocorrências ficam com `2026-12-21`/`'20:30'`.
  - `getEventPanel` → `attended = 2`, `served = 1`, `servers` = [B].
  - `parseEventCallField('lixo')` → `{ set: [], remove: [] }`; `parseEventCallField(JSON.stringify({ set: [{ memberId: 1, role: 3 }, { memberId: 2, role: 1 }], remove: [0, 5] }))` → `set` só com o membro 2, `remove: [5]`.
  - `prisma.event.delete` → nenhuma ocorrência com aquele `eventId`.
  - Limpeza dos membros de teste.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** `events.ts`, `actions.ts` e as mudanças em `lookups.ts`/`members.ts`.
- [ ] **Step 4: Verificar.** O script passa; `pnpm exec tsc --noEmit` e `pnpm lint` limpos.

---

### Task 3: Tela `/eventos` (lista, gaveta, chamada, exclusão, menu)

**Files:**
- Create: `src/app/(app)/eventos/page.tsx`, `events-view.tsx`, `events.module.css`
- Create: `src/app/(app)/eventos/event-drawer.tsx`, `event-drawer.module.css`
- Create: `src/app/(app)/eventos/event-call-field.tsx`, `event-call-field.module.css`
- Create: `src/app/(app)/eventos/delete-event.tsx`, `delete-event.module.css`
- Create: `src/components/time-field.tsx` (+ `.module.css` se precisar)
- Modify: `src/components/app-shell.tsx` (link "Eventos")

**Interfaces:**
- Consumes: Task 2 (`EventRow`, `EventCallRow`, `saveEvent`, `deleteEvent`, `loadEvents`, `loadEventCall`, `searchMembers` com `linkedTo: { kind: 'event', id }`).
- Produces:
  - `EventDrawer({ opened, event, onClose }: { opened: boolean; event: EventRow | null; onClose: () => void })`, reusada pela Task 4.
  - `TimeField({ label, name, value, onChange, error, withAsterisk }: { label: string; name: string; value: string /* 'HH:MM' ou '' */; onChange: (v: string) => void; error?: string; withAsterisk?: boolean })`, reusado pela Task 5.

- [ ] **Step 1: Implementar a página** espelhando `/aulas`:
  - `page.tsx` + `events-view.tsx`: busca por título, `useInfiniteList`, colunas Título (link para `/eventos/[id]`), Data (`formatDateOnly`), Hora, Presentes; ações de editar e excluir.
  - `event-drawer.tsx`: `useResizableDrawer('eventos')`, campos controlados como em `lesson-drawer.tsx`. Título "Novo evento"/"Editar evento"; subtítulo do novo: "Informe o dia e a hora, e registre quem participou e quem serviu."
  - `event-call-field.tsx`: irmão de `group-members-field.tsx`, sem líder nem `confirmServe`. Papéis Participou/Serviu num `Select`; quem é adicionado entra como Participou; rótulo da marcação "já na chamada"; texto vazio "Ninguém registrado neste evento ainda."; envia o campo oculto `callChanges`.
  - `delete-event.tsx`: confirmação no molde de `delete-lesson.tsx`, avisando que a chamada também será apagada.
  - `TimeField` sobre o `TimeInput` do `@mantine/dates`.
  - Item "Eventos" no menu, depois de "Aulas", com `IconConfetti` (ou outro ícone Tabler de evento que não repita `IconCalendarEvent`, já usado por Aulas).
- [ ] **Step 2: Verificar no navegador** (`pnpm dev`):
  - Criar um evento com 3 pessoas (1 Serviu) → a lista mostra Presentes = 3.
  - Salvar com hora vazia e título vazio → erros nos dois campos; o que foi digitado continua lá.
  - Editar: trocar o papel de alguém, remover outra pessoa e salvar → o banco reflete a mudança.
  - Buscar pelo título filtra a lista.
  - Excluir pede confirmação e remove o evento.
  - Console sem erros; `pnpm exec tsc --noEmit` e `pnpm lint` limpos.

---

### Task 4: Painel do evento `/eventos/[id]`

**Files:**
- Create: `src/app/(app)/eventos/[id]/page.tsx`, `not-found.tsx`, `edit-event-button.tsx`, `event-panel.module.css`

**Interfaces:**
- Consumes: Task 2 (`getEventPanel`), Task 3 (`EventDrawer`); estilos de `membros/[id]/member-panel.module.css`, como o painel de ministério.

- [ ] **Step 1: Implementar** no molde de `ministerios/[id]/page.tsx`:
  - Cabeçalho com voltar para `/eventos`, título, `DD/MM/AAAA às HH:MM`, descrição (se houver) e botão "Editar evento".
  - Indicadores **Participaram** (`attended`) e **Serviram** (`served`), com número em estado zero quando for 0.
  - Seção **Quem serviu** com `PersonPill`/link para `/membros/[id]`, ou o vazio "Ninguém serviu neste evento."
  - Id inválido ou inexistente cai no `notFound()`.
- [ ] **Step 2: Verificar no navegador:**
  - O evento da Task 3 mostra Participaram 3 e Serviram 1, com o nome certo.
  - Editar pelo botão atualiza o painel ao salvar.
  - `/eventos/999999` mostra o not-found.
  - `tsc` e `lint` limpos.

---

### Task 5: Histórico do membro e modal de acontecimento

**Files:**
- Create: `src/lib/history.ts`
- Create: `src/app/(app)/membros/[id]/history-section.tsx`, `history.module.css`
- Create: `src/app/(app)/membros/[id]/occurrence-modal.tsx`
- Create: `src/app/(app)/membros/[id]/actions.ts`
- Modify: `src/app/(app)/membros/[id]/page.tsx` (busca a 1ª página e renderiza a seção)
- Modify: `src/app/(app)/lookups.ts` (`loadMemberHistory`)

**Interfaces:**
- Consumes: Task 1 (constantes, `parseTimeOfDay`), Task 3 (`TimeField`), `DateField`, `useInfiniteList`.
- Produces:
  - `HISTORY_PAGE_SIZE = 20`
  - `type HistoryItem = { id: number; kind: 1 | 2; date: string; time: string | null; title: string; description: string | null; role: EventRole | null; eventId: number | null }`. Para evento, `title` e `description` vêm do evento.
  - `type HistoryCursor = { date: string; time: string | null; id: number }`
  - `listMemberHistoryPage(memberId: number, after?: HistoryCursor): Promise<Page<HistoryItem>>`
  - `loadMemberHistory(memberId: number, after?: HistoryCursor)` em `lookups.ts`, com Zod (`date` no formato `YYYY-MM-DD`, `time` `HH:MM` ou `null`).
  - `type OccurrenceFormState = { ok?: boolean; errors?: Partial<Record<'title' | 'date' | 'time', string>> }`; `saveOccurrence(prev: OccurrenceFormState, formData: FormData): Promise<OccurrenceFormState>`: campos `memberId`, `title`, `date`, `time`, `description`. Mensagens: `'Informe o que aconteceu'`, `'Informe uma data válida'`, `'Informe a hora no formato HH:MM'`. Grava `kind = Isolated`, `time` vazio vira `null` e faz `revalidatePath('/membros/[id]', 'page')`.

Ordem do histórico: `date desc`, `time desc` com nulos por último, `id desc`. O Prisma no SQLite já põe `NULL` por último em `desc`, mas o cursor precisa da mesma regra. Depois de `(d, t, id)`:

```
date < d
OR (date = d AND (
      t != null AND (time < t OR time IS NULL OR (time = t AND id < cursorId))
   OR t == null AND (time IS NULL AND id < cursorId)
))
```

- [ ] **Step 1: Escrever o script de verificação** `<scratchpad>/check-history.ts`. Ele cria um membro de teste com 45 ocorrências isoladas em 5 datas, com horas variadas e cerca de um terço sem hora, mais 2 ocorrências de um evento. Asserts:
  - Paginar com `listMemberHistoryPage` até `hasMore = false` → 47 ids únicos, páginas de 20/20/7, na mesma ordem de uma ordenação em memória pela regra acima.
  - O item de evento vem com `title` do evento e `role` preenchido.
  - Excluir o evento → a paginação passa a devolver 45.
  - `prisma.member.delete` do membro de teste funciona e deixa 0 ocorrências dele.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar** `history.ts`, `loadMemberHistory`, `actions.ts`, a seção e o modal:
  - Seção **Histórico** no painel, depois das seções existentes: caixa com rolagem infinita, primeira página vinda do servidor.
  - Item de evento: título com link para `/eventos/[id]`, data, hora e etiqueta Serviu/Participou.
  - Item isolado: título, data, hora (se houver) e descrição.
  - Vazio: "Nenhum acontecimento registrado ainda."
  - Botão **Registrar acontecimento** no cabeçalho da seção abre o `Modal` simples: Título, Data (padrão `todayDateOnly()`), Hora (opcional) e Descrição. Ao salvar com sucesso: notificação "Acontecimento registrado", fecha o modal e a lista recarrega.
- [ ] **Step 4: Verificar.**
  - O script passa.
  - No navegador, num membro da chamada da Task 3, o evento aparece com a etiqueta certa.
  - Registrar "Quebrou a perna" sem hora → aparece no ponto certo da lista; com hora `25:00` → erro no campo.
  - Rolar até o fim num membro com mais de 20 itens traz o resto sem repetir.
  - `tsc` e `lint` limpos.

---

### Task 6: Documentação e verificação final

**Files:**
- Modify: `FUNCIONALIDADES.md` (seção Escopo)

- [ ] **Step 1:** Acrescentar ao Escopo: `- **Eventos e acontecimentos:** eventos com chamada (participou ou serviu) e painel de totais; histórico completo do membro numa tabela central de acontecimentos, com registro de fatos isolados.`
- [ ] **Step 2:** Rodar `pnpm exec tsc --noEmit`, `pnpm lint` e `pnpm build`, todos limpos. Conferir que `git status` só mostra, além do trabalho preexistente, os arquivos listados neste plano.
