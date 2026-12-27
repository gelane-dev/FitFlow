import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SeloAtivo } from '@/components/admin/ListaEquipe';
import { BotaoSeta } from '@/components/admin/BotaoSeta';
import { CabecalhoSecao } from '@/components/admin/CabecalhoSecao';
import { DetalhePlano, rotuloPeriodicidade } from '@/components/admin/DetalhePlano';
import { FormularioPlano } from '@/components/admin/FormularioPlano';
import { Botao } from '@/components/ui/Botao';
import { Chip } from '@/components/ui/Chip';
import { ConteudoLargo } from '@/components/ui/ConteudoLargo';
import { Modal } from '@/components/ui/Modal';
import { ColunaTabela, TabelaDados } from '@/components/ui/TabelaDados';
import { Tela } from '@/components/ui/Tela';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { FiltroSituacaoPlano, useAdminPlanos } from '@/hooks/useAdminPlanos';
import { usePuxarParaAtualizar } from '@/hooks/usePuxarParaAtualizar';
import { useRecarregarNoFoco } from '@/hooks/useRecarregarNoFoco';
import { cores, espacamento, tipografia } from '@/theme';
import { PlanoCriar, PlanoResposta } from '@/types/gestao.types';
import { mostrarAlerta } from '@/utils/alerta';
import { formatarMoeda } from '@/utils/moeda';
import { pluralizar } from '@/utils/pluralizacao';

const FILTROS: { valor: FiltroSituacaoPlano; rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'ativos', rotulo: 'Ativos' },
  { valor: 'inativos', rotulo: 'Inativos' },
];

/** Planos: lista, criar, editar, ativar/desativar e ver os alunos de cada plano. */
export default function PlanosAdmin() {
  const lista = useAdminPlanos();
  const { ehLargo } = useLarguraTela();
  const [formulario, setFormulario] = useState<{ plano: PlanoResposta | null } | null>(null);
  const [detalheId, setDetalheId] = useState<number | null>(null);

  useRecarregarNoFoco(lista.recarregar);
  const { atualizando, aoAtualizar } = usePuxarParaAtualizar(lista.recarregar);

  // O detalhe sempre lê o plano da lista atual, então reflete a edição sem outra busca.
  const detalhe = lista.planos.find((p) => p.id === detalheId) ?? null;

  async function salvar(dados: PlanoCriar) {
    const editando = formulario?.plano ?? null;
    const resultado = editando ? await lista.editar(editando.id, dados) : await lista.criar(dados);

    if (!resultado.ok) {
      mostrarAlerta('Não foi possível salvar', resultado.erro);

      return;
    }

    setFormulario(null);
  }

  async function aplicarStatus(plano: PlanoResposta, ativo: boolean) {
    const resultado = await lista.alternarStatus(plano.id, ativo);

    if (!resultado.ok) mostrarAlerta('Não foi possível alterar', resultado.erro);
  }

  function confirmarStatus(plano: PlanoResposta) {
    if (!plano.ativo) {
      aplicarStatus(plano, true);

      return;
    }

    mostrarAlerta(
      'Desativar plano',
      `${plano.nome} não poderá mais ser escolhido em novas matrículas. As matrículas ativas continuam valendo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Desativar', style: 'destructive', onPress: () => aplicarStatus(plano, false) },
      ]
    );
  }

  const conteudoDetalhe = detalhe ? (
    <DetalhePlano
      plano={detalhe}
      processando={lista.processando}
      aoEditar={() => {
        setDetalheId(null);
        setFormulario({ plano: detalhe });
      }}
      aoAlternarStatus={() => confirmarStatus(detalhe)}
    />
  ) : null;

  const colunas: ColunaTabela<PlanoResposta>[] = [
    { chave: 'nome', titulo: 'Plano', peso: 2, principal: true, ordenavel: true, valorOrdenacao: (p) => p.nome, render: (p) => p.nome },
    { chave: 'periodicidade', titulo: 'Periodicidade', render: (p) => rotuloPeriodicidade(p.periodicidade) },
    { chave: 'duracao', titulo: 'Duração', alinhamento: 'direita', ordenavel: true, valorOrdenacao: (p) => p.duracao_dias, render: (p) => pluralizar(p.duracao_dias, 'dia') },
    { chave: 'valor', titulo: 'Valor', alinhamento: 'direita', ordenavel: true, valorOrdenacao: (p) => Number(p.valor), render: (p) => formatarMoeda(p.valor) },
    { chave: 'alunos', titulo: 'Alunos', alinhamento: 'direita', ordenavel: true, valorOrdenacao: (p) => p.total_alunos, render: (p) => pluralizar(p.total_alunos, 'aluno') },
    { chave: 'situacao', titulo: 'Situação', render: (p) => <SeloAtivo ativo={p.ativo} /> },
  ];

  return (
    <Tela abas={ehLargo} aoAtualizar={aoAtualizar} atualizando={atualizando} testID="planos-admin">
      <ConteudoLargo>
        <CabecalhoSecao
          titulo="Planos"
          acao={
            <Botao tamanho="medio" icone="add" larguraTotal={false} onPress={() => setFormulario({ plano: null })} testID="botao-novo-plano">
              Novo plano
            </Botao>
          }
        />

        <View style={estilos.filtros}>
          {FILTROS.map((f) => (
            <Chip
              key={f.valor}
              rotulo={f.rotulo}
              selecionado={lista.filtro === f.valor}
              onPress={() => lista.definirFiltro(f.valor)}
            />
          ))}
        </View>

        <View style={estilos.colunas}>
          <View style={estilos.tabela}>
          <TabelaDados
            colunas={colunas}
            dados={lista.planos}
            chaveItem={(p) => p.id}
            aoPressionar={(p) => setDetalheId(p.id)}
            carregando={lista.carregando && !lista.carregado}
            erro={lista.erro && !lista.carregado ? lista.erro : null}
            aoTentarNovamente={lista.recarregar}
            vazio={{
              titulo: lista.totalGeral === 0 ? 'Nenhum plano cadastrado' : 'Nenhum plano neste filtro',
              descricao: lista.totalGeral === 0 ? 'Crie o primeiro plano para poder matricular alunos.' : undefined,
              icone: 'pricetags-outline',
            }}
            ordenacaoInicial={{ chave: 'nome', direcao: 'asc' }}
            rotulo="Lista de planos"
            testID="tabela-planos"
          />
          </View>

          {ehLargo && detalhe ? (
            <View style={estilos.lateral} testID="painel-plano">
              <View style={estilos.lateralTopo}>
                <Text style={estilos.lateralTitulo} accessibilityRole="header">
                  {detalhe.nome}
                </Text>
                <BotaoSeta icone="close" rotulo="Fechar detalhes do plano" onPress={() => setDetalheId(null)} testID="plano-fechar" />
              </View>
              {conteudoDetalhe}
            </View>
          ) : null}
        </View>
      </ConteudoLargo>

      {ehLargo ? null : (
        <Modal visivel={detalhe !== null} titulo={detalhe?.nome ?? 'Plano'} aoFechar={() => setDetalheId(null)} testID="modal-plano">
          {conteudoDetalhe}
        </Modal>
      )}

      <FormularioPlano
        visivel={formulario !== null}
        plano={formulario?.plano}
        enviando={lista.processando}
        aoFechar={() => setFormulario(null)}
        aoSalvar={salvar}
      />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  filtros: { flexDirection: 'row', gap: espacamento.sm, marginBottom: espacamento.lg },
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: espacamento.lg },
  tabela: { flex: 1 },
  lateral: { width: 340, gap: espacamento.md },
  lateralTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacamento.md },
  lateralTitulo: { ...tipografia.subtitulo, color: cores.texto, flexShrink: 1 },
});
