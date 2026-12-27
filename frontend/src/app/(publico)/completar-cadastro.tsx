import { Redirect } from 'expo-router';
import { useContext, useState } from 'react';

import { TelaPublica } from '@/components/auth/TelaPublica';
import { Botao } from '@/components/ui/Botao';
import { CampoTexto } from '@/components/ui/CampoTexto';
import { ContextoAutenticacao } from '@/contexts/AuthContext';
import { useErrosAposTentativa } from '@/hooks/useErrosAposTentativa';
import { useLoginGoogle } from '@/hooks/useLoginGoogle';
import { dataBrParaIso, mascararData } from '@/utils/datas';
import { CampoDadosPessoais, validarDadosPessoais } from '@/utils/validacaoFormularios';

export default function CompletarCadastro() {
  const { cadastroGoogle } = useContext(ContextoAutenticacao);
  const [conta] = useState(cadastroGoogle);
  const [nome, setNome] = useState(conta?.nome ?? '');
  const [telefone, setTelefone] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');

  const { entrarComGoogle, carregando } = useLoginGoogle();
  const { erros, tentar } = useErrosAposTentativa<CampoDadosPessoais>(() =>
    validarDadosPessoais({ nome, telefone, dataNascimento })
  );

  if (!conta) {
    return <Redirect href="/" />;
  }

  async function concluir() {
    const nascimentoIso = dataBrParaIso(dataNascimento);

    if (!conta || !tentar() || !nascimentoIso) {
      return;
    }

    await entrarComGoogle({
      id_token: conta.idToken,
      nome: nome.trim(),
      telefone,
      data_nascimento: nascimentoIso,
    });
  }

  return (
    <TelaPublica
      titulo="COMPLETAR CADASTRO"
      subtitulo={`Faltam alguns dados para a conta ${conta.email}.`}
    >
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

      <Botao onPress={concluir} carregando={carregando}>
        CONCLUIR CADASTRO
      </Botao>
    </TelaPublica>
  );
}
