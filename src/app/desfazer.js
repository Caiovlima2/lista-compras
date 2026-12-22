import { mostrarToast } from '../components/toast.js';
import { atualizarEstado, estado } from './store.js';

/**
 * Aplica a mudança e oferece "Desfazer" por alguns segundos, sem pedir confirmação.
 *
 * Por padrão, desfazer devolve as partes do estado como estavam antes. Isso só é seguro quando nada mais muda
 * enquanto o aviso está na tela. Quando a pessoa pode seguir mexendo na lista (marcar itens no carrinho, por
 * exemplo), passe `reverter`: uma função chamada na hora de desfazer, com o estado de agora, que devolve só o
 * que precisa voltar. Assim o desfazer não apaga o que foi feito depois.
 */
export function aplicarComDesfazer(mensagem, parcial, reverter) {
  const anterior = Object.fromEntries(Object.keys(parcial).map((chave) => [chave, estado[chave]]));
  atualizarEstado(parcial);
  mostrarToast({ mensagem, rotuloAcao: 'Desfazer', aoAcao: () => atualizarEstado(reverter ? reverter() : anterior) });
}
