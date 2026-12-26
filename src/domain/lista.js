import { arredondar } from '../utils/numero.js';
import { chaveDoItem } from './item.js';
import { FAMILIAS, medidaParaItem } from './medida.js';

export const estaNoCarrinho = (item) => item.compra !== null;

/** Filtros da lista no planejamento. */
export const FILTROS = { TODOS: 'todos', A_COMPRAR: 'aComprar', EM_CASA: 'emCasa' };

export const estaEmCasa = (item) => item.jaTenho === true;

/** Itens que realmente precisam ser comprados (entram nos totais e no modo mercado). */
export const itensAComprar = (itens) => itens.filter((item) => !estaEmCasa(item));

export const itensEmCasa = (itens) => itens.filter(estaEmCasa);

/** Marca ou desmarca "já tenho". Um item que já está em casa não pode estar no carrinho. */
export const definirEmCasa = (item, emCasa) => ({ ...item, jaTenho: emCasa, compra: emCasa ? null : item.compra });

const subtotalPrevisto = (item) => (item.preco ?? 0) * item.quantidade;
const subtotalPago = (item) => (item.compra ? item.compra.preco * item.compra.quantidade : 0);

const somar = (itens, calcular) => itens.reduce((total, item) => total + calcular(item), 0);

/** Soma dos preços estimados de todos os itens da lista. */
export const calcularTotalPrevisto = (itens) => somar(itens, subtotalPrevisto);

/** Soma do que realmente foi colocado no carrinho. */
export const calcularTotalNoCarrinho = (itens) => somar(itens, subtotalPago);

export const contarNoCarrinho = (itens) => itens.filter(estaNoCarrinho).length;

export const contarSemPreco = (itens) => itens.filter((item) => item.preco === null).length;

/** Diferença entre pago e estimado, só considerando itens no carrinho que tinham estimativa. */
export function calcularDiferenca(itens) {
  return itens
    .filter((item) => estaNoCarrinho(item) && item.preco !== null)
    .reduce((total, item) => total + subtotalPago(item) - subtotalPrevisto(item), 0);
}

/** Diferença de um único item (null quando não há como comparar). */
export function calcularDiferencaDoItem(item) {
  if (!estaNoCarrinho(item) || item.preco === null) return null;
  return subtotalPago(item) - subtotalPrevisto(item);
}

export const calcularSubtotalExibido = (item) => (estaNoCarrinho(item) ? subtotalPago(item) : subtotalPrevisto(item));

/** Quanto se esperava gastar com os itens que já estão no carrinho (só os que tinham estimativa). */
export const calcularMetaDoCarrinho = (itens) =>
  somar(
    itens.filter((item) => estaNoCarrinho(item) && item.preco !== null),
    subtotalPrevisto,
  );

/** Mantém a ordem, mas leva os itens já no carrinho para o fim: o que falta pegar fica sempre no alto da tela. */
export const pendentesPrimeiro = (itens) => [...itens.filter((item) => !estaNoCarrinho(item)), ...itens.filter(estaNoCarrinho)];

export const contarPendentes = (itens) => itens.filter((item) => !estaNoCarrinho(item)).length;

/** Devolve `elemento` à posição `indice` da lista (usado por "Desfazer" depois de remover). Não duplica se já estiver lá. */
export function reinserirNaPosicao(lista, elemento, indice) {
  if (lista.some((atual) => atual.id === elemento.id)) return lista;
  const posicao = Math.min(Math.max(indice, 0), lista.length);
  return [...lista.slice(0, posicao), elemento, ...lista.slice(posicao)];
}

/** Procura na lista um item igual (mesmo nome e marca) ao que está sendo adicionado. */
export const encontrarDuplicado = (itens, novo) => itens.find((item) => chaveDoItem(item) === chaveDoItem(novo));

/** Item da lista com o mesmo código de barras. O que ainda falta pegar vem primeiro, depois o do carrinho. */
export function encontrarPorCodigo(itens, codigo) {
  const iguais = itens.filter((item) => item.codigo === codigo);
  return iguais.find((item) => !estaNoCarrinho(item) && !estaEmCasa(item)) ?? iguais.find(estaNoCarrinho) ?? iguais[0] ?? null;
}

/** Soma quantidade a um item existente (na compra, se já estiver no carrinho). */
export function somarQuantidade(item, quantidade) {
  return estaNoCarrinho(item)
    ? { ...item, compra: { ...item.compra, quantidade: item.compra.quantidade + quantidade } }
    : { ...item, quantidade: item.quantidade + quantidade };
}

/* ---------- Juntar itens de receitas e eventos à lista ---------- */

/** Dos itens iguais (mesmo nome e marca), o que ainda pode receber mais quantidade vem primeiro. */
function encontrarParaMesclar(itens, novo) {
  const iguais = itens.filter((item) => chaveDoItem(item) === chaveDoItem(novo));
  return iguais.find((item) => !estaNoCarrinho(item) && !estaEmCasa(item)) ?? iguais[0];
}

/** Quanto o item representa na unidade base (g, ml ou un): pacotes × tamanho do pacote. */
const totalNaBase = ({ quantidade, peso, unidade }) => quantidade * (peso ?? 1) * FAMILIAS[unidade].fator;

const EM_CENTAVOS = 2;

/**
 * Soma a necessidade do item `novo` ao item que já está na lista, mantendo a forma como o usuário o escreveu.
 * Devolve null quando não dá para somar (unidades de famílias diferentes, ou peso desconhecido).
 */
function somarMedidas(existente, novo) {
  const { familia, fator, base } = FAMILIAS[existente.unidade];
  if (FAMILIAS[novo.unidade].familia !== familia) return null;
  const semTamanho = familia !== 'unidade' && (existente.peso === null || novo.peso === null);
  if (semTamanho) return null;

  const totalAntes = totalNaBase(existente);
  const total = totalAntes + totalNaBase(novo);

  // Item simples ("6 un"): só cresce a quantidade.
  if (existente.peso === null) return { ...existente, quantidade: arredondar(total, 3) };

  // Vários pacotes reais ("2 × 1 kg"): compra-se mais pacotes inteiros.
  if (existente.quantidade > 1) return { ...existente, quantidade: Math.ceil(arredondar(total / (existente.peso * fator), 6)) };

  // Um pacote só (o caso das receitas): o tamanho cresce e o preço acompanha, para o preço por kg/L não mudar.
  const ehMassaOuVolumeNaBase = existente.unidade === base && base !== 'un';
  const { peso, unidade } = ehMassaOuVolumeNaBase ? medidaParaItem({ quantidade: total, unidade: base }) : { peso: arredondar(total / fator, 3), unidade: existente.unidade };
  const preco = existente.preco === null ? null : arredondar((existente.preco * total) / totalAntes, EM_CENTAVOS);
  return { ...existente, peso, unidade, preco };
}

/**
 * Junta itens vindos de receita ou evento à lista. `entradas`: [{ item, somavel }].
 * - ainda não existe: entra como item novo
 * - existe e ainda não foi pego: a quantidade é somada ("somavel": false, como "sal a gosto", só mantém o que já há)
 * - existe e está no carrinho, ou a unidade é diferente: entra em linha separada, sem mexer no que já está comprado
 * - existe marcado "já tenho": fica como está
 * Devolve { itens, adicionados, somados, separados, jaNaLista, detalhes }; `detalhes` lista os itens somados.
 */
export function mesclarNaLista(itensDaLista, entradas) {
  let itens = itensDaLista;
  const resumo = { adicionados: 0, somados: 0, separados: 0, jaNaLista: 0, detalhes: [] };
  const acrescentar = (item, contador) => {
    itens = [...itens, item];
    resumo[contador] += 1;
  };

  entradas.forEach(({ item, somavel }) => {
    const existente = encontrarParaMesclar(itens, item);
    if (!existente) return acrescentar(item, 'adicionados');
    if (estaEmCasa(existente) || !somavel) {
      resumo.jaNaLista += 1;
      return;
    }
    if (estaNoCarrinho(existente)) return acrescentar(item, 'separados');

    const somado = somarMedidas(existente, item);
    if (!somado) return acrescentar(item, 'separados');

    itens = itens.map((atual) => (atual.id === existente.id ? somado : atual));
    resumo.somados += 1;
    resumo.detalhes.push({ antes: existente, depois: somado });
  });

  return { itens, ...resumo };
}
