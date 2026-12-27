export type TipoUsuario = 'aluno' | 'professor' | 'admin' | 'recepcao';

export interface Usuario {
  id: number;
  email: string;
  tipo: TipoUsuario;
  foto: string | null;
  /** Conta ligada ao Google: o e-mail não pode ser trocado no app. */
  google_vinculado?: boolean;
}

export interface PerfilAluno {
  id: number;
  nome: string;
  telefone: string;
  data_nascimento: string;
}

export interface PerfilAlunoAtualizar {
  nome: string;
  telefone: string;
  data_nascimento: string;
}

export interface PerfilProfessor {
  id: number;
  nome: string;
  telefone: string;
}

export interface PerfilProfessorAtualizar {
  nome: string;
  telefone: string;
}

export interface AlterarEmailRequest {
  email: string;
  senha_atual: string;
}

export interface AlterarEmailResponse {
  mensagem?: string;
  /** `true`: o e-mail só muda depois de confirmar o código enviado ao novo endereço. */
  verificacao_pendente: boolean;
}

/** Trocar senha ou e-mail invalida o token anterior; a resposta traz o novo. */
export interface TokenRenovadoResponse {
  access_token: string;
  token_type: string;
}

export interface ConfirmarEmailRequest {
  codigo: string;
}

export interface AlterarSenhaRequest {
  senha_atual: string;
  nova_senha: string;
}

export interface ArquivoUpload {
  uri: string;
  name: string;
  type: string;
}
