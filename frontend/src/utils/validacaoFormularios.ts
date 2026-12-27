import { dataBrParaIso, dataBrValida } from '@/utils/datas';
import { lerNumero } from '@/utils/vigencia';

/** Mensagens de erro por campo (chaves ausentes = campo válido). */
export type Erros<K extends string> = Partial<Record<K, string>>;

export type CampoExercicio = 'nome' | 'descricao' | 'grupo';

export function validarExercicio(campos: {
  nome: string;
  descricao: string;
  grupo: string;
}): Erros<CampoExercicio> {
  const erros: Erros<CampoExercicio> = {};

  if (!campos.nome.trim()) {
    erros.nome = 'Informe o nome do exercício.';
  }

  if (!campos.descricao.trim()) {
    erros.descricao = 'Informe a descrição do exercício.';
  }

  if (!campos.grupo.trim()) {
    erros.grupo = 'Informe o grupo muscular.';
  }

  return erros;
}

export type CampoFicha = 'nome' | 'aluno' | 'dataInicio' | 'dataFim';

export function validarFicha(campos: {
  nome: string;
  alunoId?: number | null;
  exigirAluno?: boolean;
  /** Datas digitadas em DD/MM/AAAA (vazio = opcional). */
  dataInicio: string;
  dataFim: string;
}): Erros<CampoFicha> {
  const erros: Erros<CampoFicha> = {};

  if (!campos.nome.trim()) {
    erros.nome = 'Informe o nome da ficha.';
  }

  if (campos.exigirAluno && !campos.alunoId) {
    erros.aluno = 'Selecione o aluno.';
  }

  if (!dataBrValida(campos.dataInicio)) {
    erros.dataInicio = 'Use o formato DD/MM/AAAA.';
  }

  if (!dataBrValida(campos.dataFim)) {
    erros.dataFim = 'Use o formato DD/MM/AAAA.';
  }

  return erros;
}

export type CampoTreino = 'nome' | 'ordem';

export function validarTreino(campos: {
  nome: string;
  ordem: string;
}): Erros<CampoTreino> {
  const erros: Erros<CampoTreino> = {};

  if (!campos.nome.trim()) {
    erros.nome = 'Informe o nome do treino.';
  }

  const ordem = Number(campos.ordem);

  if (!ordem || ordem < 1) {
    erros.ordem = 'Informe uma ordem válida.';
  }

  return erros;
}

export type CampoItem =
  | 'exercicio'
  | 'series'
  | 'repeticoes'
  | 'carga'
  | 'descanso'
  | 'ordem';

/**
 * Valida séries, repetições, carga e descanso de um item de treino (e a ordem,
 * quando informada). Com `exigirExercicio`, exige também o exercício escolhido
 * (rascunho de item novo).
 */
export function validarItem(campos: {
  series: string;
  repeticoes: string;
  carga: string;
  descanso: string;
  ordem?: string;
  exercicioId?: number | null;
  exigirExercicio?: boolean;
}): Erros<CampoItem> {
  const erros: Erros<CampoItem> = {};

  if (campos.exigirExercicio && !campos.exercicioId) {
    erros.exercicio = 'Selecione um exercício.';
  }

  if (!(lerNumero(campos.series) >= 1)) {
    erros.series = 'Informe as séries.';
  }

  if (!(lerNumero(campos.repeticoes) >= 1)) {
    erros.repeticoes = 'Informe as repetições.';
  }

  // Carga é opcional: vazio vale 0 (peso do corpo). Se digitada, precisa ser um número ≥ 0.
  if (campos.carga.trim() !== '' && !(lerNumero(campos.carga) >= 0)) {
    erros.carga = 'Informe a carga.';
  }

  if (!(lerNumero(campos.descanso) >= 1)) {
    erros.descanso = 'Informe o descanso em segundos.';
  }

  if (campos.ordem !== undefined && !(lerNumero(campos.ordem) >= 1)) {
    erros.ordem = 'Informe uma ordem válida.';
  }

  return erros;
}

/** Carga digitada como número; vazio vale 0. */
export function lerCarga(texto: string): number {
  const valor = lerNumero(texto);

  return Number.isFinite(valor) ? valor : 0;
}

/** Há ao menos um erro? */
export function temErros(erros: Record<string, string | undefined>): boolean {
  return Object.values(erros).some(Boolean);
}

/** E-mail com formato plausível (algo@dominio.tld); a validação final é do servidor. */
export function emailValido(texto: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto.trim());
}

export type CampoLogin = 'email' | 'senha';

export function validarLogin(campos: { email: string; senha: string }): Erros<CampoLogin> {
  const erros: Erros<CampoLogin> = {};

  if (!campos.email.trim()) {
    erros.email = 'Informe seu e-mail.';
  } else if (!emailValido(campos.email)) {
    erros.email = 'Informe um e-mail válido (ex.: nome@email.com).';
  }

  if (!campos.senha) {
    erros.senha = 'Informe sua senha.';
  }

  return erros;
}

/** Limites de senha NOVA (os mesmos da API). O login não os aplica: senhas antigas continuam valendo. */
export const TAMANHO_MINIMO_SENHA = 8;
export const BYTES_MAXIMOS_SENHA = 72;

function bytesUtf8(texto: string): number {
  return Array.from(texto).reduce((total, caractere) => {
    const ponto = caractere.codePointAt(0) as number;

    return total + (ponto < 0x80 ? 1 : ponto < 0x800 ? 2 : ponto < 0x10000 ? 3 : 4);
  }, 0);
}

/** Mensagem de erro da senha nova, ou `undefined` quando ela serve. */
export function erroSenhaNova(senha: string): string | undefined {
  if (Array.from(senha).length < TAMANHO_MINIMO_SENHA) {
    return `A senha precisa ter ao menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
  }

  if (bytesUtf8(senha) > BYTES_MAXIMOS_SENHA) {
    return 'A senha é longa demais. Use uma mais curta.';
  }

  return undefined;
}

export type CampoTrocaSenha = 'senhaAtual' | 'novaSenha' | 'confirmacao';

export function validarTrocaSenha(campos: {
  senhaAtual: string;
  novaSenha: string;
  confirmacao: string;
}): Erros<CampoTrocaSenha> {
  const erros: Erros<CampoTrocaSenha> = {};

  if (!campos.senhaAtual) {
    erros.senhaAtual = 'Informe a senha atual.';
  }

  const erroNova = erroSenhaNova(campos.novaSenha);

  if (erroNova) {
    erros.novaSenha = erroNova;
  }

  if (campos.confirmacao !== campos.novaSenha) {
    erros.confirmacao = 'A confirmação precisa ser igual à nova senha.';
  }

  return erros;
}

export type CampoDadosPessoais = 'nome' | 'telefone' | 'dataNascimento';

/** Dados do aluno (cadastro e conclusão do cadastro pelo Google). Nascimento em DD/MM/AAAA. */
export function validarDadosPessoais(campos: {
  nome: string;
  telefone: string;
  dataNascimento: string;
}): Erros<CampoDadosPessoais> {
  const erros: Erros<CampoDadosPessoais> = {};

  if (!campos.nome.trim()) {
    erros.nome = 'Informe seu nome.';
  }

  if (!campos.telefone.trim()) {
    erros.telefone = 'Informe seu telefone.';
  }

  if (!dataBrParaIso(campos.dataNascimento)) {
    erros.dataNascimento = 'Informe a data no formato DD/MM/AAAA.';
  }

  return erros;
}

export type CampoCadastro = CampoDadosPessoais | 'email' | 'senha' | 'confirmarSenha';

export function validarCadastro(campos: {
  nome: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  senha: string;
  confirmarSenha: string;
}): Erros<CampoCadastro> {
  const erros: Erros<CampoCadastro> = {
    ...validarDadosPessoais(campos),
    ...validarLogin(campos),
  };
  const erroSenha = campos.senha ? erroSenhaNova(campos.senha) : undefined;

  if (erroSenha) {
    erros.senha = erroSenha;
  }

  if (!campos.confirmarSenha) {
    erros.confirmarSenha = 'Confirme sua senha.';
  } else if (campos.confirmarSenha !== campos.senha) {
    erros.confirmarSenha = 'As senhas não coincidem.';
  }

  return erros;
}

export const TAMANHO_CODIGO = 6;

/** Mantém só os dígitos do código, para aceitar colagem com espaços ou texto em volta. */
export function limparCodigo(texto: string): string {
  return texto.replace(/\D/g, '').slice(0, TAMANHO_CODIGO);
}
