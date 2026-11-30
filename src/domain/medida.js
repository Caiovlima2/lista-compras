/**
 * Cada unidade pertence a uma família; dentro dela, tudo se soma na unidade base (g, ml ou un).
 * Usado para juntar ingredientes (receitas, marmitas) e itens da lista.
 */
export const FAMILIAS = {
  g: { familia: 'massa', fator: 1, base: 'g' },
  kg: { familia: 'massa', fator: 1000, base: 'g' },
  ml: { familia: 'volume', fator: 1, base: 'ml' },
  L: { familia: 'volume', fator: 1000, base: 'ml' },
  un: { familia: 'unidade', fator: 1, base: 'un' },
};

/**
 * Converte "quantidade + unidade" (de um evento ou de uma receita) no formato dos itens da lista.
 * - un: a quantidade é o número de unidades
 * - g e ml a partir de 1000 viram kg e L
 * - demais medidas: 1 pacote com esse peso/volume
 */
export function medidaParaItem({ quantidade, unidade }) {
  if (unidade === 'un') return { quantidade, peso: null, unidade: 'un' };
  if (unidade === 'g' && quantidade >= 1000) return { quantidade: 1, peso: quantidade / 1000, unidade: 'kg' };
  if (unidade === 'ml' && quantidade >= 1000) return { quantidade: 1, peso: quantidade / 1000, unidade: 'L' };
  return { quantidade: 1, peso: quantidade, unidade };
}
