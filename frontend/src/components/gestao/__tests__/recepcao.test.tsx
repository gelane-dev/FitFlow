import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AcoesAlunoGestao } from '@/components/gestao/AcoesAlunoGestao';
import { AvisoEmailNaoConfirmado } from '@/components/gestao/AvisoEmailNaoConfirmado';
import { CabecalhoAluno } from '@/components/gestao/CabecalhoAluno';
import { DialogoCorrigirEmail } from '@/components/gestao/DialogoCorrigirEmail';
import { emailPendente } from '@/components/gestao/emailNaoConfirmado';
import { PainelEntrada } from '@/components/gestao/PainelEntrada';
import { BarraFiltros, ESPERA_BUSCA_MS } from '@/components/ui/BarraFiltros';
import type { AcessoVerificacao } from '@/types/gestao.types';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
}));

const METRICAS = {
  frame: { x: 0, y: 0, width: 390, height: 800 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function renderizar(elemento: ReactElement) {
  return render(<SafeAreaProvider initialMetrics={METRICAS}>{elemento}</SafeAreaProvider>);
}

const aluno = {
  id: 5,
  nome: 'Ana Souza',
  email: 'ana@x.com',
  foto: null,
  ativo: true,
  status_cadastro: 'pendente' as const,
  situacao: 'sem_matricula' as const,
};

describe('e-mail não confirmado', () => {
  it('só o false explícito conta como pendente', () => {
    expect(emailPendente({})).toBe(false);
    expect(emailPendente({ email_verificado: true })).toBe(false);
    expect(emailPendente({ email_verificado: false })).toBe(true);
  });

  it('mostra o selo no cabeçalho e desabilita "Aprovar"', async () => {
    const aoAprovar = jest.fn();

    await renderizar(
      <>
        <CabecalhoAluno aluno={{ ...aluno, email_verificado: false }} />
        <AcoesAlunoGestao
          aluno={{ id: 5, status_cadastro: 'pendente', email_verificado: false }}
          podeEditar={false}
          podeAprovar
          aoEditar={jest.fn()}
          processando={null}
          aoAprovar={aoAprovar}
          aoRecusar={jest.fn()}
        />
      </>
    );

    expect(screen.getByText('E-mail não confirmado')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('aluno-aprovar'));
    expect(aoAprovar).not.toHaveBeenCalled();
  });

  it('o aviso explica o bloqueio e só oferece corrigir com permissão', async () => {
    await renderizar(<AvisoEmailNaoConfirmado email="ana@x.com" pendenteAprovacao />);

    expect(screen.getByText('Ainda não dá para aprovar este cadastro')).toBeTruthy();
    expect(screen.queryByTestId('corrigir-email')).toBeNull();
  });

  it('corrigir valida o e-mail, envia normalizado e mostra o erro do servidor', async () => {
    const aoConfirmar = jest.fn().mockResolvedValue('O e-mail já foi confirmado pelo aluno');
    const aoFechar = jest.fn();

    await renderizar(<DialogoCorrigirEmail aluno={aluno} aoFechar={aoFechar} aoConfirmar={aoConfirmar} />);

    await fireEvent.changeText(screen.getByTestId('email-novo'), 'errado');
    await fireEvent.press(screen.getByTestId('email-salvar'));
    expect(aoConfirmar).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('email-novo'), ' Ana.Souza@X.com ');
    await act(async () => {
      await fireEvent.press(screen.getByTestId('email-salvar'));
    });

    expect(aoConfirmar).toHaveBeenCalledWith(5, 'ana.souza@x.com');
    expect(screen.getByText('O e-mail já foi confirmado pelo aluno')).toBeTruthy();
    expect(aoFechar).not.toHaveBeenCalled();
  });
});

describe('PainelEntrada: o que fazer', () => {
  it('bloqueado orienta por motivo e abre a ficha do aluno', async () => {
    const aoAbrirAluno = jest.fn();
    const verificacao: AcessoVerificacao = {
      aluno: { id: 5, nome: 'Ana Souza', foto: null, status_cadastro: 'aprovado', ativo: true },
      autorizado: false,
      motivos: [{ codigo: 'matricula_vencida', mensagem: 'Matrícula vencida' }],
      matricula: null,
      pendencias: { quantidade: 0, valor_total: '0.00' },
      ultimas_entradas: [],
    };

    await renderizar(
      <PainelEntrada verificacao={verificacao} permissoes={[]} aoRegistrar={jest.fn()} aoAbrirAluno={aoAbrirAluno} />
    );

    expect(screen.getByText('Abra a ficha do aluno e renove a matrícula.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('entrada-abrir-aluno'));
    expect(aoAbrirAluno).toHaveBeenCalledWith(5);
  });
});

describe('BarraFiltros: limpar por fora', () => {
  it('esvazia o texto quando a busca aplicada volta a ficar vazia', async () => {
    jest.useFakeTimers();

    const aoBuscar = jest.fn();
    const tela = (busca: string) => (
      <SafeAreaProvider initialMetrics={METRICAS}>
        <BarraFiltros aoBuscar={aoBuscar} busca={busca} />
      </SafeAreaProvider>
    );
    const { rerender } = await render(tela(''));

    await fireEvent.changeText(screen.getByTestId('filtro-busca'), 'ana');
    await act(async () => {
      jest.advanceTimersByTime(ESPERA_BUSCA_MS);
    });
    await rerender(tela('ana'));
    await rerender(tela(''));

    expect(screen.getByTestId('filtro-busca').props.value).toBe('');
    expect(aoBuscar).toHaveBeenCalledTimes(1);

    jest.useRealTimers();
  });
});
