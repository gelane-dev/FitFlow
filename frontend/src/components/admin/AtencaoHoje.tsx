import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Pressionavel } from '@/components/ui/Pressionavel';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { cores, espacamento, raios, tipografia } from '@/theme';
import { formatarNumeroBr } from '@/utils/numeros';

export interface ItemAtencao {
  chave: string;
  rotulo: string;
  /** O que a pessoa faz ao abrir a lista. */
  acao: string;
  total: number | undefined;
  icone: keyof typeof Ionicons.glyphMap;
  /** `perigo`: já passou do prazo; `destaque`: aguarda uma providência. */
  tom: 'perigo' | 'destaque';
  onPress: () => void;
}

/** Faixa "Precisa de atenção": o que exige ação hoje, cada item levando à lista já filtrada. */
export function AtencaoHoje({ itens, carregando }: { itens: ItemAtencao[]; carregando: boolean }) {
  const { ehLargo } = useLarguraTela();
  const carregados = itens.every((item) => item.total !== undefined);
  const tudoEmDia = carregados && itens.every((item) => item.total === 0);

  return (
    <View style={estilos.raiz} testID="painel-atencao">
      <Text style={estilos.titulo} accessibilityRole="header">
        {tudoEmDia ? 'Tudo em dia hoje' : 'Precisa de atenção'}
      </Text>

      <View style={estilos.itens}>
        {itens.map((item) => {
          const pendente = (item.total ?? 0) > 0;
          const cor = !pendente ? cores.textoSecundario : item.tom === 'perigo' ? cores.perigo : cores.primaria;
          const valor = item.total === undefined ? '—' : formatarNumeroBr(item.total, 0);

          return (
            <Pressionavel
              key={item.chave}
              onPress={item.onPress}
              haptico="leve"
              accessibilityRole="button"
              accessibilityLabel={`${item.rotulo}: ${valor}. ${item.acao}`}
              testID={`kpi-${item.chave}`}
              style={[estilos.item, ehLargo ? estilos.itemLargo : estilos.itemEstreito, pendente && { borderColor: cor }]}
            >
              <View style={estilos.topo}>
                {carregando ? (
                  <Skeleton largura={40} altura={32} />
                ) : (
                  <Text style={[estilos.valor, { color: cor }]}>{valor}</Text>
                )}
                <Ionicons name={item.icone} size={20} color={cor} />
              </View>
              <Text style={[estilos.rotulo, !pendente && estilos.rotuloZerado]}>{item.rotulo}</Text>
              <View style={estilos.rodape}>
                <Text style={estilos.acao} numberOfLines={1}>
                  {item.acao}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={cores.textoSecundario} />
              </View>
            </Pressionavel>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { gap: espacamento.md, marginBottom: espacamento.xxl },
  titulo: { ...tipografia.subtitulo, color: cores.texto },
  itens: { flexDirection: 'row', flexWrap: 'wrap', gap: espacamento.md },
  item: {
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raios.cartao,
    padding: espacamento.lg,
    gap: espacamento.xs,
  },
  itemLargo: { flex: 1 },
  itemEstreito: { flexGrow: 1, flexBasis: '45%' },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  valor: { ...tipografia.numero, fontSize: 32, lineHeight: 38 },
  rotulo: { ...tipografia.corpoForte, color: cores.texto },
  rotuloZerado: { color: cores.textoSecundario },
  rodape: { flexDirection: 'row', alignItems: 'center', gap: espacamento.xs },
  acao: { ...tipografia.legenda, color: cores.textoSecundario, flexShrink: 1 },
});
