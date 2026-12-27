import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { googleClientId } from '@/utils/google';

import type { BotaoGoogleProps } from './BotaoGoogle';
import { carregarIdentidadeGoogle } from './identidadeGoogle.web';

/** Limite do Google Identity Services para a largura do botão. */
const LARGURA_MAXIMA = 400;

/** Na web o botão é o oficial, desenhado pelo Google Identity Services. */
export function BotaoGoogle({ aoReceberToken, aoFalhar }: BotaoGoogleProps) {
  const alvo = useRef<View>(null);
  const [largura, setLargura] = useState(0);
  const acoes = useRef({ aoReceberToken, aoFalhar });

  useEffect(() => {
    acoes.current = { aoReceberToken, aoFalhar };
  });

  useEffect(() => {
    if (!largura) {
      return;
    }

    let ativo = true;

    carregarIdentidadeGoogle()
      .then((identidade) => {
        const elemento = alvo.current as unknown as HTMLElement | null;

        if (!ativo || !elemento) {
          return;
        }

        identidade.initialize({
          client_id: googleClientId(),
          callback: ({ credential }) => {
            if (credential) {
              acoes.current.aoReceberToken(credential);
            }
          },
        });
        identidade.renderButton(elemento, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          text: 'continue_with',
          logo_alignment: 'center',
          locale: 'pt-BR',
          width: Math.min(largura, LARGURA_MAXIMA),
        });
      })
      .catch(() => {
        if (ativo) {
          acoes.current.aoFalhar('Não foi possível carregar o login do Google.');
        }
      });

    return () => {
      ativo = false;
    };
  }, [largura]);

  return (
    <View
      style={estilos.area}
      onLayout={(evento) => setLargura(Math.round(evento.nativeEvent.layout.width))}
      testID="botao-google"
    >
      <View ref={alvo} />
    </View>
  );
}

const estilos = StyleSheet.create({
  area: { alignSelf: 'stretch', alignItems: 'center', minHeight: 44 },
});
