import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { BotaoGoogle } from '../BotaoGoogle.web';
import { carregarIdentidadeGoogle } from '../identidadeGoogle.web';

jest.mock('../identidadeGoogle.web', () => ({ carregarIdentidadeGoogle: jest.fn() }));

const carregar = carregarIdentidadeGoogle as jest.Mock;

async function medir() {
  await act(async () => {
    fireEvent(screen.getByTestId('botao-google'), 'layout', {
      nativeEvent: { layout: { width: 440 } },
    });
  });
}

it('falha ao carregar o script avisa a tela', async () => {
  carregar.mockRejectedValue(new Error('rede'));
  const aoFalhar = jest.fn();
  await render(<BotaoGoogle aoReceberToken={jest.fn()} aoFalhar={aoFalhar} />);

  await medir();

  expect(aoFalhar).toHaveBeenCalledWith('Não foi possível carregar o login do Google.');
});
