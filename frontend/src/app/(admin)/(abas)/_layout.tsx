import { Tabs } from 'expo-router';

import { BarraAbas, DefinicaoAba, useOpcoesBarraAbas } from '@/components/ui/BarraAbas';
import { CenaAba } from '@/components/ui/CenaAba';
import { useLarguraTela } from '@/components/ui/useLarguraTela';
import { cores } from '@/theme';

// A chave é o nome do arquivo da aba (Contrato-Gestao, seção Frontend).
const PRINCIPAIS: Record<string, DefinicaoAba> = {
  'admin/index': { rotulo: 'Painel', icone: 'speedometer-outline', iconeAtivo: 'speedometer' },
  'admin/alunos/index': { rotulo: 'Alunos', icone: 'people-outline', iconeAtivo: 'people' },
  'admin/professores/index': { rotulo: 'Equipe', icone: 'people-circle-outline', iconeAtivo: 'people-circle' },
  'admin/financeiro': { rotulo: 'Financeiro', icone: 'cash-outline', iconeAtivo: 'cash' },
};

/** No celular só cabem cinco abas: o restante fica em "Mais". */
const ABAS_CELULAR: Record<string, DefinicaoAba> = {
  ...PRINCIPAIS,
  'admin/perfil': { rotulo: 'Mais', icone: 'ellipsis-horizontal-circle-outline', iconeAtivo: 'ellipsis-horizontal-circle' },
};

/** Seções que no desktop aparecem direto na barra lateral e no celular abrem por "Mais". */
const SECOES: Record<string, DefinicaoAba> = {
  'admin/matriculas': { rotulo: 'Matrículas', icone: 'document-text-outline', iconeAtivo: 'document-text' },
  'admin/planos': { rotulo: 'Planos', icone: 'pricetags-outline', iconeAtivo: 'pricetags' },
  'admin/configuracoes': { rotulo: 'Configurações', icone: 'settings-outline', iconeAtivo: 'settings' },
  'admin/auditoria': { rotulo: 'Auditoria', icone: 'shield-checkmark-outline', iconeAtivo: 'shield-checkmark' },
};

const ABAS_DESKTOP: Record<string, DefinicaoAba> = {
  ...PRINCIPAIS,
  ...SECOES,
  'admin/meu-perfil': { rotulo: 'Perfil', icone: 'person-circle-outline', iconeAtivo: 'person-circle' },
};

export default function AbasAdmin() {
  const posicao = useOpcoesBarraAbas();
  const { ehLargo } = useLarguraTela();

  return (
    <Tabs
      // "Voltar" numa seção aberta por "Mais" precisa retornar para "Mais", não para o Painel.
      backBehavior="history"
      tabBar={(props) => {
        // No celular essas seções são telas cheias, com botão de voltar.
        if (!ehLargo && props.state.routes[props.state.index].name in SECOES) return null;

        return <BarraAbas {...props} abas={ehLargo ? ABAS_DESKTOP : ABAS_CELULAR} />;
      }}
      screenLayout={({ children }) => <CenaAba>{children}</CenaAba>}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: cores.fundo }, ...posicao }}
    >
      {/* A ordem aqui é a ordem da barra lateral. */}
      <Tabs.Screen name="admin/index" />
      <Tabs.Screen name="admin/alunos/index" />
      <Tabs.Screen name="admin/professores/index" />
      <Tabs.Screen name="admin/financeiro" />
      <Tabs.Screen name="admin/matriculas" />
      <Tabs.Screen name="admin/planos" />
      <Tabs.Screen name="admin/configuracoes" />
      <Tabs.Screen name="admin/auditoria" />
      <Tabs.Screen name="admin/perfil" />
      <Tabs.Screen name="admin/meu-perfil" options={{ href: null }} />
    </Tabs>
  );
}
