import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AxiosError } from 'axios';
import { router } from 'expo-router';

import CompletarCadastro from '@/app/(publico)/completar-cadastro';
import VerificarEmail from '@/app/(publico)/verificar-email';
import { EntrarComGoogle } from '@/components/auth/EntrarComGoogle';
import { TrocaEmail } from '@/components/auth/TrocaEmail';
import { TrocaSenha } from '@/components/auth/TrocaSenha';
import { ContextoAutenticacao } from '@/contexts/AuthContext';
import { reenviarCodigo, verificarEmail } from '@/services/auth.service';
import { alterarEmail, alterarSenha, confirmarEmail } from '@/services/usuario.service';
import { saveToken } from '@/storage/secureStorage';
import { mostrarAlerta } from '@/utils/alerta';

import { obterIdTokenGoogle } from '../sessaoGoogle';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true },
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual('react-native');

    return <Text>{`redirecionado:${href}`}</Text>;
  },
}));
jest.mock('@/services/auth.service', () => ({
  reenviarCodigo: jest.fn(),
  verificarEmail: jest.fn(),
}));
jest.mock('@/services/usuario.service', () => ({
  alterarEmail: jest.fn(),
  alterarSenha: jest.fn(),
  confirmarEmail: jest.fn(),
}));
jest.mock('@/storage/secureStorage', () => ({ saveToken: jest.fn() }));
jest.mock('@/utils/alerta', () => ({ mostrarAlerta: jest.fn() }));
jest.mock('@/components/auth/sessaoGoogle', () => ({
  obterIdTokenGoogle: jest.fn(),
  sairDoGoogle: jest.fn(),
}));

const PENDENTE = { email: 'ana@x.com', senha: 'Senha@123' };

const contexto = {
  usuario: null,
  entrar: jest.fn(),
  entrarComGoogle: jest.fn(),
  recarregarUsuario: jest.fn(),
  verificacaoPendente: PENDENTE as typeof PENDENTE | null,
  definirVerificacaoPendente: jest.fn(),
  cadastroGoogle: null as { idToken: string; nome: string; email: string } | null,
  definirCadastroGoogle: jest.fn(),
};

function renderizar(tela: React.ReactElement, extra: Partial<typeof contexto> = {}) {
  return render(
    <ContextoAutenticacao.Provider value={{ ...contexto, ...extra } as never}>
      {tela}
    </ContextoAutenticacao.Provider>
  );
}

function erroHttp(status: number, detail: string) {
  const resposta = { status, data: { detail }, statusText: '', headers: {}, config: {} };

  return new AxiosError('falhou', 'ERR_BAD_REQUEST', undefined, null, resposta as never);
}

async function digitarCodigo(texto: string) {
  await fireEvent.changeText(screen.getByTestId('campo-codigo'), texto);
  await fireEvent.press(screen.getByText('CONFIRMAR'));
}

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
});

describe('/verificar-email', () => {
  it('sem dados em memória volta ao login', async () => {
    await renderizar(<VerificarEmail />, { verificacaoPendente: null });

    expect(screen.getByText('redirecionado:/')).toBeTruthy();
  });

  it('aceita código colado com espaços e entra com a senha em memória quando aprovado', async () => {
    (verificarEmail as jest.Mock).mockResolvedValue({ status_cadastro: 'aprovado' });
    await renderizar(<VerificarEmail />);

    await digitarCodigo('123 456');

    expect(verificarEmail).toHaveBeenCalledWith({ ...PENDENTE, codigo: '123456' });
    expect(contexto.entrar).toHaveBeenCalledWith(PENDENTE);
  });

  it('cadastro pendente volta ao login com o aviso, sem tentar entrar', async () => {
    (verificarEmail as jest.Mock).mockResolvedValue({ status_cadastro: 'pendente' });
    await renderizar(<VerificarEmail />);

    await digitarCodigo('123456');

    expect(contexto.entrar).not.toHaveBeenCalled();
    expect(contexto.definirVerificacaoPendente).toHaveBeenCalledWith(null);
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(mostrarAlerta).toHaveBeenCalledWith(
      'E-mail confirmado',
      'Aguarde a aprovação da recepção para entrar.'
    );
  });

  it('código errado aparece no próprio campo; código incompleto nem chama a API', async () => {
    (verificarEmail as jest.Mock).mockRejectedValue(erroHttp(400, 'Código inválido ou expirado'));
    await renderizar(<VerificarEmail />);

    await digitarCodigo('12');
    expect(screen.getByText('Informe os 6 dígitos do código.')).toBeTruthy();
    expect(verificarEmail).not.toHaveBeenCalled();

    await digitarCodigo('000000');
    expect(screen.getByText('Código inválido ou expirado')).toBeTruthy();
  });

  it('só reenvia depois da contagem de 60 s', async () => {
    jest.useFakeTimers();
    (reenviarCodigo as jest.Mock).mockResolvedValue({ mensagem: 'Enviado' });
    await renderizar(<VerificarEmail />);

    expect(screen.getByText('Reenviar código em 60 s')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    await fireEvent.press(screen.getByText('Reenviar código'));

    expect(reenviarCodigo).toHaveBeenCalledWith(PENDENTE);
    expect(screen.getByText('Reenviar código em 60 s')).toBeTruthy();
  });
});

describe('Continuar com o Google', () => {
  it('não aparece sem EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', async () => {
    await renderizar(<EntrarComGoogle />);

    expect(screen.queryByText('Continuar com o Google')).toBeNull();
  });

  it('cancelar não é erro', async () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web.apps.googleusercontent.com';
    (obterIdTokenGoogle as jest.Mock).mockResolvedValue(null);
    await renderizar(<EntrarComGoogle />);

    await fireEvent.press(screen.getByText('Continuar com o Google'));

    expect(contexto.entrarComGoogle).not.toHaveBeenCalled();
    expect(mostrarAlerta).not.toHaveBeenCalled();
  });

  it('conta nova abre a conclusão do cadastro com os dados em memória', async () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web.apps.googleusercontent.com';
    (obterIdTokenGoogle as jest.Mock).mockResolvedValue('tok');
    contexto.entrarComGoogle.mockResolvedValue({
      status: 'cadastro_incompleto',
      nome: 'Ana',
      email: 'ana@gmail.com',
    });
    await renderizar(<EntrarComGoogle />);

    await fireEvent.press(screen.getByText('Continuar com o Google'));

    expect(contexto.entrarComGoogle).toHaveBeenCalledWith({ id_token: 'tok' });
    expect(contexto.definirCadastroGoogle).toHaveBeenCalledWith({
      idToken: 'tok',
      nome: 'Ana',
      email: 'ana@gmail.com',
    });
    expect(router.push).toHaveBeenCalledWith('/completar-cadastro');
  });

  it('/completar-cadastro valida os campos e envia o token com os dados', async () => {
    contexto.entrarComGoogle.mockResolvedValue({ status: 'cadastro_pendente' });
    await renderizar(<CompletarCadastro />, {
      cadastroGoogle: { idToken: 'tok', nome: 'Ana', email: 'ana@gmail.com' },
    });

    await fireEvent.press(screen.getByText('CONCLUIR CADASTRO'));
    expect(screen.getByText('Informe seu telefone.')).toBeTruthy();
    expect(contexto.entrarComGoogle).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByPlaceholderText('Digite seu telefone'), '11999990000');
    await fireEvent.changeText(screen.getByPlaceholderText('DD/MM/AAAA'), '31102000');
    await fireEvent.press(screen.getByText('CONCLUIR CADASTRO'));

    expect(contexto.entrarComGoogle).toHaveBeenCalledWith({
      id_token: 'tok',
      nome: 'Ana',
      telefone: '11999990000',
      data_nascimento: '2000-10-31',
    });
    expect(mostrarAlerta).toHaveBeenCalledWith('Cadastro enviado', 'Aguarde a aprovação da recepção.');
  });
});

describe('troca de e-mail no perfil', () => {
  it('pede o código quando a API exige verificação e só então recarrega o usuário', async () => {
    (alterarEmail as jest.Mock).mockResolvedValue({ verificacao_pendente: true });
    (confirmarEmail as jest.Mock).mockResolvedValue({ access_token: 'novo' });
    await renderizar(<TrocaEmail />);

    await fireEvent.changeText(screen.getByPlaceholderText('Novo e-mail'), 'nova@x.com');
    await fireEvent.changeText(screen.getByTestId('email-senha-atual'), 'Senha@123');
    await fireEvent.press(screen.getByText('ALTERAR E-MAIL'));

    expect(alterarEmail).toHaveBeenCalledWith({ email: 'nova@x.com', senha_atual: 'Senha@123' });

    expect(contexto.recarregarUsuario).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('campo-codigo-email'), '654321');
    await fireEvent.press(screen.getByText('CONFIRMAR E-MAIL'));

    expect(confirmarEmail).toHaveBeenCalledWith({ codigo: '654321' });
    expect(saveToken).toHaveBeenCalledWith('novo');
    expect(contexto.recarregarUsuario).toHaveBeenCalled();
    expect(mostrarAlerta).toHaveBeenCalledWith('Sucesso', 'E-mail alterado.');
  });

  it('senha atual errada aparece no campo da senha, sem alerta', async () => {
    (alterarEmail as jest.Mock).mockRejectedValue(erroHttp(400, 'Senha atual incorreta'));
    await renderizar(<TrocaEmail />);

    await fireEvent.changeText(screen.getByPlaceholderText('Novo e-mail'), 'nova@x.com');
    await fireEvent.changeText(screen.getByTestId('email-senha-atual'), 'errada');
    await fireEvent.press(screen.getByText('ALTERAR E-MAIL'));

    expect(screen.getByText('Senha atual incorreta')).toBeTruthy();
    expect(mostrarAlerta).not.toHaveBeenCalled();
  });

  it('conta ligada ao Google não mostra o formulário', async () => {
    await renderizar(<TrocaEmail />, { usuario: { google_vinculado: true } as never });

    expect(screen.queryByText('ALTERAR E-MAIL')).toBeNull();
    expect(
      screen.getByText('Sua conta entra pelo Google. O e-mail não pode ser alterado aqui.')
    ).toBeTruthy();
  });
});

describe('troca de senha no perfil', () => {
  async function preencher(nova: string) {
    await fireEvent.changeText(screen.getByTestId('senha-atual'), 'antiga');
    await fireEvent.changeText(screen.getByTestId('senha-nova'), nova);
    await fireEvent.changeText(screen.getByTestId('senha-confirmacao'), nova);
    await fireEvent.press(screen.getByText('ALTERAR SENHA'));
  }

  it('exige 8 caracteres e grava o token novo', async () => {
    (alterarSenha as jest.Mock).mockResolvedValue({ access_token: 'novo' });
    await renderizar(<TrocaSenha />);

    await preencher('curta');
    expect(screen.getByText('A senha precisa ter ao menos 8 caracteres.')).toBeTruthy();
    expect(alterarSenha).not.toHaveBeenCalled();

    await preencher('senhanova');
    expect(alterarSenha).toHaveBeenCalledWith({ senha_atual: 'antiga', nova_senha: 'senhanova' });
    expect(saveToken).toHaveBeenCalledWith('novo');
    expect(mostrarAlerta).toHaveBeenCalledWith('Sucesso', 'Senha alterada.');
  });
});
