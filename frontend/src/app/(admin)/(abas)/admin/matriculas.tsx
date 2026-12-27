import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CabecalhoSecao } from '@/components/admin/CabecalhoSecao';
import { LinkAluno } from '@/components/admin/LinkAluno';
import { DialogoMatricula, ModoDialogoMatricula } from '@/components/gestao/DialogoMatricula';
import { SeloSituacao } from '@/components/ui/SeloSituacao';
import { Botao } from '@/components/ui/Botao';
import { CampoSelecao } from '@/components/ui/CampoSelecao';
import { Chip } from '@/components/ui/Chip';
import { ConteudoLargo } from '@/components/ui/ConteudoLargo';
import { Paginacao } from '@/components/ui/Paginacao';
import { Pressionavel } from '@/components/ui/Pressionavel';
import { ColunaTabela, TabelaDados } from '@/components/ui/TabelaDados';
import { Tela } from '@/components/ui/Tela';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { POR_PAGINA_MATRICULAS, useAdminMatriculas } from '@/hooks/useAdminMatriculas';
import { useGestaoAcoesFinanceiras } from '@/hooks/useGestaoAcoesFinanceiras';
import { usePuxarParaAtualizar } from '@/hooks/usePuxarParaAtualizar';
import { useRecarregarNoFoco } from '@/hooks/useRecarregarNoFoco';
import { cores, espacamento, raios, tipografia } from '@/theme';
import { MatriculaResposta, SituacaoMatricula, StatusMatricula } from '@/types/gestao.types';
import { formatarData } from '@/utils/datas';
import { formatarMoeda } from '@/utils/moeda';
import { situacaoMatricula, statusMatricula } from '@/utils/situacao';

const STATUS: { valor: StatusMatricula; rotulo: string }[] = [
  { valor: 'ativa', rotulo: 'Ativas' },
  { valor: 'cancelada', rotulo: 'Canceladas' },
  { valor: 'encerrada', rotulo: 'Encerradas' },
];

const SITUACOES: { valor: SituacaoMatricula; rotulo: string }[] = [
  { valor: 'vigente', rotulo: 'Vigentes' },
  { valor: 'vencendo', rotulo: 'Vencendo' },
  { valor: 'vencida', rotulo: 'Vencidas' },
];

/** Ação só com ícone, para a tabela apertada; o nome da ação vai no rótulo acessível. */
function BotaoIcone({ icone, rotulo, onPress, discreto, testID }: {
  icone: ComponentProps<typeof Ionicons>['name'];
  rotulo: string;
  onPress: () => void;
  discreto?: boolean;
  testID: string;
}) {
  return (
    <Pressionavel
      onPress={onPress}
      haptico="leve"
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      hitSlop={4}
      testID={testID}
      style={[estilos.icone, !discreto && estilos.iconeContorno]}
    >
      <Ionicons name={icone} size={18} color={discreto ? cores.textoSecundario : cores.texto} />
    </Pressionavel>
  );
}

/** Matrículas: lista com filtros e as ações renovar, alterar plano e cancelar. */
export default function MatriculasAdmin() {
  const lista = useAdminMatriculas();
  const { largura, ehMedio, ehLargo } = useLarguraTela();
  // Tabela apertada (abaixo de 1360): plano sob o nome e ações numa linha só.
  const compacta = ehMedio && largura < 1360;
  const [acao, setAcao] = useState<{ modo: ModoDialogoMatricula; matricula: MatriculaResposta } | null>(null);
  const acoes = useGestaoAcoesFinanceiras(lista.recarregarLista);

  useRecarregarNoFoco(lista.recarregar);
  const { atualizando, aoAtualizar } = usePuxarParaAtualizar(lista.recarregar);

  const planosAtivos = lista.planos.filter((p) => p.ativo);

  const renovar = (m: MatriculaResposta) => setAcao({ modo: 'renovar', matricula: m });
  const alterar = (m: MatriculaResposta) => setAcao({ modo: 'alterar', matricula: m });
  const cancelar = (m: MatriculaResposta) => setAcao({ modo: 'cancelar', matricula: m });

  const colunas: ColunaTabela<MatriculaResposta>[] = [
    {
      chave: 'aluno',
      titulo: 'Aluno',
      peso: 2,
      principal: true,
      ordenavel: true,
      valorOrdenacao: (m) => m.aluno.nome,
      render: (m) =>
        compacta ? (
          <View>
            <LinkAluno id={m.aluno.id} nome={m.aluno.nome} compacto />
            <Text style={estilos.desde}>{m.plano.nome}</Text>
          </View>
        ) : (
          <LinkAluno id={m.aluno.id} nome={m.aluno.nome} />
        ),
    },
    ...(compacta ? [] : [{ chave: 'plano', titulo: 'Plano', render: (m: MatriculaResposta) => m.plano.nome }]),
    {
      chave: 'vencimento',
      titulo: compacta ? 'Vence' : 'Vencimento',
      peso: 1.2,
      larguraMinima: compacta ? 106 : undefined,
      ordenavel: true,
      valorOrdenacao: (m) => m.data_vencimento,
      render: (m) => (
        <View style={estilos.vencimento}>
          <Text style={estilos.data}>{formatarData(m.data_vencimento)}</Text>
          <Text style={estilos.desde}>desde {formatarData(m.data_inicio)}</Text>
        </View>
      ),
    },
    {
      chave: 'valor',
      titulo: 'Valor',
      alinhamento: 'direita',
      larguraMinima: compacta ? 84 : undefined,
      render: (m) => (
        <Text style={estilos.data} numberOfLines={1}>
          {formatarMoeda(m.valor)}
        </Text>
      ),
    },
    {
      chave: 'situacao',
      titulo: 'Situação',
      larguraMinima: compacta ? 116 : undefined,
      render: (m) => <SeloSituacao info={m.status === 'ativa' ? situacaoMatricula(m.situacao) : statusMatricula(m.status)} />,
    },
    {
      chave: 'acoes',
      titulo: 'Ações',
      peso: compacta ? 1 : 3.6,
      larguraMinima: compacta ? 188 : undefined,
      acoes: true,
      render: (m) => {
        if (m.status !== 'ativa') return null;

        const variante = m.situacao === 'vigente' ? 'secundario' : 'primario';

        return (
          <View style={[estilos.acoes, compacta && estilos.acoesCompactas]}>
            <Botao tamanho={compacta ? 'pequeno' : 'medio'} variante={variante} icone={compacta ? undefined : 'refresh'} larguraTotal={false} onPress={() => renovar(m)} accessibilityLabel={`Renovar matrícula de ${m.aluno.nome}`} testID={`renovar-${m.id}`}>
              Renovar
            </Botao>
            {compacta ? (
              <>
                <BotaoIcone icone="swap-horizontal" rotulo={`Alterar plano de ${m.aluno.nome}`} onPress={() => alterar(m)} testID={`alterar-${m.id}`} />
                <BotaoIcone icone="close-circle-outline" discreto rotulo={`Cancelar matrícula de ${m.aluno.nome}`} onPress={() => cancelar(m)} testID={`cancelar-${m.id}`} />
              </>
            ) : (
              <>
                <Botao tamanho="medio" variante="secundario" larguraTotal={false} onPress={() => alterar(m)} accessibilityLabel={`Alterar plano de ${m.aluno.nome}`} testID={`alterar-${m.id}`}>
                  Alterar
                </Botao>
                <Botao tamanho="medio" variante="discreto" larguraTotal={false} onPress={() => cancelar(m)} accessibilityLabel={`Cancelar matrícula de ${m.aluno.nome}`} testID={`cancelar-${m.id}`}>
                  Cancelar
                </Botao>
              </>
            )}
          </View>
        );
      },
    },
  ];

  return (
    <Tela abas={ehLargo} aoAtualizar={aoAtualizar} atualizando={atualizando} testID="matriculas-admin">
      <ConteudoLargo>
        <CabecalhoSecao titulo="Matrículas" />

        <View style={estilos.filtros}>
          <View style={estilos.grupo}>
            <Text style={estilos.rotuloGrupo}>Registro</Text>
            <View style={estilos.chips}>
              {STATUS.map((s) => (
                <Chip
                  key={s.valor}
                  rotulo={s.rotulo}
                  selecionado={lista.filtros.status === s.valor}
                  onPress={() => lista.definirFiltros({ status: lista.filtros.status === s.valor ? null : s.valor })}
                />
              ))}
            </View>
          </View>
          <View style={estilos.grupo}>
            <Text style={estilos.rotuloGrupo}>Prazo</Text>
            <View style={estilos.chips}>
              {SITUACOES.map((s) => (
                <Chip
                  key={s.valor}
                  rotulo={s.rotulo}
                  selecionado={lista.filtros.situacao === s.valor}
                  onPress={() => lista.definirFiltros({ situacao: lista.filtros.situacao === s.valor ? null : s.valor })}
                />
              ))}
            </View>
          </View>
          <View style={[estilos.plano, !ehMedio && estilos.planoEstreito]}>
            <CampoSelecao
              rotulo="Plano"
              opcoes={lista.planos.map((p) => ({ valor: p.id, rotulo: p.nome, descricao: p.ativo ? undefined : 'Inativo' }))}
              valor={lista.filtros.planoId}
              aoMudar={(planoId) => lista.definirFiltros({ planoId })}
              placeholder="Todos"
              limpavel
              testID="filtro-plano"
            />
          </View>
        </View>

        <TabelaDados
          rotulo="Lista de matrículas"
          colunas={colunas}
          dados={lista.matriculas}
          chaveItem={(m) => m.id}
          carregando={lista.carregando && lista.matriculas.length === 0}
          erro={lista.erro}
          aoTentarNovamente={lista.recarregar}
          vazio={{ titulo: 'Nenhuma matrícula encontrada', descricao: 'Ajuste os filtros ou matricule um aluno pela página dele.', icone: 'document-text-outline' }}
          testID="tabela-matriculas"
        />
        <Paginacao total={lista.total} tamanhoPagina={POR_PAGINA_MATRICULAS} pagina={lista.filtros.pagina} aoMudarPagina={lista.mudarPagina} carregando={lista.carregando} />
      </ConteudoLargo>

      <DialogoMatricula
        visivel={acao !== null}
        modo={acao?.modo ?? 'renovar'}
        aluno={acao?.matricula.aluno ?? { id: 0, nome: '' }}
        matricula={acao?.matricula}
        planos={planosAtivos}
        carregandoPlanos={false}
        aoFechar={() => setAcao(null)}
        aoConfirmar={async (resultado) => {
          const erro = await acoes.executarMatricula(resultado, acao?.matricula.id);

          if (!erro) setAcao(null);

          return erro;
        }}
      />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  filtros: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: espacamento.xxl, rowGap: espacamento.md, marginBottom: espacamento.md },
  grupo: { gap: espacamento.sm },
  rotuloGrupo: { ...tipografia.legenda, color: cores.textoSecundario },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacamento.sm },
  plano: { width: 260 },
  planoEstreito: { width: '100%' },
  vencimento: { gap: 2 },
  data: { ...tipografia.corpo, color: cores.texto },
  desde: { ...tipografia.legenda, color: cores.textoSecundario },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espacamento.sm },
  acoesCompactas: { flexWrap: 'nowrap', gap: 6, alignItems: 'center' },
  icone: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: raios.botao, borderWidth: 1, borderColor: 'transparent' },
  iconeContorno: { backgroundColor: cores.superficieElevada, borderColor: cores.bordaForte },
});
