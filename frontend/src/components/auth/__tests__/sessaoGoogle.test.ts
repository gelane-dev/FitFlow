import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { obterIdTokenGoogle, sairDoGoogle } from '../sessaoGoogle';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(() => Promise.resolve(true)),
    signIn: jest.fn(),
    signOut: jest.fn(() => Promise.resolve(null)),
  },
  isErrorWithCode: (erro: unknown) => typeof erro === 'object' && erro !== null && 'code' in erro,
  statusCodes: {
    SIGN_IN_CANCELLED: 'cancelado',
    IN_PROGRESS: 'andamento',
    PLAY_SERVICES_NOT_AVAILABLE: 'sem-play',
  },
}));

const signIn = GoogleSignin.signIn as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web.apps.googleusercontent.com';
});

afterAll(() => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
});

it('configura com o client ID web e devolve o id_token', async () => {
  signIn.mockResolvedValue({ type: 'success', data: { idToken: 'tok' } });

  await expect(obterIdTokenGoogle()).resolves.toBe('tok');
  expect(GoogleSignin.configure).toHaveBeenCalledWith({
    webClientId: 'web.apps.googleusercontent.com',
  });
});

it('cancelar devolve null', async () => {
  signIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
  await expect(obterIdTokenGoogle()).resolves.toBeNull();

  signIn.mockRejectedValueOnce({ code: 'cancelado' });
  await expect(obterIdTokenGoogle()).resolves.toBeNull();
});

it('outras falhas viram mensagem em português', async () => {
  signIn.mockRejectedValue({ code: '10' });

  await expect(obterIdTokenGoogle()).rejects.toThrow('Não foi possível entrar com o Google.');
});

it('sairDoGoogle não toca no módulo sem client ID e não falha se o Google falhar', async () => {
  delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  await sairDoGoogle();
  expect(GoogleSignin.signOut).not.toHaveBeenCalled();

  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web';
  (GoogleSignin.signOut as jest.Mock).mockRejectedValueOnce(new Error('x'));
  await expect(sairDoGoogle()).resolves.toBeUndefined();
});
