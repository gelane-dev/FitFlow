import { StyleSheet, Text, View } from 'react-native';

import { useLoginGoogle } from '@/hooks/useLoginGoogle';
import { cores } from '@/theme';
import { mostrarAlerta } from '@/utils/alerta';
import { googleHabilitado } from '@/utils/google';

import { BotaoGoogle } from './BotaoGoogle';

/** Divisor "ou" + "Continuar com o Google". Some quando não há client ID configurado. */
export function EntrarComGoogle() {
  const { entrarComGoogle, carregando } = useLoginGoogle();

  if (!googleHabilitado()) {
    return null;
  }

  return (
    <View style={estilos.bloco}>
      <View style={estilos.divisor}>
        <View style={estilos.linha} />
        <Text style={estilos.ou}>ou</Text>
        <View style={estilos.linha} />
      </View>

      <BotaoGoogle
        aoReceberToken={(idToken) => entrarComGoogle({ id_token: idToken })}
        aoFalhar={(mensagem) => mostrarAlerta('Erro', mensagem)}
        carregando={carregando}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  bloco: { alignSelf: 'stretch', marginTop: 20, gap: 20 },
  divisor: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linha: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: cores.bordaForte },
  ou: { color: cores.textoTerciario, fontSize: 13 },
});
