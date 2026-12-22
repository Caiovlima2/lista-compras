// Teclado virtual: no celular ele cobre a parte de baixo da tela sem redimensionar a página.
// Este módulo mede a área realmente visível (visualViewport) e publica no <html>:
//   --teclado          altura coberta pelo teclado (0px com ele fechado)
//   --altura-visivel   altura da área visível
//   .teclado-aberto    classe presente enquanto o teclado está aberto
// O CSS usa isso para erguer os sheets acima do teclado e tirar as barras fixas da frente do campo.

const LIMITE_PX = 120; // diferenças menores (barra de endereço, por exemplo) não contam como teclado
const CAMPOS_DE_TEXTO = 'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]), textarea, select';

export function iniciarTeclado() {
  const area = window.visualViewport;
  if (!area) return;

  const raiz = document.documentElement;
  let estavaAberto = false;

  const rolarCampoAtivoParaVista = () => {
    const ativo = document.activeElement;
    if (ativo?.matches?.(CAMPOS_DE_TEXTO)) ativo.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  function atualizar() {
    // Com zoom por pinça a área visível também encolhe, e isso não é teclado.
    // A página (innerHeight) não encolhe com o teclado; a área visível sim. A diferença é o que o teclado cobre.
    const coberto = Math.max(0, Math.round(window.innerHeight - area.height - area.offsetTop));
    const aberto = area.scale <= 1.05 && coberto > LIMITE_PX;

    raiz.classList.toggle('teclado-aberto', aberto);
    raiz.style.setProperty('--teclado', `${aberto ? coberto : 0}px`);
    raiz.style.setProperty('--altura-visivel', `${Math.round(area.height)}px`);

    // O teclado leva um instante para subir: quando termina, garante que o campo em uso não ficou escondido.
    if (aberto && !estavaAberto) setTimeout(rolarCampoAtivoParaVista, 100);
    estavaAberto = aberto;
  }

  area.addEventListener('resize', atualizar);
  area.addEventListener('scroll', atualizar);
  // Campo que ganha foco com o teclado já aberto (Tab/Próximo): também precisa ficar à vista.
  document.addEventListener('focusin', (evento) => {
    if (estavaAberto && evento.target.matches?.(CAMPOS_DE_TEXTO)) setTimeout(rolarCampoAtivoParaVista, 150);
  });
  atualizar();
}
