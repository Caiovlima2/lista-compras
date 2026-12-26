# Leitura de código de barras (primeira versão)

Papel: Designer. Destino no app: `docs/specs/leitura-codigo-de-barras.md`.
Revisada após ler o CLAUDE.md e o código do cadastro (formItem, abaLista, item, lista, historico, sessao, medida). App rodado numa cópia em 26/12/2026 para conferir as telas.
**Decisão do PM (26/12/2026): a primeira versão do scan é só para Android.** No iPhone o botão Escanear não aparece e o cadastro manual segue igual.

## Problema
Cadastrar um item digitando é lento, no mercado, com pressa e uma mão só.

## Usuário
Quem está com o produto na mão, em casa (montando a lista) ou no mercado (comprando).

## O que o app já tem
- Dois modos: planejando e comprando ("no mercado" abaixo é o modo comprando).
- Um só formulário: na página ao planejar, num painel pelo "+ Item" ao comprar.
- Campos de nome, marca, peso e unidade (g, kg, ml, L, un).
- Aviso de duplicado por nome e marca, com "somar" ou "manter separado". Continua igual para item digitado.
- Cartão "Último pago", que aparece quando o nome preenchido é conhecido. Vai aparecer também após o scan, sem trabalho extra.

## Fluxo
1. No formulário do item, botão **Escanear** (mínimo 48 px). A câmera abre, com "Digitar o número" e "Fechar".
2. Código lido: a câmera fecha e há retorno imediato (aviso na tela e vibração onde houver).
3. O app procura o código primeiro no que já está salvo no aparelho.
   - Item já está na lista, comprando: abre o item com o preço em foco. Não duplica. Só vira "pego" com preço.
   - Item já está na lista, planejando: avisa "Já está na lista" e mostra o item.
   - Item já está no carrinho: avisa "Já está no carrinho" e oferece somar mais um (proposta).
   - Código conhecido, fora da lista: preenche com os dados salvos.
4. Código novo: consulta a Open Food Facts.
   - Achou: preenche nome, marca e peso ou volume. A pessoa confere e pode editar.
   - No modo comprando, o foco vai para o preço.
5. Ao salvar, o código fica guardado com o item, para reconhecer da próxima vez.

## Estados
| Estado | O que aparece |
|---|---|
| Padrão | Câmera com área de leitura e "Aponte para o código de barras" |
| Carregando | "Buscando produto...", com opção de preencher sem esperar |
| Não encontrado (vazio) | "Não encontramos este produto. Preencha você." Cadastro aberto, código guardado |
| Sem internet ou demora | "Sem internet. Preencha você." Cadastro aberto, código guardado |
| Dados incompletos | Preenche o que veio; o resto fica vazio e editável |
| Câmera sem permissão | Explica como liberar e oferece "Digitar o número" |
| Pouca luz ou código danificado | Depois de alguns segundos, sugere "Digitar o número"; lanterna se o aparelho permitir |
| Número inválido | "Confira o número" junto do campo |
| Falha ou limite da fonte | "Não deu para buscar agora. Preencha você." |

## Critérios de aceite
- Escanear um item que já está na lista nunca cria outro.
- Nenhum item é marcado como pego sem preço.
- Código já salvo no aparelho preenche os dados mesmo sem internet.
- Sem internet, sem câmera ou sem resultado, o cadastro manual continua possível.
- A pessoa sempre confere os dados preenchidos antes de salvar.
- Itens já salvos pelos testers continuam funcionando.

## Fora do escopo
Câmera no iPhone; Preço automático; mostrar o preço anterior ao escanear (a pensar); Cosmos (só se a cobertura for ruim; a API agora é paga); buscar depois o que foi escaneado sem sinal; enviar produtos para a Open Food Facts.

## Usabilidade
- Sem tutorial: o botão tem texto, não só ícone.
- Uso com uma mão: ações da câmera na parte de baixo.
- Avisos em texto, sem depender só de cor, som ou vibração.

## Para o Dev verificar
- Só Android: usar o leitor nativo do navegador (BarcodeDetector), sem biblioteca. Mostrar o botão apenas quando o navegador tiver o leitor.
- Open Food Facts: leitura sem chave, com limite por minuto (as fontes consultadas divergem, 15 ou 100) e pedido de identificação do app. Ver como fazer isso pelo navegador.
- Os dados têm licença ODbL: citar a Open Food Facts no app.
- O item não tem campo de código. Criar como opcional, sem quebrar dados antigos (`normalizarItem`).
- `criarRegistroHistorico` copia uma lista fixa de campos: incluir o código, senão ele se perde ao finalizar a compra.

## A confirmar com o PM
- A diferença entre planejando e comprando para item já na lista é proposta do Designer.
- Item cadastrado antes sem código: se nome e marca baterem, vale o aviso de duplicado que já existe. Nomes escritos de outro jeito não serão reconhecidos.
- O CLAUDE.md pede aprovação para enviar dados a serviço externo: a busca envia o número do código à Open Food Facts.

## Teste de cobertura
Escanear cerca de 30 produtos comprados de verdade e anotar quantos vêm com nome e peso certos.
