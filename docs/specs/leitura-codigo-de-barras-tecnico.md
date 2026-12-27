# Levantamento técnico: leitura de código de barras

Papel: Dev. Base: spec `leitura-codigo-de-barras.md` e layouts aprovados pelo PM em 26/12/2026.
Levantamento feito antes do desenvolvimento; a situação atual está no plano em etapas.

## Conclusão
Dá para integrar sem back-end e sem chave. Só Android nesta versão. O trabalho maior está na câmera e em não duplicar itens.

## Open Food Facts
- Leitura: `GET https://world.openfoodfacts.org/api/v2/product/{código}.json?fields=product_name,product_name_pt,brands,product_quantity,product_quantity_unit,quantity`
- Sem chave. O navegador não deixa definir a identificação (User-Agent) de forma confiável: enviar `app_name` e `app_version` na URL.
- Limite por usuário; as fontes divergem (15 ou 100 leituras por minuto). Para uma pessoa escaneando, o menor já atende na maioria dos casos.
- Não encontrado: tratar tanto resposta 404 quanto `status: 0`.
- Mapeamento: nome = `product_name_pt` ou `product_name`; marca = primeira de `brands`; peso = `product_quantity` + unidade (1000 g vira 1 kg, 1000 ml vira 1 L). Categoria: usar a sugestão por nome que o app já tem.
- Dados incompletos ou errados são possíveis: a pessoa sempre confere.
- Licença ODbL: mostrar "Fonte: Open Food Facts".
- **Não testado:** a ferramenta de leitura daqui foi recusada pelo site. Acesso direto do navegador (CORS) e cobertura de produtos brasileiros precisam ser testados na etapa 1.

## Câmera e leitor (só Android, decisão do PM em 26/12/2026)
- Usar o leitor nativo do navegador (`BarcodeDetector`), disponível no Chrome para Android e no Samsung Internet. Sem dependência nova e sem mudar `vite.config.js`.
- O botão Escanear só aparece quando o navegador tem o leitor. No iPhone e no Firefox para Android ele fica oculto, e o app continua como hoje.
- Ler só EAN-13, EAN-8, UPC-A e UPC-E.
- A câmera só funciona em HTTPS ou localhost.
- Desligar a câmera ao fechar o painel ou trocar de aba.
- A testar em aparelho real: leitura sem internet e qualidade com pouca luz.

## Mudanças no código
| Arquivo | Mudança |
|---|---|
| `domain/item.js` | campo opcional `codigo` em `criarItem` e `normalizarItem` |
| `domain/historico.js` | incluir `codigo` no registro da compra |
| `domain/lista.js` | achar item pelo código (e por nome e marca) |
| `domain/produto.js` (novo) | converter a resposta externa no formato do item |
| `services/produtos.js` (novo) | chamada à Open Food Facts, com tempo limite e validação |
| `components/leitorCodigo.js` (novo) | câmera, digitar número, erros |
| `components/formItem.js`, `app/abaLista.js`, `index.html` | botão, preenchimento e comportamentos |
| `components/reaproveitarLista.js` | conferir se o código é mantido ao copiar lista |

Produtos conhecidos: buscar o código na lista atual e no histórico. Sem cache separado nesta versão. Limite: item apagado que nunca foi comprado é esquecido.

## Plano em etapas
1. Digitar o número, buscar na Open Food Facts e preencher. Sem dependência nova. Testar cerca de 30 produtos reais.
2. Item repetido: na lista, no carrinho, e guardar o código no histórico.
3. Câmera com o leitor nativo e uso offline.
4. Estados de erro, crédito da fonte e revisão. Depois, QA.

**Situação em 26/12/2026:** etapas 1 a 4 com código pronto, sem commit. Build e testes com leitor, câmera e respostas simulados passaram. O PM vai testar tudo de uma vez: Android real (câmera, lanterna, pouca luz, sem internet), consulta real (CORS) e os cerca de 30 produtos. Falta o QA. Decisão do Dev a conferir: item "Já tenho" escaneado no mercado volta para a compra.

Cada etapa: `npm run build` e teste manual. Sem push sem aprovação (o push publica para os testers).

## Aprovação do PM
1. Enviar o número do código à Open Food Facts: aprovado em 26/12/2026, ao mandar começar o desenvolvimento.

## iPhone (27/12/2026, aprovado pelo PM)
- Substitui o "só Android" acima. Onde não há `BarcodeDetector`, o app carrega a biblioteca `barcode-detector` (ZXing em WebAssembly, licença MIT). O Android segue com o leitor nativo.
- O arquivo do leitor (cerca de 400 KB comprimido) é publicado junto com o app. A imagem não sai do aparelho.
- O service worker guarda esse arquivo em todos os aparelhos, inclusive Android. Evitar isso exige mudar `vite.config.js`.
- Testado aqui no Chromium sem o leitor nativo, lendo um EAN-13 numa câmera simulada. Não testado em iPhone nem no Safari.
