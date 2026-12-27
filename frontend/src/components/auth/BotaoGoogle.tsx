import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { Pressionavel } from '@/components/ui/Pressionavel';
import { cores, raios } from '@/theme';

import { LogoGoogle } from './LogoGoogle';
import { obterIdTokenGoogle } from './sessaoGoogle';

export interface BotaoGoogleProps {
  aoReceberToken: (idToken: string) => void | Promise<void>;
  aoFalhar: (mensagem: string) => void;
  carregando?: boolean;
}

export function BotaoGoogle({ aoReceberToken, aoFalhar, carregando = false }: BotaoGoogleProps) {
  const [abrindo, setAbrindo] = useState(false);
  const ocupado = abrindo || carregando;

  async function aoPressionar() {
    try {
      setAbrindo(true);

      const idToken = await obterIdTokenGoogle();

      if (idToken) {
        await aoReceberToken(idToken);
      }
    } catch (erro) {
      aoFalhar(erro instanceof Error ? erro.message : 'Não foi possível entrar com o Google.');
    } finally {
      setAbrindo(false);
    }
  }

  return (
    <Pressionavel
      onPress={aoPressionar}
      disabled={ocupado}
      haptico="leve"
      accessibilityRole="button"
      accessibilityState={{ disabled: ocupado, busy: ocupado }}
      testID="botao-google"
      style={estilos.botao}
    >
      {ocupado ? (
        <ActivityIndicator size="small" color={cores.texto} />
      ) : (
        <>
          <LogoGoogle />
          <Text style={estilos.texto}>Continuar com o Google</Text>
        </>
      )}
    </Pressionavel>
  );
}

const estilos = StyleSheet.create({
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: 10,
    height: 52,
    borderRadius: raios.botao,
    borderWidth: 1,
    borderColor: cores.bordaForte,
    backgroundColor: cores.superficieElevada,
  },
  texto: { color: cores.texto, fontSize: 15, fontWeight: '600' },
});
