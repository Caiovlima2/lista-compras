import { criarElemento, icone } from '../../utils/dom.js';
import { descreverMedida } from '../../domain/receitas/medidas.js';
import { ACOES_DUPLICADA, candidataValida, criarCandidata, encontrarDuplicada } from '../../domain/receitas/importacao.js';
import { criarMarcador } from '../marcador.js';
import { lerChip, renderizarChips } from '../seletorChips.js';
import { criarStepper } from '../stepper.js';

const OPCOES_DUPLICADA = Object.entries(ACOES_DUPLICADA).map(([valor, rotulo]) => ({ valor, rotulo }));
const plural = (quantidade, singular, pluralTexto) => `${quantidade} ${quantidade === 1 ? singular : pluralTexto}`;

const resumirReceita = ({ ingredientes, preparo }) => {
  const passos = preparo.reduce((total, { passos: lista }) => total + lista.length, 0);
  return [plural(ingredientes.length, 'ingrediente', 'ingredientes'), passos > 0 ? plural(passos, 'passo', 'passos') : 'sem modo de preparo'].join(' · ');
};

const linhaDeIngrediente = ({ nome, quantidade, unidade, aviso }) =>
  criarElemento(
    'li',
    { classe: 'text-body-sm' },
    `${descreverMedida(quantidade, unidade)} · ${nome}`,
    aviso ? criarElemento('span', { classe: 'block text-secondary', texto: aviso }) : null,
  );

/** Ingredientes lidos, em ordem, com o nome do grupo antes de cada parte. */
function criarPrevia(lida, aberta) {
  const itens = [];
  let grupoAtual = null;
  lida.ingredientes.forEach((ingrediente) => {
    if (ingrediente.grupo !== grupoAtual && ingrediente.grupo) itens.push(criarElemento('li', { classe: 'pt-2 text-label-md text-primary', texto: ingrediente.grupo }));
    grupoAtual = ingrediente.grupo;
    itens.push(linhaDeIngrediente(ingrediente));
  });
  return criarElemento('details', { classe: 'text-body-md', atributos: { open: aberta } }, criarElemento('summary', { classe: 'cursor-pointer py-2 text-label-lg', texto: 'Ver o que foi lido' }), criarElemento('ul', { classe: 'space-y-1 pb-2' }, ...itens));
}

/**
 * Tela "Importar receitas": 1) colar texto ou escolher arquivo; 2) revisar cada receita lida
 * (nome, porções, duplicadas) e importar. `acoes.interpretar(texto)` devolve as candidatas.
 * Os rascunhos ficam aqui até apertar "Importar"; nada é salvo antes disso.
 */
export function criarTelaImportacao({ obterExistentes, barra, acoes }) {
  let candidatas = [];
  const atualizadores = [];

  /* ---------- Etapa 1: entrada ---------- */
  const campoTexto = criarElemento('textarea', { classe: 'campo min-h-48 py-2', atributos: { id: 'importar-texto', rows: 10, placeholder: 'Cole aqui o texto da receita (de um site, de uma mensagem ou do arquivo do modelo)' } });
  const mensagem = criarElemento('p', { classe: 'text-body-sm text-error', atributos: { role: 'alert' } });
  const campoArquivo = criarElemento('input', { classe: 'sr-only', atributos: { type: 'file', accept: '.txt,text/plain', 'aria-label': 'Escolher arquivo de receitas' } });

  async function aoEscolherArquivo() {
    const [arquivo] = campoArquivo.files;
    campoArquivo.value = '';
    if (!arquivo) return;
    try {
      campoTexto.value = await arquivo.text();
      lerTexto();
    } catch {
      mensagem.textContent = 'Não consegui ler esse arquivo. Tente um arquivo .txt.';
    }
  }
  campoArquivo.addEventListener('change', aoEscolherArquivo);

  const entrada = criarElemento(
    'section',
    { classe: 'space-y-4' },
    criarElemento('div', { classe: 'card space-y-3 p-4' }, criarElemento('label', { classe: 'rotulo', texto: 'Texto das receitas', atributos: { for: 'importar-texto' } }), campoTexto, mensagem, criarElemento('button', { classe: 'btn btn-primary w-full', atributos: { type: 'button' }, aoClicar: () => lerTexto() }, icone('auto_awesome'), 'Ler receitas')),
    criarElemento(
      'div',
      { classe: 'card space-y-3 p-4' },
      criarElemento('p', { classe: 'text-body-md text-on-surface-variant', texto: 'Ou escolha um arquivo .txt preenchido a partir do modelo.' }),
      criarElemento('div', { classe: 'flex flex-wrap gap-2' }, criarElemento('label', { classe: 'btn btn-tonal min-h-10 cursor-pointer px-4 has-focus-visible:outline-2 has-focus-visible:outline-primary' }, campoArquivo, icone('upload_file'), 'Escolher arquivo'), criarElemento('button', { classe: 'btn btn-ghost min-h-10 px-4', atributos: { type: 'button' }, aoClicar: acoes.baixarModelo }, icone('description'), 'Baixar modelo')),
    ),
  );

  /* ---------- Etapa 2: revisão ---------- */
  const listaRevisao = criarElemento('ul', { classe: 'space-y-4' });
  const revisao = criarElemento(
    'section',
    { classe: 'space-y-4', hidden: true },
    criarElemento('div', { classe: 'flex items-center justify-between gap-2' }, criarElemento('h3', { classe: 'text-headline-sm', texto: 'Revise antes de importar' }), criarElemento('button', { classe: 'btn btn-ghost min-h-10 px-4', atributos: { type: 'button' }, aoClicar: () => mostrarEtapa('entrada') }, 'Trocar texto')),
    listaRevisao,
  );

  function atualizarCandidata(indice, parcial) {
    candidatas = candidatas.map((candidata, posicao) => (posicao === indice ? { ...candidata, ...parcial } : candidata));
    atualizadores.forEach((atualizar) => atualizar());
    atualizarBarra();
  }

  function criarCartao(indice) {
    const { lida } = candidatas[indice];
    const valido = lida.ingredientes.length > 0;

    const marcador = criarMarcador({ nomeIcone: 'menu_book', titulo: 'Importar esta receita', aoAlternar: () => atualizarCandidata(indice, { incluir: marcador.caixa.checked }) });
    marcador.caixa.disabled = !valido;
    const campoNome = criarElemento('input', { classe: 'campo', atributos: { type: 'text', 'aria-label': `Nome da receita ${indice + 1}`, placeholder: 'Nome da receita', value: candidatas[indice].nome } });
    campoNome.addEventListener('input', () => atualizarCandidata(indice, { nome: campoNome.value }));
    const stepper = criarStepper({ valor: candidatas[indice].porcoes, minimo: 1, rotulo: `Porções da receita ${indice + 1}`, aoMudar: (porcoes) => atualizarCandidata(indice, { porcoes }) });

    const avisoNome = criarElemento('p', { classe: 'text-body-sm text-error', texto: 'Dê um nome para importar' });
    const paraConferir = lida.ingredientes.filter(({ aviso }) => aviso).length;
    const notas = [...(lida.porcoes ? [] : ['Sem rendimento no texto: usei 4 porções, ajuste se precisar']), ...lida.avisos, ...(paraConferir > 0 ? [`${plural(paraConferir, 'ingrediente', 'ingredientes')} para conferir (marcado${paraConferir === 1 ? '' : 's'} abaixo)`] : []), ...(valido ? [] : ['Nenhum ingrediente encontrado: esta receita não pode ser importada'])];
    const blocoNotas = notas.length > 0 ? criarElemento('ul', { classe: 'space-y-1 text-body-sm text-secondary' }, ...notas.map((nota) => criarElemento('li', { texto: nota }))) : null;

    const opcoesDuplicada = criarElemento('div', { classe: 'flex flex-wrap gap-2' });
    renderizarChips(opcoesDuplicada, { nome: `duplicada-${indice}`, opcoes: OPCOES_DUPLICADA, valor: candidatas[indice].acaoDuplicada, aoMudar: () => atualizarCandidata(indice, { acaoDuplicada: lerChip(opcoesDuplicada) }) });
    const blocoDuplicada = criarElemento('div', { classe: 'space-y-2 rounded-xl bg-secondary-container p-3 text-on-secondary-container' }, criarElemento('p', { classe: 'text-label-lg', texto: 'Já existe uma receita com esse nome' }), opcoesDuplicada);

    const elemento = criarElemento(
      'li',
      { classe: 'card space-y-3 pb-3' },
      criarElemento('div', { classe: 'flex' }, marcador.rotulo),
      criarElemento('div', { classe: 'space-y-3 px-4' }, campoNome, avisoNome, criarElemento('div', { classe: 'flex items-center justify-between gap-3' }, criarElemento('span', { classe: 'text-body-md text-on-surface-variant', texto: resumirReceita(lida) }), stepper.elemento), blocoNotas, blocoDuplicada, valido ? criarPrevia(lida, paraConferir > 0) : null),
    );

    atualizadores.push(() => {
      const { nome, incluir } = candidatas[indice];
      marcador.caixa.checked = incluir;
      elemento.classList.toggle('opacity-60', !incluir);
      avisoNome.hidden = !incluir || nome.trim() !== '';
      blocoDuplicada.hidden = !incluir || !encontrarDuplicada(obterExistentes(), nome);
    });
    return elemento;
  }

  function atualizarBarra() {
    const marcadas = candidatas.filter((candidata) => candidata.incluir);
    const semNome = marcadas.filter((candidata) => !candidataValida(candidata)).length;
    barra.style.display = '';
    barra.replaceChildren(
      criarElemento(
        'div',
        { classe: 'min-w-0 flex-1' },
        criarElemento('p', { classe: `text-label-lg ${semNome > 0 ? 'text-error' : ''}`, texto: plural(marcadas.length, 'receita marcada', 'receitas marcadas') }),
        semNome > 0 ? criarElemento('p', { classe: 'truncate text-body-sm text-on-surface-variant', texto: 'Dê nome às receitas marcadas' }) : null,
      ),
      criarElemento('button', { classe: 'btn btn-primary shrink-0', atributos: { type: 'button', disabled: marcadas.length === 0 || semNome > 0 }, aoClicar: () => acoes.importar(candidatas) }, icone('download_done'), 'Importar'),
    );
  }

  let etapaAtual = 'entrada';

  function mostrarEtapa(etapa) {
    etapaAtual = etapa;
    entrada.hidden = etapa !== 'entrada';
    revisao.hidden = etapa !== 'revisao';
    if (etapa === 'entrada') barra.style.display = 'none';
  }

  function lerTexto() {
    mensagem.textContent = '';
    const lidas = acoes.interpretar(campoTexto.value);
    if (lidas.length === 0) {
      mensagem.textContent = 'Não encontrei receitas nesse texto. Confira se ele tem "Ingredientes" e a lista de ingredientes.';
      return;
    }

    candidatas = lidas.map(criarCandidata);
    atualizadores.length = 0;
    listaRevisao.replaceChildren(...candidatas.map((_, indice) => criarCartao(indice)));
    atualizadores.forEach((atualizar) => atualizar());
    mostrarEtapa('revisao');
    atualizarBarra();
  }

  const elemento = criarElemento(
    'div',
    { classe: 'space-y-6' },
    criarElemento('div', { classe: 'flex items-center gap-1' }, criarElemento('button', { classe: 'btn btn-ghost size-12 min-h-0 shrink-0 p-0', atributos: { type: 'button', 'aria-label': 'Voltar para receitas' }, aoClicar: acoes.voltar }, icone('arrow_back')), criarElemento('h2', { classe: 'text-headline-md', texto: 'Importar receitas' })),
    entrada,
    revisao,
  );

  mostrarEtapa('entrada');

  return {
    elemento,
    /** A barra fixa é compartilhada com outras telas: ao voltar para esta aba, ela precisa ser refeita. */
    mostrarBarra() {
      if (etapaAtual === 'revisao') atualizarBarra();
      else barra.style.display = 'none';
    },
  };
}
