import { router } from 'expo-router';
import { ReactNode } from 'react';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CabecalhoDetalhe } from '@/components/ui/CabecalhoDetalhe';
import { cores, fonteDisplay, margemTela } from '@/theme';

interface TelaPublicaProps {
  titulo: string;
  subtitulo: string;
  children: ReactNode;
}

/** Moldura das telas sem login que vêm depois do cadastro: fundo, voltar e título. */
export function TelaPublica({ titulo, subtitulo, children }: TelaPublicaProps) {
  const insets = useSafeAreaInsets();

  return (
    <ImageBackground
      source={require('@/assets/images/backgrounds/fundo-login.png')}
      style={estilos.fundo}
      resizeMode="cover"
    >
      <View style={estilos.veu}>
        <KeyboardAwareScrollView
          contentContainerStyle={[
            estilos.conteudo,
            { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          enableOnAndroid
          extraScrollHeight={30}
        >
          <CabecalhoDetalhe aoVoltar={() => router.replace('/')} />

          <Text style={estilos.titulo}>{titulo}</Text>
          <Text style={estilos.subtitulo}>{subtitulo}</Text>

          {children}
        </KeyboardAwareScrollView>
      </View>
    </ImageBackground>
  );
}

const estilos = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: cores.fundo },
  veu: { flex: 1, backgroundColor: cores.veu },
  conteudo: {
    flexGrow: 1,
    paddingHorizontal: margemTela,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  titulo: {
    color: cores.primaria,
    fontFamily: fonteDisplay,
    fontSize: 28,
    letterSpacing: 1,
    marginTop: 12,
  },
  subtitulo: { color: cores.textoSecundario, fontSize: 15, marginTop: 6, marginBottom: 28 },
});
