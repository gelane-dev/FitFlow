import { Href, router } from 'expo-router';
import { useState } from 'react';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EntrarComGoogle } from '@/components/auth/EntrarComGoogle';
import { Botao } from '@/components/ui/Botao';
import { CabecalhoDetalhe } from '@/components/ui/CabecalhoDetalhe';
import { CampoTexto } from '@/components/ui/CampoTexto';
import { Pressionavel } from '@/components/ui/Pressionavel';
import { useAlertaErro } from '@/hooks/useAlertaErro';
import { useAuth } from '@/hooks/useAuth';
import { useCadastro } from '@/hooks/useCadastro';
import { useErrosAposTentativa } from '@/hooks/useErrosAposTentativa';
import { cores, fonteDisplay, margemTela } from '@/theme';
import { mostrarAlerta } from '@/utils/alerta';
import { dataBrParaIso, mascararData } from '@/utils/datas';
import { CampoCadastro, validarCadastro } from '@/utils/validacaoFormularios';

export default function Cadastro() {
  // Vindo de "Corrigir e-mail", os dados já digitados voltam preenchidos (menos a senha).
  const { verificacaoPendente, definirVerificacaoPendente } = useAuth();

  const [nome, setNome] = useState(verificacaoPendente?.nome ?? '');
  const [email, setEmail] = useState(verificacaoPendente?.email ?? '');
  const [telefone, setTelefone] = useState(verificacaoPendente?.telefone ?? '');
  const [dataNascimento, setDataNascimento] = useState(verificacaoPendente?.dataNascimento ?? '');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const insets = useSafeAreaInsets();

  const { fazerCadastro: cadastrar, erro, carregando } = useCadastro();
  const { erros, tentar } = useErrosAposTentativa<CampoCadastro>(() =>
    validarCadastro({ nome, email, telefone, dataNascimento, senha, confirmarSenha })
  );

  useAlertaErro(erro);

  async function fazerCadastro() {
    const nascimentoIso = dataBrParaIso(dataNascimento);

    if (!tentar() || !nascimentoIso) {
      return;
    }

    const resposta = await cadastrar({
      nome,
      email: email.trim(),
      telefone,
      data_nascimento: nascimentoIso,
      senha,
    });

    if (!resposta) {
      return;
    }

    if (resposta.email_verificado === false) {
      definirVerificacaoPendente({
        email: email.trim(),
        senha,
        nome,
        telefone,
        dataNascimento,
      });
      // Cast: os tipos de rota só incluem a tela nova depois de regerados (expo start).
      router.replace('/verificar-email' as Href);

      return;
    }

    // O aluno nasce pendente (Contrato-Gestao): volta ao login sem tentar entrar. Navega sem
    // depender do botão do alerta (na web ele pode não rodar).
    router.replace('/');
    mostrarAlerta('Cadastro enviado', 'Aguarde a aprovação da recepção.');
  }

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

          <Text style={estilos.titulo}>CRIAR CONTA</Text>
          <Text style={estilos.subtitulo}>Cadastre-se para acompanhar seus treinos.</Text>

          <CampoTexto
            rotulo="Nome"
            placeholder="Digite seu nome"
            value={nome}
            onChangeText={setNome}
            erro={erros.nome}
            autoCapitalize="words"
            icone="person-outline"
          />

          <CampoTexto
            rotulo="E-mail"
            placeholder="Digite seu e-mail"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
            erro={erros.email}
            icone="mail-outline"
          />

          <CampoTexto
            rotulo="Telefone"
            placeholder="Digite seu telefone"
            keyboardType="phone-pad"
            value={telefone}
            onChangeText={setTelefone}
            erro={erros.telefone}
            icone="call-outline"
          />

          <CampoTexto
            rotulo="Data de nascimento"
            placeholder="DD/MM/AAAA"
            value={dataNascimento}
            onChangeText={(valor) => setDataNascimento(mascararData(valor))}
            erro={erros.dataNascimento}
            keyboardType="number-pad"
            maxLength={10}
            icone="calendar-outline"
          />

          <CampoTexto
            rotulo="Senha"
            placeholder="Digite sua senha"
            secureTextEntry
            value={senha}
            onChangeText={setSenha}
            erro={erros.senha}
            icone="lock-closed-outline"
          />

          <CampoTexto
            rotulo="Confirmar senha"
            placeholder="Confirme sua senha"
            secureTextEntry
            value={confirmarSenha}
            onChangeText={setConfirmarSenha}
            erro={erros.confirmarSenha}
            icone="lock-closed-outline"
          />

          <Botao onPress={fazerCadastro} carregando={carregando}>
            CADASTRAR
          </Botao>

          <EntrarComGoogle />

          <View style={estilos.login}>
            <Text style={estilos.textoLogin}>Já possui uma conta?</Text>

            <Pressionavel onPress={() => router.replace('/')} hitSlop={8}>
              <Text style={estilos.linkLogin}>Entrar</Text>
            </Pressionavel>
          </View>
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
  login: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 6,
  },
  textoLogin: { color: cores.textoSecundario, fontSize: 14 },
  linkLogin: { color: cores.primaria, fontSize: 14, fontWeight: '700' },
});
