// Leitor para os navegadores sem BarcodeDetector (Safari no iPhone, por exemplo).
// Só é baixado nesses casos. A imagem é lida no próprio aparelho e o arquivo do
// leitor vai junto com o app, sem depender de site de terceiros.
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
import enderecoDoLeitor from 'zxing-wasm/reader/zxing_reader.wasm?url';

let preparo = null;

export async function criarLeitorAlternativo(formatos) {
  preparo ??= prepareZXingModule({
    overrides: { locateFile: (arquivo, pasta) => (arquivo.endsWith('.wasm') ? enderecoDoLeitor : pasta + arquivo) },
    fireImmediately: true,
  }).catch((falha) => {
    preparo = null; // deixa tentar de novo na próxima abertura
    throw falha;
  });
  await preparo;
  return new BarcodeDetector({ formats: formatos });
}
