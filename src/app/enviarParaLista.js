import { mesclarNaLista } from '../domain/lista.js';
import { formatarPesoItem, formatarQuantidade } from '../utils/formatadores.js';

import { mostrarToast } from '../components/toast.js';

import { aplicarComDesfazer } from './desfazer.js';
import { atualizarEstado, estado } from './store.js';

const contar = (quantidade, singular, plural) => `${quantidade} ${quantidade === 1 ? singular : plural}`;

/** "1 kg", "3 × 500 g" ou "6 un": o que a linha da lista mostra como quantidade. */
const descreverQuantidade = (item) => {
  if (!(item.peso > 0)) return `${formatarQuantidade(item.quantidade)} un`;
  return item.quantidade > 1 ? `${item.quantidade} × ${formatarPesoItem(item)}` : formatarPesoItem(item);
};

function montarMensagem({ adicionados, somados, separados, jaNaLista, detalhes }) {
  const novos = adicionados + separados;
  const somaUnica = somados === 1 ? detalhes[0] : null;
  return [
    novos > 0 && contar(novos, 'item adicionado', 'itens adicionados'),
    somaUnica && `${somaUnica.depois.nome}: ${descreverQuantidade(somaUnica.antes)} → ${descreverQuantidade(somaUnica.depois)}`,
    somados > 1 && `${somados} somados a itens da lista`,
    separados > 0 && `${separados} em linha separada`,
    jaNaLista > 0 && `${jaNaLista} já ${jaNaLista === 1 ? 'estava' : 'estavam'} na lista`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Envia para a lista os itens de uma receita ou evento (entradas de `criarEntradasDeOrigem`).
 * O que já está na lista tem a quantidade somada; ver `mesclarNaLista` para as exceções.
 */
export function enviarParaLista(entradas) {
  const resultado = mesclarNaLista(estado.itens, entradas);
  if (resultado.adicionados + resultado.somados + resultado.separados === 0) {
    mostrarToast({ mensagem: 'Esses itens já estão na sua lista' });
    return;
  }
  aplicarComDesfazer(montarMensagem(resultado), { itens: resultado.itens, planejando: true });
}
