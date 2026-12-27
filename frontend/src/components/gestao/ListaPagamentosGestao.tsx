import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Paginacao } from '@/components/ui/Paginacao';
import { SeloSituacao } from '@/components/ui/SeloSituacao';
import { ColunaTabela, TabelaDados } from '@/components/ui/TabelaDados';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { cores, tipografia } from '@/theme';
import type { PagamentoResposta } from '@/types/gestao.types';
import { formatarData } from '@/utils/datas';
import { hojeIso } from '@/utils/gestaoRecepcao';
import { formatarMoeda } from '@/utils/moeda';
import { dinheiroParaNumero } from '@/utils/painelAdmin';
import { formaPagamento, statusPagamento } from '@/utils/situacao';

export interface ListaPagamentosGestaoProps {
  pagamentos: PagamentoResposta[];
  carregando?: boolean;
  erro?: string | null;
  aoTentarNovamente?: () => void;
  /** Conteúdo da coluna "Aluno" (nome, link para o aluno...). */
  renderAluno: (pagamento: PagamentoResposta) => ReactNode;
  /** Mostra a descrição em coluna própria (admin); sem isso o chamador a coloca em `renderAluno`. */
  colunaDescricao?: boolean;
  /** Título da coluna de situação ("Situação" no admin, "Status" na recepção). */
  tituloStatus?: string;
  /** Mostra "Motivo: ..." sob o selo de pagamentos estornados. */
  mostrarMotivoEstorno?: boolean;
  /** Botões da coluna "Ações" (por pagamento); `null` deixa a célula vazia. */
  renderAcoes: (pagamento: PagamentoResposta) => ReactNode;
  alinhamentoAcoes?: 'esquerda' | 'direita';
  vazio: { titulo: string; descricao: string };
  /** Cartão enxuto no celular (valor e vencimento em destaque). */
  cartaoCompacto?: boolean;
  total: number;
  tamanhoPagina: number;
  pagina: number;
  aoMudarPagina: (pagina: number) => void;
}

function atrasado(p: PagamentoResposta): boolean {
  return p.status === 'pendente' && p.vencimento < hojeIso();
}

/** Tabela paginada de pagamentos da gestão; as ações por linha variam por papel (receber, comprovante, estornar). */
export function ListaPagamentosGestao({
  pagamentos,
  carregando,
  erro,
  aoTentarNovamente,
  renderAluno,
  colunaDescricao = false,
  tituloStatus = 'Status',
  mostrarMotivoEstorno = false,
  renderAcoes,
  alinhamentoAcoes,
  vazio,
  cartaoCompacto = false,
  total,
  tamanhoPagina,
  pagina,
  aoMudarPagina,
}: ListaPagamentosGestaoProps) {
  const { largura, ehMedio } = useLarguraTela();
  // Tabela apertada (até 1200): a descrição vai para baixo do nome, para os botões caberem.
  const juntarDescricao = colunaDescricao && ehMedio && largura < 1200;

  const colunas: ColunaTabela<PagamentoResposta>[] = [
    {
      chave: 'aluno',
      titulo: 'Aluno',
      principal: true,
      peso: 2,
      larguraMinima: 110,
      ordenavel: true,
      valorOrdenacao: (p) => p.aluno.nome,
      render: juntarDescricao
        ? (p) => (
            <View style={estilos.status}>
              {renderAluno(p)}
              <Text style={estilos.motivo}>{p.descricao}</Text>
            </View>
          )
        : renderAluno,
    },
    ...(colunaDescricao && !juntarDescricao ? [{ chave: 'descricao', titulo: 'Descrição', peso: 2, render: (p: PagamentoResposta) => p.descricao }] : []),
    {
      chave: 'valor',
      titulo: 'Valor',
      alinhamento: 'direita',
      larguraMinima: 92,
      ordenavel: true,
      valorOrdenacao: (p) => dinheiroParaNumero(p.valor),
      render: (p) => <Text style={estilos.valor}>{formatarMoeda(p.valor)}</Text>,
    },
    {
      chave: 'vencimento',
      titulo: 'Vencimento',
      ordenavel: true,
      valorOrdenacao: (p) => p.vencimento,
      render: (p) =>
        atrasado(p) ? (
          <View>
            <Text style={estilos.data}>{formatarData(p.vencimento)}</Text>
            <Text style={estilos.atrasado}>Atrasado</Text>
          </View>
        ) : (
          formatarData(p.vencimento)
        ),
    },
    { chave: 'forma', titulo: 'Forma', larguraMinima: 68, render: (p) => (p.forma ? formaPagamento(p.forma).rotulo : '—') },
    {
      chave: 'status',
      titulo: tituloStatus,
      larguraMinima: 106,
      render: (p) => (
        <View style={estilos.status}>
          <SeloSituacao info={statusPagamento(p.status)} />
          {mostrarMotivoEstorno && p.motivo_estorno ? <Text style={estilos.motivo}>Motivo: {p.motivo_estorno}</Text> : null}
        </View>
      ),
    },
    { chave: 'acoes', titulo: 'Ações', larguraMinima: 134, acoes: true, alinhamento: alinhamentoAcoes, render: renderAcoes },
  ];

  const renderCartao = (p: PagamentoResposta) => (
    <View style={estilos.cartao}>
      <View style={estilos.cartaoTopo}>
        <View style={estilos.cartaoAluno}>{renderAluno(p)}</View>
        <Text style={estilos.cartaoValor}>{formatarMoeda(p.valor)}</Text>
      </View>
      <View style={estilos.cartaoMeio}>
        <SeloSituacao info={statusPagamento(p.status)} />
        <Text style={atrasado(p) ? estilos.atrasado : estilos.motivo}>
          {atrasado(p) ? 'Atrasado: venceu em' : 'Vence'} {formatarData(p.vencimento)}
          {p.forma ? ` · ${formaPagamento(p.forma).rotulo}` : ''}
        </Text>
      </View>
      {renderAcoes(p)}
    </View>
  );

  return (
    <>
      <TabelaDados
        renderCartao={cartaoCompacto ? renderCartao : undefined}
        rotulo="Lista de pagamentos"
        colunas={colunas}
        dados={pagamentos}
        chaveItem={(p) => p.id}
        carregando={carregando}
        erro={erro}
        aoTentarNovamente={aoTentarNovamente}
        vazio={{ ...vazio, icone: 'card-outline' }}
        testID="tabela-pagamentos"
      />

      <Paginacao total={total} tamanhoPagina={tamanhoPagina} pagina={pagina} aoMudarPagina={aoMudarPagina} carregando={carregando} />
    </>
  );
}

const estilos = StyleSheet.create({
  status: { gap: 4 },
  valor: { color: cores.texto, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  data: { color: cores.texto, fontSize: 14 },
  atrasado: { ...tipografia.legenda, color: cores.perigo, fontWeight: '700' },
  cartao: { gap: 10 },
  cartaoTopo: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  cartaoAluno: { flex: 1 },
  cartaoValor: { color: cores.texto, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  cartaoMeio: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  motivo: { ...tipografia.legenda, color: cores.textoSecundario },
});
