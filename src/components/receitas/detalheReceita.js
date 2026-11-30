import { criarElemento, icone } from '../../utils/dom.js';
import { converterParaCompra, descreverCompra, descreverMedida } from '../../domain/receitas/medidas.js';
import { agruparPorGrupo, escalarIngredientes, listarItensDaReceita } from '../../domain/receitas/receita.js';
import { criarStepper } from '../stepper.js';

const tituloDoGrupo = (grupo) => criarElemento('h4', { classe: 'text-label-lg text-primary', texto: grupo });

/** Passos de preparo: um cartão, com subtítulo por parte da receita quando houver. */
function criarBlocoPreparo(preparo) {
  const partes = preparo.map(({ grupo, passos }) =>
    criarElemento(
      'div',
      { classe: 'space-y-2' },
      grupo ? tituloDoGrupo(grupo) : null,
      criarElemento('ol', { classe: 'list-decimal space-y-2 pl-5 text-body-md' }, ...passos.map((passo) => criarElemento('li', { texto: passo }))),
    ),
  );
  return criarElemento('section', { classe: 'space-y-3' }, criarElemento('h3', { classe: 'text-headline-sm', texto: 'Modo de preparo' }), criarElemento('div', { classe: 'card space-y-4 p-4' }, ...partes));
}

/**
 * Tela de uma receita: escolha as porções, marque o que já tem em casa e envie para a lista.
 * As linhas são montadas uma vez; `atualizar` só troca quantidades e estados.
 */
export function criarDetalheReceita({ receita, acoes }) {
  const cabecalho = criarElemento(
    'div',
    { classe: 'flex items-center justify-between gap-2' },
    criarElemento(
      'div',
      { classe: 'flex min-w-0 items-center gap-1' },
      criarElemento('button', { classe: 'btn btn-ghost size-12 min-h-0 shrink-0 p-0', atributos: { type: 'button', 'aria-label': 'Voltar para receitas' }, aoClicar: acoes.voltar }, icone('arrow_back')),
      criarElemento('h2', { classe: 'truncate text-headline-md', texto: receita.nome }),
    ),
    criarElemento(
      'div',
      { classe: 'flex shrink-0' },
      criarElemento('button', { classe: 'btn btn-ghost size-12 min-h-0 p-0', atributos: { type: 'button', 'aria-label': 'Editar receita' }, aoClicar: acoes.editar }, icone('edit')),
      criarElemento('button', { classe: 'btn btn-ghost size-12 min-h-0 p-0', atributos: { type: 'button', 'aria-label': 'Duplicar receita' }, aoClicar: acoes.duplicar }, icone('content_copy')),
      criarElemento('button', { classe: 'btn btn-ghost size-12 min-h-0 p-0 text-error', atributos: { type: 'button', 'aria-label': 'Excluir receita' }, aoClicar: acoes.excluir }, icone('delete')),
    ),
  );

  const stepper = criarStepper({ valor: receita.porcoes, minimo: 1, rotulo: 'Porções', aoMudar: acoes.alterarPorcoes });
  const aviso = criarElemento('p', { classe: 'text-body-sm text-on-surface-variant' });

  const blocoPorcoes = criarElemento(
    'section',
    { classe: 'card space-y-2 p-4' },
    criarElemento('div', { classe: 'flex items-center justify-between gap-3' }, criarElemento('span', { classe: 'flex items-center gap-2 text-label-lg' }, icone('groups', 'text-primary'), 'Porções a preparar'), stepper.elemento),
    aviso,
  );

  const resumo = criarElemento('p', { classe: 'text-body-sm text-on-surface-variant' });
  const linhas = new Map();
  const criarLinha = ({ id, nome }) => {
    const quantidade = criarElemento('p', { classe: 'text-body-sm text-on-surface-variant' });
    const botao = criarElemento('button', { atributos: { type: 'button' }, aoClicar: () => acoes.alternarEmCasa(id) });
    const linha = criarElemento(
      'li',
      { classe: 'card flex items-center justify-between gap-3 p-3' },
      criarElemento('div', { classe: 'min-w-0' }, criarElemento('p', { classe: 'truncate text-body-lg', texto: nome }), quantidade),
      botao,
    );
    linhas.set(id, { linha, quantidade, botao });
    return linha;
  };

  const gruposDeIngredientes = agruparPorGrupo(receita.ingredientes).map(({ grupo, itens }) =>
    criarElemento('div', { classe: 'space-y-2' }, grupo ? tituloDoGrupo(grupo) : null, criarElemento('ul', { classe: 'space-y-2' }, ...itens.map(criarLinha))),
  );

  const blocoIngredientes = criarElemento(
    'section',
    { classe: 'space-y-3' },
    criarElemento('div', { classe: 'flex items-baseline justify-between' }, criarElemento('h3', { classe: 'text-headline-sm', texto: 'Ingredientes' }), resumo),
    ...gruposDeIngredientes,
  );

  const blocoPreparo = receita.preparo.length > 0 ? criarBlocoPreparo(receita.preparo) : null;
  const blocoAnotacoes = receita.anotacoes
    ? criarElemento('section', { classe: 'card space-y-1 p-4' }, criarElemento('h3', { classe: 'text-label-lg', texto: 'Anotações' }), criarElemento('p', { classe: 'whitespace-pre-line text-body-md text-on-surface-variant', texto: receita.anotacoes }))
    : null;

  const elemento = criarElemento('div', { classe: 'space-y-6' }, cabecalho, blocoPorcoes, blocoIngredientes, blocoPreparo, blocoAnotacoes);

  return {
    elemento,

    /** Devolve os ingredientes já escalados (a tela e o botão "Adicionar" usam os mesmos números). */
    atualizar({ porcoes, emCasa }) {
      const escalados = escalarIngredientes(receita, porcoes);
      stepper.definir(porcoes);
      aviso.textContent = porcoes === receita.porcoes ? `Quantidades da receita original (${receita.porcoes} ${receita.porcoes === 1 ? 'porção' : 'porções'})` : `Quantidades ajustadas para ${porcoes} ${porcoes === 1 ? 'porção' : 'porções'} (receita: ${receita.porcoes})`;

      escalados.forEach((ingrediente) => {
        const { linha, quantidade: texto, botao } = linhas.get(ingrediente.id);
        const tenho = Boolean(emCasa[ingrediente.id]);
        const foraDaLista = converterParaCompra(ingrediente) === null;
        const medida = descreverMedida(ingrediente.quantidade, ingrediente.unidade);
        const compra = descreverCompra(ingrediente);

        texto.textContent = compra ? `${medida} · ${compra}` : medida;
        linha.classList.toggle('opacity-60', tenho);
        botao.hidden = foraDaLista;
        botao.className = `btn min-h-10 shrink-0 px-3 ${tenho ? 'btn-primary' : 'btn-tonal'}`;
        botao.setAttribute('aria-pressed', String(tenho));
        botao.replaceChildren(icone(tenho ? 'check_circle' : 'inventory_2'), 'Já tenho');
      });

      const emCasaTotal = escalados.filter((ingrediente) => emCasa[ingrediente.id] && converterParaCompra(ingrediente) !== null).length;
      resumo.textContent = `${listarItensDaReceita(escalados, emCasa).length} a comprar · ${emCasaTotal} em casa`;
      return escalados;
    },
  };
}
