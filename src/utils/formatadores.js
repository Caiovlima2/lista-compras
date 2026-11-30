const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

export const formatarPreco = (valor) => moeda.format(valor);

export const formatarQuantidade = (quantidade) => numero.format(quantidade);

export const formatarPesoItem = ({ peso, unidade }) => (peso > 0 ? `${numero.format(peso)} ${unidade}` : '');

export const formatarPrecoBase = ({ valor, rotulo }) => `${moeda.format(valor)}/${rotulo}`;

export const formatarTituloItem = ({ nome, marca }) => (marca ? `${nome} · ${marca}` : nome);

/** "+R$ 2,00" ou "−R$ 1,50" */
export function formatarDiferenca(valor) {
  const sinal = valor > 0 ? '+' : valor < 0 ? '−' : '';
  return `${sinal}${moeda.format(Math.abs(valor))}`;
}

export const formatarVariacao = (percentual) =>
  `${percentual > 0 ? '+' : percentual < 0 ? '−' : ''}${Math.abs(percentual).toFixed(1).replace('.', ',')}%`;

export const formatarData = (iso) => new Date(iso).toLocaleDateString('pt-BR');

export const formatarHora = (iso) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Recebe "2026-10" e devolve "outubro de 2026". */
export function formatarMes(chave) {
  const [ano, mes] = chave.split('-').map(Number);
  return new Date(ano, mes - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

export const formatarCampoPreco = (valor) => (valor === null || valor === undefined ? '' : valor.toFixed(2).replace('.', ','));

export const formatarDiaSemana = (iso) => {
  const dia = new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long' });
  return dia.charAt(0).toUpperCase() + dia.slice(1);
};

const doisDigitos = (numero) => String(numero).padStart(2, '0');

/** 75000 ms -> "01:15"; mais de uma hora -> "1:02:03". */
export function formatarCronometro(milissegundos) {
  const total = Math.max(0, Math.floor(milissegundos / 1000));
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundos = total % 60;
  return horas > 0
    ? `${horas}:${doisDigitos(minutos)}:${doisDigitos(segundos)}`
    : `${doisDigitos(minutos)}:${doisDigitos(segundos)}`;
}

export const formatarMinutos = (milissegundos) => `${Math.max(1, Math.round(milissegundos / 60000))} min`;

/** 700 + "g" -> "700 g"; 1500 + "g" -> "1,5 kg"; 1500 + "ml" -> "1,5 L". */
export function formatarMedida(valor, unidade) {
  if (unidade === 'g' && valor >= 1000) return `${numero.format(valor / 1000)} kg`;
  if (unidade === 'ml' && valor >= 1000) return `${numero.format(valor / 1000)} L`;
  return `${numero.format(valor)} ${unidade}`;
}

const FRACOES = [
  [1 / 8, '⅛'],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [3 / 8, '⅜'],
  [1 / 2, '½'],
  [5 / 8, '⅝'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [7 / 8, '⅞'],
];
const TOLERANCIA_FRACAO = 0.012;

/** 1.5 -> "1 ½"; 0.3333 -> "⅓"; 2 -> "2"; valores sem fração conhecida usam vírgula (0,35 -> "0,35"). */
export function formatarFracao(valor) {
  const inteiro = Math.floor(valor);
  const resto = valor - inteiro;
  if (resto < TOLERANCIA_FRACAO) return numero.format(inteiro);
  if (1 - resto < TOLERANCIA_FRACAO) return numero.format(inteiro + 1);

  const fracao = FRACOES.find(([referencia]) => Math.abs(referencia - resto) < TOLERANCIA_FRACAO);
  if (!fracao) return numero.format(valor);
  return inteiro > 0 ? `${inteiro} ${fracao[1]}` : fracao[1];
}

/** Recebe "2026-11-14" (campo de data) e devolve "sáb., 14/11". */
export const formatarDataEvento = (ymd) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
