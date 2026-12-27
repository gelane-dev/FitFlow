import { isAxiosError } from 'axios';
import { useContext, useState } from 'react';

import { ContextoAutenticacao } from '@/contexts/AuthContext';
import { reenviarCodigo } from '@/services/auth.service';
import { ehEmailNaoVerificado, mensagemErro, mensagemErroLogin } from '@/utils/erroApi';
import { LoginRequest } from '@/types/auth.types';

export function useAuth() {
  const contexto = useContext(ContextoAutenticacao);

  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  /** `verificar_email`: a conta existe, mas falta o código; a tela abre /verificar-email. */
  async function entrar(dados: LoginRequest): Promise<'ok' | 'verificar_email' | 'erro'> {
    try {
      setCarregando(true);
      setErro(null);

      await contexto.entrar(dados);

      return 'ok';
    } catch (erro) {
      if (ehEmailNaoVerificado(erro)) {
        await pedirNovoCodigo(dados);

        return 'verificar_email';
      }

      setErro(mensagemErroLogin(erro));

      return 'erro';
    } finally {
      setCarregando(false);
    }
  }

  // Contas criadas pela equipe recebem o primeiro código aqui. Se o envio falhar, a tela de
  // verificação abre mesmo assim, para a pessoa pedir de novo.
  async function pedirNovoCodigo(dados: LoginRequest) {
    let aguardarReenvio = true;

    try {
      await reenviarCodigo(dados);
    } catch (erro) {
      setErro(mensagemErro(erro, 'Não foi possível enviar o código.'));
      aguardarReenvio = isAxiosError(erro) && erro.response?.status === 429;
    }

    contexto.definirVerificacaoPendente({ ...dados, aguardarReenvio });
  }

  return {
    ...contexto,
    entrar,
    carregandoSessao: contexto.carregando,
    carregando,
    erro,
  };
}