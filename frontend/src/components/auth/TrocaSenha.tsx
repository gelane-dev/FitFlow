import { useState } from 'react';

import { Botao } from '@/components/ui/Botao';
import { CampoTexto } from '@/components/ui/CampoTexto';
import { TituloSecao } from '@/components/ui/TituloSecao';
import { useAlertaErro } from '@/hooks/useAlertaErro';
import { useGerenciarPerfil } from '@/hooks/useGerenciarPerfil';
import { mostrarAlerta } from '@/utils/alerta';
import {
  CampoTrocaSenha,
  Erros,
  temErros,
  validarTrocaSenha,
} from '@/utils/validacaoFormularios';

const VAZIO = { senhaAtual: '', novaSenha: '', confirmacao: '' };

export function TrocaSenha() {
  const { trocarSenha, carregando, erro, erroSenhaAtual } = useGerenciarPerfil();
  const [campos, setCampos] = useState(VAZIO);
  const [tentou, setTentou] = useState(false);
  const erros: Erros<CampoTrocaSenha> = tentou ? validarTrocaSenha(campos) : {};

  useAlertaErro(erro);

  const alterar = (campo: CampoTrocaSenha) => (texto: string) =>
    setCampos((atual) => ({ ...atual, [campo]: texto }));

  async function enviar() {
    setTentou(true);

    if (temErros(validarTrocaSenha(campos))) {
      return;
    }

    if (await trocarSenha(campos.senhaAtual, campos.novaSenha)) {
      setCampos(VAZIO);
      setTentou(false);
      mostrarAlerta('Sucesso', 'Senha alterada.');
    }
  }

  return (
    <>
      <TituloSecao titulo="Senha" />

      <CampoTexto
        rotulo="Senha atual"
        value={campos.senhaAtual}
        onChangeText={alterar('senhaAtual')}
        erro={erros.senhaAtual ?? erroSenhaAtual}
        secureTextEntry
        autoCapitalize="none"
        testID="senha-atual"
      />
      <CampoTexto
        rotulo="Nova senha"
        value={campos.novaSenha}
        onChangeText={alterar('novaSenha')}
        erro={erros.novaSenha}
        secureTextEntry
        autoCapitalize="none"
        testID="senha-nova"
      />
      <CampoTexto
        rotulo="Confirmar nova senha"
        value={campos.confirmacao}
        onChangeText={alterar('confirmacao')}
        erro={erros.confirmacao}
        secureTextEntry
        autoCapitalize="none"
        testID="senha-confirmacao"
      />

      <Botao variante="secundario" onPress={enviar} carregando={carregando}>
        ALTERAR SENHA
      </Botao>
    </>
  );
}
