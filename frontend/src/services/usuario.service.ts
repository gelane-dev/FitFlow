import { api } from './api';
import { TIMEOUT_LOGIN_MS } from './auth.service';
import {
  PerfilRecepcao,
  PerfilRecepcaoAtualizar,
} from '@/types/gestao.types';
import {
  AlterarEmailRequest,
  AlterarEmailResponse,
  ConfirmarEmailRequest,
  TokenRenovadoResponse,
  AlterarSenhaRequest,
  ArquivoUpload,
  PerfilAluno,
  PerfilAlunoAtualizar,
  PerfilProfessor,
  PerfilProfessorAtualizar,
  Usuario,
} from '@/types/usuario.types';

export async function buscarUsuario(): Promise<Usuario> {
  const resposta = await api.get<Usuario>('/perfil', {
    timeout: TIMEOUT_LOGIN_MS,
  });

  return resposta.data;
}

export async function buscarPerfilAluno(): Promise<PerfilAluno> {
  const resposta = await api.get<PerfilAluno>('/perfil/aluno');

  return resposta.data;
}

export async function atualizarPerfilAluno(
  dados: PerfilAlunoAtualizar
): Promise<void> {
  await api.put('/perfil/aluno', dados);
}

export async function buscarPerfilProfessor(): Promise<PerfilProfessor> {
  const resposta = await api.get<PerfilProfessor>('/perfil/professor');

  return resposta.data;
}

export async function atualizarPerfilProfessor(
  dados: PerfilProfessorAtualizar
): Promise<void> {
  await api.put('/perfil/professor', dados);
}

export async function buscarPerfilRecepcao(): Promise<PerfilRecepcao> {
  const resposta = await api.get<PerfilRecepcao>('/perfil/recepcao');

  return resposta.data;
}

export async function atualizarPerfilRecepcao(
  dados: PerfilRecepcaoAtualizar
): Promise<PerfilRecepcao> {
  const resposta = await api.put<PerfilRecepcao>('/perfil/recepcao', dados);

  return resposta.data;
}

export async function alterarEmail(
  dados: AlterarEmailRequest
): Promise<AlterarEmailResponse> {
  const resposta = await api.put<AlterarEmailResponse>('/perfil/email', dados);

  return resposta.data;
}

export async function confirmarEmail(
  dados: ConfirmarEmailRequest
): Promise<TokenRenovadoResponse> {
  const resposta = await api.post<TokenRenovadoResponse>('/perfil/email/confirmar', dados);

  return resposta.data;
}

export async function alterarSenha(
  dados: AlterarSenhaRequest
): Promise<TokenRenovadoResponse> {
  const resposta = await api.put<TokenRenovadoResponse>('/perfil/senha', dados);

  return resposta.data;
}

export async function enviarFotoPerfil(
  foto: ArquivoUpload
): Promise<void> {
  const formulario = new FormData();

  formulario.append('arquivo', foto as unknown as Blob);

  await api.put('/perfil/foto', formulario, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
}

export async function removerFotoPerfil(): Promise<void> {
  await api.delete('/perfil/foto');
}
