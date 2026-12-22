import { criarElemento, icone } from '../utils/dom.js';
import { formatarPreco } from '../utils/formatadores.js';

/**
 * Botões fixos no rodapé: mudam conforme a fase da lista.
 * No mercado, a barra sempre mostra o total do carrinho e leva ao "+ Item" com um toque.
 */
export function renderizarBarraAcao(container, { comprando, visivel, total, aoComecar, aoFinalizar, aoAdicionar }) {
  container.style.display = visivel ? '' : 'none';

  if (!comprando) {
    container.replaceChildren(
      criarElemento(
        'button',
        { classe: 'btn btn-primary w-full', atributos: { type: 'button' }, aoClicar: aoComecar },
        icone('shopping_cart_checkout'),
        'Começar compra',
      ),
    );
    return;
  }

  container.replaceChildren(
    criarElemento(
      'button',
      { classe: 'btn btn-tonal shrink-0 px-4', atributos: { type: 'button', 'aria-label': 'Adicionar item' }, aoClicar: aoAdicionar },
      icone('add'),
      'Item',
    ),
    criarElemento(
      'button',
      {
        classe: 'btn btn-primary flex-1 flex-col gap-0 py-1',
        atributos: { type: 'button', 'aria-label': `Finalizar compra. Total no carrinho ${formatarPreco(total)}` },
        aoClicar: aoFinalizar,
      },
      criarElemento('span', { classe: 'flex items-center gap-1 text-label-md', atributos: { 'aria-hidden': 'true' } }, icone('check_circle', 'text-base'), 'Finalizar compra'),
      criarElemento('span', { classe: 'text-headline-sm tabular-nums', texto: formatarPreco(total), atributos: { 'aria-hidden': 'true' } }),
    ),
  );
}
