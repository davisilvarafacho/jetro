# JETRO

Cadastro de membros e ministérios para o cuidado pastoral. Roda localmente, com banco SQLite.

## Como rodar

1. Copie `.env.example` para `.env` e preencha `AUTH_SECRET` com um valor gerado por
   `openssl rand -base64 32`. Faça isso **antes** de instalar: o `pnpm install` roda
   `prisma generate`, que precisa do `DATABASE_URL`.
2. `pnpm install`
3. `pnpm db:migrate` — cria o banco `dev.db`.
4. `pnpm create-user` — cadastra o usuário que vai entrar no sistema (nome, e-mail e senha).
5. `pnpm dev` — abre em http://localhost:3000.

## Importar membros da inChurch

Crie um cliente de API local na inChurch com permissão `people:GET` e configure `INCHURCH_API_KEY` e
`INCHURCH_API_SECRET` em `.env`. O comando lê todas as páginas de pessoas e seleciona apenas quem tem perfil de
membro, status aprovado e situação ativa. O modo padrão é simulação:

```sh
pnpm import:inchurch
```

Revise o resumo e os IDs que precisam de atenção. Para gravar, rode:

```sh
pnpm import:inchurch -- --apply
```

O importador associa primeiro pelo ID da inChurch e depois pelo CPF. Em registros existentes, só preenche campos
vazios; novos cadastros exigem CPF válido, nome e sobrenome e telefone brasileiro válido. Importa apenas os dados
com correspondência no cadastro Jetro; dados exclusivos da inChurch ficam de fora.
