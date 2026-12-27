import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Botao } from '@/components/ui/Botao';
import { CabecalhoGrande } from '@/components/ui/CabecalhoGrande';
import { Cartao } from '@/components/ui/Cartao';
import { ConteudoLargo } from '@/components/ui/ConteudoLargo';
import { EstadoErro } from '@/components/ui/EstadoErro';
import { EstadoVazio } from '@/components/ui/EstadoVazio';
import { LinhaLista } from '@/components/ui/LinhaLista';
import { Pressionavel } from '@/components/ui/Pressionavel';
import { SeloSituacao } from '@/components/ui/SeloSituacao';
import { Skeleton, SkeletonLista } from '@/components/ui/Skeleton';
import { Tela } from '@/components/ui/Tela';
import { TituloSecao } from '@/components/ui/TituloSecao';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { useRecarregarNoFoco } from '@/hooks/useRecarregarNoFoco';
import { useRecepcaoPainel } from '@/hooks/useRecepcaoPainel';
import { useRecepcaoPermissoes } from '@/hooks/useRecepcaoPermissoes';
import { cores } from '@/theme';
import { formatarData } from '@/utils/datas';
import { horaDaApi } from '@/utils/gestaoRecepcao';
import { rotuloData } from '@/utils/saudacao';
import { statusCadastro } from '@/utils/situacao';

interface Pendencia {
  testID: string;
  total: number;
  titulo: string;
  acao: string;
  icone: ComponentProps<typeof Ionicons>['name'];
  cor: string;
  rota: string;
}

export default function PainelRecepcao() {
  const { dados, carregando, erro, recarregar } = useRecepcaoPainel();
  const { pode } = useRecepcaoPermissoes();
  const { ehLargo } = useLarguraTela();

  useRecarregarNoFoco(recarregar);

  const carregandoInicial = carregando && !dados;

  const abrirAluno = (id: number) => router.push(`/recepcao/alunos/${id}` as never);

  const todas: Pendencia[] = [
    {
      testID: 'ind-pendentes',
      total: dados?.cadastros_pendentes ?? 0,
      titulo: 'Cadastros para aprovar',
      acao: 'Aprovar ou recusar',
      icone: 'person-add',
      cor: cores.primaria,
      rota: '/recepcao/alunos?situacao=pendente',
    },
    {
      testID: 'ind-pendencia',
      total: dados?.com_pendencia ?? 0,
      titulo: 'Alunos com pagamento a receber',
      acao: 'Ver cobranças em aberto',
      icone: 'cash',
      cor: cores.aviso,
      rota: '/recepcao/pagamentos?filtro=pendente',
    },
    {
      testID: 'ind-vencidos',
      total: dados?.vencidos ?? 0,
      titulo: 'Matrículas vencidas',
      acao: 'Renovar',
      icone: 'close-circle',
      cor: cores.perigo,
      rota: '/recepcao/alunos?situacao=vencida',
    },
    {
      testID: 'ind-vencendo',
      total: dados?.vencendo ?? 0,
      titulo: 'Matrículas vencendo',
      acao: 'Avisar o aluno e renovar',
      icone: 'time',
      cor: cores.aviso,
      rota: '/recepcao/alunos?situacao=vencendo',
    },
  ];
  const pendencias = todas.filter((p) => p.total > 0);

  const botoes = (
    <View style={estilos.atalhos}>
      <Botao
        icone={ehLargo ? 'enter' : undefined}
        tamanho="medio"
        larguraTotal={false}
        style={!ehLargo && estilos.atalhoCelular}
        onPress={() => router.navigate('/recepcao/entrada' as never)}
        testID="atalho-entrada"
      >
        Registrar entrada
      </Botao>
      {pode('cadastrar_aluno') ? (
        <Botao
          icone={ehLargo ? 'person-add' : undefined}
          tamanho="medio"
          variante="secundario"
          larguraTotal={false}
          style={!ehLargo && estilos.atalhoCelular}
          onPress={() => router.push('/recepcao/alunos/novo' as never)}
          testID="atalho-novo-aluno"
        >
          Novo aluno
        </Botao>
      ) : null}
    </View>
  );

  return (
    <Tela abas aoAtualizar={recarregar} atualizando={carregando && !!dados} testID="painel-recepcao">
      <ConteudoLargo>
        <CabecalhoGrande rotulo={rotuloData()} titulo="Recepção" direita={ehLargo ? botoes : undefined} />
        {ehLargo ? null : botoes}

        {erro && !dados ? (
          <EstadoErro mensagem={erro} aoTentarNovamente={recarregar} />
        ) : (
          <>
            {erro && dados ? <Text style={estilos.erro}>{erro}</Text> : null}

            <View style={ehLargo ? estilos.colunas : undefined}>
              <View style={ehLargo ? estilos.colunaLarga : undefined}>
                <TituloSecao titulo="Para resolver" />
                {carregandoInicial ? (
                  <Skeleton altura={160} raio={18} />
                ) : (
                  <Cartao semPadding>
                    {pendencias.length === 0 ? (
                      <EstadoVazio icone="checkmark-circle-outline" titulo="Nada pendente agora" />
                    ) : (
                      pendencias.map((p, i) => (
                        <Pressionavel
                          key={p.testID}
                          onPress={() => router.navigate(p.rota as never)}
                          style={[estilos.pendencia, i < pendencias.length - 1 && estilos.separador]}
                          accessibilityRole="button"
                          accessibilityLabel={`${p.titulo}: ${p.total}. ${p.acao}`}
                          testID={p.testID}
                        >
                          <Text style={[estilos.total, { color: p.cor }]} testID={`${p.testID}-valor`}>
                            {p.total}
                          </Text>
                          <View style={estilos.pendenciaTextos}>
                            <Text style={estilos.pendenciaTitulo}>{p.titulo}</Text>
                            <Text style={estilos.pendenciaAcao}>{p.acao}</Text>
                          </View>
                          <Ionicons name={p.icone} size={20} color={p.cor} />
                          <Ionicons name="chevron-forward" size={18} color={cores.textoTerciario} />
                        </Pressionavel>
                      ))
                    )}
                  </Cartao>
                )}
              </View>

              <View style={ehLargo ? estilos.colunaEstreita : undefined}>
                <TituloSecao titulo="Hoje" />
                {carregandoInicial ? (
                  <Skeleton altura={96} raio={18} />
                ) : (
                  <Cartao>
                    <View style={estilos.numeros}>
                      {[
                        { testID: 'ind-entradas', rotulo: 'Entradas', valor: dados?.entradas_hoje ?? 0 },
                        { testID: 'ind-matriculas', rotulo: 'Matrículas novas', valor: dados?.matriculas_hoje ?? 0 },
                        { testID: 'ind-ativos', rotulo: 'Alunos ativos', valor: dados?.ativos ?? 0 },
                      ].map((n) => (
                        <View key={n.testID} style={estilos.numero} testID={n.testID} accessible accessibilityLabel={`${n.rotulo}: ${n.valor}`}>
                          <Text style={estilos.valor} testID={`${n.testID}-valor`}>
                            {n.valor}
                          </Text>
                          <Text style={estilos.rotulo}>{n.rotulo}</Text>
                        </View>
                      ))}
                    </View>
                  </Cartao>
                )}
              </View>
            </View>

            <View style={ehLargo ? estilos.colunas : undefined}>
              <View style={ehLargo ? estilos.colunaLarga : undefined}>
                <TituloSecao titulo="Últimos cadastros" />
                <Cartao semPadding style={estilos.lista}>
                  {carregandoInicial ? (
                    <SkeletonLista linhas={3} />
                  ) : dados && dados.ultimos_cadastros.length === 0 ? (
                    <EstadoVazio icone="people-outline" titulo="Nenhum cadastro ainda" />
                  ) : (
                    (dados?.ultimos_cadastros ?? []).map((a, i, todos) => (
                      <Pressionavel
                        key={a.id}
                        onPress={() => abrirAluno(a.id)}
                        style={[estilos.cadastro, i < todos.length - 1 && estilos.separador]}
                        accessibilityRole="button"
                        testID={`ultimo-cadastro-${a.id}`}
                      >
                        <Avatar uri={a.foto} nome={a.nome} tamanho={40} />
                        <View style={estilos.pendenciaTextos}>
                          <Text style={estilos.pendenciaTitulo}>{a.nome}</Text>
                          {a.criado_em ? <Text style={estilos.pendenciaAcao}>{formatarData(a.criado_em)}</Text> : null}
                        </View>
                        {a.status_cadastro !== 'aprovado' ? <SeloSituacao info={statusCadastro(a.status_cadastro)} /> : null}
                        <Ionicons name="chevron-forward" size={18} color={cores.textoTerciario} />
                      </Pressionavel>
                    ))
                  )}
                </Cartao>
              </View>

              <View style={ehLargo ? estilos.colunaEstreita : undefined}>
                <TituloSecao titulo="Atendimentos recentes" />
                <Cartao semPadding style={estilos.lista}>
                  {carregandoInicial ? (
                    <SkeletonLista linhas={3} />
                  ) : dados && dados.atendimentos_recentes.length === 0 ? (
                    <EstadoVazio icone="time-outline" titulo="Nenhum atendimento recente" />
                  ) : (
                    (dados?.atendimentos_recentes ?? []).map((a, i, todos) => (
                      <LinhaLista
                        key={a.id}
                        titulo={a.descricao}
                        subtitulo={`${formatarData(a.data_hora)} ${horaDaApi(a.data_hora)}`}
                        semChevron
                        separador={i < todos.length - 1}
                        testID={`atendimento-${a.id}`}
                      />
                    ))
                  )}
                </Cartao>
              </View>
            </View>
          </>
        )}
      </ConteudoLargo>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  atalhos: { flexDirection: 'row', gap: 12 },
  atalhoCelular: { flex: 1, paddingHorizontal: 8 },
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  colunaLarga: { flex: 3, minWidth: 0 },
  colunaEstreita: { flex: 2, minWidth: 0 },
  pendencia: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingHorizontal: 16, paddingVertical: 10 },
  separador: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: cores.borda },
  total: { fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'], minWidth: 40 },
  pendenciaTextos: { flex: 1, gap: 2 },
  pendenciaTitulo: { color: cores.texto, fontSize: 16, fontWeight: '600' },
  pendenciaAcao: { color: cores.textoSecundario, fontSize: 13 },
  numeros: { flexDirection: 'row', gap: 12 },
  numero: { flex: 1, gap: 4 },
  valor: { color: cores.texto, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  rotulo: { color: cores.textoSecundario, fontSize: 13 },
  cadastro: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8 },
  lista: { paddingHorizontal: 16 },
  erro: { color: cores.perigo, fontSize: 13, marginTop: 12 },
});
