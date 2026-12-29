# CCCAFE · Centro Comercial Café SJ

Gestão de compras, estoque por lote, vendas e contas a pagar e receber. A interface vem compilada em `public/mesa`. O servidor usa Node.js 24 e SQLite. O pacote inclui o código-fonte.

## Instalação no Coolify

1. Conecte o repositório ao Coolify e selecione a branch `main`. Confira se `Dockerfile` e `compose.yaml` aparecem na raiz.
2. Escolha Docker Compose e informe `/compose.yaml` como arquivo. Se a aplicação já existe, use o mesmo recurso para manter os volumes.
3. Em **Environment Variables**, defina `ADMIN_PASSWORD` com uma senha exclusiva de pelo menos 12 caracteres e deixe **Runtime** habilitado. A imagem pode ser construída com **Build Time** desabilitado para essa variável. Se preferir usar a senha gerada pelo Coolify, deixe `ADMIN_PASSWORD` em branco e consulte `SERVICE_PASSWORD_CCCAFE` no painel. Guarde a senha fora do repositório.
4. No serviço `cccafe`, configure um domínio HTTPS apontando para a porta interna `3000`. Use uma única instância.
5. Confira as montagens persistentes `/data` e `/backups` do Compose. Faça o deploy. A verificação de saúde em `/healthz` retorna `{"ok":true}`.
6. Abra o domínio e entre com a senha de administração. Os registros começam vazios. Cada instalação tem a sua própria base.

Se o deploy anterior parou em `ADMIN_PASSWORD is missing a value`, carregue a versão atual da branch `main` e faça **Redeploy**. Uma senha manual válida tem prioridade. Se estiver ausente ou curta demais, o sistema aceita apenas a senha automática válida do Coolify, de 32 ou 64 caracteres alfanuméricos. O log identifica o uso dessa opção sem imprimir a senha. Sem nenhuma das duas, o servidor recusa a inicialização.

No modo **Dockerfile** do Coolify, preserve as montagens `/data` e `/backups`, confirme a porta interna `3000` e verifique a aba **Domains**. O domínio da aplicação deve estar vinculado ao recurso também após uma troca de modo. O servidor reconhece `SERVICE_PASSWORD_CCCAFE` diretamente quando essa variável já existe em produção com **Runtime** habilitado. Se não houver senha automática, defina `ADMIN_PASSWORD` no ambiente de execução, salve e faça **Redeploy**. Fora do Coolify, defina `ADMIN_PASSWORD`. Em montagens de pastas do servidor, o usuário do contêiner (UID 1000) precisa de permissão de escrita nessas pastas.

## Operação

- Em **Nova compra**, escolha ou digite o nome do produtor. Informe o peso em kg ou sacas e o preço por saca de 60 kg. Para 1.500 kg, por exemplo, digite `1500` em quilos. Use vírgula para decimais, como `1.850,50` no preço.
- Cada compra cria um lote. Em **Estoque**, toque no código para ver origem, saldo, custo e saídas.
- Em **Nova venda**, escolha o comprador e os lotes. Cada linha tem seu peso e preço. O sistema aceita vendas parciais e verifica o saldo de todos os lotes antes de concluir a operação.
- Em **Financeiro**, use **Dar baixa** para registrar o valor pago ou recebido. A baixa pode ser parcial. A opção de pagamento imediato lança a baixa no dia da operação. Os registros servem para controle interno.
- Abra o código de uma operação para imprimir ou salvar o comprovante em PDF no navegador. A margem bruta é o valor da venda menos o custo de compra da parte vendida. O comprovante do comprador omite os custos internos.
- Para corrigir uma negociação, cancele a operação e faça um novo lançamento. Cancelar uma venda recompõe os saldos dos lotes. Para cancelar uma compra com vendas ativas, cancele as vendas vinculadas primeiro. Os cancelamentos ficam no histórico. Os pagamentos efetivos são tratados diretamente com os parceiros.
- A opção de exportação em cada lista baixa um CSV com os filtros aplicados. **Como usar** fica no menu lateral.

## Atualizações e cópias de segurança

O banco fica em `/data/cccafe.sqlite`. O servidor aplica novas migrações de banco na inicialização. Faça o redeploy do mesmo recurso, preservando os dois volumes. As sessões expiram após 12 horas ou no reinício do serviço.

O servidor cria uma cópia SQLite após o primeiro lançamento e verifica a necessidade de nova cópia a cada seis horas e após as gravações. Guarda as oito últimas cópias semanais em `/backups`. Mantenha também uma cópia fora do servidor. O backup automático local depende da disponibilidade do volume de backups.

Antes de uma restauração, pare a aplicação, copie a pasta de dados inteira para um local seguro e mova os arquivos atuais `cccafe.sqlite`, `cccafe.sqlite-wal` e `cccafe.sqlite-shm`, se existirem, para essa pasta de segurança. Copie o backup escolhido para `/data/cccafe.sqlite`, ajuste as permissões para o usuário do contêiner e inicie a aplicação. Confira estoque e movimentações.

## Desenvolvimento

Com Node.js 24, defina `ADMIN_PASSWORD` no ambiente e rode `node coolify/server.mjs`. Abra `http://localhost:3000`. As pastas padrão em execução local são `data` e `data/backups`. Para editar as telas em `shared`, execute `npm install` e `npm run build` e inclua no repositório os arquivos recompilados `public/mesa/app.js` e `public/mesa/app.css`.

## Créditos

A marca foi fornecida para o sistema da CCCAFE. A fotografia [Coffee Plantation](https://commons.wikimedia.org/wiki/File:Coffee_Plantation.jpg), de Fernando Rebêlo, é usada sob [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), com recorte visual e sobreposição em CSS. Licenças de DM Sans, Lucide e React incluídas em `public/mesa`.
