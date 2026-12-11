import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { cores, espaco } from '../tema';

/** "Ver mais" das listas paginadas (RNF0005). Só aparece quando há outra página. */
export function BotaoVerMais({
  temMais,
  carregando,
  onPress,
  rotulo = 'Ver mais',
}: {
  temMais: boolean;
  carregando: boolean;
  onPress: () => void;
  rotulo?: string;
}) {
  if (!temMais) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: carregando, busy: carregando }}
      disabled={carregando}
      style={({ pressed }) => [estilos.botao, pressed && !carregando && estilos.pressionado]}
    >
      {carregando ? <ActivityIndicator color={cores.folha} /> : null}
      <Text style={estilos.texto}>{carregando ? 'Carregando…' : rotulo}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  botao: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco.sm,
    borderRadius: 12,
    backgroundColor: cores.mint,
  },
  texto: { color: cores.folha, fontSize: 13, fontWeight: '700' },
  pressionado: { opacity: 0.72 },
});
