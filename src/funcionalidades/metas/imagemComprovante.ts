import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { QUALIDADE_COMPROVANTE, dimensoesComprovante, imagemComprovante } from './comprovante';

/**
 * Abre a galeria e devolve o comprovante já comprimido no aparelho (RNF0005): o maior
 * lado é reduzido a 2000 px e o arquivo é salvo em JPEG, inclusive quando a original é
 * PNG ou HEIC. A validação de formato e tamanho continua em `imagemComprovante`.
 */
export async function selecionarComprovante(): Promise<{ uri: string; base64: string } | null> {
  const resultado = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    exif: false,
    allowsMultipleSelection: false,
  });
  if (resultado.canceled) return null;
  const imagem = resultado.assets[0];
  if (!imagem) throw new Error('Não foi possível ler a imagem selecionada. Escolha outra foto.');
  const contexto = ImageManipulator.manipulate(imagem.uri);
  try {
    contexto.resize(dimensoesComprovante(imagem.width, imagem.height));
    const renderizada = await contexto.renderAsync();
    try {
      const salva = await renderizada.saveAsync({
        format: SaveFormat.JPEG,
        compress: QUALIDADE_COMPROVANTE,
        base64: true,
      });
      if (!salva.base64) throw new Error('Não foi possível preparar a imagem. Escolha outra foto.');
      imagemComprovante(salva.base64);
      return { uri: salva.uri, base64: salva.base64 };
    } finally {
      renderizada.release();
    }
  } finally {
    contexto.release();
  }
}
