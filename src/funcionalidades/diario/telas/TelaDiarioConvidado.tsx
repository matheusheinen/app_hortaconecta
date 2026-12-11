import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { Botao } from '@/compartilhado/componentes/Ui';
import { CartaoFluxo, TelaFluxo } from '@/compartilhado/componentes/TelaFluxo';
import { cores, espaco, tipo } from '@/compartilhado/tema';
import { listarTextosDiario } from '../api';
import { usePaginasDiario } from '../usePaginasDiario';
import type { TextoDiario } from '../tipos';

/**
 * Diário para o convidado (UC02): só os relatos publicados, sem imagens nem autores.
 * As imagens podem mostrar crianças e adolescentes e continuam restritas a quem tem conta.
 */
export function TelaDiarioConvidado({
  criarConta,
  voltar,
}: {
  criarConta: () => void;
  voltar: () => void;
}) {
  const { itens, temMais, erro, carregando, carregandoMais, carregar, carregarMais } =
    usePaginasDiario(listarTextosDiario);
  return (
    <TelaFluxo
      titulo="Diário de Transparência"
      voltar={voltar}
      erro={erro}
      carregando={carregando}
      atualizar={carregar}
    >
      <Text style={tipo.corpo}>
        Relatos da equipe sobre as atividades da horta. As fotos ficam visíveis para quem entra com
        uma conta.
      </Text>
      {itens?.length === 0 ? (
        <Text style={[tipo.apoio, estilos.vazio]}>
          🌱 Ainda não há relatos. As novidades da horta aparecem aqui.
        </Text>
      ) : null}
      {itens?.map(p => (
        <Relato key={p.id} p={p} />
      ))}
      {temMais ? (
        <Pressable
          onPress={() => void carregarMais()}
          accessibilityRole="button"
          accessibilityLabel="Carregar publicações anteriores"
          accessibilityState={{ disabled: carregandoMais, busy: carregandoMais }}
          disabled={carregandoMais}
          style={({ pressed }) => [
            estilos.carregarMais,
            pressed && !carregandoMais && estilos.pressionado,
          ]}
        >
          {carregandoMais ? <ActivityIndicator color={cores.folha} /> : null}
          <Text style={estilos.link}>
            {carregandoMais ? 'Carregando…' : 'Ver publicações anteriores'}
          </Text>
        </Pressable>
      ) : null}
      <Botao titulo="Criar conta ou entrar" variante="contorno" onPress={criarConta} />
    </TelaFluxo>
  );
}

function Relato({ p }: { p: TextoDiario }) {
  const [aberto, setAberto] = useState(false);
  return (
    <CartaoFluxo>
      <Pressable
        onPress={() => setAberto(!aberto)}
        accessibilityRole="button"
        accessibilityLabel={`${aberto ? 'Recolher' : 'Ler'} relato: ${p.titulo}`}
        accessibilityState={{ expanded: aberto }}
        style={({ pressed }) => [estilos.conteudo, pressed && estilos.pressionado]}
      >
        <Text style={estilos.titulo}>{p.titulo}</Text>
        <Text style={tipo.apoio}>
          {new Date(p.data_publicacao).toLocaleDateString('pt-BR')}
          {p.atividade_titulo ? ` · ${p.atividade_titulo}` : ''}
          {p.tem_imagem ? ' · com foto' : ''}
        </Text>
        <Text style={tipo.corpo} numberOfLines={aberto ? undefined : 3}>
          {p.texto ?? 'Relato não informado.'}
        </Text>
        <Text style={estilos.link}>{aberto ? 'Recolher' : 'Ler relato completo'}</Text>
      </Pressable>
    </CartaoFluxo>
  );
}

const estilos = StyleSheet.create({
  vazio: { paddingVertical: espaco.sm },
  conteudo: { gap: espaco.sm },
  titulo: { ...tipo.secao, fontSize: 17, lineHeight: 23 },
  link: { color: cores.folha, fontSize: 13, fontWeight: '700' },
  carregarMais: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaco.sm,
    borderRadius: 12,
    backgroundColor: cores.mint,
  },
  pressionado: { opacity: 0.72 },
});
