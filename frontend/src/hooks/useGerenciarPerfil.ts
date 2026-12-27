import axios from 'axios';
import { useState } from 'react';

import { useAuth } from '@/hooks/useAuth';
import {
  alterarEmail,
  alterarSenha,
  atualizarPerfilAluno,
  atualizarPerfilProfessor,
  atualizarPerfilRecepcao,
  confirmarEmail,
  enviarFotoPerfil,
  removerFotoPerfil,
} from '@/services/usuario.service';
import { saveToken } from '@/storage/secureStorage';
import { ErroApi } from '@/types/api.types';
import { AlterarEmailResponse, ArquivoUpload } from '@/types/usuario.types';

const SENHA_INCORRETA = 'Senha atual incorreta';

export function useGerenciarPerfil() {
  const { usuario, recarregarUsuario } = useAuth();

  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  /** "Senha atual incorreta": vai no campo da senha, não em alerta. */
  const [erroSenhaAtual, setErroSenhaAtual] = useState<string | null>(null);

  async function executar(
    acao: () => Promise<void>,
    mensagemPadrao: string
  ): Promise<boolean> {
    try {
      setCarregando(true);
      setErro(null);
      setErroSenhaAtual(null);

      await acao();

      return true;
    } catch (erro) {
      if (axios.isAxiosError<ErroApi>(erro)) {
        if (erro.response?.data?.detail === SENHA_INCORRETA) {
          setErroSenhaAtual(SENHA_INCORRETA);
          return false;
        }

        setErro(erro.response?.data?.detail || mensagemPadrao);
        return false;
      }

      setErro('Ocorreu um erro inesperado.');
      return false;
    } finally {
      setCarregando(false);
    }
  }

  function salvarDados(dados: {
    nome: string;
    telefone: string;
    dataNascimento: string;
  }) {
    return executar(async () => {
      if (usuario?.tipo === 'aluno') {
        await atualizarPerfilAluno({
          nome: dados.nome,
          telefone: dados.telefone,
          data_nascimento: dados.dataNascimento,
        });
      } else if (usuario?.tipo === 'recepcao') {
        await atualizarPerfilRecepcao({ nome: dados.nome, telefone: dados.telefone });
      } else {
        await atualizarPerfilProfessor({
          nome: dados.nome,
          telefone: dados.telefone,
        });
      }
    }, 'Erro ao salvar perfil.');
  }

  /** `null` em erro. Com `verificacao_pendente`, falta chamar `confirmarNovoEmail`. */
  async function trocarEmail(
    email: string,
    senhaAtual: string
  ): Promise<AlterarEmailResponse | null> {
    let resposta: AlterarEmailResponse | null = null;

    await executar(async () => {
      resposta = await alterarEmail({ email, senha_atual: senhaAtual });

      if (!resposta.verificacao_pendente) {
        await recarregarUsuario();
      }
    }, 'Erro ao alterar e-mail.');

    return resposta;
  }

  function confirmarNovoEmail(codigo: string) {
    return executar(async () => {
      const { access_token } = await confirmarEmail({ codigo });
      // O token antigo deixou de valer (na web o cookie novo já veio na resposta).
      await saveToken(access_token);
      await recarregarUsuario();
    }, 'Erro ao confirmar e-mail.');
  }

  function trocarSenha(senhaAtual: string, novaSenha: string) {
    return executar(async () => {
      const { access_token } = await alterarSenha({
        senha_atual: senhaAtual,
        nova_senha: novaSenha,
      });
      await saveToken(access_token);
    }, 'Erro ao alterar senha.');
  }

  function trocarFoto(foto: ArquivoUpload) {
    return executar(async () => {
      await enviarFotoPerfil(foto);
      await recarregarUsuario();
    }, 'Erro ao enviar foto.');
  }

  function removerFoto() {
    return executar(async () => {
      await removerFotoPerfil();
      await recarregarUsuario();
    }, 'Erro ao remover foto.');
  }

  return {
    salvarDados,
    trocarEmail,
    confirmarNovoEmail,
    trocarSenha,
    trocarFoto,
    removerFoto,
    carregando,
    erro,
    erroSenhaAtual,
  };
}
