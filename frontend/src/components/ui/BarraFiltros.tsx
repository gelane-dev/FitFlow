import { Ionicons } from '@expo/vector-icons';
import { ReactNode, Ref, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { cores, raios } from '@/theme';

import { Chip } from './Chip';
import { semContornoWeb } from './focoVisivel';
import { useLarguraTela } from './useLarguraTela';
import { Pressionavel } from './Pressionavel';

/** Espera após a última tecla antes de avisar a busca (evita uma requisição por letra). */
export const ESPERA_BUSCA_MS = 300;

export interface FiltroChip {
  valor: string;
  rotulo: string;
}

export interface BarraFiltrosProps {
  /** Chamado ESPERA_BUSCA_MS depois da última alteração do texto. */
  aoBuscar: (texto: string) => void;
  /** Texto inicial da busca. */
  buscaInicial?: string;
  /** Busca aplicada pela tela; quando muda por fora ("Limpar filtros"), o texto do campo acompanha. */
  busca?: string;
  placeholder?: string;
  chips?: FiltroChip[];
  /** `valor` do chip ativo; `null` = nenhum. */
  chipAtivo?: string | null;
  /** Tocar no chip ativo o desmarca (`null`). */
  aoMudarChip?: (valor: string | null) => void;
  testID?: string;
  /** Foco no campo ao montar (tela de atendimento). */
  focoAutomatico?: boolean;
  /** Ref do campo, para devolver o foco a ele. */
  refCampo?: Ref<TextInput>;
  /** Enter/"buscar" no teclado. */
  aoEnviar?: () => void;
  /** Campo mais alto e com texto maior. */
  destaque?: boolean;
}

/** Chips em linhas (telas largas) ou numa faixa que desliza (celular). */
function Fileira({ quebrar, children }: { quebrar: boolean; children: ReactNode }) {
  return quebrar ? (
    <View style={[estilos.chips, estilos.quebra]}>{children}</View>
  ) : (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.chips}>
      {children}
    </ScrollView>
  );
}

/** Busca com espera de 300 ms + chips de filtro (escolha única). */
export function BarraFiltros({
  aoBuscar,
  buscaInicial = '',
  busca,
  placeholder = 'Buscar',
  chips,
  chipAtivo = null,
  aoMudarChip,
  testID,
  focoAutomatico,
  refCampo,
  aoEnviar,
  destaque,
}: BarraFiltrosProps) {
  const [texto, setTexto] = useState(buscaInicial);
  const [focado, setFocado] = useState(false);
  const ultimoEnviado = useRef(buscaInicial);
  const { ehMedio } = useLarguraTela();
  const aoBuscarRef = useRef(aoBuscar);

  useEffect(() => {
    aoBuscarRef.current = aoBuscar;
  });

  useEffect(() => {
    if (busca === undefined || busca === ultimoEnviado.current) return;

    ultimoEnviado.current = busca;
    setTexto(busca);
  }, [busca]);

  useEffect(() => {
    if (texto === ultimoEnviado.current) {
      return;
    }

    const espera = setTimeout(() => {
      ultimoEnviado.current = texto;
      aoBuscarRef.current(texto);
    }, ESPERA_BUSCA_MS);

    return () => clearTimeout(espera);
  }, [texto]);

  return (
    <View style={estilos.raiz} testID={testID}>
      <View style={[estilos.caixa, destaque && estilos.caixaDestaque, focado && estilos.caixaFocada]}>
        <Ionicons name="search-outline" size={18} color={cores.textoTerciario} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder={placeholder}
          placeholderTextColor={cores.textoTerciario}
          selectionColor={cores.primaria}
          cursorColor={cores.primaria}
          style={[estilos.entrada, destaque && estilos.entradaDestaque, semContornoWeb]}
          ref={refCampo}
          autoFocus={focoAutomatico}
          onSubmitEditing={aoEnviar}
          onFocus={() => setFocado(true)}
          onBlur={() => setFocado(false)}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={placeholder}
          testID="filtro-busca"
        />
        {texto ? (
          <Pressionavel
            onPress={() => setTexto('')}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Limpar busca"
            testID="filtro-limpar"
          >
            <Ionicons name="close-circle" size={20} color={cores.textoTerciario} />
          </Pressionavel>
        ) : null}
      </View>

      {chips && chips.length > 0 ? (
        <Fileira quebrar={ehMedio}>
          {chips.map((chip) => (
            <Chip
              key={chip.valor}
              rotulo={chip.rotulo}
              selecionado={chipAtivo === chip.valor}
              onPress={() => aoMudarChip?.(chipAtivo === chip.valor ? null : chip.valor)}
              testID={`filtro-chip-${chip.valor}`}
            />
          ))}
        </Fileira>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { gap: 12, marginBottom: 12 },
  caixa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    backgroundColor: cores.superficieElevada,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: raios.input,
    paddingHorizontal: 14,
  },
  entrada: { flex: 1, minWidth: 0, color: cores.texto, fontSize: 15, paddingVertical: 0, height: 46 },
  caixaDestaque: { minHeight: 60 },
  caixaFocada: { borderColor: cores.primaria },
  entradaDestaque: { fontSize: 18, height: 56 },
  chips: { gap: 8, paddingVertical: 5 },
  quebra: { flexDirection: 'row', flexWrap: 'wrap' },
});
