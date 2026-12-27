import { useContext, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Botao } from '@/components/ui/Botao';
import { CampoTexto } from '@/components/ui/CampoTexto';
import { TituloSecao } from '@/components/ui/TituloSecao';
import { ContextoAutenticacao } from '@/contexts/AuthContext';
import { useAlertaErro } from '@/hooks/useAlertaErro';
import { useContagemRegressiva } from '@/hooks/useContagemRegressiva';
import { useGerenciarPerfil } from '@/hooks/useGerenciarPerfil';
import { SEGUNDOS_REENVIO } from '@/hooks/useVerificarEmail';
import { cores } from '@/theme';
import { mostrarAlerta } from '@/utils/alerta';
import { emailValido, limparCodigo, TAMANHO_CODIGO } from '@/utils/validacaoFormularios';

/** Troca do e-mail de acesso; quando a API pede, confirma o código enviado ao novo endereço. */
export function TrocaEmail() {
  const { usuario } = useContext(ContextoAutenticacao);
  const { trocarEmail, confirmarNovoEmail, carregando, erro, erroSenhaAtual } =
    useGerenciarPerfil();
  const [senha, setSenha] = useState('');
  const [faltaSenha, setFaltaSenha] = useState(false);
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erroCampo, setErroCampo] = useState<string | null>(null);
  /** E-mail aguardando o código. */
  const [pendente, setPendente] = useState<string | null>(null);
  const { restante, reiniciar } = useContagemRegressiva(0);

  useAlertaErro(erro);

  // Senha recusada no reenvio: volta ao primeiro passo, onde o campo mostra o erro.
  const aguardandoCodigo = pendente && !erroSenhaAtual;

  function limpar() {
    setEmail('');
    setSenha('');
    setFaltaSenha(false);
    setCodigo('');
    setErroCampo(null);
    setPendente(null);
  }

  async function pedirTroca(novo: string) {
    const resposta = await trocarEmail(novo, senha);

    if (!resposta) {
      return;
    }

    if (resposta.verificacao_pendente) {
      setPendente(novo);
      setErroCampo(null);
      reiniciar(SEGUNDOS_REENVIO);
    } else {
      limpar();
      mostrarAlerta('Sucesso', 'E-mail alterado.');
    }
  }

  async function aoAlterar() {
    const novo = email.trim();

    if (!emailValido(novo)) {
      setErroCampo('Informe um e-mail válido (ex.: nome@email.com).');

      return;
    }

    if (!senha) {
      setFaltaSenha(true);

      return;
    }

    await pedirTroca(novo);
  }

  async function aoConfirmar() {
    if (codigo.length !== TAMANHO_CODIGO) {
      setErroCampo(`Informe os ${TAMANHO_CODIGO} dígitos do código.`);

      return;
    }

    if (await confirmarNovoEmail(codigo)) {
      limpar();
      mostrarAlerta('Sucesso', 'E-mail alterado.');
    }
  }

  if (usuario?.google_vinculado) {
    return (
      <>
        <TituloSecao titulo="E-mail de acesso" />
        <Text style={estilos.aviso}>
          Sua conta entra pelo Google. O e-mail não pode ser alterado aqui.
        </Text>
      </>
    );
  }

  return (
    <>
      <TituloSecao titulo="E-mail de acesso" />

      {aguardandoCodigo ? (
        <>
          <Text style={estilos.aviso}>{`Digite o código enviado para ${pendente}.`}</Text>
          <CampoTexto
            rotulo="Código"
            placeholder="000000"
            value={codigo}
            onChangeText={(texto) => {
              setCodigo(limparCodigo(texto));
              setErroCampo(null);
            }}
            erro={erroCampo}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            testID="campo-codigo-email"
          />

          <Botao onPress={aoConfirmar} carregando={carregando}>
            CONFIRMAR E-MAIL
          </Botao>

          <View style={estilos.acoes}>
            <Botao
              variante="secundario"
              onPress={() => pedirTroca(pendente)}
              disabled={carregando || restante > 0}
            >
              {restante > 0 ? `Reenviar código em ${restante} s` : 'Reenviar código'}
            </Botao>
            <Botao variante="fantasma" onPress={limpar}>
              Cancelar troca
            </Botao>
          </View>
        </>
      ) : (
        <>
          <CampoTexto
            rotulo="Novo e-mail"
            placeholder="Novo e-mail"
            value={email}
            onChangeText={(texto) => {
              setEmail(texto);
              setErroCampo(null);
            }}
            erro={erroCampo}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <CampoTexto
            rotulo="Senha atual"
            placeholder="Senha atual"
            value={senha}
            onChangeText={(texto) => {
              setSenha(texto);
              setFaltaSenha(false);
            }}
            erro={faltaSenha ? 'Informe a senha atual.' : erroSenhaAtual}
            secureTextEntry
            autoCapitalize="none"
            testID="email-senha-atual"
          />

          <Botao variante="secundario" onPress={aoAlterar} carregando={carregando}>
            ALTERAR E-MAIL
          </Botao>
        </>
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  aviso: { color: cores.textoSecundario, fontSize: 14, marginBottom: 12 },
  acoes: { marginTop: 8, gap: 8 },
});
