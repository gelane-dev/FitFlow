export interface LoginRequest {
  email: string;
  senha: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
}

export interface CadastroRequest {
  email: string;
  senha: string;
  nome: string;
  telefone: string;
  data_nascimento: string;
}

export interface CadastroResponse {
  id: number;
  email: string;
  /** `false` quando falta confirmar o código enviado ao e-mail. */
  email_verificado?: boolean;
}

export interface VerificarEmailRequest {
  email: string;
  senha: string;
  codigo: string;
}

export interface VerificarEmailResponse {
  mensagem: string;
  /** `null` para contas da equipe. */
  status_cadastro: 'pendente' | 'aprovado' | 'recusado' | null;
}

export interface MensagemResponse {
  mensagem: string;
}

export interface LoginGoogleRequest {
  id_token: string;
  nome?: string;
  telefone?: string;
  data_nascimento?: string;
}

export type LoginGoogleResponse =
  | ({ status: 'ok' } & LoginResponse)
  | { status: 'cadastro_incompleto'; nome: string; email: string }
  | { status: 'cadastro_pendente' };