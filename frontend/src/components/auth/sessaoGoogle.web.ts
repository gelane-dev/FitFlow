import { identidadeCarregada } from './identidadeGoogle.web';

/** Na web o token chega pelo botão oficial (BotaoGoogle.web.tsx), não por chamada. */
export async function obterIdTokenGoogle(): Promise<string | null> {
  return null;
}

export async function sairDoGoogle(): Promise<void> {
  identidadeCarregada()?.disableAutoSelect();
}
