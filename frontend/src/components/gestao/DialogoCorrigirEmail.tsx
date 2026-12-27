import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Botao } from '@/components/ui/Botao';
import { CampoTexto } from '@/components/ui/CampoTexto';
import { Modal } from '@/components/ui/Modal';
import { cores } from '@/theme';
import { emailValido } from '@/utils/validacaoFormularios';

export interface DialogoCorrigirEmailProps {
  /** `null` = fechado. */
  aluno: { id: number; nome: string; email: string } | null;
  aoFechar: () => void;
  /** Devolve null no sucesso (o diálogo fecha) ou a mensagem de erro. */
  aoConfirmar: (id: number, email: string) => Promise<string | null>;
}

/** Corrige o e-mail digitado errado de um aluno que ainda não o confirmou. */
export function DialogoCorrigirEmail({ aluno, aoFechar, aoConfirmar }: DialogoCorrigirEmailProps) {
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    setEmail(aluno?.email ?? '');
    setErro(null);
    // Reinicia só ao abrir ou trocar de aluno (uma recarga não apaga o que foi digitado).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aluno?.id]);

  async function salvar() {
    if (!aluno) return;

    const limpo = email.trim().toLowerCase();

    if (!emailValido(limpo)) {
      setErro('Informe um e-mail válido (ex.: nome@email.com).');

      return;
    }

    setEnviando(true);
    setErro(null);

    const falha = await aoConfirmar(aluno.id, limpo);

    setEnviando(false);

    if (falha) {
      setErro(falha);

      return;
    }

    aoFechar();
  }

  return (
    <Modal
      visivel={aluno !== null}
      titulo="Corrigir e-mail"
      aoFechar={aoFechar}
      testID="dialogo-email"
      rodape={
        <>
          <Botao variante="secundario" larguraTotal={false} onPress={aoFechar}>
            Voltar
          </Botao>
          <Botao larguraTotal={false} carregando={enviando} onPress={salvar} testID="email-salvar">
            Salvar e-mail
          </Botao>
        </>
      }
    >
      {aluno ? <Text style={estilos.resumo}>E-mail de {aluno.nome}. Confira com o aluno, letra por letra.</Text> : null}
      <CampoTexto
        rotulo="E-mail correto"
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={salvar}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        erro={erro}
        testID="email-novo"
      />
    </Modal>
  );
}

const estilos = StyleSheet.create({
  resumo: { color: cores.textoSecundario, fontSize: 14, marginBottom: 16 },
});
