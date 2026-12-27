import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Botao } from '@/components/ui/Botao';
import { cores, raios } from '@/theme';

export interface AvisoEmailNaoConfirmadoProps {
  email: string;
  /** Cadastro aguardando aprovação: explica por que não dá para aprovar. */
  pendenteAprovacao: boolean;
  /** Sem a função (sem permissão) não há botão. */
  aoCorrigir?: () => void;
}

/** Explica o e-mail não confirmado e oferece a correção. */
export function AvisoEmailNaoConfirmado({ email, pendenteAprovacao, aoCorrigir }: AvisoEmailNaoConfirmadoProps) {
  return (
    <View style={estilos.caixa} testID="aviso-email">
      <Ionicons name="mail-unread" size={24} color={cores.aviso} />
      <View style={estilos.texto}>
        <Text style={estilos.titulo}>
          {pendenteAprovacao ? 'Ainda não dá para aprovar este cadastro' : 'O aluno ainda não confirmou o e-mail'}
        </Text>
        <Text style={estilos.descricao}>
          O aluno precisa confirmar que {email} é dele: peça para entrar no app e digitar o código enviado para esse
          endereço. Se o e-mail estiver errado, corrija aqui.
        </Text>
      </View>
      {aoCorrigir ? (
        <Botao tamanho="medio" larguraTotal={false} variante="secundario" icone="create-outline" onPress={aoCorrigir} testID="corrigir-email">
          Corrigir e-mail
        </Botao>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: cores.aviso,
    borderRadius: raios.cartao,
    backgroundColor: cores.superficie,
  },
  texto: { flex: 1, minWidth: 220, gap: 4 },
  titulo: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  descricao: { color: cores.textoSecundario, fontSize: 13, lineHeight: 19 },
});
