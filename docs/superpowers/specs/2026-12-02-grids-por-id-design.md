# Ordenação dos grids por ID

## Intenção

Os cinco grids principais do sistema devem exibir os registros pelo `id` em ordem decrescente, para que os cadastros mais recentes apareçam primeiro. A paginação infinita deve continuar sem registros duplicados ou omitidos.

## Escopo

- Membros
- Ministérios
- Células
- Cursos
- Aulas

Seletores, listas de membros dentro de drawers e painéis internos mantêm suas ordenações próprias por nome, papel ou carga, pois não são os grids principais solicitados.

## Abordagens consideradas

- Alterar apenas o navegador. Não atende à paginação, pois as páginas já chegam ordenadas do servidor.
- Alterar todas as consultas, incluindo seletores e listas internas. Amplia o escopo e muda fluxos que hoje dependem de busca alfabética.
- Alterar as consultas dos cinco grids e criar cursores específicos por `id`. Esta é a abordagem escolhida porque mantém a paginação consistente e limita a mudança às tabelas visíveis.

## Decisões

- Grids de membros, ministérios, células e cursos usam `id desc` e cursores que continuam a partir de `id` menor.
- O grid de aulas deixa de ordenar por data e passa a usar somente `id desc`.
- Tipos de cursor usados por seletores permanecem separados e inalterados.
- A verificação será feita com lint e build do projeto, preservando as alterações locais já existentes no painel de Ministérios.
