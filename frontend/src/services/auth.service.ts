import { api } from './api';
import {
  CadastroRequest,
  CadastroResponse,
  LoginGoogleRequest,
  LoginGoogleResponse,
  LoginRequest,
  LoginResponse,
  MensagemResponse,
  VerificarEmailRequest,
  VerificarEmailResponse,
} from '@/types/auth.types';

/** Sem resposta em 15 s o login falha com mensagem, em vez de ficar "ocupado" para sempre (P-02). */
export const TIMEOUT_LOGIN_MS = 15000;

export async function login(
  dados: LoginRequest): Promise<LoginResponse> {
  const resposta = await api.post<LoginResponse>('/login', dados, {
    timeout: TIMEOUT_LOGIN_MS,
  });

  return resposta.data;
}

export async function cadastro(dados: CadastroRequest): Promise<CadastroResponse> {
  const resposta = await api.post<CadastroResponse>('/cadastro', dados);

  return resposta.data;
}

export async function verificarEmail(
  dados: VerificarEmailRequest
): Promise<VerificarEmailResponse> {
  const resposta = await api.post<VerificarEmailResponse>('/cadastro/verificar', dados, {
    timeout: TIMEOUT_LOGIN_MS,
  });

  return resposta.data;
}

export async function reenviarCodigo(dados: LoginRequest): Promise<MensagemResponse> {
  const resposta = await api.post<MensagemResponse>('/cadastro/reenviar-codigo', dados, {
    timeout: TIMEOUT_LOGIN_MS,
  });

  return resposta.data;
}

export async function loginGoogle(dados: LoginGoogleRequest): Promise<LoginGoogleResponse> {
  const resposta = await api.post<LoginGoogleResponse>('/login/google', dados, {
    timeout: TIMEOUT_LOGIN_MS,
  });

  return resposta.data;
}

/** Encerra a sessão no servidor (apaga o cookie da web, ADR-034). */
export async function logout(): Promise<void> {
  await api.post('/logout');
}
