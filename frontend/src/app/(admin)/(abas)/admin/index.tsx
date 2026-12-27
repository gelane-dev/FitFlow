import { Href, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AtencaoHoje, ItemAtencao } from '@/components/admin/AtencaoHoje';
import { NumeroResumo, ResumoNumeros } from '@/components/admin/ResumoNumeros';
import { SecaoAdmin } from '@/components/admin/SecaoAdmin';
import { recortarInicioVazio } from '@/components/admin/series';
import { Botao } from '@/components/ui/Botao';
import { CabecalhoGrande } from '@/components/ui/CabecalhoGrande';
import { ConteudoLargo, Grade } from '@/components/ui/ConteudoLargo';
import { EstadoErro } from '@/components/ui/EstadoErro';
import { GraficoBarras } from '@/components/ui/GraficoBarras';
import { GraficoLinha } from '@/components/ui/GraficoLinha';
import { LinhaLista } from '@/components/ui/LinhaLista';
import { Tela } from '@/components/ui/Tela';
import { TituloSecao } from '@/components/ui/TituloSecao';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { useAdminPainel } from '@/hooks/useAdminPainel';
import { usePuxarParaAtualizar } from '@/hooks/usePuxarParaAtualizar';
import { useRecarregarNoFoco } from '@/hooks/useRecarregarNoFoco';
import { rotuloMesDaData } from '@/utils/painelAdmin';
import { cores, espacamento, tipografia } from '@/theme';
import { formatarData } from '@/utils/datas';
import { formatarNumeroBr } from '@/utils/numeros';
import { pluralizar } from '@/utils/pluralizacao';
import { rotuloData } from '@/utils/saudacao';
import { SituacaoAluno } from '@/types/gestao.types';

/** Em tela estreita, rótulos "nov/26" se sobrepõem: fica só o mês ("nov"). */
const mesCurto = (dados: { rotulo: string; valor: number }[], estreito: boolean) =>
  estreito ? dados.map((d) => ({ ...d, rotulo: d.rotulo.slice(0, 3) })) : dados;

const abrirAluno = (id: number) => router.push(`/admin/alunos/${id}` as Href);

const abrirAlunos = (situacao?: SituacaoAluno) =>
  router.navigate((situacao ? `/admin/alunos?situacao=${situacao}` : '/admin/alunos') as Href);

/** Painel do admin: primeiro o que pede ação hoje, depois os números e os gráficos do `/admin/dashboard`. */
export default function PainelAdmin() {
  const { painel, graficos, carregando, erro, recarregar } = useAdminPainel();
  const { ehMedio, ehLargo } = useLarguraTela();
  const { atualizando, aoAtualizar } = usePuxarParaAtualizar(recarregar);

  useRecarregarNoFoco(recarregar);

  const semDados = !painel && carregando;
  const colunasGraficos = ehMedio ? 2 : 1;
  const totais = painel?.totais;
  const formatar = (n: number | undefined) => (n === undefined ? '—' : formatarNumeroBr(n, 0));

  if (erro && !painel) {
    return (
      <Tela abas aoAtualizar={aoAtualizar} atualizando={atualizando}>
        <CabecalhoGrande rotulo="Administração" titulo="Painel" />
        <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />
      </Tela>
    );
  }

  const atencao: ItemAtencao[] = [
    { chave: 'pendentes', rotulo: 'Cadastros pendentes', acao: 'Aprovar ou recusar', total: totais?.pendentes, icone: 'hourglass-outline', tom: 'destaque', onPress: () => abrirAlunos('pendente') },
    { chave: 'inadimplentes', rotulo: 'Inadimplentes', acao: 'Cobrar pagamento', total: totais?.inadimplentes, icone: 'alert-circle-outline', tom: 'perigo', onPress: () => abrirAlunos('inadimplente') },
    { chave: 'vencidos', rotulo: 'Matrículas vencidas', acao: 'Renovar', total: totais?.vencidos, icone: 'close-circle-outline', tom: 'perigo', onPress: () => abrirAlunos('vencida') },
    { chave: 'vencendo', rotulo: 'Vencendo em breve', acao: 'Avisar o aluno', total: totais?.vencendo, icone: 'time-outline', tom: 'destaque', onPress: () => abrirAlunos('vencendo') },
  ];

  const academia: NumeroResumo[] = [
    { testID: 'kpi-alunos', rotulo: 'Alunos', valor: formatar(totais?.alunos), onPress: () => abrirAlunos() },
    { testID: 'kpi-ativos', rotulo: 'Ativos', valor: formatar(totais?.ativos) },
    { testID: 'kpi-inativos', rotulo: 'Inativos', valor: formatar(totais?.inativos) },
    { testID: 'kpi-professores', rotulo: 'Professores', valor: formatar(totais?.professores), onPress: () => router.navigate('/admin/professores?aba=professores' as Href) },
    { testID: 'kpi-recepcionistas', rotulo: 'Recepção', valor: formatar(totais?.recepcionistas), onPress: () => router.navigate('/admin/professores?aba=recepcao' as Href) },
  ];

  const doMes: NumeroResumo[] = [
    { testID: 'matriculas-novas', rotulo: 'Novas', valor: formatar(painel?.matriculas.novas_mes) },
    { testID: 'matriculas-renovacoes', rotulo: 'Renovações', valor: formatar(painel?.matriculas.renovacoes_mes) },
    { testID: 'matriculas-cancelamentos', rotulo: 'Cancelamentos', valor: formatar(painel?.matriculas.cancelamentos_mes) },
  ];

  const cadastros = recortarInicioVazio(graficos?.cadastros.barras ?? []);
  const entradas = recortarInicioVazio(graficos?.frequencia.entradas ?? []);
  const distintos = recortarInicioVazio(graficos?.frequencia.alunosDistintos ?? []);

  return (
    <Tela abas aoAtualizar={aoAtualizar} atualizando={atualizando} testID="painel-admin">
      <ConteudoLargo>
        <CabecalhoGrande
          rotulo={rotuloData()}
          titulo="Painel"
          direita={
            <Botao tamanho="medio" larguraTotal={false} icone="person-add" onPress={() => router.push('/admin/alunos/novo' as Href)} testID="painel-novo-aluno">
              Novo aluno
            </Botao>
          }
        />

        {erro ? <Text style={estilos.aviso}>Não foi possível atualizar: {erro}</Text> : null}

        <AtencaoHoje itens={atencao} carregando={semDados} />

        <View style={[estilos.resumo, ehLargo && estilos.resumoLargo]} testID="painel-kpis">
          <View style={ehLargo ? estilos.resumoAcademia : undefined}>
            <ResumoNumeros titulo="Academia" numeros={academia} carregando={semDados} />
          </View>
          <View style={ehLargo ? estilos.resumoMes : undefined}>
            <ResumoNumeros titulo="Matrículas do mês" numeros={doMes} carregando={semDados} />
          </View>
        </View>

        <TituloSecao titulo="Crescimento e frequência" />
        <Grade colunas={colunasGraficos} espaco={16}>
          <SecaoAdmin
            titulo="Cadastros por mês"
            subtitulo="Alunos cadastrados em cada mês"
            carregando={semDados}
            testID="grafico-cadastros"
          >
            {graficos ? (
              <View style={estilos.grafico}>
                <GraficoBarras
                  dados={mesCurto(cadastros, !ehMedio)}
                  rotulo="Cadastros por mês"
                  mensagemVazio="Nenhum cadastro nos últimos 12 meses."
                  testID="barras-cadastros"
                />
                {graficos.cadastros.semData > 0 ? (
                  <Text style={estilos.nota} testID="cadastros-sem-data">
                    + {pluralizar(graficos.cadastros.semData, 'cadastro')} sem data de criação (não entram nos meses acima).
                  </Text>
                ) : null}
              </View>
            ) : null}
          </SecaoAdmin>

          <SecaoAdmin
            titulo="Entradas por mês"
            subtitulo={graficos ? `${formatarNumeroBr(graficos.frequencia.totalEntradas, 0)} entradas liberadas no período` : 'Entradas liberadas'}
            carregando={semDados}
            testID="grafico-entradas"
          >
            {graficos ? (
              <GraficoBarras
                dados={mesCurto(entradas, !ehMedio)}
                rotulo="Entradas liberadas por mês"
                mensagemVazio="Nenhuma entrada registrada."
                testID="barras-entradas"
              />
            ) : null}
          </SecaoAdmin>

          <SecaoAdmin
            titulo="Alunos distintos por mês"
            subtitulo="Quantas pessoas diferentes frequentaram em cada mês"
            carregando={semDados}
            testID="grafico-distintos"
          >
            {graficos ? (
              <GraficoLinha
                pontos={distintos}
                rotulo="Alunos distintos"
                unidade="alunos"
                mensagemVazio="Nenhuma entrada registrada."
                embutido
                formatarRotulo={rotuloMesDaData}
                testID="linha-distintos"
              />
            ) : null}
          </SecaoAdmin>

          <SecaoAdmin
            titulo="Ativos × inativos"
            subtitulo="Alunos aprovados com e sem matrícula vigente"
            carregando={semDados}
            testID="grafico-ativos-inativos"
          >
            {graficos ? (
              <GraficoBarras
                dados={graficos.ativosInativos}
                rotulo="Ativos e inativos"
                orientacao="horizontal"
                testID="barras-ativos-inativos"
              />
            ) : null}
          </SecaoAdmin>
        </Grade>

        <TituloSecao titulo="Distribuição dos alunos" />
        <Grade colunas={colunasGraficos} espaco={16}>
          <SecaoAdmin titulo="Alunos por plano" subtitulo="Matrículas ativas em cada plano" carregando={semDados} testID="grafico-por-plano">
            {graficos ? (
              <GraficoBarras
                dados={graficos.porPlano}
                rotulo="Alunos por plano"
                orientacao="horizontal"
                mensagemVazio="Nenhuma matrícula ativa."
                testID="barras-por-plano"
              />
            ) : null}
          </SecaoAdmin>
          <SecaoAdmin titulo="Alunos por professor" subtitulo="Professor responsável" carregando={semDados} testID="grafico-por-professor">
            {graficos ? (
              <GraficoBarras
                dados={graficos.porProfessor}
                rotulo="Alunos por professor"
                orientacao="horizontal"
                mensagemVazio="Nenhum aluno com professor."
                testID="barras-por-professor"
              />
            ) : null}
          </SecaoAdmin>
        </Grade>

        <TituloSecao titulo="Alunos recentes" acao={{ rotulo: 'VER TODOS', onPress: () => router.navigate('/admin/alunos' as Href) }} />
        <SecaoAdmin titulo="Últimos cadastros" carregando={semDados} vazio={painel && painel.alunos_recentes.length === 0 ? 'Nenhum aluno cadastrado ainda.' : null} testID="alunos-recentes">
          {painel?.alunos_recentes.map((aluno) => (
            <LinhaLista
              key={aluno.id}
              titulo={aluno.nome}
              subtitulo={aluno.criado_em ? `Cadastrado em ${formatarData(aluno.criado_em)}` : 'Cadastro sem data'}
              thumbUri={aluno.foto ?? undefined}
              icone={aluno.foto ? undefined : 'person-outline'}
              onPress={() => abrirAluno(aluno.id)}
              testID={`aluno-recente-${aluno.id}`}
            />
          ))}
        </SecaoAdmin>
        <View style={estilos.fim} />
      </ConteudoLargo>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  resumo: { gap: espacamento.md, marginBottom: espacamento.md },
  resumoLargo: { flexDirection: 'row', alignItems: 'stretch' },
  resumoAcademia: { flex: 5 },
  resumoMes: { flex: 3 },
  grafico: { gap: espacamento.sm },
  nota: { ...tipografia.legenda, color: cores.textoSecundario },
  aviso: { ...tipografia.legenda, color: cores.aviso, marginBottom: espacamento.sm },
  fim: { height: espacamento.xxl },
});
