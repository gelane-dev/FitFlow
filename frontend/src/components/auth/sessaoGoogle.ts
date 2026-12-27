import { googleClientId, googleHabilitado } from '@/utils/google';

type ModuloGoogle = typeof import('@react-native-google-signin/google-signin');

// Carregado só quando usado: sem o client ID o módulo nativo nunca é tocado.
function carregarModulo(): ModuloGoogle {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const modulo: ModuloGoogle = require('@react-native-google-signin/google-signin');

  modulo.GoogleSignin.configure({ webClientId: googleClientId() });

  return modulo;
}

/** Abre o seletor de contas do Android/iOS. `null` quando a pessoa cancela. */
export async function obterIdTokenGoogle(): Promise<string | null> {
  const { GoogleSignin, isErrorWithCode, statusCodes } = carregarModulo();

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Sem isto o aparelho reaproveita a última conta e não deixa escolher outra.
    await GoogleSignin.signOut();

    const resposta = await GoogleSignin.signIn();

    if (resposta.type !== 'success') {
      return null;
    }

    if (!resposta.data.idToken) {
      throw new Error('Login do Google sem id_token');
    }

    return resposta.data.idToken;
  } catch (erro) {
    if (isErrorWithCode(erro)) {
      if (erro.code === statusCodes.SIGN_IN_CANCELLED || erro.code === statusCodes.IN_PROGRESS) {
        return null;
      }

      if (erro.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Atualize o Google Play Services para entrar com o Google.');
      }
    }

    throw new Error('Não foi possível entrar com o Google.');
  }
}

/** Encerra a sessão Google no aparelho. Nunca impede a saída do app. */
export async function sairDoGoogle(): Promise<void> {
  if (!googleHabilitado()) {
    return;
  }

  try {
    await carregarModulo().GoogleSignin.signOut();
  } catch {
    // Sem sessão Google (entrou com senha) ou módulo indisponível.
  }
}
