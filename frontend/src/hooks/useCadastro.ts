import { useState } from 'react';

import { cadastro } from '@/services/auth.service';
import { CadastroRequest, CadastroResponse } from '@/types/auth.types';
import { mensagemErro } from '@/utils/erroApi';

export function useCadastro() {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  /** `null` em erro (a mensagem fica em `erro`). */
  async function fazerCadastro(dados: CadastroRequest): Promise<CadastroResponse | null> {
    try {
      setCarregando(true);
      setErro(null);

      return await cadastro(dados);
    } catch (erro) {
      setErro(mensagemErro(erro, 'Erro ao realizar cadastro.'));

      return null;
    } finally {
      setCarregando(false);
    }
  }

  return {
    fazerCadastro,
    carregando,
    erro,
  };
}
