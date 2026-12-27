import { Href, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Botao } from '@/components/ui/Botao';
import { LinhaLista } from '@/components/ui/LinhaLista';
import { SeloSituacao } from '@/components/ui/SeloSituacao';
import { useAdminPlanoAlunos } from '@/hooks/useAdminPlanos';
import { cores, espacamento, tipografia } from '@/theme';
import { PlanoResposta } from '@/types/gestao.types';
import { formatarData } from '@/utils/datas';
import { formatarMoeda } from '@/utils/moeda';
import { pluralizar } from '@/utils/pluralizacao';

import { PERIODICIDADES } from './FormularioPlano';
import { SeloAtivo } from './ListaEquipe';
import { SecaoAdmin } from './SecaoAdmin';

export const rotuloPeriodicidade = (valor: string) => PERIODICIDADES.find((p) => p.valor === valor)?.rotulo ?? valor;

function AlunosDoPlano({ planoId }: { planoId: number }) {
  const { alunos, carregando, erro, recarregar } = useAdminPlanoAlunos(planoId);

  return (
    <SecaoAdmin
      titulo="Alunos do plano"
      subtitulo="Com matrícula ativa"
      carregando={carregando && alunos.length === 0}
      erro={erro}
      aoTentarNovamente={recarregar}
      vazio={!carregando && alunos.length === 0 ? 'Nenhum aluno com matrícula ativa neste plano.' : null}
      testID="plano-alunos"
    >
      {alunos.map((aluno) => (
        <LinhaLista
          key={aluno.id}
          titulo={aluno.nome}
          subtitulo={`Vence em ${formatarData(aluno.data_vencimento)}`}
          direita={<SeloSituacao situacao={aluno.situacao} />}
          onPress={() => router.push(`/admin/alunos/${aluno.id}` as Href)}
        />
      ))}
    </SecaoAdmin>
  );
}

export interface DetalhePlanoProps {
  plano: PlanoResposta;
  processando: boolean;
  aoEditar: () => void;
  aoAlternarStatus: () => void;
}

/** Valor, condições, ações e alunos de um plano (painel lateral no desktop, modal no celular). */
export function DetalhePlano({ plano, processando, aoEditar, aoAlternarStatus }: DetalhePlanoProps) {
  return (
    <View style={estilos.raiz}>
      <View style={estilos.linha}>
        <SeloAtivo ativo={plano.ativo} />
        <Text style={estilos.valor}>{formatarMoeda(plano.valor)}</Text>
      </View>
      <Text style={estilos.texto}>
        {rotuloPeriodicidade(plano.periodicidade)} · {pluralizar(plano.duracao_dias, 'dia')}
        {plano.renovacao_automatica ? ' · renovação automática' : ''}
      </Text>
      {plano.descricao ? <Text style={estilos.texto}>{plano.descricao}</Text> : null}
      {plano.condicoes ? <Text style={estilos.texto}>Condições: {plano.condicoes}</Text> : null}

      <View style={estilos.acoes}>
        <Botao variante="secundario" tamanho="medio" icone="create-outline" larguraTotal={false} onPress={aoEditar} testID="plano-editar">
          Editar
        </Botao>
        <Botao
          variante={plano.ativo ? 'perigo' : 'primario'}
          tamanho="medio"
          icone={plano.ativo ? 'ban' : 'checkmark-circle'}
          larguraTotal={false}
          carregando={processando}
          onPress={aoAlternarStatus}
          testID="plano-status"
        >
          {plano.ativo ? 'Desativar' : 'Ativar'}
        </Botao>
      </View>

      <AlunosDoPlano planoId={plano.id} />
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { gap: espacamento.md },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espacamento.md },
  valor: { ...tipografia.numero, fontSize: 22, color: cores.texto },
  texto: { ...tipografia.corpo, color: cores.textoSecundario },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espacamento.sm },
});
