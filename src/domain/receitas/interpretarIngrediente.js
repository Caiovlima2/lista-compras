import { normalizarTexto } from '../../utils/texto.js';
import { UNIDADE_A_GOSTO } from './medidas.js';

/**
 * Lê uma linha de ingrediente escrita à mão ou copiada de um site:
 * "2 xícaras de [açúcar](https://...);", "1 1/3 xícara açúcar", "5ml de extrato", "sal a gosto".
 * Linha só com o nome (sem quantidade) vira "a gosto".
 * Devolve { ingrediente: { nome, quantidade, unidade, aviso? }, alternativa? } ou { erro }.
 * `alternativa` é o trecho depois de um "ou" ("... ou 5ml de extrato"), guardado para as anotações.
 */

const FRACOES_UNICODE = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const CLASSE_FRACAO = Object.keys(FRACOES_UNICODE).join('');
const NUMEROS_POR_EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, meia: 0.5, meio: 0.5 };

// Cada padrão é testado no começo do texto já sem acentos e em minúsculas.
const PADROES_DE_QUANTIDADE = [
  { regex: new RegExp(`^(\\d+)\\s*([${CLASSE_FRACAO}])`), valor: ([, inteiro, fracao]) => Number(inteiro) + FRACOES_UNICODE[fracao] },
  { regex: new RegExp(`^([${CLASSE_FRACAO}])`), valor: ([, fracao]) => FRACOES_UNICODE[fracao] },
  { regex: /^(\d+)\s+(\d+)\s*\/\s*(\d+)/, valor: ([, inteiro, numerador, denominador]) => Number(inteiro) + numerador / denominador },
  { regex: /^(\d+)\s*\/\s*(\d+)/, valor: ([, numerador, denominador]) => numerador / denominador },
  { regex: /^(\d+(?:[.,]\d+)?)/, valor: ([, numero]) => Number(numero.replace(',', '.')) },
  { regex: /^(meia|meio|uma?|dois|duas|tres)\b/, valor: ([, palavra]) => NUMEROS_POR_EXTENSO[palavra] },
];

const PADROES_DE_UNIDADE = [
  { regex: /^(colheres?|colher)\s*(de\s+)?sopa\b/, unidade: 'cs' },
  { regex: /^(colheres?|colher)\s*(de\s+)?cha\b/, unidade: 'cc' },
  { regex: /^cs\b/, unidade: 'cs' },
  { regex: /^cc\b/, unidade: 'cc' },
  { regex: /^(colheres?|colher)\b/, unidade: 'cs', aviso: 'Assumi colher de sopa' },
  { regex: /^(xicaras?|xic)\b\.?/, unidade: 'xic' },
  { regex: /^pitadas?\b/, unidade: 'pitada' },
  { regex: /^(quilogramas?|quilos?|kg)\b/, unidade: 'kg' },
  { regex: /^(gramas?|gr|g)\b/, unidade: 'g' },
  { regex: /^(mililitros?|ml)\b/, unidade: 'ml' },
  { regex: /^(litros?|l)\b/, unidade: 'L' },
  { regex: /^(unidades?|unid|un)\b\.?/, unidade: 'un' },
];

const UNIDADE_SEM_INDICACAO = 'un';
const PADRAO_ALTERNATIVA = /\s+ou\s+(?=\d|uma?\b|meia\b|meio\b)/i;

const removerLinks = (texto) => texto.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
const removerMarcador = (texto) => texto.replace(/^\s*(?:[-*•–]\s+|\d+[.)]\s+)/, '');
const removerPontuacaoFinal = (texto) => texto.replace(/[\s;.,]+$/, '');
const removerDe = (texto) => texto.replace(/^\s*de\s+/i, '');
const capitalizar = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Aplica o primeiro padrão que combina. `texto` é cortado no mesmo tamanho do trecho lido (sem acentos = mesmo comprimento). */
function lerNoInicio(texto, padroes) {
  const normalizado = normalizarTexto(texto);
  for (const padrao of padroes) {
    const encontrado = normalizado.match(padrao.regex);
    if (encontrado) return { padrao, encontrado, resto: texto.slice(encontrado[0].length) };
  }
  return null;
}

const ehInteiro = (numero) => Number.isInteger(Math.round(numero * 1e6) / 1e6);

export function interpretarIngrediente(linhaBruta) {
  const limpa = removerPontuacaoFinal(removerMarcador(removerLinks(linhaBruta)).trim());
  if (!limpa) return { erro: 'Linha vazia' };

  const [principal, ...restoAlternativa] = limpa.split(PADRAO_ALTERNATIVA);
  const alternativa = restoAlternativa.join(' ou ').trim() || undefined;
  const aviso = [];

  let texto = principal.trim();
  const gosto = /\s+a gosto$/i.test(texto) || /^a gosto\b/i.test(texto);
  if (gosto) texto = texto.replace(/\s*\ba gosto\b\s*/i, ' ').trim();

  const leituraQuantidade = lerNoInicio(texto, PADROES_DE_QUANTIDADE);
  let quantidade = leituraQuantidade ? leituraQuantidade.padrao.valor(leituraQuantidade.encontrado) : null;
  let resto = leituraQuantidade ? leituraQuantidade.resto : texto;
  let unidade = UNIDADE_SEM_INDICACAO;
  let unidadeIndicada = false;

  if (quantidade === null) {
    // Só o nome ("sal a gosto", "salsinha"): tempero sem quantidade.
    quantidade = 1;
    unidade = UNIDADE_A_GOSTO;
    unidadeIndicada = true;
    if (!gosto) aviso.push('Sem quantidade: tratei como "a gosto"');
  } else {
    resto = removerDe(resto.trimStart());
    const leituraUnidade = lerNoInicio(resto, PADROES_DE_UNIDADE);
    if (leituraUnidade) {
      unidade = leituraUnidade.padrao.unidade;
      unidadeIndicada = true;
      if (leituraUnidade.padrao.aviso) aviso.push(leituraUnidade.padrao.aviso);
      resto = removerDe(leituraUnidade.resto.trimStart());
    }
    if (gosto) {
      unidade = UNIDADE_A_GOSTO;
      quantidade = 1;
      aviso.push('Com "a gosto", a quantidade escrita foi ignorada');
    }
  }

  const nome = capitalizar(removerPontuacaoFinal(resto).replace(/\s+/g, ' ').trim());
  if (!nome) return { erro: 'Sem nome do ingrediente' };
  if (!(quantidade > 0)) return { erro: 'Quantidade inválida' };

  if (!unidadeIndicada && !ehInteiro(quantidade)) aviso.push('Quantidade com fração e sem unidade (xícara? colher?) — confira');
  if (alternativa) aviso.push(`Tinha uma opção alternativa ("${alternativa}"); ela foi para as anotações`);

  return { ingrediente: { nome, quantidade, unidade, ...(aviso.length > 0 && { aviso: aviso.join('. ') }) }, alternativa };
}
