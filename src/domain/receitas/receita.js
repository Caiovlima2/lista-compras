import { gerarId } from '../../utils/id.js';
import { arredondar } from '../../utils/numero.js';
import { medidaParaItem } from '../medida.js';
import { unirRepetidos } from './compras.js';
import { converterParaCompra, UNIDADE_A_GOSTO } from './medidas.js';

/**
 * Uma receita.
 * - porcoes: para quantas porções as quantidades dos ingredientes foram escritas
 * - ingredientes: { id, nome, quantidade, unidade, grupo }. `grupo` é a parte da receita ("Caramelo"), '' = sem grupo.
 *   Unidades: un, g, kg, ml, L ou medidas de cozinha (ver medidas.js)
 * - preparo: [{ grupo, passos: [texto] }], na ordem em que se executa
 * - anotacoes: texto livre opcional (dicas, variações)
 */
const limparIngrediente = ({ id = gerarId(), nome, quantidade, unidade, grupo = '' }) => ({
  id,
  nome: nome.trim(),
  quantidade,
  unidade,
  grupo: grupo.trim(),
});

/** Remove passos vazios e grupos sem passos. */
const limparPreparo = (preparo) =>
  preparo
    .map(({ grupo = '', passos }) => ({ grupo: grupo.trim(), passos: passos.map((passo) => passo.trim()).filter(Boolean) }))
    .filter(({ passos }) => passos.length > 0);

export function criarReceita({ nome, porcoes, ingredientes, preparo = [], anotacoes = '' }, agora = new Date()) {
  return {
    id: gerarId(),
    nome: nome.trim(),
    porcoes,
    ingredientes: ingredientes.map(limparIngrediente),
    preparo: limparPreparo(preparo),
    anotacoes: anotacoes.trim(),
    criadoEm: agora.toISOString(),
  };
}

/** Garante o formato atual em receitas salvas por versões anteriores (sem grupos nem preparo). */
export const normalizarReceita = (bruta) => {
  const receita = { anotacoes: '', ingredientes: [], preparo: [], porcoes: 1, ...bruta };
  return { ...receita, ingredientes: receita.ingredientes.map((ingrediente) => ({ grupo: '', ...ingrediente })) };
};

/** Cópia com novos identificadores, para editar sem mexer na original. */
export const duplicarReceita = (receita) =>
  criarReceita({
    nome: `${receita.nome} (cópia)`,
    porcoes: receita.porcoes,
    ingredientes: receita.ingredientes.map(({ id: _id, ...ingrediente }) => ingrediente),
    preparo: receita.preparo,
    anotacoes: receita.anotacoes,
  });

/** Agrupa mantendo a ordem em que cada grupo aparece pela primeira vez: [{ grupo, itens }]. */
export function agruparPorGrupo(itens) {
  const grupos = new Map();
  itens.forEach((item) => {
    const nome = item.grupo ?? '';
    if (!grupos.has(nome)) grupos.set(nome, []);
    grupos.get(nome).push(item);
  });
  return [...grupos].map(([grupo, agrupados]) => ({ grupo, itens: agrupados }));
}

/**
 * Avisos que impedem salvar. Linhas de ingrediente totalmente vazias são ignoradas.
 * `dados.ingredientes`: [{ nome, quantidade (número ou null), unidade }]. "A gosto" não precisa de quantidade.
 */
export function listarPendencias({ nome, ingredientes }) {
  const pendencias = [];
  if (!nome.trim()) pendencias.push('Informe o nome da receita');

  const preenchidos = ingredientes.filter((ingrediente) => ingrediente.nome.trim() || ingrediente.quantidade !== null);
  if (preenchidos.length === 0) pendencias.push('Adicione pelo menos um ingrediente');

  preenchidos.forEach((ingrediente, indice) => {
    const rotulo = ingrediente.nome.trim() ? `"${ingrediente.nome.trim()}"` : `do ingrediente ${indice + 1}`;
    if (!ingrediente.nome.trim()) pendencias.push(`Informe o nome do ingrediente ${indice + 1}`);
    if (ingrediente.unidade !== UNIDADE_A_GOSTO && !(ingrediente.quantidade > 0)) pendencias.push(`Informe a quantidade ${rotulo}`);
  });

  return pendencias;
}

/** Quantidades para outro número de porções. Unidades inteiras ("un") sobem para o próximo inteiro. */
export function escalarIngredientes(receita, porcoes) {
  const fator = porcoes / receita.porcoes;
  return receita.ingredientes.map((ingrediente) => {
    if (ingrediente.unidade === UNIDADE_A_GOSTO) return ingrediente;
    const escalada = ingrediente.quantidade * fator;
    return { ...ingrediente, quantidade: ingrediente.unidade === 'un' ? Math.ceil(arredondar(escalada, 6)) : arredondar(escalada) };
  });
}

/**
 * Ingredientes que irão para a lista de compras: os marcados "já tenho" ficam de fora,
 * medidas de cozinha viram g/ml, pitada e "a gosto" viram 1 item sem medida e o mesmo ingrediente
 * em partes diferentes vira uma linha só.
 */
export function listarItensDaReceita(ingredientesEscalados, emCasa) {
  const compras = ingredientesEscalados
    .filter((ingrediente) => !emCasa[ingrediente.id])
    .map((ingrediente) => ({ nome: ingrediente.nome, compra: converterParaCompra(ingrediente) }))
    .map(({ nome, compra }) => ({ nome, quantidade: compra.quantidade, unidade: compra.unidade, semMedida: compra.semMedida }));

  return unirRepetidos(compras).map((compra) => ({ nome: compra.nome, categoria: '', semMedida: Boolean(compra.semMedida), ...medidaParaItem(compra) }));
}
