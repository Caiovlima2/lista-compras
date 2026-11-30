import { arredondar } from '../../utils/numero.js';
import { normalizarTexto } from '../../utils/texto.js';

/**
 * Cada unidade pertence a uma família; dentro dela, tudo é somado na unidade base (g, ml ou un).
 * Compartilhado pelas receitas e pelo planejamento de marmitas.
 */
export const FAMILIAS = {
  g: { familia: 'massa', fator: 1, base: 'g' },
  kg: { familia: 'massa', fator: 1000, base: 'g' },
  ml: { familia: 'volume', fator: 1, base: 'ml' },
  L: { familia: 'volume', fator: 1000, base: 'ml' },
  un: { familia: 'unidade', fator: 1, base: 'un' },
};

/** O mesmo ingrediente (mesmo nome, ignorando acento e maiúscula, e mesma família de unidade) tem a mesma chave. */
export const chaveDoIngrediente = (nome, unidade) => `${normalizarTexto(nome)}|${FAMILIAS[unidade].familia}`;

/**
 * Junta compras repetidas ("açúcar" no caramelo e no pudim) numa só linha, somando na unidade base.
 * Linhas que não se repetem ficam exatamente como estão.
 * `compras`: [{ nome, quantidade, unidade }] (unidades de FAMILIAS).
 */
export function unirRepetidos(compras) {
  const comMedida = compras.filter((compra) => !compra.semMedida);
  return [...somarComMedida(comMedida), ...listarSemMedida(compras, comMedida)];
}

/** Tempero sem medida ("sal a gosto") entra uma vez só e some se o mesmo ingrediente já vem com quantidade. */
function listarSemMedida(compras, comMedida) {
  const nomesComMedida = new Set(comMedida.map(({ nome }) => normalizarTexto(nome)));
  const unicos = new Map();
  compras
    .filter((compra) => compra.semMedida && !nomesComMedida.has(normalizarTexto(compra.nome)))
    .forEach(({ nome }) => unicos.set(normalizarTexto(nome), { nome, quantidade: 1, unidade: 'un' }));
  return [...unicos.values()];
}

function somarComMedida(compras) {
  const grupos = new Map();
  compras.forEach((compra) => {
    const chave = chaveDoIngrediente(compra.nome, compra.unidade);
    grupos.set(chave, [...(grupos.get(chave) ?? []), compra]);
  });

  return [...grupos.values()].map(([primeira, ...demais]) => {
    if (demais.length === 0) return primeira;
    const { base } = FAMILIAS[primeira.unidade];
    const total = [primeira, ...demais].reduce((soma, { quantidade, unidade }) => soma + quantidade * FAMILIAS[unidade].fator, 0);
    return { nome: primeira.nome, quantidade: Math.ceil(arredondar(total, 6)), unidade: base };
  });
}
