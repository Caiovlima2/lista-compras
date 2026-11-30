import { UNIDADES } from '../../utils/calculos.js';
import { formatarFracao, formatarMedida } from '../../utils/formatadores.js';
import { arredondar } from '../../utils/numero.js';
import { normalizarTexto } from '../../utils/texto.js';

/**
 * Medidas de cozinha: existem só nas receitas. Na lista de compras elas viram g, ml ou un
 * (ver `converterParaCompra`). `ml` é o volume de uma medida; a pitada não tem volume.
 */
export const MEDIDAS_DE_COZINHA = {
  xic: { singular: 'xícara', plural: 'xícaras', curto: 'xícara', ml: 240 },
  cs: { singular: 'colher de sopa', plural: 'colheres de sopa', curto: 'c. sopa', ml: 15 },
  cc: { singular: 'colher de chá', plural: 'colheres de chá', curto: 'c. chá', ml: 5 },
  pitada: { singular: 'pitada', plural: 'pitadas', curto: 'pitada', ml: null },
  gosto: { singular: 'a gosto', plural: 'a gosto', curto: 'a gosto', ml: null },
};

export const UNIDADE_A_GOSTO = 'gosto';

/** Medidas sem quantidade que dê para comprar (pitada, "a gosto"): vão para a lista como 1 item, sem somar. */
const ehSemMedida = (unidade) => MEDIDAS_DE_COZINHA[unidade]?.ml === null;

/** Unidades aceitas nos ingredientes de uma receita. */
export const UNIDADES_RECEITA = [...UNIDADES, ...Object.keys(MEDIDAS_DE_COZINHA)];

export const ehMedidaDeCozinha = (unidade) => Object.hasOwn(MEDIDAS_DE_COZINHA, unidade);

export const rotuloCurtoDaUnidade = (unidade) => (ehMedidaDeCozinha(unidade) ? MEDIDAS_DE_COZINHA[unidade].curto : unidade);

/** "2 xícaras", "1 ½ colher de sopa", "700 g". */
export function descreverMedida(quantidade, unidade) {
  if (unidade === UNIDADE_A_GOSTO) return MEDIDAS_DE_COZINHA.gosto.singular;
  if (!ehMedidaDeCozinha(unidade)) return formatarMedida(quantidade, unidade);
  const { singular, plural } = MEDIDAS_DE_COZINHA[unidade];
  return `${formatarFracao(quantidade)} ${quantidade > 1 ? plural : singular}`;
}

/* ---------- Conversão para a lista de compras ---------- */

/**
 * Como cada ingrediente se compra. `liquido`: vendido por volume (ml/L).
 * `gPorMl`: peso de 1 ml (uma xícara de açúcar pesa menos que uma de mel).
 * A ordem importa: a primeira regra que combina vale ("leite condensado" antes de "leite").
 * Valores aproximados das tabelas de medidas caseiras; ingrediente fora da tabela é estimado.
 */
const REGRAS_DE_COMPRA = [
  { nomes: ['leite condensado'], gPorMl: 1.3 },
  { nomes: ['leite em po'], gPorMl: 0.5 },
  { nomes: ['leite de coco', 'creme de leite', 'leite', 'agua', 'oleo', 'azeite', 'suco', 'vinho', 'vinagre', 'caldo', 'iogurte', 'shoyu', 'molho de soja', 'extrato de baunilha', 'essencia', 'licor', 'cerveja'], liquido: true },
  { nomes: ['acucar de confeiteiro'], gPorMl: 0.54 },
  { nomes: ['acucar mascavo'], gPorMl: 0.63 },
  { nomes: ['acucar'], gPorMl: 0.75 },
  { nomes: ['farinha de rosca'], gPorMl: 0.42 },
  { nomes: ['farinha'], gPorMl: 0.5 },
  { nomes: ['amido de milho', 'maisena', 'polvilho'], gPorMl: 0.54 },
  { nomes: ['fuba'], gPorMl: 0.6 },
  { nomes: ['aveia'], gPorMl: 0.35 },
  { nomes: ['arroz'], gPorMl: 0.8 },
  { nomes: ['feijao', 'lentilha', 'grao de bico'], gPorMl: 0.75 },
  { nomes: ['cacau', 'chocolate em po', 'achocolatado'], gPorMl: 0.42 },
  { nomes: ['manteiga', 'margarina'], gPorMl: 0.83 },
  { nomes: ['mel'], gPorMl: 1.4 },
  { nomes: ['sal'], gPorMl: 1.2 },
  { nomes: ['coco ralado'], gPorMl: 0.35 },
  { nomes: ['queijo ralado', 'parmesao'], gPorMl: 0.4 },
];

/** Peso de 1 ml usado quando o ingrediente não está na tabela (a quantidade fica marcada como estimada). */
const G_POR_ML_PADRAO = 1;

const contemPalavras = (nomeNormalizado, trecho) => ` ${nomeNormalizado} `.includes(` ${trecho} `);
const buscarRegra = (nome) => {
  const normalizado = normalizarTexto(nome);
  return REGRAS_DE_COMPRA.find(({ nomes }) => nomes.some((trecho) => contemPalavras(normalizado, trecho)));
};

const arredondarParaCima = (valor) => Math.ceil(arredondar(valor, 6));

/**
 * O que comprar para um ingrediente da receita: { quantidade, unidade, estimada, semMedida }.
 * Pitada e "a gosto" viram 1 un marcada `semMedida` (o tempero precisa estar na lista; o usuário marca "já tenho").
 * Unidades normais passam sem mudança.
 */
export function converterParaCompra({ nome, quantidade, unidade }) {
  if (ehSemMedida(unidade)) return { quantidade: 1, unidade: 'un', estimada: false, semMedida: true };
  if (!ehMedidaDeCozinha(unidade)) return { quantidade, unidade, estimada: false, semMedida: false };

  const { ml } = MEDIDAS_DE_COZINHA[unidade];

  const volume = quantidade * ml;
  const regra = buscarRegra(nome);
  if (regra?.liquido) return { quantidade: arredondarParaCima(volume), unidade: 'ml', estimada: false, semMedida: false };
  return { quantidade: arredondarParaCima(volume * (regra?.gPorMl ?? G_POR_ML_PADRAO)), unidade: 'g', estimada: !regra, semMedida: false };
}

/** Explica o que vai para a lista de compras quando a medida é de cozinha ("≈ 360 g na lista"); '' nas demais. */
export function descreverCompra(ingrediente) {
  if (!ehMedidaDeCozinha(ingrediente.unidade)) return '';
  const compra = converterParaCompra(ingrediente);
  if (compra.semMedida) return 'Vai para a lista, sem medida';
  return `≈ ${formatarMedida(compra.quantidade, compra.unidade)} na lista${compra.estimada ? ' (estimado)' : ''}`;
}
