import { StyleSheet, Text, View } from 'react-native';

import { Cartao } from '@/components/ui/Cartao';
import { Pressionavel } from '@/components/ui/Pressionavel';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { cores, espacamento, raios, tipografia } from '@/theme';

export interface NumeroResumo {
  testID: string;
  rotulo: string;
  valor: string;
  onPress?: () => void;
}

export interface ResumoNumerosProps {
  titulo: string;
  numeros: NumeroResumo[];
  carregando?: boolean;
}

/** Vários números lado a lado em um só cartão (contexto, sem pedir ação). */
export function ResumoNumeros({ titulo, numeros, carregando }: ResumoNumerosProps) {
  const { ehLargo } = useLarguraTela();
  // Uma linha no desktop; no celular, três colunas alinhadas.
  const celula = [estilos.numero, ehLargo ? estilos.celulaLarga : estilos.celulaEstreita];
  return (
    <Cartao style={estilos.cartao}>
      <Text style={estilos.titulo} accessibilityRole="header">
        {titulo}
      </Text>
      <View style={estilos.linha}>
        {numeros.map((numero) => {
          const conteudo = (
            <>
              {carregando ? <Skeleton largura={32} altura={26} /> : <Text style={estilos.valor}>{numero.valor}</Text>}
              <Text style={[estilos.rotulo, numero.onPress && estilos.rotuloLink]} numberOfLines={2}>
                {numero.rotulo}
              </Text>
            </>
          );

          return numero.onPress ? (
            <Pressionavel
              key={numero.testID}
              onPress={numero.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${numero.rotulo}: ${numero.valor}. Abrir`}
              testID={numero.testID}
              style={celula}
            >
              {conteudo}
            </Pressionavel>
          ) : (
            <View key={numero.testID} style={celula} testID={numero.testID} accessible accessibilityLabel={`${numero.rotulo}: ${numero.valor}`}>
              {conteudo}
            </View>
          );
        })}
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  cartao: { gap: espacamento.sm, flexGrow: 1 },
  titulo: { ...tipografia.rotulo, color: cores.textoSecundario },
  linha: { flexDirection: 'row', flexWrap: 'wrap' },
  numero: {
    minHeight: 56,
    paddingVertical: espacamento.xs,
    paddingRight: espacamento.sm,
    borderRadius: raios.chip,
  },
  celulaLarga: { flex: 1 },
  celulaEstreita: { width: '33.3%' },
  valor: { ...tipografia.numero, fontSize: 24, lineHeight: 30, color: cores.texto },
  rotulo: { ...tipografia.legenda, color: cores.textoSecundario },
  rotuloLink: { textDecorationLine: 'underline' },
});
