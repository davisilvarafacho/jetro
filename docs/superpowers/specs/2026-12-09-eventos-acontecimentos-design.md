# Eventos e acontecimentos

## Intenção

A igreja quer registrar eventos e saber quem participou de cada um e quem serviu. Também quer guardar fatos isolados da vida do membro, como "quebrou a perna" ou "se divorciou".

Tudo isso fica numa tabela única e central de **acontecimentos**, ligada ao membro. A ideia é que, no futuro, ela registre tudo no sistema: presença em evento, em célula e em curso, e os fatos isolados. A tabela existe mais para consultas e relatórios do que para ser vista na tela.

Neste primeiro momento só os eventos e os fatos isolados gravam acontecimentos. As presenças em aula (`LessonAttendance`) e os vínculos de célula e curso continuam como estão, e não há migração de dados antigos. A centralização completa fica para a migração ao Django, onde a ligação de origem passa a ser uma *generic foreign key*.

## Objetivos

- Cadastrar eventos com título, descrição, data de início e hora de início.
- Fazer a chamada do evento: cada pessoa entra uma única vez, como **Participou** ou como **Serviu**.
- Ter um painel do evento que responda: quantas pessoas participaram, quantas serviram e quem serviu.
- Mostrar no painel do membro o **histórico completo** dele, com eventos e acontecimentos isolados numa lista só, carregando 20 por vez com rolagem infinita.
- O painel do evento e o histórico do membro montam seus dados a partir da mesma tabela de acontecimentos. Não há outra fonte de presença em evento.
- Registrar um acontecimento isolado do membro num modal simples e minimalista.

## Fora do escopo

- Registrar ausência ("não participou"). Fica para depois.
- Categorias ou tipos para os acontecimentos isolados. É só texto livre.
- Página própria de acontecimentos, relatórios em PDF e exportação.
- Migrar `LessonAttendance`, `CellMember` ou `CourseEnrollment` para a tabela de acontecimentos.
- Check-in público por QR Code em eventos.
- Editar ou excluir um acontecimento isolado depois de salvo.

## O que não pode acontecer

- Uma pessoa contada duas vezes no mesmo evento.
- Data e hora guardadas juntas num `DateTime`. Isso fere a regra do sistema: data e hora ficam sempre em campos separados.
- Acontecimento de evento sem evento. Excluir o evento apaga os acontecimentos dele.

## Restrições

- Next.js 16 (ler `node_modules/next/dist/docs/` antes de escrever código, conforme o `AGENTS.md`), Mantine 9, Prisma 7 com SQLite.
- Dependências só por pnpm.
- Datas no padrão "só dia" de `src/lib/date-only.ts`: meia-noite UTC no banco e `YYYY-MM-DD` no tráfego. A hora fica num campo à parte, como texto `HH:MM` (24h). O texto ordena corretamente e não passa por fuso.
- Interface em português, seguindo o `DESIGN.md` e os padrões das telas de aulas, ministérios e membros.

## Abordagens consideradas

1. **Uma tabela, com uma chave estrangeira opcional para cada origem (escolhida).** Hoje só existe `eventId`; `cellId` e `courseId` entram quando forem necessários. O banco garante a integridade: a exclusão do evento apaga os acontecimentos em cascata e a unicidade é por pessoa e evento. O custo é que cada linha copia a data e a hora do evento, e essa cópia precisa ser atualizada quando o evento muda.
2. **Uma tabela com origem genérica (`tipoOrigem` + `idOrigem`).** Não exige mudar o schema para novas origens, mas perde a cascata e a validação no banco. Com SQLite e Prisma, essa responsabilidade passaria para o código. Fica para o Django, onde a *generic foreign key* resolve isso.
3. **Uma tabela de presença em evento separada (como `LessonAttendance`).** É mais simples, mas contraria a tabela central que foi pedida. Descartada.

Para a chamada, foi escolhido um papel único por pessoa (Participou ou Serviu), em vez de duas marcações independentes. Assim "quantos participaram" é o total de presentes, incluindo quem serviu, e "quantos serviram" é um subconjunto desse total.

## Modelo de dados

```prisma
model Event {
  id          Int          @id @default(autoincrement())
  title       String
  description String?
  date        DateTime     // "só dia"
  time        String       // "HH:MM"
  occurrences Occurrence[]
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  @@index([date, time, id])
}

model Occurrence {
  id          Int      @id @default(autoincrement())
  kind        Int      // 1 = evento, 2 = isolado
  memberId    Int
  member      Member   @relation(fields: [memberId], references: [id], onDelete: Cascade)
  eventId     Int?
  event       Event?   @relation(fields: [eventId], references: [id], onDelete: Cascade)
  role        Int?     // só em evento: 1 = Serviu, 2 = Participou
  title       String?  // só no isolado (texto livre obrigatório)
  description String?
  date        DateTime // "só dia"; no de evento, cópia da data do evento
  time        String?  // "HH:MM"; no de evento, cópia da hora do evento
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@unique([eventId, memberId])
  @@index([memberId, date, time, id])
}
```

- `Member` ganha `occurrences Occurrence[]`.
- `kind` e `role` são constantes num módulo de `src/lib`, no estilo de `group-roles.ts`: valores, rótulos e uma função de validação.
- No SQLite, `@@unique([eventId, memberId])` permite vários isolados (`eventId` nulo) para o mesmo membro e impede a mesma pessoa duas vezes no mesmo evento.
- A cópia de data e hora existe para que cada linha se baste num relatório. Ao salvar um evento com data ou hora alterada, a mesma transação faz `updateMany` nos acontecimentos dele.
- Excluir um membro apaga os acontecimentos dele em cascata, como já acontece com as presenças em aula. Por isso o acontecimento não bloqueia a exclusão.

## Telas

### `/eventos`: lista e gaveta

- Novo item "Eventos" no menu lateral (`src/components/app-shell.tsx`), com um ícone Tabler adequado.
- Lista no mesmo molde de `/aulas`: ordenação `id desc` (o padrão dos grids principais, definido em `2026-12-02-grids-por-id-design.md`), rolagem infinita, busca por título e colunas título, data, hora e total de presentes. Cada linha leva ao painel do evento e tem as ações de editar e excluir.
- Gaveta redimensionável (`useResizableDrawer('eventos')`) com Título (obrigatório), Descrição (opcional, várias linhas), Data (`DateField`, obrigatória), Hora (obrigatória, `HH:MM`) e **Chamada**.
- A chamada é paginada como a de grupos: o formulário envia só as mudanças, que podem ser adicionar, trocar o papel ou remover. Cada pessoa aparece com um seletor Participou ou Serviu, e quem é adicionado entra como Participou. A tela de grupos já faz isso em `group-members-field.tsx`, com papéis e sem líder. Fica a critério de quem construir generalizar esse componente ou criar um irmão, desde que a tela de grupos continue igual.
- Ao salvar, numa transação, o sistema grava o evento, aplica as mudanças da chamada (criando acontecimentos com `kind = evento`, a data e a hora do evento) e atualiza a data e a hora dos acontecimentos já existentes.
- Excluir pede confirmação, como as aulas, e informa que a chamada também será apagada.

### `/eventos/[id]`: painel do evento

No molde do painel de ministério. Todos os números e listas vêm da tabela `Occurrence`, filtrada por `eventId`:

- Cabeçalho com título, data, hora, descrição, botão de voltar e botão de editar (abre a mesma gaveta).
- Indicadores: **Participaram** (total de presentes, quem serviu incluído) e **Serviram**.
- Lista **Quem serviu**, ordenada por nome, com `PersonPill` levando ao membro.
- Evento inexistente cai no `not-found`.

### Painel do membro (`/membros/[id]`)

- Nova seção **Histórico**: todos os acontecimentos do membro numa lista só, eventos e isolados juntos, do mais recente para o mais antigo (data, hora e id decrescentes; hora vazia vem por último no mesmo dia). Um item de evento mostra o título do evento, data, hora e a etiqueta "Serviu" ou "Participou", com link para o painel do evento. Um item isolado mostra título, data, hora (se houver) e descrição. A primeira página de 20 vem do servidor, e as seguintes chegam por `useInfiniteList` quando o fim da lista aparece. O cursor é `(date, time, id)` do último item.
- Depois de registrar um acontecimento isolado, o histórico é recarregado e o item novo aparece.
- Botão **Registrar acontecimento** abre um modal simples com Título (obrigatório, texto livre), Data (obrigatória, padrão hoje em Brasília), Hora (opcional) e Descrição (opcional). Salvar grava `kind = isolado` e mostra uma notificação.

## Validação

- Título do evento é obrigatório, sem espaços nas pontas. A data precisa ser válida (`parseDateOnly`). A hora precisa estar em `HH:MM` com hora 00 a 23 e minuto 00 a 59.
- Na chamada, ids de membro inválidos ou inexistentes são descartados e papéis fora de 1 ou 2 também. O formato de leitura é o mesmo de `parseGroupChangesField`.
- No acontecimento isolado: título obrigatório, data válida e hora vazia ou em `HH:MM`.
- Todas as ações exigem login (`requireUser`).

## Decisões que ficaram a meu critério

- A hora do acontecimento isolado é **opcional**, porque nem sempre se sabe a hora de um fato da vida. A hora do evento é obrigatória.
- Eventos futuros podem ter chamada, como acontece com as aulas.
- Busca da lista de eventos só por título.
- Os nomes dos modelos ficam em inglês (`Event`, `Occurrence`), como os outros do schema. Na tela, o modelo aparece como "Evento" e "Acontecimento".

## Verificação

- `pnpm prisma migrate dev` gera a migration sem erro.
- Lint e typecheck passam.
- No navegador:
  - Criar um evento com chamada (participantes e quem serviu), conferir os totais e a lista no painel, editar a data e conferir que o painel do membro reflete a nova data, excluir o evento e conferir que ele some do histórico do membro.
  - Num membro com mais de 20 eventos, a rolagem traz o restante sem repetir nem pular nenhum.
  - Registrar um acontecimento isolado pelo modal e conferir que ele aparece no histórico, na posição da sua data, junto com os eventos.
