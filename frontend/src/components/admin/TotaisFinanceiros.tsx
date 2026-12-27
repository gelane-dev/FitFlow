import { StyleSheet, Text, View } from 'react-native';

import { Cartao } from '@/components/ui/Cartao';
import { Pressionavel } from '@/components/ui/Pressionavel';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { cores, espacamento, raios, tipografia } from '@/theme';
import { Financeiro } from '@/types/gestao.types';
import { formatarMoeda } from '@/utils/moeda';
import { pluralizar } from '@/utils/pluralizacao';

export interface TotaisFinanceirosProps {
  dados: Financeiro | null | undefined;
  carregando: boolean;
  /** Abre a lista de quem está devendo. */
  aoVerInadimplentes: () => void;
}

/** Recebido (destaque), a receber e em atraso; o atraso fica vermelho só quando existe. */
export function TotaisFinanceiros({ dados, carregando, aoVerInadimplentes }: TotaisFinanceirosProps) {
  const { ehMedio } = useLarguraTela();
  const atrasado = Number(dados?.vencido_total ?? 0) > 0;
  const inadimplentes = dados?.inadimplentes ?? 0;

  const valor = (texto: string, estilo?: object) =>
    carregando ? <Skeleton largura="70%" altura={30} /> : <Text style={[estilos.valor, estilo]}>{texto}</Text>;

  return (
    <View style={[estilos.raiz, ehMedio && estilos.raizLarga]}>
      <Cartao style={[estilos.cartao, ehMedio && estilos.principal]} testID="fin-recebido">
        <Text style={estilos.rotulo}>Recebido no período</Text>
        {valor(formatarMoeda(dados?.recebido_periodo), estilos.valorPrincipal)}
        <Text style={estilos.apoio}>Dinheiro que já entrou no mês escolhido.</Text>
      </Cartao>

      <Cartao style={[estilos.cartao, ehMedio && estilos.coluna]} testID="fin-pendente">
        <Text style={estilos.rotulo}>A receber (total)</Text>
        {valor(formatarMoeda(dados?.pendente_total))}
        <Text style={estilos.apoio}>Tudo que ainda não foi pago, inclusive o atrasado.</Text>
      </Cartao>

      <Cartao style={[estilos.cartao, ehMedio && estilos.coluna, atrasado && estilos.alerta]} testID="fin-vencido">
        <Text style={estilos.rotulo}>Em atraso (total)</Text>
        {valor(formatarMoeda(dados?.vencido_total), atrasado ? estilos.valorAlerta : undefined)}
        <Pressionavel
          onPress={aoVerInadimplentes}
          accessibilityRole="button"
          accessibilityLabel={`Ver alunos inadimplentes: ${inadimplentes}`}
          testID="fin-inadimplentes"
          style={estilos.link}
        >
          <Text style={estilos.textoLink}>
            {dados ? `${pluralizar(inadimplentes, 'inadimplente')} · ver quem deve` : 'Ver quem deve'}
          </Text>
        </Pressionavel>
      </Cartao>
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { gap: espacamento.md, marginBottom: espacamento.xxl },
  raizLarga: { flexDirection: 'row', alignItems: 'stretch' },
  cartao: { gap: espacamento.xs },
  principal: { flex: 4 },
  coluna: { flex: 3 },
  alerta: { borderColor: cores.perigo },
  rotulo: { ...tipografia.rotulo, color: cores.textoSecundario },
  valor: { ...tipografia.numero, fontSize: 26, lineHeight: 34, color: cores.texto },
  valorPrincipal: { fontSize: 34, lineHeight: 42 },
  valorAlerta: { color: cores.perigo },
  apoio: { ...tipografia.legenda, color: cores.textoSecundario },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', borderRadius: raios.chip },
  textoLink: { ...tipografia.legenda, color: cores.texto, fontWeight: '700', textDecorationLine: 'underline' },
});
