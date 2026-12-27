import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CabecalhoSecao } from '@/components/admin/CabecalhoSecao';
import { ItemAuditoria } from '@/components/admin/ItemAuditoria';
import { CampoDataFiltro } from '@/components/admin/CampoDataFiltro';
import { SecaoAdmin } from '@/components/admin/SecaoAdmin';
import { Botao } from '@/components/ui/Botao';
import { CampoSelecao } from '@/components/ui/CampoSelecao';
import { ConteudoLargo, Grade } from '@/components/ui/ConteudoLargo';
import { Paginacao } from '@/components/ui/Paginacao';
import { Tela } from '@/components/ui/Tela';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { POR_PAGINA_AUDITORIA, useAdminAuditoria } from '@/hooks/useAdminAuditoria';
import { usePuxarParaAtualizar } from '@/hooks/usePuxarParaAtualizar';
import { useRecarregarNoFoco } from '@/hooks/useRecarregarNoFoco';
import { cores, espacamento, tipografia } from '@/theme';
import { ACOES_AUDITORIA, ENTIDADES_AUDITORIA, rotuloAcao, rotuloTipoUsuario } from '@/utils/auditoria';
import { paramTexto } from '@/utils/params';

/** Auditoria: lista paginada com filtros (usuário, ação, entidade, período) e detalhes expansíveis. */
export default function AuditoriaAdmin() {
  const params = useLocalSearchParams();
  const userInicial = Number(paramTexto(params.user_id));
  const { ehMedio, ehLargo } = useLarguraTela();
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const aud = useAdminAuditoria(Number.isInteger(userInicial) && userInicial > 0 ? { userId: userInicial } : {});

  // A tela continua montada entre visitas: um novo atalho "ver atividade" troca o usuário filtrado.
  const { definirFiltros } = aud;

  useEffect(() => {
    if (!Number.isInteger(userInicial) || userInicial <= 0) return;

    definirFiltros({ userId: userInicial });
    router.setParams({ user_id: undefined });
  }, [userInicial, definirFiltros]);

  useRecarregarNoFoco(aud.recarregar);
  const { atualizando, aoAtualizar } = usePuxarParaAtualizar(aud.recarregar);

  const usuarios = aud.usuarios.map((u) => ({ valor: u.id, rotulo: u.nome, descricao: rotuloTipoUsuario(u.tipo) }));
  const acoes = ACOES_AUDITORIA.map((a) => ({ valor: a, rotulo: rotuloAcao(a), descricao: a }));
  const entidades = ENTIDADES_AUDITORIA;

  const mostrarFiltros = ehMedio || filtrosAbertos || aud.filtrosAtivos;

  return (
    <Tela abas={ehLargo} aoAtualizar={aoAtualizar} atualizando={atualizando} testID="auditoria-admin">
      <ConteudoLargo>
        <CabecalhoSecao titulo="Auditoria" />

        {ehMedio ? null : (
          <View style={estilos.alternar}>
            <Botao
              variante="secundario"
              tamanho="medio"
              icone="filter"
              onPress={() => setFiltrosAbertos((aberto) => !aberto)}
              testID="auditoria-filtrar"
            >
              {mostrarFiltros ? 'Ocultar filtros' : 'Filtrar registros'}
            </Botao>
          </View>
        )}

        {mostrarFiltros ? (
          <View style={estilos.filtros}>
            <Grade colunas={ehLargo ? 5 : ehMedio ? 3 : 1} espaco={12}>
            <CampoSelecao
              rotulo="Usuário"
              opcoes={usuarios}
              valor={aud.filtros.userId}
              aoMudar={(userId) => aud.definirFiltros({ userId })}
              placeholder="Todos"
              limpavel
              testID="filtro-usuario"
            />
            <CampoSelecao
              rotulo="Ação"
              opcoes={acoes}
              valor={aud.filtros.acao}
              aoMudar={(acao) => aud.definirFiltros({ acao })}
              placeholder="Todas"
              buscavel
              limpavel
              testID="filtro-acao"
            />
            <CampoSelecao
              rotulo="Entidade"
              opcoes={entidades}
              valor={aud.filtros.entidade}
              aoMudar={(entidade) => aud.definirFiltros({ entidade })}
              placeholder="Todas"
              limpavel
              testID="filtro-entidade"
            />
            <CampoDataFiltro rotulo="De" valor={aud.filtros.inicio} aoMudar={(inicio) => aud.definirFiltros({ inicio })} testID="filtro-inicio" />
            <CampoDataFiltro rotulo="Até" valor={aud.filtros.fim} aoMudar={(fim) => aud.definirFiltros({ fim })} testID="filtro-fim" />
            </Grade>
            <View style={estilos.rodapeFiltros}>
              <Text style={estilos.nota}>O filtro de usuário lista quem já apareceu nos resultados.</Text>
              {aud.filtrosAtivos ? (
                <Botao variante="fantasma" icone="close" tamanho="medio" larguraTotal={false} onPress={aud.limparFiltros} testID="filtro-limpar-tudo">
                  Limpar filtros
                </Botao>
              ) : null}
            </View>
          </View>
        ) : null}

          <SecaoAdmin
            titulo="Registros"
            subtitulo={`${aud.total} registro(s). Toque em um para ver os detalhes.`}
            carregando={aud.carregando && aud.itens.length === 0 && !aud.erro}
            erro={aud.erro}
            aoTentarNovamente={aud.recarregar}
            vazio={!aud.carregando && aud.itens.length === 0 ? (aud.filtrosAtivos ? 'Nenhum registro com esses filtros.' : 'Nenhuma ação registrada ainda.') : null}
            testID="auditoria-lista"
          >
            {aud.itens.map((item) => (
              <ItemAuditoria key={item.id} item={item} testID={`auditoria-${item.id}`} />
            ))}
          </SecaoAdmin>

        <Paginacao total={aud.total} tamanhoPagina={POR_PAGINA_AUDITORIA} pagina={aud.filtros.pagina} aoMudarPagina={aud.mudarPagina} carregando={aud.carregando} />
      </ConteudoLargo>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  alternar: { marginBottom: espacamento.md },
  filtros: { marginBottom: espacamento.lg, gap: espacamento.sm },
  rodapeFiltros: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: espacamento.sm },
  nota: { ...tipografia.legenda, color: cores.textoSecundario, flexShrink: 1 },
});
