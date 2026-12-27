import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DialogoCorrigirEmail } from '@/components/gestao/DialogoCorrigirEmail';
import { emailPendente } from '@/components/gestao/emailNaoConfirmado';
import { ListaAlunosGestao } from '@/components/gestao/ListaAlunosGestao';
import { Botao } from '@/components/ui/Botao';
import { CabecalhoGrande } from '@/components/ui/CabecalhoGrande';
import { ConteudoLargo } from '@/components/ui/ConteudoLargo';
import { Tela } from '@/components/ui/Tela';
import { useGestaoAprovacao } from '@/hooks/useGestaoAprovacao';
import { useGestaoCorrigirEmail } from '@/hooks/useGestaoCorrigirEmail';
import { useRecarregarNoFoco } from '@/hooks/useRecarregarNoFoco';
import { POR_PAGINA_ALUNOS, useRecepcaoAlunos } from '@/hooks/useRecepcaoAlunos';
import { useRecepcaoPermissoes } from '@/hooks/useRecepcaoPermissoes';
import { cores } from '@/theme';
import type { GestaoAlunoItem, SituacaoAluno } from '@/types/gestao.types';

const CHIPS = [
  { valor: 'pendente', rotulo: 'Pendentes de aprovação' },
  { valor: 'vigente', rotulo: 'Vigentes' },
  { valor: 'vencendo', rotulo: 'Vencendo' },
  { valor: 'vencida', rotulo: 'Vencidas' },
  { valor: 'sem_matricula', rotulo: 'Sem matrícula' },
  { valor: 'inadimplente', rotulo: 'Inadimplentes' },
  { valor: 'desativado', rotulo: 'Desativados' },
];

export default function AlunosRecepcao() {
  const lista = useRecepcaoAlunos();
  const { pode } = useRecepcaoPermissoes();
  const { aprovar, recusar, processando } = useGestaoAprovacao(lista.recarregar);

  useRecarregarNoFoco(lista.recarregar);

  const corrigirEmail = useGestaoCorrigirEmail(lista.recarregar);
  const [corrigindo, setCorrigindo] = useState<GestaoAlunoItem | null>(null);

  // Atalhos do painel chegam como ?situacao=...; aplica e limpa para o próximo toque valer de novo.
  const { situacao: situacaoInicial } = useLocalSearchParams<{ situacao?: string }>();
  const { setSituacao } = lista;

  useEffect(() => {
    if (situacaoInicial) {
      setSituacao(situacaoInicial as SituacaoAluno);
      router.setParams({ situacao: '' });
    }
  }, [situacaoInicial, setSituacao]);

  const podeAprovar = pode('aprovar_aluno');

  const podeCorrigir = pode('editar_aluno');

  const renderAcoes = (a: GestaoAlunoItem) =>
    podeAprovar && a.status_cadastro === 'pendente' ? (
      <View style={estilos.acoes}>
        {emailPendente(a) && podeCorrigir ? (
          <Botao tamanho="pequeno" larguraTotal={false} variante="secundario" icone="create-outline" onPress={() => setCorrigindo(a)} testID={`corrigir-email-${a.id}`}>
            Corrigir e-mail
          </Botao>
        ) : null}
        <Botao tamanho="pequeno" larguraTotal={false} icone="checkmark" disabled={processando === a.id || emailPendente(a)} onPress={() => aprovar(a)} testID={`aprovar-${a.id}`}>
          Aprovar
        </Botao>
        <Botao tamanho="pequeno" larguraTotal={false} variante="perigo" disabled={processando === a.id} onPress={() => recusar(a)} testID={`recusar-${a.id}`}>
          Recusar
        </Botao>
      </View>
    ) : null;

  // A coluna "Ações" só ocupa espaço quando há alguém para aprovar.
  const temAcoes = podeAprovar && lista.alunos.some((a) => a.status_cadastro === 'pendente');

  return (
    <Tela abas aoAtualizar={lista.recarregar} testID="tela-alunos">
      <CabecalhoGrande
        rotulo="Cadastro"
        titulo="Alunos"
        direita={
          pode('cadastrar_aluno') ? (
            <Botao
              tamanho="medio"
              larguraTotal={false}
              icone="person-add"
              onPress={() => router.push('/recepcao/alunos/novo' as never)}
              testID="botao-novo-aluno"
            >
              Novo aluno
            </Botao>
          ) : undefined
        }
      />

      <ConteudoLargo>
        <ListaAlunosGestao
          alunos={lista.alunos}
          carregando={lista.carregando}
          erro={lista.erro}
          aoTentarNovamente={lista.recarregar}
          aoAbrir={(a) => router.push(`/recepcao/alunos/${a.id}` as never)}
          colunaContato="telefone"
          renderAcoes={temAcoes ? renderAcoes : undefined}
          cartaoCompacto
          aoBuscar={lista.setBusca}
          chips={CHIPS}
          chipAtivo={lista.situacao}
          aoMudarChip={(v) => lista.setSituacao(v as SituacaoAluno | null)}
          vazio={{
            titulo: lista.situacao === 'pendente' ? 'Nenhum cadastro pendente' : 'Nenhum aluno encontrado',
            descricao: 'Ajuste a busca ou os filtros.',
          }}
          total={lista.total}
          tamanhoPagina={POR_PAGINA_ALUNOS}
          pagina={lista.pagina}
          aoMudarPagina={lista.setPagina}
        />
        {lista.alunos.some(emailPendente) ? (
          <Text style={estilos.nota}>
            Quem está com o e-mail não confirmado só pode ser aprovado depois de digitar, no app, o código enviado para esse e-mail.
          </Text>
        ) : null}
      </ConteudoLargo>

      <DialogoCorrigirEmail aluno={corrigindo} aoFechar={() => setCorrigindo(null)} aoConfirmar={corrigirEmail} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  acoes: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  nota: { color: cores.textoSecundario, fontSize: 13, marginTop: 12 },
});
