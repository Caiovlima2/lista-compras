import { UNIDADE_PADRAO, calcularPrecoBase } from '../utils/calculos.js';
import { normalizarTexto } from '../utils/texto.js';
import { gerarId } from '../utils/id.js';

/**
 * Um item da lista.
 * - preco: preço ESTIMADO por unidade (null = "Preço a definir")
 * - compra: null enquanto não está no carrinho; depois { preco, quantidade } reais
 * - categoria: opcional ('' = sem categoria)
 * - origem: de onde veio ({ tipo, nome } do evento), ou null quando foi digitado
 * - jaTenho: true = já existe em casa; fica na lista, mas fora do total e do modo mercado
 * - codigo: código de barras, só quando o item veio de um escaneamento
 */
export function criarItem({ nome, marca = '', preco = null, peso = null, unidade = UNIDADE_PADRAO, quantidade = 1, categoria = '', codigo = '' }) {
  return {
    id: gerarId(),
    nome: nome.trim(),
    marca: marca.trim(),
    preco,
    quantidade,
    peso,
    unidade,
    categoria,
    jaTenho: false,
    origem: null,
    compra: null,
    ...(codigo ? { codigo } : {}),
  };
}

// Itens salvos antes de existir a unidade "un" eram medidos em gramas.
const UNIDADE_LEGADA = 'g';

/** Garante o formato atual em dados salvos por versões anteriores do app. */
export function normalizarItem(bruto) {
  const { comprado, precoBase, rotuloBase, mercado, ...item } = bruto;
  const compra = bruto.compra ?? (comprado ? { preco: bruto.preco, quantidade: bruto.quantidade ?? 1 } : null);

  return {
    marca: '',
    preco: null,
    peso: null,
    unidade: UNIDADE_LEGADA,
    quantidade: 1,
    categoria: '',
    jaTenho: false,
    origem: null,
    ...item,
    compra,
  };
}

/** Identifica "o mesmo produto" (nome + marca, sem acentos e sem diferença de maiúsculas). */
export const chaveDoItem = ({ nome, marca }) => `${normalizarTexto(nome)}|${normalizarTexto(marca ?? '')}`;

/** Preço por kg/L/un do item (usa o preço pago, se houver, senão o estimado). */
export function calcularPrecoBaseDoItem(item) {
  const preco = item.compra?.preco ?? item.preco;
  return calcularPrecoBase(preco, item.peso, item.unidade);
}

/**
 * Cria itens a partir de descrições (nome, medida...) marcando de onde vieram: { tipo, nome }.
 * Devolve entradas { item, somavel } para `mesclarNaLista`: tempero sem medida ("sal a gosto") não soma.
 */
export const criarEntradasDeOrigem = (descricoes, origem) =>
  descricoes.map((descricao) => ({ item: { ...criarItem(descricao), origem }, somavel: !descricao.semMedida }));
