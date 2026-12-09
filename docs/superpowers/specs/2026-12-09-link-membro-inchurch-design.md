# Link da ficha do membro na inChurch

## Intenção

Permitir que a equipe abra a ficha correspondente na inChurch a partir do detalhe do membro no Jetro. O Jetro e a inChurch têm IDs próprios, então o vínculo precisa guardar explicitamente o ID da inChurch.

## Desenho

- Adicionar ao modelo `Member` um campo opcional e único para o ID numérico da pessoa na inChurch.
- Exibir esse campo no formulário administrativo existente de criar e editar membro. Campo vazio significa que o membro ainda não está vinculado.
- Na página de detalhe do membro, mostrar o botão “Abrir na inChurch”. Com ID, o botão abre `https://admin.inchurch.com.br/pessoas/membros/detalhe/{id}` em nova aba. Sem ID, fica desabilitado e informa que o ID deve ser preenchido no cadastro.
- Persistir o campo por uma migração aditiva, preservando registros existentes.

## Abordagens

- **ID informado no cadastro — escolhida:** simples e compatível com o pedido. A equipe associa o registro local ao ID correto da inChurch.
- Busca pela API usando CPF: automatizaria a associação, mas exige credenciais e implementação da integração, fora deste escopo.

## Limites e cuidados

- O campo será apenas no formulário administrativo de membros, não no auto-cadastro público.
- Esta alteração não cria nem sincroniza membros pela API inChurch.
- Validar que o ID informado é inteiro positivo e não está associado a outro membro local.
- O link administrativo depende de o usuário ter sessão e permissão no painel inChurch.
- Há mudanças locais não commitadas no schema e na ficha do membro; a implementação deve preservá-las e acrescentar apenas o necessário.

## Resultado esperado

Um membro pode ser vinculado à sua ficha da inChurch pelo formulário administrativo e, depois disso, a equipe abre diretamente esse cadastro a partir da ficha do Jetro.
