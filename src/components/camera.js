import { normalizarCodigo } from '../domain/produto.js';
import { vibrar } from '../utils/vibracao.js';

const FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const INTERVALO_LEITURA = 200;
const TEMPO_PARA_SUGERIR_DIGITAR = 8000;
const ZOOM_DESEJADO = 2; // deixa ler de mais longe: de muito perto, a câmera não consegue focar
const VIDEO = { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } };

const ERROS = {
  bloqueada: {
    titulo: 'A câmera está bloqueada',
    texto: 'Libere a câmera nas configurações do navegador, ou digite o número que fica embaixo das barras.',
  },
  semLeitor: {
    titulo: 'Não deu para carregar o leitor',
    texto: 'Confira a internet e abra o app de novo, ou digite o número que fica embaixo das barras.',
  },
  indisponivel: {
    titulo: 'Não deu para abrir a câmera',
    texto: 'Feche outros apps que usam a câmera, ou digite o número que fica embaixo das barras.',
  },
};

/** Basta ter câmera: onde não há leitor nativo (iPhone), o app usa o dele. */
export async function leitorDisponivel() {
  return Boolean(navigator.mediaDevices?.getUserMedia) && typeof WebAssembly === 'object';
}

/** O leitor nativo existe no Chrome para Android e no Samsung Internet. */
async function temLeitorNativo() {
  if (!('BarcodeDetector' in window)) return false;
  try {
    const suportados = await window.BarcodeDetector.getSupportedFormats();
    return suportados.includes('ean_13');
  } catch {
    return false;
  }
}

async function criarDetector() {
  if (await temLeitorNativo()) return new window.BarcodeDetector({ formats: FORMATOS });
  const { criarLeitorAlternativo } = await import('./leitorAlternativo.js');
  return criarLeitorAlternativo(FORMATOS);
}

/**
 * Tela da câmera. Lê um código e fecha.
 * - aoLer(codigo): código já conferido
 * - aoDigitar(): a pessoa preferiu digitar
 */
export function iniciarCamera({ dialog, aoLer, aoDigitar }) {
  const video = dialog.querySelector('video');
  const area = dialog.querySelector('#camera-area');
  const erro = dialog.querySelector('#camera-erro');
  const dica = dialog.querySelector('#camera-dica');
  const lanterna = dialog.querySelector('#camera-lanterna');

  let sessao = 0; // muda a cada abertura e fechamento: descarta o que chegar atrasado
  let fluxo = null;
  let proximaLeitura = null;
  let relogioDica = null;
  let lanternaLigada = false;
  let ajustes = {}; // foco e zoom; vão junto com a lanterna para um não desfazer o outro

  /** Foco contínuo e um pouco de zoom, só no que o aparelho disser que aceita. */
  async function ajustarImagem(trilha) {
    const aceita = trilha.getCapabilities?.() ?? {};
    ajustes = {};
    if (aceita.focusMode?.includes('continuous')) ajustes.focusMode = 'continuous';
    if (aceita.zoom) ajustes.zoom = Math.min(Math.max(ZOOM_DESEJADO, aceita.zoom.min), aceita.zoom.max);
    if (!Object.keys(ajustes).length) return;
    try {
      await trilha.applyConstraints({ advanced: [ajustes] });
    } catch {
      ajustes = {}; // a câmera continua funcionando como veio
    }
  }

  function desligar() {
    sessao += 1;
    clearTimeout(proximaLeitura);
    clearTimeout(relogioDica);
    fluxo?.getTracks().forEach((trilha) => trilha.stop());
    fluxo = null;
    video.srcObject = null;
  }

  function mostrarErro({ titulo, texto }) {
    desligar();
    erro.querySelector('[data-titulo]').textContent = titulo;
    erro.querySelector('[data-texto]').textContent = texto;
    erro.classList.remove('hidden');
    area.classList.add('hidden');
  }

  async function ler(detector, atual) {
    try {
      const lidos = await detector.detect(video);
      if (atual !== sessao) return;
      const codigo = lidos.map(({ rawValue, format }) => normalizarCodigo(rawValue, format)).find(Boolean);
      if (codigo) {
        dialog.close();
        vibrar();
        aoLer(codigo);
        return;
      }
    } catch {
      // Um quadro que não pôde ser lido não é problema: tenta o próximo.
    }
    if (atual === sessao) proximaLeitura = setTimeout(() => ler(detector, atual), INTERVALO_LEITURA);
  }

  async function ligar() {
    desligar();
    const atual = sessao;
    erro.classList.add('hidden');
    area.classList.remove('hidden');
    dica.classList.add('invisible');
    lanterna.classList.add('hidden');
    lanternaLigada = false;
    lanterna.setAttribute('aria-pressed', 'false');

    // Carrega junto com a câmera. A falha é tratada depois, sem esconder um erro de permissão.
    const carregando = criarDetector().catch(() => null);

    try {
      const novoFluxo = await navigator.mediaDevices.getUserMedia({ video: VIDEO, audio: false });
      if (atual !== sessao) {
        novoFluxo.getTracks().forEach((trilha) => trilha.stop());
        return;
      }
      fluxo = novoFluxo;
      video.srcObject = fluxo;
      await video.play();
      if (atual !== sessao) return;
      await ajustarImagem(fluxo.getVideoTracks()[0]);
      if (atual !== sessao) return;

      lanterna.classList.toggle('hidden', !fluxo.getVideoTracks()[0].getCapabilities?.().torch);
      const detector = await carregando;
      if (atual !== sessao) return;
      if (!detector) {
        mostrarErro(ERROS.semLeitor);
        return;
      }
      relogioDica = setTimeout(() => dica.classList.remove('invisible'), TEMPO_PARA_SUGERIR_DIGITAR);
      ler(detector, atual);
    } catch (falha) {
      if (atual !== sessao) return;
      mostrarErro(falha?.name === 'NotAllowedError' ? ERROS.bloqueada : ERROS.indisponivel);
    }
  }

  lanterna.addEventListener('click', async () => {
    try {
      await fluxo?.getVideoTracks()[0].applyConstraints({ advanced: [{ ...ajustes, torch: !lanternaLigada }] });
      lanternaLigada = !lanternaLigada;
      lanterna.setAttribute('aria-pressed', String(lanternaLigada));
    } catch {
      lanterna.classList.add('hidden');
    }
  });

  dialog.querySelector('[data-fechar]').addEventListener('click', () => dialog.close());
  dialog.querySelector('#camera-digitar').addEventListener('click', () => {
    dialog.close();
    aoDigitar();
  });
  // Vale para o botão Fechar, o "voltar" do Android e a leitura concluída.
  dialog.addEventListener('close', desligar);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dialog.open) dialog.close();
  });

  return {
    abrir() {
      document.activeElement?.blur();
      dialog.showModal();
      ligar();
    },
  };
}
