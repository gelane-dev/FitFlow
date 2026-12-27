import { ReactNode } from 'react';

import { CabecalhoDetalhe } from '@/components/ui/CabecalhoDetalhe';
import { CabecalhoGrande } from '@/components/ui/CabecalhoGrande';
import { useLarguraTela } from '@/components/ui/useLarguraTela';

export interface CabecalhoSecaoProps {
  titulo: string;
  /** Ação principal da tela (ex.: "Novo plano"). */
  acao?: ReactNode;
}

/**
 * Cabeçalho de Planos, Matrículas, Configurações e Auditoria: no desktop são seções da barra
 * lateral (título grande); no celular abrem a partir de "Mais" (título com voltar).
 */
export function CabecalhoSecao({ titulo, acao }: CabecalhoSecaoProps) {
  const { ehLargo } = useLarguraTela();

  if (ehLargo) return <CabecalhoGrande rotulo="Administração" titulo={titulo} direita={acao} />;

  return <CabecalhoDetalhe titulo={titulo} direita={acao} />;
}
