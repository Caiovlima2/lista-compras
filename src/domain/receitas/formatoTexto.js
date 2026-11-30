import { normalizarTexto } from '../../utils/texto.js';
import { interpretarIngrediente } from './interpretarIngrediente.js';
import { descreverMedida, UNIDADE_A_GOSTO } from './medidas.js';
import { agruparPorGrupo } from './receita.js';

/**
 * Formato de texto das receitas (para baixar, preencher e importar):
 *
 *   Receita: Pudim            <- cada receita começa assim; várias separadas por "---"
 *   Rende: 8 porções
 *   Ingredientes
 *   ## Caramelo               <- "##" abre um grupo (opcional)
 *   - 2 xícaras de açúcar
 *   Preparo
 *   1. Misture tudo.
 *   Anotações
 *   Dura 1 semana na geladeira.
 *
 * Linhas começadas por "//" são comentários. O leitor aceita também texto copiado de sites
 * (sem "-", com links, grupos sem "##"); o que não for entendido vira aviso, nunca é inventado.
 */

const NOME_DO_GRUPO_SEM_NOME = 'Outros';
const SECOES = {
  ingredientes: 'ingredientes',
  preparo: 'preparo',
  'modo de preparo': 'preparo',
  'modo de fazer': 'preparo',
  anotacoes: 'anotacoes',
  dicas: 'anotacoes',
  observacoes: 'anotacoes',
};

const ehComentario = (linha) => linha.trim().startsWith('//');
const ehSeparador = (linha) => /^\s*-{3,}\s*$/.test(linha);
const removerLinks = (texto) => texto.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
const unirEspacos = (texto) => texto.replace(/\s+/g, ' ').trim();
const comecaComoIngrediente = (linha) => /^\s*(?:[-*•–]|\d|[½⅓⅔¼¾⅛⅜⅝⅞]|meia\b|meio\b|uma?\b)/i.test(linha);
const comecaComoPrimeiroPasso = (linha) => /^\s*1\s*[.)]/.test(linha);

/** Nome do grupo se a linha for um título de grupo ("## Caramelo", "Caramelo:" ou "Caramelo" antes da lista), senão null. */
function lerTituloDeGrupo(linha, proxima, ehInicioDeLista) {
  const texto = linha.trim();
  const marcado = texto.match(/^#{1,6}\s*(.+?)\s*:?$/);
  if (marcado) return marcado[1];

  const comDoisPontos = texto.match(/^([^:\d\-*•–][^:]{0,38}):$/);
  if (comDoisPontos) return comDoisPontos[1].trim();

  // Sem marca nenhuma (texto copiado): curto, sem pontuação e logo antes do início da lista.
  const pareceTitulo = texto.split(/\s+/).length <= 3 && /^[^\d\-*•–;.,:[\]()]+$/.test(texto) && !/\ba gosto\b/i.test(texto);
  return pareceTitulo && proxima !== undefined && ehInicioDeLista(proxima) ? texto : null;
}

const linhasComConteudo = (linhas) => linhas.map((linha) => removerLinks(linha).trim()).filter(Boolean);

/* ---------- Leitura ---------- */

function lerIngredientes(linhas, avisos, alternativas) {
  const lista = linhasComConteudo(linhas);
  let grupo = '';
  const ingredientes = [];

  lista.forEach((linha, indice) => {
    const titulo = lerTituloDeGrupo(linha, lista[indice + 1], comecaComoIngrediente);
    if (titulo !== null) {
      grupo = titulo;
      return;
    }
    const { ingrediente, alternativa, erro } = interpretarIngrediente(linha);
    if (erro) {
      if (erro !== 'Linha vazia') avisos.push(`Ingrediente ignorado (${erro.toLowerCase()}): "${linha}"`);
      return;
    }
    if (alternativa) alternativas.push(`Alternativa para ${ingrediente.nome.toLowerCase()}: ${alternativa}.`);
    ingredientes.push({ ...ingrediente, grupo });
  });

  return ingredientes;
}

/** Passos de preparo por grupo. Numeração ("1.", "2)") e marcadores ("-") são removidos; linha sem marca continua o passo anterior. */
export function lerPreparo(linhas) {
  const lista = linhasComConteudo(linhas);
  const grupos = [];
  let atual = { grupo: '', passos: [] };
  const fechar = () => {
    if (atual.passos.length > 0) grupos.push(atual);
  };

  lista.forEach((linha, indice) => {
    const titulo = lerTituloDeGrupo(linha, lista[indice + 1], comecaComoPrimeiroPasso);
    if (titulo !== null) {
      fechar();
      atual = { grupo: titulo, passos: [] };
      return;
    }
    const passo = linha.match(/^(?:\d+\s*[.)]|[-*•–])\s*(.*)$/);
    if (passo) {
      if (passo[1].trim()) atual.passos.push(unirEspacos(passo[1]));
    } else if (atual.passos.length > 0) {
      atual.passos[atual.passos.length - 1] += ` ${unirEspacos(linha)}`;
    } else {
      atual.passos.push(unirEspacos(linha));
    }
  });

  fechar();
  return grupos;
}

export const textoParaPreparo = (texto) => lerPreparo(texto.split('\n'));

const novoRascunho = () => ({ nome: '', rende: '', ingredientes: [], preparo: [], anotacoes: [] });

// Marcadores soltos ("-", "1.") do esqueleto do modelo não contam como conteúdo.
const temTexto = (linhas) => linhas.some((linha) => linha.replace(/^\s*(?:[-*•–]|\d+\s*[.)])\s*/, '').trim());
const rascunhoVazio = (r) => !r.nome.trim() && !r.rende.trim() && !temTexto(r.ingredientes) && !temTexto(r.preparo) && !temTexto(r.anotacoes);

function lerSecao(linha) {
  const encontrada = linha.trim().replace(/^#+\s*/, '').match(/^([^:]{3,25}?)\s*(?::\s*(.*))?$/);
  const secao = encontrada && SECOES[normalizarTexto(encontrada[1])];
  return secao ? { secao, resto: (encontrada[2] ?? '').trim() } : null;
}

function montarReceita(rascunho) {
  const avisos = [];
  const alternativas = [];
  const ingredientes = lerIngredientes(rascunho.ingredientes, avisos, alternativas);
  const porcoes = Number(rascunho.rende.match(/\d+/)?.[0]) || null;
  const anotacoes = [...linhasComConteudo(rascunho.anotacoes), ...alternativas].join('\n');
  return { nome: unirEspacos(rascunho.nome), porcoes, ingredientes, preparo: lerPreparo(rascunho.preparo), anotacoes, avisos };
}

/**
 * Lê um texto com uma ou mais receitas. Devolve [{ nome, porcoes (ou null), ingredientes, preparo, anotacoes, avisos }].
 * Receitas completamente em branco (o esqueleto do modelo) são descartadas.
 */
export function lerReceitas(texto) {
  const linhas = texto.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n').filter((linha) => !ehComentario(linha));
  const rascunhos = [];
  let atual = novoRascunho();
  let secao = null;

  const fechar = () => {
    if (!rascunhoVazio(atual)) rascunhos.push(atual);
    atual = novoRascunho();
    secao = null;
  };

  linhas.forEach((linha) => {
    if (ehSeparador(linha)) return fechar();

    const nome = linha.match(/^\s*receita\s*:\s*(.*)$/i);
    if (nome) {
      if (!rascunhoVazio(atual)) fechar();
      atual.nome = nome[1];
      return;
    }
    const rende = linha.match(/^\s*(?:rende|rendimento|serve|por[cç][oõ]es)\s*:\s*(.*)$/i);
    if (rende) {
      atual.rende = rende[1];
      return;
    }
    const nova = lerSecao(linha);
    if (nova) {
      secao = nova.secao;
      if (nova.resto) atual[secao].push(nova.resto);
      return;
    }
    if (secao) {
      atual[secao].push(linha);
      return;
    }
    // Texto copiado costuma começar pelo título, sem "Receita:".
    if (linha.trim() && !atual.nome) atual.nome = linha;
  });
  fechar();

  return rascunhos.map(montarReceita);
}

/* ---------- Escrita ---------- */

const cabecalhoDoGrupo = (grupo, indice) => {
  if (grupo) return `## ${grupo}`;
  return indice === 0 ? null : `## ${NOME_DO_GRUPO_SEM_NOME}`;
};

const iniciarEmMinuscula = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);

const linhaDeIngrediente = ({ nome, quantidade, unidade }) =>
  unidade === UNIDADE_A_GOSTO
    ? `- ${nome} a gosto`
    : `- ${descreverMedida(quantidade, unidade)}${unidade === 'un' ? '' : ' de'} ${iniciarEmMinuscula(nome)}`;

/** Preparo no formato de texto: "## Grupo" e passos numerados (a numeração reinicia em cada grupo). */
export function preparoParaTexto(preparo) {
  return preparo
    .flatMap(({ grupo, passos }, indice) => [cabecalhoDoGrupo(grupo, indice), ...passos.map((passo, posicao) => `${posicao + 1}. ${unirEspacos(passo)}`)])
    .filter((linha) => linha !== null)
    .join('\n');
}

export function escreverReceita(receita) {
  const grupos = agruparPorGrupo(receita.ingredientes);
  const linhas = [
    `Receita: ${receita.nome}`,
    `Rende: ${receita.porcoes} ${receita.porcoes === 1 ? 'porção' : 'porções'}`,
    '',
    'Ingredientes',
    ...grupos.flatMap(({ grupo, itens }, indice) => [cabecalhoDoGrupo(grupo, indice), ...itens.map(linhaDeIngrediente)]),
  ].filter((linha) => linha !== null);

  if (receita.preparo.length > 0) linhas.push('', 'Preparo', preparoParaTexto(receita.preparo));
  if (receita.anotacoes) linhas.push('', 'Anotações', receita.anotacoes);
  return linhas.join('\n');
}

const SEPARADOR_DE_RECEITAS = '\n\n---\n\n';

export const escreverReceitas = (receitas) => `${receitas.map(escreverReceita).join(SEPARADOR_DE_RECEITAS)}\n`;

/** Arquivo em branco para preencher: instruções, um exemplo completo e um esqueleto vazio. */
export const MODELO_DE_RECEITAS = `// MODELO DE RECEITAS — Lista de Compras
// Preencha, salve como .txt e importe na aba Receitas (também dá para colar o texto lá).
// Linhas que começam com // são comentários e podem ser apagadas.
//
// - Cada receita começa com "Receita:". Para ter várias no mesmo arquivo, separe-as com uma linha ---
// - Ingredientes: uma linha por ingrediente, "- quantidade unidade de nome".
// - Unidades: g, kg, ml, L, un, xícara, colher de sopa, colher de chá, pitada.
// - Frações valem: 1/2, 1 1/3, ½.
// - Tempero sem medida: escreva "- Sal a gosto" (ou só "- Salsinha"). Ele vai para a lista de compras
//   como 1 item, e você marca "Já tenho" se já tiver em casa. Não coloque ingredientes só nas Anotações.
// - Para dividir a receita em partes (ex.: Caramelo e Pudim), escreva "## Nome" antes dos ingredientes
//   e antes dos passos daquela parte.
// - Preparo: um passo por linha, numerado. Anotações: texto livre.

Receita: Pudim de leite
Rende: 8 porções

Ingredientes
## Caramelo
- 1 xícara de açúcar
- 1/3 xícara de água
## Pudim
- 395 g de leite condensado
- 2 un ovos
- 1 ½ xícara de leite
- 1 pitada de sal
- Canela a gosto

Preparo
## Caramelo
1. Derreta o açúcar com a água até dourar e cubra a forma.
## Pudim
1. Bata todos os ingredientes no liquidificador.
2. Despeje na forma e asse em banho-maria por 50 minutos.

Anotações
Dura até 5 dias na geladeira.

---

Receita:
Rende:

Ingredientes
-

Preparo
1.
`;
