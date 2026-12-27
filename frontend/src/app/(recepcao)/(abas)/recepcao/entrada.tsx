import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { HistoricoEntradas } from '@/components/gestao/HistoricoEntradas';
import { PainelEntrada } from '@/components/gestao/PainelEntrada';
import { SeloSituacao } from '@/components/ui/SeloSituacao';
import { BarraFiltros } from '@/components/ui/BarraFiltros';
import { CabecalhoGrande } from '@/components/ui/CabecalhoGrande';
import { ConteudoLargo } from '@/components/ui/ConteudoLargo';
import { EstadoErroSecao } from '@/components/ui/EstadoErroSecao';
import { LinhaLista } from '@/components/ui/LinhaLista';
import { SkeletonLista } from '@/components/ui/Skeleton';
import { Tela } from '@/components/ui/Tela';
import { TituloSecao } from '@/components/ui/TituloSecao';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { useRecarregarNoFoco } from '@/hooks/useRecarregarNoFoco';
import { useRecepcaoEntrada } from '@/hooks/useRecepcaoEntrada';
import { useRecepcaoPermissoes } from '@/hooks/useRecepcaoPermissoes';
import { cores, raios } from '@/theme';
import { situacaoPrincipalAluno } from '@/utils/gestaoRecepcao';
import { situacaoAluno, statusCadastro } from '@/utils/situacao';

export default function EntradaRecepcao() {
  const entrada = useRecepcaoEntrada();
  const { permissoes } = useRecepcaoPermissoes();
  const { resultados, verificacao, entradasHoje } = entrada;
  const { ehLargo } = useLarguraTela();
  const campo = useRef<TextInput>(null);

  useRecarregarNoFoco(entradasHoje.recarregar);

  // Voltar para a aba já deixa o cursor na busca (na montagem o `focoAutomatico` cuida disso).
  useFocusEffect(
    useCallback(() => {
      const espera = setTimeout(() => campo.current?.focus(), 100);

      return () => clearTimeout(espera);
    }, [])
  );

  const buscando = entrada.termo.trim().length >= 2;
  const lista = resultados.dados?.itens ?? [];
  const mostrarResultados = buscando && !entrada.alvo;

  /** Enter com um único resultado já abre o aluno. */
  function enviarBusca() {
    if (mostrarResultados && !resultados.carregando && lista.length === 1) {
      entrada.selecionarAluno(lista[0].id);
    }
  }

  return (
    <Tela abas aoAtualizar={entradasHoje.recarregar} testID="tela-entrada">
      <CabecalhoGrande rotulo="Atendimento" titulo="Entrada" />

      <ConteudoLargo>
        <View style={ehLargo ? estilos.colunas : undefined}>
          <View style={ehLargo ? estilos.principal : undefined}>
            <Fragment key={entrada.chaveBusca}>
              <BarraFiltros
                aoBuscar={entrada.buscar}
                placeholder="Nome, CPF, telefone ou código do aluno"
                testID="entrada-busca"
                focoAutomatico
                destaque
                refCampo={campo}
                aoEnviar={enviarBusca}
              />
            </Fragment>

            {!buscando && !entrada.alvo ? (
              <Text style={estilos.dica}>
                Digite ao menos 2 letras ou números, ou leia o código do aluno. O resultado aparece aqui.
              </Text>
            ) : null}

            {mostrarResultados ? (
              <View style={estilos.resultados} testID="entrada-resultados">
                {resultados.carregando && lista.length === 0 ? <SkeletonLista linhas={3} /> : null}
                {resultados.erro ? (
                  <EstadoErroSecao mensagem={resultados.erro} aoTentarNovamente={resultados.recarregar} />
                ) : null}
                {!resultados.carregando && !resultados.erro && lista.length === 0 ? (
                  <Text style={estilos.vazio} testID="entrada-sem-resultado">
                    Nenhum aluno encontrado para &quot;{entrada.termo.trim()}&quot;.
                  </Text>
                ) : null}
                {lista.map((a, i) => {
                  const codigo = situacaoPrincipalAluno(a);

                  return (
                    <LinhaLista
                      key={a.id}
                      titulo={a.nome}
                      subtitulo={a.telefone}
                      thumbUri={a.foto}
                      icone="person"
                      direita={
                        <SeloSituacao info={codigo === 'recusado' ? statusCadastro('recusado') : situacaoAluno(codigo)} />
                      }
                      separador={i < lista.length - 1}
                      onPress={() => entrada.selecionarAluno(a.id)}
                      testID={`entrada-aluno-${a.id}`}
                    />
                  );
                })}
              </View>
            ) : null}

            {entrada.alvo ? (
              <PainelEntrada
                verificacao={verificacao.dados}
                carregando={verificacao.carregando}
                erro={verificacao.erro}
                aoTentarNovamente={verificacao.recarregar}
                permissoes={permissoes}
                registro={entrada.registro}
                registrando={entrada.registrando}
                erroRegistro={entrada.erroRegistro}
                aoRegistrar={(forcar) => entrada.registrar(forcar)}
                aoProximo={entrada.proximo}
                aoAbrirAluno={(id) => router.push(`/recepcao/alunos/${id}` as never)}
              />
            ) : null}
          </View>

          <View style={ehLargo ? estilos.lateral : undefined}>
            {ehLargo ? <Text style={estilos.tituloLateral}>ENTRADAS DE HOJE</Text> : <TituloSecao titulo="Entradas de hoje" />}
            <HistoricoEntradas
              acessos={entradasHoje.dados?.itens ?? []}
              carregando={entradasHoje.carregando}
              erro={entradasHoje.erro}
              aoTentarNovamente={entradasHoje.recarregar}
              mostrarAluno
              textoVazio="Nenhuma entrada hoje ainda"
              testID="entradas-hoje"
            />
          </View>
        </View>
      </ConteudoLargo>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  principal: { flex: 3, minWidth: 0 },
  lateral: {
    flex: 2,
    minWidth: 0,
    maxWidth: 420,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raios.cartao,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  tituloLateral: { color: cores.textoSecundario, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  dica: { color: cores.textoSecundario, fontSize: 14, paddingVertical: 8 },
  resultados: { marginTop: 4 },
  vazio: { color: cores.textoSecundario, fontSize: 14, paddingVertical: 16, textAlign: 'center' },
});
