import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BarraFiltros, FiltroChip } from '@/components/ui/BarraFiltros';
import { Paginacao } from '@/components/ui/Paginacao';
import { SeloSituacao } from '@/components/ui/SeloSituacao';
import { ColunaTabela, TabelaDados } from '@/components/ui/TabelaDados';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { cores, tipografia } from '@/theme';
import type { GestaoAlunoItem } from '@/types/gestao.types';
import { formatarData } from '@/utils/datas';
import { situacaoPrincipalAluno } from '@/utils/gestaoRecepcao';
import { situacaoAluno, statusCadastro } from '@/utils/situacao';

import { EMAIL_NAO_CONFIRMADO, emailPendente } from './emailNaoConfirmado';

export interface ListaAlunosGestaoProps {
  alunos: GestaoAlunoItem[];
  carregando?: boolean;
  erro?: string | null;
  aoTentarNovamente?: () => void;
  aoAbrir: (aluno: GestaoAlunoItem) => void;
  /** Coluna após o nome: professor (admin) ou telefone (recepção). */
  colunaContato: 'professor' | 'telefone';
  /** Botões da última coluna ("Ações"); sem esta prop a coluna não existe. */
  renderAcoes?: (aluno: GestaoAlunoItem) => ReactNode;
  chips: FiltroChip[];
  chipAtivo: string | null;
  aoMudarChip: (valor: string | null) => void;
  aoBuscar: (busca: string) => void;
  /** Busca aplicada, para o campo esvaziar quando os filtros forem limpos. */
  busca?: string;
  /** Conteúdo entre a barra de filtros e a tabela (ex.: seletores de professor e plano). */
  filtrosExtras?: ReactNode;
  vazio: { titulo: string; descricao: string };
  /** Cartão enxuto no celular. */
  cartaoCompacto?: boolean;
  total: number;
  tamanhoPagina: number;
  pagina: number;
  aoMudarPagina: (pagina: number) => void;
}

/** Lista paginada de alunos da gestão (busca, chips de situação, tabela e paginação); as ações variam por papel. */
export function ListaAlunosGestao({
  alunos,
  carregando,
  erro,
  aoTentarNovamente,
  aoAbrir,
  colunaContato,
  renderAcoes,
  chips,
  chipAtivo,
  aoMudarChip,
  aoBuscar,
  busca,
  filtrosExtras,
  vazio,
  cartaoCompacto = false,
  total,
  tamanhoPagina,
  pagina,
  aoMudarPagina,
}: ListaAlunosGestaoProps) {
  const { largura, ehMedio } = useLarguraTela();
  // Tabela apertada com botões (até 1200): o plano vai para baixo do vencimento.
  const juntarPlano = !!renderAcoes && ehMedio && largura < 1200;

  const selos = (a: GestaoAlunoItem) => {
    const codigo = situacaoPrincipalAluno(a);

    return (
      <View style={estilos.selos}>
        <SeloSituacao info={codigo === 'recusado' ? statusCadastro('recusado') : situacaoAluno(codigo)} />
        {a.inadimplente ? <SeloSituacao info={situacaoAluno('inadimplente')} /> : null}
        {emailPendente(a) ? <SeloSituacao info={EMAIL_NAO_CONFIRMADO} /> : null}
      </View>
    );
  };

  const renderCartao = (a: GestaoAlunoItem) => (
    <View style={estilos.cartao}>
      <Text style={estilos.nome}>{a.nome}</Text>
      {selos(a)}
      <View style={estilos.cartaoDados}>
        <Text style={estilos.sub}>{a.telefone}</Text>
        {a.plano_atual ? <Text style={estilos.sub}>{a.plano_atual.nome}</Text> : null}
        {a.data_vencimento ? <Text style={estilos.sub}>Vence {formatarData(a.data_vencimento)}</Text> : null}
      </View>
      {renderAcoes?.(a)}
    </View>
  );

  const colunas: ColunaTabela<GestaoAlunoItem>[] = [
    {
      chave: 'nome',
      titulo: 'Aluno',
      principal: true,
      peso: renderAcoes ? 2 : 2.5,
      ordenavel: true,
      valorOrdenacao: (a) => a.nome,
      render: (a) => (
        <View>
          <Text style={estilos.nome}>{a.nome}</Text>
          <Text style={estilos.sub}>{a.email}</Text>
        </View>
      ),
    },
    colunaContato === 'professor'
      ? { chave: 'professor', titulo: 'Professor', peso: 1.5, render: (a) => a.professor?.nome ?? 'Sem professor' }
      : { chave: 'telefone', titulo: 'Telefone', render: (a) => a.telefone },
    ...(juntarPlano ? [] : [{ chave: 'plano', titulo: 'Plano', render: (a: GestaoAlunoItem) => a.plano_atual?.nome ?? '—' }]),
    {
      chave: 'vencimento',
      titulo: 'Vencimento',
      ordenavel: true,
      valorOrdenacao: (a) => a.data_vencimento ?? '',
      render: (a) => {
        const data = a.data_vencimento ? formatarData(a.data_vencimento) : '—';

        return juntarPlano && a.plano_atual ? (
          <View>
            <Text style={estilos.celula}>{data}</Text>
            <Text style={estilos.sub}>{a.plano_atual.nome}</Text>
          </View>
        ) : (
          data
        );
      },
    },
    {
      chave: 'situacao',
      titulo: 'Situação',
      larguraMinima: 140,
      peso: colunaContato === 'telefone' ? 1.7 : 1,
      render: selos,
    },
  ];

  if (renderAcoes) {
    colunas.push({ chave: 'acoes', titulo: 'Ações', larguraMinima: 150, acoes: true, peso: colunaContato === 'telefone' ? 2.4 : 1, render: (a) => renderAcoes(a) });
  }

  return (
    <>
      <BarraFiltros
        aoBuscar={aoBuscar}
        busca={busca}
        placeholder="Buscar por nome, e-mail, telefone ou CPF"
        chips={chips}
        chipAtivo={chipAtivo}
        aoMudarChip={aoMudarChip}
      />

      {filtrosExtras}

      <TabelaDados
        rotulo="Lista de alunos"
        colunas={colunas}
        dados={alunos}
        chaveItem={(a) => a.id}
        aoPressionar={aoAbrir}
        renderCartao={cartaoCompacto ? renderCartao : undefined}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={aoTentarNovamente}
        vazio={{ ...vazio, icone: 'people-outline' }}
        testID="tabela-alunos"
      />

      <Paginacao total={total} tamanhoPagina={tamanhoPagina} pagina={pagina} aoMudarPagina={aoMudarPagina} carregando={carregando} />
    </>
  );
}

const estilos = StyleSheet.create({
  nome: { ...tipografia.corpoForte, color: cores.texto },
  sub: { ...tipografia.legenda, color: cores.textoSecundario },
  celula: { color: cores.texto, fontSize: 14 },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  cartao: { gap: 8 },
  cartaoDados: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2 },
});
