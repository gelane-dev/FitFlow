import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import PainelAdmin from '@/app/(admin)/(abas)/admin';
import AlunosAdmin from '@/app/(admin)/(abas)/admin/alunos';
import { listarProfessores } from '@/services/equipe.service';
import { listarGestaoAlunos } from '@/services/gestaoAlunos.service';
import { buscarDashboardAdmin } from '@/services/paineis.service';
import { listarPlanos } from '@/services/planos.service';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
  useFocusEffect: jest.fn(),
}));
jest.mock('@/services/paineis.service');
jest.mock('@/services/gestaoAlunos.service');
jest.mock('@/services/equipe.service');
jest.mock('@/services/planos.service');

const DASHBOARD = {
  totais: { alunos: 17, ativos: 13, inativos: 2, pendentes: 2, vencidos: 0, vencendo: 1, inadimplentes: 3, professores: 2, recepcionistas: 1 },
  matriculas: { novas_mes: 13, renovacoes_mes: 0, cancelamentos_mes: 0 },
  series: { cadastros_por_mes: [], frequencia_por_mes: [], ativos_inativos: { ativos: 13, inativos: 2 } },
  alunos_por_plano: [],
  alunos_por_professor: [],
  alunos_recentes: [],
};

async function renderizar(elemento: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      {elemento}
    </SafeAreaProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  (buscarDashboardAdmin as jest.Mock).mockResolvedValue(DASHBOARD);
  (listarGestaoAlunos as jest.Mock).mockResolvedValue({ itens: [], total: 0, pagina: 1, por_pagina: 20 });
  (listarProfessores as jest.Mock).mockResolvedValue([]);
  (listarPlanos as jest.Mock).mockResolvedValue([]);
});

describe('Painel do admin', () => {
  it.each([
    ['pendentes', 'pendente'],
    ['inadimplentes', 'inadimplente'],
    ['vencidos', 'vencida'],
    ['vencendo', 'vencendo'],
  ])('o aviso de %s abre os alunos já filtrados', async (chave, situacao) => {
    await renderizar(<PainelAdmin />);
    await screen.findByText('17');

    await fireEvent.press(screen.getByTestId(`kpi-${chave}`));

    expect(router.navigate).toHaveBeenCalledWith(`/admin/alunos?situacao=${situacao}`);
  });

  it('sem nada pendente avisa que está tudo em dia', async () => {
    (buscarDashboardAdmin as jest.Mock).mockResolvedValue({
      ...DASHBOARD,
      totais: { ...DASHBOARD.totais, pendentes: 0, vencendo: 0, inadimplentes: 0 },
    });

    await renderizar(<PainelAdmin />);

    expect(await screen.findByText('Tudo em dia hoje')).toBeTruthy();
  });
});

describe('Alunos do admin aberto por um atalho', () => {
  it('aplica o filtro do parâmetro e o consome', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValueOnce({ situacao: 'inadimplente' });

    await renderizar(<AlunosAdmin />);
    await screen.findByText('Nenhum aluno encontrado');

    expect(listarGestaoAlunos).toHaveBeenLastCalledWith(expect.objectContaining({ situacao: 'inadimplente' }));
    expect(router.setParams).toHaveBeenCalledWith({ situacao: undefined });
  });
});
