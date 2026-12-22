import { chaveDoItem, criarItem } from '../domain/item.js';
import {
  buscarCategoria,
  buscarSugestao,
  calcularComparativoMensal,
  criarRegistroHistorico,
  listarItensConhecidos,
  listarMercadosRecentes,
  listarSugestoesFrequentes,
  ordenarRegistrosRecentes,
} from '../domain/historico.js';
import { calcularEconomia, calcularCustoBeneficio, criarIndiceHistorico, criarIndiceMelhorPreco } from '../domain/economia.js';
import {
  FILTROS,
  calcularTotalNoCarrinho,
  contarNoCarrinho,
  definirEmCasa,
  encontrarDuplicado,
  estaEmCasa,
  estaNoCarrinho,
  itensAComprar,
  itensEmCasa,
  reinserirNaPosicao,
  somarQuantidade,
} from '../domain/lista.js';
import { criarSessaoPlanejando, estaComprando, iniciarCompra } from '../domain/sessao.js';
import { UNIDADE_PADRAO } from '../utils/calculos.js';
import { memorizar } from '../utils/memorizar.js';
import { manterTelaLigada } from '../utils/telaLigada.js';
import { vibrar } from '../utils/vibracao.js';

import { mostrarToast } from '../components/toast.js';
import { renderizarResumo } from '../components/resumo.js';
import { renderizarBarraAcao } from '../components/barraAcao.js';
import { renderizarHeroVazio } from '../components/heroVazio.js';
import { renderizarFiltroLista } from '../components/filtroLista.js';
import { renderizarLista } from '../components/listaItens.js';
import { renderizarHistorico } from '../components/historico.js';
import { renderizarComparativo } from '../components/comparativo.js';
import { iniciarFormItem, renderizarSugestoes } from '../components/formItem.js';
import { mostrarAvisoDuplicado, ocultarAvisoDuplicado } from '../components/avisoDuplicado.js';
import { configurarFechamento, abrirSheet } from '../components/sheet.js';
import { iniciarSheetMercado } from '../components/sheetMercado.js';
import { iniciarSheetEditarItem } from '../components/sheetEditarItem.js';
import { iniciarSheetFinalizar } from '../components/sheetFinalizar.js';
import { MODOS, iniciarReaproveitarLista } from '../components/reaproveitarLista.js';

import { aplicarComDesfazer } from './desfazer.js';
import { aoAtualizar, atualizarEstado, estado } from './store.js';

const $ = (seletor) => document.querySelector(seletor);

// Cálculos sobre o histórico: só refeitos quando o histórico muda (e não a cada toque na lista).
const indiceDoHistorico = memorizar(criarIndiceHistorico);
const indiceDeMelhorPreco = memorizar(criarIndiceMelhorPreco);
const registroMaisRecente = memorizar((registros) => ordenarRegistrosRecentes(registros)[0]);
const comparativoMensal = memorizar(calcularComparativoMensal);
const sugestoesFrequentes = memorizar((registros) => listarSugestoesFrequentes(registros));
const itensConhecidos = memorizar(listarItensConhecidos);
const mercadosRecentes = memorizar((registros) => listarMercadosRecentes(registros));

const comprando = () => estaComprando(estado.sessao);
const buscarItem = (id) => estado.itens.find((item) => item.id === id);
const trocarItem = (id, trocar) => estado.itens.map((item) => (item.id === id ? trocar(item) : item));

/** Aba Lista: planejar em casa, comprar no mercado e consultar o histórico. */
export function iniciarAbaLista() {
  const elementos = {
    resumo: $('#resumo'),
    heroVazio: $('#hero-vazio'),
    secaoForm: $('#secao-form'),
    tituloForm: $('#titulo-form'),
    formItem: $('#form-item'),
    avisoDuplicado: $('#aviso-duplicado'),
    sugestoes: $('#sugestoes'),
    sugestoesBloco: $('#sugestoes-bloco'),
    secaoLista: $('#secao-lista'),
    tituloLista: $('#titulo-lista'),
    filtroLista: $('#filtro-lista'),
    lista: $('#lista'),
    usarAnterior: $('#usar-anterior'),
    alternarAgrupar: $('#alternar-agrupar'),
    barraAcao: $('#barra-acao'),
    comparativo: $('#comparativo'),
    historico: $('#historico'),
    contadorHistorico: $('#contador-historico'),
  };

  /* ---------- Adicionar itens ---------- */
  // No planejamento o formulário fica na página. No mercado ele sai do fluxo e abre num sheet pelo botão "+ Item",
  // para a lista (e não o formulário) ocupar a primeira tela.
  const sheetAdicionar = $('#sheet-adicionar');
  const slotForm = $('#slot-form');
  const classesCartao = ['card', 'p-4'];
  let formNoSheet = false;

  function abrirAdicionar() {
    formNoSheet = true;
    elementos.secaoForm.classList.remove(...classesCartao, 'hidden');
    slotForm.append(elementos.secaoForm);
    abrirSheet(sheetAdicionar);
    elementos.formItem.elements.nome.focus();
  }

  function devolverFormulario() {
    formNoSheet = false;
    elementos.secaoForm.classList.add(...classesCartao);
    elementos.secaoLista.before(elementos.secaoForm);
    ocultarAvisoDuplicado(elementos.avisoDuplicado);
    renderizar();
  }

  function criarItemDaEntrada(dados) {
    const item = criarItem(dados);
    // No mercado, informar o preço já coloca o item no carrinho.
    if (comprando() && dados.preco !== null) item.compra = { preco: dados.preco, quantidade: dados.quantidade };
    return item;
  }

  function depoisDeAdicionar(nome) {
    ocultarAvisoDuplicado(elementos.avisoDuplicado);
    formItem.limpar();
    if (comprando()) vibrar();
    // No mercado o formulário está num sheet: fecha ao adicionar, para a lista voltar à tela.
    if (formNoSheet) sheetAdicionar.close();
    mostrarToast({ mensagem: `"${nome}" adicionado` });
  }

  function adicionarItem(dados) {
    atualizarEstado({ itens: [...estado.itens, criarItemDaEntrada(dados)] });
    depoisDeAdicionar(dados.nome);
  }

  function somarAoExistente(existente, quantidade) {
    atualizarEstado({ itens: trocarItem(existente.id, (item) => somarQuantidade(item, quantidade)) });
    depoisDeAdicionar(existente.nome);
  }

  function tentarAdicionar(dados) {
    const existente = encontrarDuplicado(estado.itens, dados);
    if (!existente) return adicionarItem(dados);

    const quantidadeAtual = estaNoCarrinho(existente) ? existente.compra.quantidade : existente.quantidade;
    mostrarAvisoDuplicado(elementos.avisoDuplicado, {
      nome: existente.nome,
      quantidadeTotal: quantidadeAtual + dados.quantidade,
      aoSomar: () => somarAoExistente(existente, dados.quantidade),
      aoManterSeparado: () => adicionarItem(dados),
    });
  }

  function adicionarSugestao({ nome, marca, preco, peso, unidade, categoria }) {
    tentarAdicionar({
      nome,
      marca: marca ?? '',
      preco: preco ?? null,
      quantidade: 1,
      peso: peso ?? null,
      unidade: unidade ?? UNIDADE_PADRAO,
      categoria: categoria ?? '',
    });
  }

  /* ---------- Ações das linhas ---------- */
  function alterarQuantidade(id, quantidade) {
    atualizarEstado({
      itens: trocarItem(id, (item) => (estaNoCarrinho(item) ? { ...item, compra: { ...item.compra, quantidade } } : { ...item, quantidade })),
    });
  }

  function pegar(id, preco) {
    atualizarEstado({ itens: trocarItem(id, (atual) => ({ ...atual, compra: { preco, quantidade: atual.quantidade } })) });
    vibrar();
  }

  function alternarCarrinho(id) {
    const item = buscarItem(id);

    if (estaNoCarrinho(item)) {
      aplicarComDesfazer(
        `"${item.nome}" saiu do carrinho`,
        { itens: trocarItem(id, (atual) => ({ ...atual, compra: null })) },
        // Só este item volta ao carrinho; o que foi marcado depois continua como está.
        () => ({ itens: trocarItem(id, (atual) => ({ ...atual, compra: item.compra })) }),
      );
    } else if (item.preco !== null) {
      pegar(id, item.preco);
    } else {
      pedirPreco(id);
    }
  }

  // Sem preço, não dá para assumir: leva ao campo e avisa o que falta (antes não acontecia nada visível).
  function pedirPreco(id) {
    const item = buscarItem(id);
    document.querySelector(`[data-preco-id="${id}"]`)?.focus();
    mostrarToast({ mensagem: `Digite o preço de "${item.nome}" para pegar` });
  }

  function alternarEmCasa(id) {
    const item = buscarItem(id);
    const emCasa = !estaEmCasa(item);
    aplicarComDesfazer(
      emCasa ? `"${item.nome}" já está em casa` : `"${item.nome}" voltou para a lista de compra`,
      { itens: trocarItem(id, (atual) => definirEmCasa(atual, emCasa)) },
      () => ({ itens: trocarItem(id, (atual) => ({ ...definirEmCasa(atual, !emCasa), compra: item.compra })) }),
    );
  }

  const alterarPrecoCompra = (id, preco) =>
    atualizarEstado({ itens: trocarItem(id, (item) => ({ ...item, compra: { ...item.compra, preco } })) });

  const removerItem = (id) => {
    const item = buscarItem(id);
    const indice = estado.itens.indexOf(item);
    aplicarComDesfazer(
      `"${item.nome}" removido`,
      { itens: estado.itens.filter((atual) => atual.id !== id) },
      () => ({ itens: reinserirNaPosicao(estado.itens, item, indice) }),
    );
  };

  function salvarEdicao(id, { preco, quantidade, ...resto }) {
    atualizarEstado({
      itens: trocarItem(id, (item) => {
        const editado = estaNoCarrinho(item)
          ? { ...item, ...resto, compra: { preco: preco ?? item.compra.preco, quantidade } }
          : { ...item, ...resto, preco, quantidade };
        return definirEmCasa(editado, resto.jaTenho);
      }),
    });
  }

  /* ---------- Fluxo da compra ---------- */
  const comecarCompra = () => sheetMercado.abrir(mercadosRecentes(estado.registros));

  // Zera o mercado e o cronômetro: por isso oferece "Desfazer" (a sessão anterior volta inteira).
  const voltarAPlanejar = () => aplicarComDesfazer('Voltou a planejar', { sessao: criarSessaoPlanejando() });

  const abrirFinalizacao = () => {
    const economia = calcularEconomia(estado.itens, indiceDoHistorico(estado.registros));
    sheetFinalizar.abrir({ itens: itensAComprar(estado.itens), sessao: estado.sessao, economia });
  };

  function finalizarCompra() {
    const noCarrinho = estado.itens.filter(estaNoCarrinho);
    if (noCarrinho.length === 0) return;

    const economia = calcularEconomia(estado.itens, indiceDoHistorico(estado.registros));
    const registro = criarRegistroHistorico(noCarrinho, { mercado: estado.sessao.mercado, inicio: estado.sessao.inicio, economia });

    const sessaoAnterior = estado.sessao;
    const posicoes = new Map(estado.itens.map((item, indice) => [item.id, indice]));
    aplicarComDesfazer(
      'Compra salva no histórico',
      {
        registros: [...estado.registros, registro],
        itens: estado.itens.filter((item) => !estaNoCarrinho(item)),
        sessao: criarSessaoPlanejando(),
      },
      // Tira só esta compra do histórico, devolve os itens ao carrinho (nas posições de antes) e retoma o mercado.
      () => ({
        registros: estado.registros.filter((atual) => atual.id !== registro.id),
        itens: noCarrinho.reduce((itens, item) => reinserirNaPosicao(itens, item, posicoes.get(item.id)), estado.itens),
        sessao: comprando() ? estado.sessao : sessaoAnterior,
      }),
    );
    vibrar([30, 40, 30]);
  }

  /* ---------- Histórico ---------- */
  function excluirRegistro(id) {
    const registro = estado.registros.find((atual) => atual.id === id);
    const indice = estado.registros.indexOf(registro);
    aplicarComDesfazer(
      'Lista salva excluída',
      { registros: estado.registros.filter((atual) => atual.id !== id) },
      () => ({ registros: reinserirNaPosicao(estado.registros, registro, indice) }),
    );
  }

  function aplicarListaCopiada({ itens, modo }) {
    const substituir = modo === MODOS.SUBSTITUIR;
    atualizarEstado({ itens: substituir ? itens : [...estado.itens, ...itens], planejando: true });
  }

  /* ---------- Renderização ---------- */
  let faseAnterior = null;

  function renderizar() {
    const emCompra = comprando();
    const indiceHistorico = indiceDoHistorico(estado.registros);
    const economia = calcularEconomia(estado.itens, indiceHistorico);
    const ultimoRegistro = registroMaisRecente(estado.registros);
    const mostrarHero = !emCompra && estado.itens.length === 0 && !estado.planejando;
    const naAbaLista = estado.aba === 'lista';
    const aComprar = itensAComprar(estado.itens);
    const emCasa = itensEmCasa(estado.itens);
    const filtro = emCasa.length === 0 ? FILTROS.TODOS : estado.filtro;

    renderizarResumo(elementos.resumo, { itens: aComprar, emCasa: emCasa.length, sessao: estado.sessao, comprando: emCompra, economia, aoVoltar: voltarAPlanejar });
    renderizarHeroVazio(elementos.heroVazio, {
      visivel: mostrarHero,
      ultimoRegistro,
      aoComecarNoMercado: comecarCompra,
      aoPlanejar: () => atualizarEstado({ planejando: true }),
      aoUsarUltima: () => reaproveitar.abrir(ultimoRegistro.id),
    });
    renderizarBarraAcao(elementos.barraAcao, {
      comprando: emCompra,
      visivel: naAbaLista && (emCompra || !mostrarHero),
      aoComecar: comecarCompra,
      total: calcularTotalNoCarrinho(aComprar),
      aoFinalizar: abrirFinalizacao,
      aoAdicionar: abrirAdicionar,
    });

    elementos.secaoForm.classList.toggle('hidden', mostrarHero || (emCompra && !formNoSheet));
    elementos.secaoLista.classList.toggle('hidden', mostrarHero);
    elementos.tituloForm.textContent = emCompra ? 'Adição rápida no corredor' : 'Novo item';
    elementos.tituloLista.textContent = emCompra ? `No mercado · ${contarNoCarrinho(aComprar)}/${aComprar.length}` : 'Lista atual';
    // Usar uma lista anterior troca ou soma a lista inteira: no corredor só atrapalharia (e ocupa a primeira tela).
    elementos.usarAnterior.classList.toggle('hidden', emCompra);
    elementos.alternarAgrupar.checked = Boolean(estado.preferencias.agrupar);
    formItem.definirModo(emCompra);

    renderizarFiltroLista(elementos.filtroLista, {
      visivel: !emCompra && emCasa.length > 0,
      filtro,
      contagens: { [FILTROS.TODOS]: estado.itens.length, [FILTROS.A_COMPRAR]: aComprar.length, [FILTROS.EM_CASA]: emCasa.length },
      aoEscolher: (escolhido) => atualizarEstado({ filtro: escolhido }),
    });

    renderizarLista(elementos.lista, {
      itens: estado.itens,
      comprando: emCompra,
      agrupar: Boolean(estado.preferencias.agrupar),
      filtro,
      indiceHistorico,
      indiceMelhorPreco: indiceDeMelhorPreco(estado.registros),
      mercadoAtual: emCompra ? estado.sessao.mercado : '',
      acoes: { alterarQuantidade, alternarCarrinho, pedirPreco, alternarEmCasa, alterarPrecoCompra, pegar, editar: (id) => sheetEditar.abrir(buscarItem(id)), remover: removerItem },
    });

    const naLista = new Set(estado.itens.map(chaveDoItem));
    renderizarSugestoes(
      elementos.sugestoes,
      elementos.sugestoesBloco,
      sugestoesFrequentes(estado.registros).filter((sugestao) => !naLista.has(chaveDoItem(sugestao))),
      adicionarSugestao,
    );
    renderizarComparativo(elementos.comparativo, comparativoMensal(estado.registros));
    renderizarHistorico(elementos.historico, elementos.contadorHistorico, estado.registros, {
      copiar: (id) => reaproveitar.abrir(id),
      excluir: excluirRegistro,
    });

    if (faseAnterior !== emCompra) {
      manterTelaLigada(emCompra);
      faseAnterior = emCompra;
    }
  }

  /* ---------- Inicialização ---------- */
  const formItem = iniciarFormItem({
    formulario: elementos.formItem,
    aoAdicionar: tentarAdicionar,
    aoDigitar: () => ocultarAvisoDuplicado(elementos.avisoDuplicado),
    buscarSugestao: (texto) => buscarSugestao(itensConhecidos(estado.registros), texto),
    // A lista atual vem por último: o que a pessoa classificou há pouco vale mais que o histórico antigo.
    buscarCategoria: (texto) => buscarCategoria([...itensConhecidos(estado.registros), ...estado.itens], texto),
  });

  const sheetMercado = iniciarSheetMercado({
    dialog: $('#sheet-mercado'),
    aoConfirmar: (mercado) => atualizarEstado({ sessao: iniciarCompra(mercado), planejando: true }),
  });

  const sheetEditar = iniciarSheetEditarItem({
    dialog: $('#sheet-editar'),
    aoSalvar: salvarEdicao,
    aoExcluir: removerItem,
    obterCustoBeneficio: (item) => calcularCustoBeneficio(item, indiceDoHistorico(estado.registros)),
  });

  configurarFechamento(sheetAdicionar);
  sheetAdicionar.addEventListener('close', devolverFormulario);

  const sheetFinalizar = iniciarSheetFinalizar({ dialog: $('#sheet-finalizar'), aoConfirmar: finalizarCompra });

  const reaproveitar = iniciarReaproveitarLista({
    dialog: $('#sheet-reaproveitar'),
    obterRegistros: () => estado.registros,
    aoConfirmar: aplicarListaCopiada,
  });

  elementos.usarAnterior.addEventListener('click', () => reaproveitar.abrir());
  elementos.alternarAgrupar.addEventListener('change', () =>
    atualizarEstado({ preferencias: { ...estado.preferencias, agrupar: elementos.alternarAgrupar.checked } }),
  );

  // O navegador pode soltar a trava de tela ao trocar de aba: pedimos de novo ao voltar.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') manterTelaLigada(comprando());
  });

  aoAtualizar(renderizar);
  renderizar();
}
