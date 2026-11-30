import { normalizarTexto } from '../../utils/texto.js';
import { criarReceita } from './receita.js';

/** O que fazer quando já existe uma receita com o mesmo nome. */
export const ACOES_DUPLICADA = {
  pular: 'Pular',
  substituir: 'Substituir',
  manter: 'Manter as duas',
};
export const ACAO_DUPLICADA_PADRAO = 'pular';

export const PORCOES_PADRAO_IMPORTACAO = 4;

const mesmoNome = (a, b) => normalizarTexto(a) === normalizarTexto(b);

export const encontrarDuplicada = (existentes, nome) => (nome.trim() ? existentes.find((receita) => mesmoNome(receita.nome, nome)) : undefined);

/** Receita lida do texto (ainda sem id) com os valores que o usuário revisou na tela. */
export const criarCandidata = (lida) => ({
  lida,
  nome: lida.nome,
  porcoes: lida.porcoes ?? PORCOES_PADRAO_IMPORTACAO,
  incluir: lida.ingredientes.length > 0,
  acaoDuplicada: ACAO_DUPLICADA_PADRAO,
});

/** Só importa com nome e pelo menos um ingrediente. */
export const candidataValida = ({ nome, lida }) => nome.trim() !== '' && lida.ingredientes.length > 0;

const montarReceita = ({ nome, porcoes, lida }) =>
  criarReceita({ nome, porcoes, ingredientes: lida.ingredientes, preparo: lida.preparo, anotacoes: lida.anotacoes });

/**
 * Junta as candidatas marcadas às receitas existentes.
 * Devolve { receitas, importadas, substituidas, puladas }; as existentes que não foram tocadas ficam como estão.
 */
export function aplicarImportacao(existentes, candidatas) {
  let receitas = [...existentes];
  const resultado = { importadas: 0, substituidas: 0, puladas: 0 };

  candidatas.filter((candidata) => candidata.incluir && candidataValida(candidata)).forEach((candidata) => {
    const duplicada = encontrarDuplicada(receitas, candidata.nome);

    if (duplicada && candidata.acaoDuplicada === 'pular') {
      resultado.puladas += 1;
      return;
    }
    const nova = montarReceita(candidata);
    if (duplicada && candidata.acaoDuplicada === 'substituir') {
      receitas = receitas.map((receita) => (receita.id === duplicada.id ? { ...nova, id: duplicada.id, criadoEm: duplicada.criadoEm } : receita));
      resultado.substituidas += 1;
      return;
    }
    receitas.push(nova);
    resultado.importadas += 1;
  });

  return { receitas, ...resultado };
}
