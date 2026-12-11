import React from 'react';
import { Image } from 'react-native';
import { Botao } from '@/compartilhado/componentes/Ui';
import { avisar } from '@/compartilhado/utils/confirmar';
import { mensagemErro } from '@/compartilhado/utils/erros';
import { selecionarComprovante } from '../imagemComprovante';

export type ComprovanteEscolhido = { uri: string; base64: string };

/** Escolhe a imagem do comprovante, já reduzida no aparelho, e mostra a prévia. */
export function SeletorComprovante({
  valor,
  aoMudar,
  desabilitado,
}: {
  valor: ComprovanteEscolhido | null;
  aoMudar: (valor: ComprovanteEscolhido | null) => void;
  desabilitado?: boolean;
}) {
  async function escolher() {
    try {
      const imagem = await selecionarComprovante();
      if (imagem) aoMudar(imagem);
    } catch (falha) {
      avisar('Comprovante', mensagemErro(falha));
    }
  }
  if (valor) {
    return (
      <>
        <Image
          source={{ uri: valor.uri }}
          style={{ height: 180, width: '100%', borderRadius: 10 }}
          resizeMode="contain"
          accessibilityLabel="Comprovante selecionado"
        />
        <Botao
          titulo="Remover comprovante"
          variante="contorno"
          onPress={() => aoMudar(null)}
          desabilitado={desabilitado}
        />
      </>
    );
  }
  return (
    <Botao
      titulo="Anexar comprovante (opcional)"
      variante="contorno"
      onPress={() => {
        void escolher();
      }}
      desabilitado={desabilitado}
    />
  );
}
