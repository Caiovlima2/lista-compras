import { converterProduto } from '../domain/produto.js';

// Base aberta e gratuita (licença ODbL). Só o número do código de barras é enviado.
const ENDERECO = 'https://world.openfoodfacts.org/api/v2/product';
const PARAMETROS = new URLSearchParams({
  fields: 'product_name,product_name_pt,brands,product_quantity,product_quantity_unit,quantity',
  app_name: 'ListaDeCompras',
  app_version: '1.0',
});
const TEMPO_LIMITE = 8000;

export const RESULTADOS = {
  ENCONTRADO: 'encontrado',
  NAO_ENCONTRADO: 'nao-encontrado',
  SEM_INTERNET: 'sem-internet',
  FALHA: 'falha',
  CANCELADO: 'cancelado',
};

/** Busca um produto pelo código. Nunca lança erro: devolve { resultado, produto? }. */
export async function buscarProduto(codigo, { sinal } = {}) {
  if (!navigator.onLine) return { resultado: RESULTADOS.SEM_INTERNET };

  const controle = new AbortController();
  let demorou = false;
  const relogio = setTimeout(() => {
    demorou = true;
    controle.abort();
  }, TEMPO_LIMITE);
  const cancelar = () => controle.abort();
  sinal?.addEventListener('abort', cancelar);

  try {
    const resposta = await fetch(`${ENDERECO}/${encodeURIComponent(codigo)}.json?${PARAMETROS}`, {
      signal: controle.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (resposta.status === 404) return { resultado: RESULTADOS.NAO_ENCONTRADO };
    if (!resposta.ok) return { resultado: RESULTADOS.FALHA };

    const corpo = await resposta.json();
    const produto = corpo.status === 0 ? null : converterProduto(corpo.product);
    return produto ? { resultado: RESULTADOS.ENCONTRADO, produto } : { resultado: RESULTADOS.NAO_ENCONTRADO };
  } catch {
    if (sinal?.aborted) return { resultado: RESULTADOS.CANCELADO };
    return { resultado: demorou || !navigator.onLine ? RESULTADOS.SEM_INTERNET : RESULTADOS.FALHA };
  } finally {
    clearTimeout(relogio);
    sinal?.removeEventListener('abort', cancelar);
  }
}
