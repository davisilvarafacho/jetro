# Parâmetros do sistema — design curto

## Intenção

Tirar do código os valores de **regra de negócio** que a igreja pode querer ajustar, guardando-os numa tabela que os usuários editam numa tela de Configurações. Os parâmetros nascem pelo `pnpm seed`, de forma idempotente.

## Objetivos

- Tabela nova `Parameter` com código, descrição e valor.
- Primeira leva: `LOAD_GOAL` (meta de carga de serviço, padrão 2) e `LOAD_DANGER` (perigo, padrão 4), hoje constantes em `src/lib/service-load.ts`.
- Tela `/configuracoes`, com item no menu, listando os parâmetros e permitindo editar o valor.
- Tudo que usa os limites passa a ler da tabela: painel do membro, painel do ministério, lista de pessoas do ministério e aviso de sobrecarga (incluindo as faixas "0–2 / 3 / 4+", hoje escritas à mão).

## Fora do escopo

- Parâmetros técnicos/do sistema (tamanho de página, duração da sessão, larguras de drawer, debounce).
- `OVERLOAD_PREVIEW`, `PARCA_PREVIEW`, `DEPENDENT_LESSONS`.
- Criar ou excluir parâmetros pela tela; histórico de alterações; permissões por usuário.

## Anti-objetivos

- Rodar o seed de novo não pode sobrescrever um valor que o usuário ajustou.
- Valor inválido salvo não pode quebrar as telas que usam a regra.

## Abordagens

1. **Ler do banco a cada uso e repassar (escolhida).** Função no servidor lê os parâmetros; `loadLevel(count, limites)` deixa de usar constantes; páginas do servidor repassam os limites aos componentes do navegador; o aviso de sobrecarga recebe os limites na mesma resposta de `loadServiceLoad`. Simples e com efeito imediato ao salvar.
2. Carregar no layout e compartilhar por contexto: toda página carregaria parâmetros, e as páginas do servidor leriam por outro caminho.
3. Cache com invalidação: complexidade sem ganho em SQLite com duas linhas.

## Como fica

- **Schema:** `model Parameter { id Int @id @default(autoincrement()); code String @unique; description String; value String; createdAt; updatedAt }`, com migração. Valor em texto, para servir a parâmetros futuros de outros tipos.
- **Catálogo em código** (`src/lib/parameters.ts`): os códigos conhecidos, com descrição, valor padrão e validação de cada um. É a fonte do seed e da validação ao salvar.
- **Seed:** para cada parâmetro do catálogo, cria se não existir e atualiza só a descrição se existir. O valor existente nunca é tocado.
- **Leitura:** `getLoadThresholds()` devolve `{ goal, danger }`. Se a linha não existir (seed não rodou) ou o valor não for válido, usa o padrão do catálogo. *(Minha decisão: o sistema continua funcionando antes do seed.)*
- **Validação ao salvar:** inteiro ≥ 0; `LOAD_DANGER` maior que `LOAD_GOAL`, conferido contra o valor atual do outro parâmetro. Erro aparece no campo.
- **Tela `/configuracoes`:** mesmo padrão das outras telas: tabela (código, descrição, valor); clicar abre o drawer com código e descrição só leitura e o valor editável. Ícone de engrenagem no menu. Qualquer usuário logado pode editar (o sistema não tem perfis).

## Para o construtor

- Nomes exatos de componentes, arquivos CSS e textos de ajuda da tela.
- Como formatar as faixas do aviso quando `danger = goal + 1` (faixa "aviso" com um só número) ou mais larga ("3–5").
