import { calcularPrecoBase } from '../utils/calculos.js';
import { normalizarTexto } from '../utils/texto.js';
import { calcularPrecoBaseDoItem, chaveDoItem } from './item.js';
import { estaNoCarrinho } from './lista.js';

/**
 * Mapa "nome|marca" -> último item salvo no histórico.
 * Serve de referência para saber se o preço de hoje é melhor que o da última vez.
 */
export function criarIndiceHistorico(registros) {
  const indice = new Map();
  [...registros]
    .sort((a, b) => new Date(a.data) - new Date(b.data))
    .forEach(({ itens }) => itens.forEach((item) => indice.set(chaveDoItem(item), item)));
  return indice;
}

/** Quanto se economizou nos itens do carrinho em relação ao último preço salvo. */
export function calcularEconomia(itens, indice) {
  return itens.filter(estaNoCarrinho).reduce((total, item) => {
    const anterior = indice.get(chaveDoItem(item));
    if (!anterior) return total;
    const diferenca = anterior.preco - item.compra.preco;
    return diferenca > 0 ? total + diferenca * item.compra.quantidade : total;
  }, 0);
}

/**
 * Percentual de queda no preço por kg/L em relação à última compra do mesmo item.
 * Retorna null quando não há ganho ou não dá para comparar.
 */
export function calcularCustoBeneficio(item, indice) {
  const anterior = indice.get(chaveDoItem(item));
  const atual = calcularPrecoBaseDoItem(item);
  if (!anterior || !atual) return null;

  const base = calcularPrecoBase(anterior.preco, anterior.peso, anterior.unidade);
  if (!base || base.rotulo !== atual.rotulo || atual.valor >= base.valor) return null;

  return ((base.valor - atual.valor) / base.valor) * 100;
}

const ROTULO_EMBALAGEM = 'embalagem';

/** Preço comparável: por kg/L/un quando há peso; senão o da embalagem (que só se compara com outra sem peso). */
function valorComparavel(preco, peso, unidade) {
  if (!(preco > 0)) return null;
  return calcularPrecoBase(preco, peso, unidade) ?? { valor: preco, rotulo: ROTULO_EMBALAGEM };
}

/**
 * Mapa "nome|marca" -> (rótulo comparável -> menor preço já pago, com o mercado).
 * Compras sem nome de mercado não entram: sem saber onde foi, não dá para recomendar.
 */
export function criarIndiceMelhorPreco(registros) {
  const indice = new Map();
  registros.forEach(({ mercado, itens }) => {
    if (!normalizarTexto(mercado ?? '')) return;
    itens.forEach((item) => {
      const comparavel = valorComparavel(item.preco, item.peso, item.unidade);
      if (!comparavel) return;
      const chave = chaveDoItem(item);
      const porRotulo = indice.get(chave) ?? new Map();
      const atual = porRotulo.get(comparavel.rotulo);
      if (!atual || comparavel.valor < atual.valor) {
        porRotulo.set(comparavel.rotulo, { valor: comparavel.valor, rotulo: comparavel.rotulo, preco: item.preco, mercado });
      }
      indice.set(chave, porRotulo);
    });
  });
  return indice;
}

/**
 * Onde este item já saiu mais barato.
 * - Com preço (pago ou estimado): só devolve algo se o melhor preço conhecido for menor que ele.
 * - Sem preço: devolve o menor já pago, como informação (informativo: true).
 * Não devolve nada quando o melhor preço foi justamente no mercado em que a pessoa está (`mercadoAtual`).
 */
export function buscarMelhorPreco(item, indice, mercadoAtual = '') {
  const referencia = valorComparavel(item.compra?.preco ?? item.preco, item.peso, item.unidade);
  const rotulo = referencia?.rotulo ?? calcularPrecoBase(1, item.peso, item.unidade)?.rotulo ?? ROTULO_EMBALAGEM;
  const melhor = indice.get(chaveDoItem(item))?.get(rotulo);
  if (!melhor) return null;
  if (mercadoAtual && normalizarTexto(melhor.mercado) === normalizarTexto(mercadoAtual)) return null;
  if (referencia && melhor.valor >= referencia.valor - 0.005) return null;
  return { ...melhor, informativo: !referencia };
}
