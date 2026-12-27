import { Ionicons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';

import { Pressionavel } from '@/components/ui/Pressionavel';
import { cores, raios } from '@/theme';

export interface BotaoSetaProps {
  icone: 'chevron-back' | 'chevron-forward' | 'close';
  rotulo: string;
  onPress: () => void;
  testID?: string;
}

/** Botão quadrado só com ícone (44 pt), para trocar de período ou fechar um painel. */
export function BotaoSeta({ icone, rotulo, onPress, testID }: BotaoSetaProps) {
  return (
    <Pressionavel
      onPress={onPress}
      haptico="leve"
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      testID={testID}
      style={estilos.botao}
    >
      <Ionicons name={icone} size={18} color={cores.texto} />
    </Pressionavel>
  );
}

const estilos = StyleSheet.create({
  botao: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: raios.botao,
    borderWidth: 1,
    borderColor: cores.bordaForte,
    backgroundColor: cores.superficieElevada,
  },
});
