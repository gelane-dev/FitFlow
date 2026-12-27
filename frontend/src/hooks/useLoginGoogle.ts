import { Href, router } from 'expo-router';
import { useContext, useState } from 'react';

import { ContextoAutenticacao } from '@/contexts/AuthContext';
import { LoginGoogleRequest } from '@/types/auth.types';
import { mostrarAlerta } from '@/utils/alerta';
import { mensagemErroLogin } from '@/utils/erroApi';

/** Troca o id_token do Google por sessão, cadastro a completar ou aviso de aprovação. */
export function useLoginGoogle() {
  const { entrarComGoogle: entrar, definirCadastroGoogle } = useContext(ContextoAutenticacao);
  const [carregando, setCarregando] = useState(false);

  async function entrarComGoogle(dados: LoginGoogleRequest) {
    try {
      setCarregando(true);

      const resposta = await entrar(dados);

      if (resposta.status === 'cadastro_incompleto') {
        definirCadastroGoogle({
          idToken: dados.id_token,
          nome: resposta.nome,
          email: resposta.email,
        });
        // Cast: os tipos de rota só incluem a tela nova depois de regerados (expo start).
        router.push('/completar-cadastro' as Href);
      } else if (resposta.status === 'cadastro_pendente') {
        definirCadastroGoogle(null);
        router.replace('/');
        mostrarAlerta('Cadastro enviado', 'Aguarde a aprovação da recepção.');
      }
      // "ok": a guarda de rotas (_layout.tsx) leva à área do perfil.
    } catch (erro) {
      mostrarAlerta('Erro', mensagemErroLogin(erro));
    } finally {
      setCarregando(false);
    }
  }

  return { entrarComGoogle, carregando };
}
