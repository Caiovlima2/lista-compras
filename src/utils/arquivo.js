const BOM_UTF8 = '﻿';

/** Baixa um texto como arquivo. O BOM faz o Bloco de Notas do Windows reconhecer os acentos. */
export function baixarTexto(nomeDoArquivo, conteudo) {
  const endereco = URL.createObjectURL(new Blob([BOM_UTF8, conteudo], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nomeDoArquivo;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(endereco), 1000);
}
