import { Href, Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { TelaPublica } from '@/components/auth/TelaPublica';
import { Botao } from '@/components/ui/Botao';
import { CampoTexto } from '@/components/ui/CampoTexto';
import { useVerificarEmail } from '@/hooks/useVerificarEmail';

export default function VerificarEmail() {
  const {
    email,
    codigo,
    digitar,
    erroCodigo,
    confirmar,
    confirmando,
    reenviar,
    reenviando,
    segundosParaReenviar,
  } = useVerificarEmail();

  // Recarregou a página ou abriu o endereço direto: não há dados em memória.
  if (!email) {
    return <Redirect href="/" />;
  }

  return (
    <TelaPublica titulo="CONFIRMAR E-MAIL" subtitulo={`Digite o código de 6 dígitos enviado para ${email}.`}>
      <CampoTexto
        rotulo="Código"
        placeholder="000000"
        value={codigo}
        onChangeText={digitar}
        erro={erroCodigo}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="done"
        onSubmitEditing={confirmar}
        icone="keypad-outline"
        testID="campo-codigo"
      />

      <Botao onPress={confirmar} carregando={confirmando}>
        CONFIRMAR
      </Botao>

      <View style={estilos.acoes}>
        <Botao
          variante="secundario"
          onPress={reenviar}
          carregando={reenviando}
          disabled={segundosParaReenviar > 0}
          testID="botao-reenviar"
        >
          {segundosParaReenviar > 0
            ? `Reenviar código em ${segundosParaReenviar} s`
            : 'Reenviar código'}
        </Botao>

        <Botao variante="fantasma" onPress={() => router.replace('/cadastro' as Href)}>
          Corrigir e-mail
        </Botao>
      </View>
    </TelaPublica>
  );
}

const estilos = StyleSheet.create({
  acoes: { marginTop: 16, gap: 8 },
});
