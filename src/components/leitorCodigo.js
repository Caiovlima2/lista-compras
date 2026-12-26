import { normalizarCodigo } from '../domain/produto.js';
import { RESULTADOS, buscarProduto } from '../services/produtos.js';
import { criarElemento } from '../utils/dom.js';
import { iniciarCamera, leitorDisponivel } from './camera.js';
import { abrirSheet, configurarFechamento } from './sheet.js';

const AVISOS = {
  [RESULTADOS.ENCONTRADO]: { titulo: 'Produto encontrado', texto: 'Confira os dados. Fonte: Open Food Facts' },
  [RESULTADOS.NAO_ENCONTRADO]: { titulo: 'Não encontramos este produto', texto: 'Preencha você. O código fica guardado.', alerta: true },
  [RESULTADOS.SEM_INTERNET]: { titulo: 'Sem internet', texto: 'Preencha você. O código fica guardado.', alerta: true },
  [RESULTADOS.FALHA]: { titulo: 'Não deu para buscar agora', texto: 'Preencha você. O código fica guardado.', alerta: true },
};

function criarAviso({ titulo, texto, alerta }, ...extras) {
  return criarElemento(
    'div',
    {
      classe: `rounded-lg border p-3 ${alerta ? 'border-secondary-container bg-secondary-container/40' : 'border-outline-variant bg-surface-container-low'}`,
      atributos: { role: 'status' },
    },
    criarElemento('p', { classe: 'text-label-lg', texto: titulo }),
    criarElemento('p', { classe: 'text-body-sm text-on-surface-variant', texto }),
    ...extras,
  );
}

/**
 * Busca por código de barras: pela câmera ou digitando o número.
 * - aoComecar(): antes de cada busca
 * - procurarNoAparelho(codigo): se o produto já é conhecido, trata e devolve { aviso? }; senão, null (aí busca fora)
 * - aoTerminar(resultado, produto): com a resposta (não é chamado se a pessoa desistir de esperar)
 */
export function iniciarLeitorCodigo({ botao, dialog, dialogCamera, aviso, aoComecar, procurarNoAparelho, aoTerminar }) {
  const formulario = dialog.querySelector('#form-codigo');
  const campo = formulario.elements.codigo;
  const erro = dialog.querySelector('#erro-codigo');
  let busca = null;

  configurarFechamento(dialog);

  function cancelar() {
    busca?.abort();
    busca = null;
    aviso.replaceChildren();
  }

  async function buscar(codigo) {
    cancelar();
    aoComecar();
    const conhecido = procurarNoAparelho(codigo);
    if (conhecido) {
      if (conhecido.aviso) aviso.replaceChildren(criarAviso(conhecido.aviso));
      return;
    }

    const atual = new AbortController();
    busca = atual;
    aviso.replaceChildren(
      criarAviso(
        { titulo: 'Buscando produto...', texto: `Código ${codigo}` },
        criarElemento('button', {
          classe: 'btn btn-tonal mt-2 w-full',
          texto: 'Preencher sem esperar',
          atributos: { type: 'button' },
          aoClicar: cancelar,
        }),
      ),
    );

    const { resultado, produto } = await buscarProduto(codigo, { sinal: atual.signal });
    if (busca !== atual) return; // a pessoa desistiu ou começou outra busca
    busca = null;
    aviso.replaceChildren(criarAviso(AVISOS[resultado]));
    aoTerminar(resultado, produto);
  }

  function digitar() {
    formulario.reset();
    erro.textContent = '';
    abrirSheet(dialog);
    campo.focus();
  }

  const camera = iniciarCamera({ dialog: dialogCamera, aoLer: buscar, aoDigitar: digitar });
  let temCamera = false;

  // Sem leitor no aparelho (iPhone, por exemplo) o botão não aparece.
  // Em desenvolvimento ele aparece assim mesmo, para testar a busca no computador.
  leitorDisponivel().then((disponivel) => {
    temCamera = disponivel;
    botao.classList.toggle('hidden', !disponivel && !import.meta.env.DEV);
  });

  botao.addEventListener('click', () => (temCamera ? camera.abrir() : digitar()));

  campo.addEventListener('input', () => (erro.textContent = ''));

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const codigo = normalizarCodigo(campo.value);
    if (!codigo) {
      erro.textContent = 'Confira o número';
      campo.focus();
      return;
    }
    dialog.close();
    buscar(codigo);
  });

  return {
    cancelar,
    /** Se a pessoa começa a preencher durante a busca, a resposta não pode passar por cima. */
    desistirDaBusca() {
      if (busca) cancelar();
    },
  };
}
