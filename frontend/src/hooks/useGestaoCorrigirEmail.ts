import { useCallback } from 'react';

import { corrigirEmailAluno } from '@/services/gestaoAlunos.service';
import { mensagemErro } from '@/utils/erroApi';

/** Corrige o e-mail de um aluno não verificado; devolve null no sucesso ou a mensagem de erro. */
export function useGestaoCorrigirEmail(aoConcluir?: () => unknown) {
  return useCallback(
    async (id: number, email: string): Promise<string | null> => {
      try {
        await corrigirEmailAluno(id, email);
        await aoConcluir?.();

        return null;
      } catch (e) {
        return mensagemErro(e, 'Erro ao corrigir o e-mail.');
      }
    },
    [aoConcluir]
  );
}
