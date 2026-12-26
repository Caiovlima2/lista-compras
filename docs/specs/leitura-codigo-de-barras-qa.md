# QA: leitura de código de barras

Data: 26/12/2026. Base: spec `leitura-codigo-de-barras.md` e o código sem commit no computador do PM.
Método: app compilado rodando no Chromium, com leitor, câmera e respostas da Open Food Facts simulados. Nenhum código de produção foi alterado.

## Veredito atual: aprovado nos testes simulados, falta o aparelho real
Primeira rodada: reprovado (duas falhas altas). O PM mandou corrigir as duas; reteste em 26/12/2026:
- Alta 1 corrigida: ao somar no mercado com preço, o item vai para o carrinho com o total e o preço digitado (testado com item pendente, no carrinho e "Já tenho").
- Alta 2 corrigida: trocar o nome por outro produto descarta o código. Limite da regra em `docs/pendencias.md`.
- Testes anteriores de repetido e de câmera repetidos e passando.
- Média e baixas seguem abertas, em `docs/pendencias.md`.

## Falhas

### Alta 1: preço se perde ao somar item escaneado no mercado
Passos: item "Feijão carioca · Marca Exemplo" planejado em casa (sem código); no mercado, escanear, digitar o preço, adicionar e tocar em "Somar".
Esperado: o item vai para o carrinho com o preço digitado.
Obtido: quantidade vira 2, preço é descartado, item continua pendente.
Observação: o "Somar" já descartava o preço em item digitado; o scan torna esse caminho comum.

### Alta 2: código fica no produto errado
Passos: escanear, selecionar o nome inteiro, digitar outro nome e salvar.
Esperado: o código não acompanha um produto diferente.
Obtido: "Sabão em pó" salvo com o código do feijão; o próximo scan diz que o sabão já está na lista. Não há como remover o código pela edição.

### Média 1: digitar o preço durante a busca cancela a busca
Passos: no mercado, escanear e, enquanto aparece "Buscando produto...", digitar o preço.
Esperado: a busca continua e preenche nome, marca e peso.
Obtido: o aviso some e nada é preenchido.

### Baixa 1: mesmo código com 12 e 13 dígitos não é reconhecido
Item salvo com 036000291452 e leitura de 0036000291452 são tratados como produtos diferentes.

### Baixa 2: "Somar" no carrinho não tem "Desfazer"
As outras ações do app têm.

## Critério de aceite não atendido por completo (decisão do PM e do Designer)
"Escanear um item que já está na lista nunca cria outro": vale para item que já tem código. Item planejado em casa sem código e com nome diferente (ex.: "Feijão" x "Feijão carioca") vira um segundo item, e o primeiro continua pendente. Isso acontece sobretudo no primeiro scan de cada produto.

## Passou
- Item com código já na lista: planejando, comprando, no carrinho e "Já tenho".
- Produto já comprado preenche sem consultar a base.
- Código guardado no histórico e em "Usar lista anterior".
- Estados: não encontrado, sem internet, demora, falha, número inválido, câmera bloqueada.
- Câmera desliga ao fechar, voltar e depois da leitura.
- Sem leitor no aparelho, o botão não aparece.
- Tela de 320 px no tema escuro sem rolagem lateral.

## Não testado
Android real (câmera, lanterna, pouca luz, botão voltar), consulta real à Open Food Facts (CORS), cobertura de produtos brasileiros, leitura sem internet no aparelho.

## Testes automáticos
O projeto não tem testes. Sugestão: Vitest para as regras de código, produto e lista. É uma dependência nova e precisa de aprovação.
