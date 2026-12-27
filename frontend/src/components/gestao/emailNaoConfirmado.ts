import type { InfoSituacao } from '@/utils/situacao';

/** Selo do aluno que ainda não provou ser dono do e-mail (`email_verificado === false`). */
export const EMAIL_NAO_CONFIRMADO: InfoSituacao = {
  rotulo: 'E-mail não confirmado',
  tom: 'aviso',
  icone: 'mail-unread',
};

/** Campo opcional no contrato: só `false` explícito conta como não confirmado. */
export function emailPendente(aluno: { email_verificado?: boolean }): boolean {
  return aluno.email_verificado === false;
}
