import { isAxiosError } from 'axios';
import { router } from 'expo-router';
import { useContext, useState } from 'react';

import { ContextoAutenticacao } from '@/contexts/AuthContext';
import { useContagemRegressiva } from '@/hooks/useContagemRegressiva';
import { reenviarCodigo, verificarEmail } from '@/services/auth.service';
import { mostrarAlerta } from '@/utils/alerta';
import { mensagemErro, mensagemErroLogin } from '@/utils/erroApi';
import { limparCodigo, TAMANHO_CODIGO } from '@/utils/validacaoFormularios';

/** Intervalo mínimo entre envios (o mesmo da API). */
export const SEGUNDOS_REENVIO = 60;

export function useVerificarEmail() {
  const { entrar, verificacaoPendente, definirVerificacaoPendente } =
    useContext(ContextoAutenticacao);

  // Cópia do momento em que a tela abriu: limpar o contexto ao sair não esvazia a tela.
  const [dados] = useState(verificacaoPendente);
  const [codigo, setCodigo] = useState('');
  const [erroCodigo, setErroCodigo] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [reenviando, setReenviando] = useState(false);
  const { restante, reiniciar } = useContagemRegressiva(
    dados?.aguardarReenvio === false ? 0 : SEGUNDOS_REENVIO
  );

  function digitar(texto: string) {
    setCodigo(limparCodigo(texto));
    setErroCodigo(null);
  }

  function irParaLogin(titulo: string, mensagem: string) {
    definirVerificacaoPendente(null);
    router.replace('/');
    mostrarAlerta(titulo, mensagem);
  }

  async function confirmar() {
    if (!dados) {
      return;
    }

    if (codigo.length !== TAMANHO_CODIGO) {
      setErroCodigo(`Informe os ${TAMANHO_CODIGO} dígitos do código.`);

      return;
    }

    const credenciais = { email: dados.email, senha: dados.senha };

    try {
      setConfirmando(true);

      let resposta;

      try {
        resposta = await verificarEmail({ ...credenciais, codigo });
      } catch (erro) {
        const mensagem = mensagemErro(erro, 'Não foi possível confirmar o código.');

        if (isAxiosError(erro) && erro.response?.status === 400) {
          setErroCodigo(mensagem);
        } else {
          mostrarAlerta('Erro', mensagem);
        }

        return;
      }

      if (resposta.status_cadastro === 'pendente') {
        irParaLogin('E-mail confirmado', 'Aguarde a aprovação da recepção para entrar.');

        return;
      }

      try {
        await entrar(credenciais);
      } catch (erro) {
        irParaLogin('Erro', mensagemErroLogin(erro));
      }
    } finally {
      setConfirmando(false);
    }
  }

  async function reenviar() {
    if (!dados || restante > 0) {
      return;
    }

    try {
      setReenviando(true);

      const resposta = await reenviarCodigo({ email: dados.email, senha: dados.senha });

      reiniciar(SEGUNDOS_REENVIO);
      mostrarAlerta('Código', resposta.mensagem);
    } catch (erro) {
      if (isAxiosError(erro) && erro.response?.status === 429) {
        reiniciar(SEGUNDOS_REENVIO);
      }

      mostrarAlerta('Erro', mensagemErro(erro, 'Não foi possível enviar o código.'));
    } finally {
      setReenviando(false);
    }
  }

  return {
    email: dados?.email ?? null,
    codigo,
    digitar,
    erroCodigo,
    confirmar,
    confirmando,
    reenviar,
    reenviando,
    segundosParaReenviar: restante,
  };
}
