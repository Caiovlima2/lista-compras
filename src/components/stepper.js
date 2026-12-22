import { criarElemento, icone } from '../utils/dom.js';
import { arredondar, lerNumero } from '../utils/numero.js';

const formatarValor = (valor) => String(valor).replace('.', ',');

/**
 * Controle [−] 2 [+]. O número do meio também aceita digitação (ex.: 0,5).
 * Dispara um evento "input" ao mudar, para formulários atualizarem prévias.
 */
export function criarStepper({ valor = 1, minimo = 1, passo = 1, nome, rotulo = 'Quantidade', compacto = false, aoMudar }) {
  // O círculo desenhado é de 36/40 px, mas a área de toque do botão tem 48 px (polegar, uma mão só, com pressa).
  const tamanho = compacto ? 'size-9' : 'size-10';
  const campo = criarElemento('input', {
    classe: `h-12 w-12 rounded-md bg-transparent text-center text-body-lg font-bold tabular-nums outline-none focus:bg-surface-container-lowest`,
    atributos: { type: 'text', inputmode: 'decimal', name: nome, value: formatarValor(valor), 'aria-label': rotulo },
  });

  const ler = () => lerNumero(campo.value);

  const botao = (simbolo, descricao) =>
    criarElemento(
      'button',
      {
        classe: 'group grid size-12 shrink-0 cursor-pointer place-items-center text-on-surface disabled:cursor-not-allowed',
        atributos: { type: 'button', 'aria-label': descricao },
      },
      criarElemento(
        'span',
        {
          classe: `${tamanho} grid place-items-center rounded-full bg-surface-container-lowest shadow-sm transition group-active:scale-95 group-disabled:opacity-35`,
        },
        icone(simbolo, 'text-xl'),
      ),
    );

  const menos = botao('remove', `Diminuir ${rotulo.toLowerCase()}`);
  const mais = botao('add', `Aumentar ${rotulo.toLowerCase()}`);

  const atualizarBotoes = () => {
    menos.disabled = (ler() ?? minimo) <= minimo;
  };

  const definir = (novoValor) => {
    campo.value = formatarValor(novoValor);
    atualizarBotoes();
  };

  const mudar = (novoValor) => {
    definir(novoValor);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    aoMudar?.(novoValor);
  };

  menos.addEventListener('click', () => mudar(Math.max(minimo, arredondar((ler() ?? minimo) - passo))));
  mais.addEventListener('click', () => mudar(arredondar((ler() ?? 0) + passo)));

  campo.addEventListener('change', () => {
    const digitado = ler();
    mudar(digitado !== null && (digitado > 0 || (minimo === 0 && digitado === 0)) ? digitado : minimo);
  });
  campo.addEventListener('focus', () => campo.select());

  atualizarBotoes();

  const elemento = criarElemento(
    'div',
    { classe: 'inline-flex items-center rounded-xl border border-outline-variant bg-surface-container' },
    menos,
    campo,
    mais,
  );

  return { elemento, ler: () => ler() ?? minimo, definir };
}
