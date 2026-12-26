import { UNIDADE_PADRAO } from '../utils/calculos.js';
import { normalizarTexto } from '../utils/texto.js';
import { medidaParaItem } from './medida.js';

const TAMANHOS_VALIDOS = [8, 12, 13]; // EAN-8, UPC-A e EAN-13
const LIMITE_TEXTO = 80;

/** Só os números (a pessoa pode digitar com espaços, como aparece na embalagem). */
export const limparCodigo = (texto) => String(texto ?? '').replace(/[\s.-]/g, '');

/** UPC-E é um UPC-A encurtado (embalagem pequena); a base de produtos usa a forma completa. */
function expandirUpcE(codigo) {
  if (!/^[01]\d{7}$/.test(codigo)) return null;
  const [sistema, a, b, c, d, e, f, verificador] = codigo;
  let meio;
  if (f <= '2') meio = `${a}${b}${f}0000${c}${d}${e}`;
  else if (f === '3') meio = `${a}${b}${c}00000${d}${e}`;
  else if (f === '4') meio = `${a}${b}${c}${d}00000${e}`;
  else meio = `${a}${b}${c}${d}${e}0000${f}`;
  return `${sistema}${meio}${verificador}`;
}

/**
 * Do que foi lido ou digitado para o código que será buscado. Devolve null se não for válido.
 * A câmera informa o formato; no número digitado, 8 dígitos podem ser EAN-8 ou UPC-E.
 */
export function normalizarCodigo(texto, formato) {
  const codigo = limparCodigo(texto);
  if (formato !== 'upc_e' && codigoValido(codigo)) return codigo;
  const expandido = formato === 'ean_8' ? null : expandirUpcE(codigo);
  return expandido && codigoValido(expandido) ? expandido : null;
}

/** Confere o último dígito do código de barras: pega erro de digitação antes de buscar. */
export function codigoValido(codigo) {
  if (!/^\d+$/.test(codigo) || !TAMANHOS_VALIDOS.includes(codigo.length)) return false;

  const digitos = [...codigo].map(Number);
  const verificador = digitos.pop();
  const soma = digitos.reverse().reduce((total, digito, indice) => total + digito * (indice % 2 === 0 ? 3 : 1), 0);
  return (10 - (soma % 10)) % 10 === verificador;
}

const textoCurto = (valor) => (typeof valor === 'string' ? valor.trim().slice(0, LIMITE_TEXTO) : '');

const UNIDADES_EXTERNAS = {
  g: { unidade: 'g', fator: 1 },
  kg: { unidade: 'g', fator: 1000 },
  ml: { unidade: 'ml', fator: 1 },
  cl: { unidade: 'ml', fator: 10 },
  l: { unidade: 'ml', fator: 1000 },
};

/** Peso ou volume. Se não der para entender com segurança (ex.: "6 x 1 L"), deixa em branco. */
function lerMedida({ product_quantity: valor, product_quantity_unit: unidadeInformada, quantity: texto }) {
  const semMedida = { peso: null, unidade: UNIDADE_PADRAO };
  const escrito = String(texto ?? '').trim();
  if (/\d\s*[x×]\s*\d/i.test(escrito)) return semMedida;

  let numero = Number(valor);
  let sigla = String(unidadeInformada ?? '').toLowerCase();

  if (!(numero > 0) || !UNIDADES_EXTERNAS[sigla]) {
    const partes = escrito.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)(?:\s*e)?$/i);
    if (!partes) return semMedida;
    numero = Number(partes[1].replace(',', '.'));
    sigla = partes[2].toLowerCase();
  }

  const { unidade, fator } = UNIDADES_EXTERNAS[sigla];
  const { peso, unidade: unidadeDoItem } = medidaParaItem({ quantidade: Math.round(numero * fator * 1000) / 1000, unidade });
  return peso > 0 ? { peso, unidade: unidadeDoItem } : semMedida;
}

/**
 * Converte o produto da Open Food Facts no formato do formulário.
 * Devolve null se não vier nada aproveitável. Preço nunca vem daqui.
 */
export function converterProduto(externo) {
  if (!externo) return null;

  const nome = textoCurto(externo.product_name_pt) || textoCurto(externo.product_name);
  const marca = textoCurto(String(externo.brands ?? '').split(',')[0]);
  const { peso, unidade } = lerMedida(externo);

  if (!nome && !marca && peso === null) return null;
  return { nome, marca, peso, unidade };
}

const PALAVRAS_GENERICAS = new Set(['com', 'sem', 'para']);
const palavrasDoNome = (nome) => normalizarTexto(nome).split(/[^a-z0-9]+/).filter((palavra) => palavra.length >= 3 && !PALAVRAS_GENERICAS.has(palavra));

/**
 * O nome salvo ainda é do produto que o código trouxe? Basta uma palavra em comum ("Feijão carioca" → "Feijão").
 * Trocar por outro produto descarta o código. Sem nome vindo do código, não há o que comparar.
 */
export function mesmoProduto(nomeDoCodigo, nomeSalvo) {
  const originais = palavrasDoNome(nomeDoCodigo);
  if (originais.length === 0) return true;
  const salvas = new Set(palavrasDoNome(nomeSalvo));
  return originais.some((palavra) => salvas.has(palavra));
}
