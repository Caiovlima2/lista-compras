# Pendências para o PM decidir

Criada em 26/12/2026, a pedido do PM. Nada daqui será feito sem decisão dele.

## Leitura de código de barras

| # | Pendência | O que acontece | Precisa de |
|---|---|---|---|
| 1 | Item planejado sem código e com nome diferente (ex.: "Feijão" x "Feijão carioca") | Vira um segundo item e o primeiro continua pendente. Acontece sobretudo no primeiro scan de cada produto. | Design (ex.: perguntar "é o Feijão que você planejou?") |
| 2 | Digitar o preço enquanto o app busca o produto | A busca é cancelada e nada é preenchido (QA, média). | Decidir se corrige |
| 3 | Mesmo código com 12 e 13 dígitos | São tratados como produtos diferentes (QA, baixa). | Decidir se corrige |
| 4 | "Somar" no carrinho sem "Desfazer" | As outras ações do app têm (QA, baixa). | Decidir se corrige |
| 5 | Item "Já tenho" escaneado no mercado | Volta para a compra. Foi decisão do Dev, não estava no design. | Confirmar ou mudar |
| 6 | Trocar o nome depois do scan | O código só fica no item se o nome salvo tiver pelo menos uma palavra do nome que veio do código. Trocar "Feijão carioca" por "Feijão preto" ainda mantém o código. Em "não encontrado", vale o que a pessoa digitar. Não há como tirar o código pela edição. | Confirmar a regra |
| 7 | Mostrar o preço anterior ao escanear | Deixado para depois no design. | Pensar |
| 8 | Testes automáticos (Vitest) | O projeto não tem testes. | Aprovar dependência nova |
| 9 | Câmera no iPhone | Feita em 27/12/2026 com a biblioteca `barcode-detector`. Falta o teste num iPhone de verdade. | Teste do usuário com iPhone |
| 10 | Outra fonte de produtos (Cosmos, paga) | Só se a Open Food Facts encontrar pouco no teste dos cerca de 30 produtos. | Resultado do teste |
