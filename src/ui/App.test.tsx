import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { HistoryStore, PreferencesStore, STORAGE_KEY } from '../storage/historyStore';
import { MemoryStorage, sessionFrom, typeScript } from '../test/factories';
import { pressDelete, typeInto } from '../test/simulate';
import { KeyboardHeatmap } from './components/KeyboardHeatmap';
import { US_ANSI, VIRTUAL } from '../domain/layouts';

function renderApp(storage = new MemoryStorage()) {
  let clock = 0;
  const store = new HistoryStore(storage, () => 1_700_000_000_000);
  const utils = render(
    <App
      store={store}
      prefsStore={new PreferencesStore(storage)}
      now={() => (clock += 200)}
      wallClock={() => 1_700_000_000_000}
      random={() => 0}
    />,
  );
  return { ...utils, store, storage };
}

const textarea = () => screen.getByLabelText(/Sua solução em Go/) as HTMLTextAreaElement;

describe('App flows', () => {
  it('lists challenges with visible difficulty and filters them', () => {
    renderApp();
    const cards = screen.getAllByRole('button', { name: /Fácil|Médio|Difícil/ });
    expect(cards.length).toBeGreaterThanOrEqual(10);
    fireEvent.click(screen.getByRole('button', { name: 'Difícil' }));
    const hard = screen.getAllByRole('listitem');
    expect(hard.length).toBeGreaterThan(0);
    for (const li of hard) expect(within(li).getByText('Difícil')).toBeInTheDocument();
  });

  it('runs a full session: practice → summary → history', () => {
    const { store } = renderApp();
    fireEvent.click(screen.getByRole('button', { name: /FizzBuzz/ }));

    const input = textarea();
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('autocorrect', 'off');
    expect(input).toHaveAttribute('autocapitalize', 'off');
    expect(input).toHaveAttribute('spellcheck', 'false');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByRole('button', { name: 'Finalizar' })).toBeDisabled();

    act(() => {
      typeInto(input, 'fmt.Printl{');
      pressDelete(input);
      typeInto(input, '(i)');
    });
    expect(screen.getByText(/15 teclas · 1 apag\./)).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });

    expect(screen.getByText('Precisão')).toBeInTheDocument();
    expect(screen.getByText(/Primeira sessão deste desafio/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Mapa de calor/ })).toBeInTheDocument();
    expect(store.load().sessions).toHaveLength(1);
    expect(store.load().sessions[0]).toMatchObject({ challengeId: 'go-fizzbuzz', inputSource: 'physical', languageId: 'go' });

    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.getByRole('heading', { name: 'Evolução' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Mapa acumulado \(1 sessões\)/ })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'FizzBuzz' })).toBeInTheDocument();
  });

  it('restarts with Alt+R and compares with the previous session', () => {
    const storage = new MemoryStorage();
    const prev = sessionFrom(typeScript(['ab', '<', '<', '<']), { challengeId: 'go-fizzbuzz', endedAt: 1 });
    new HistoryStore(storage).add(prev);
    renderApp(storage);
    fireEvent.click(screen.getByRole('button', { name: /FizzBuzz/ }));
    const input = textarea();
    act(() => typeInto(input, 'abc'));
    fireEvent.keyDown(input, { key: 'r', code: 'KeyR', altKey: true });
    expect(input.value).toBe('');
    expect(screen.getByRole('button', { name: 'Finalizar' })).toBeDisabled();

    act(() => typeInto(input, 'func'));
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar' }));
    expect(screen.getByText(/Comparado à sessão anterior/)).toBeInTheDocument();
  });

  it('opens a random challenge with Alt+A', () => {
    renderApp();
    fireEvent.keyDown(window, { key: 'a', code: 'KeyA', altKey: true });
    expect(textarea()).toBeInTheDocument();
  });

  it('lets the user correct the detected input source', () => {
    const { store } = renderApp();
    fireEvent.click(screen.getByRole('button', { name: /FizzBuzz/ }));
    act(() => typeInto(textarea(), 'x'));
    fireEvent.keyDown(textarea(), { key: 'Enter', metaKey: true });
    fireEvent.click(screen.getByRole('button', { name: /corrigir para teclado virtual/ }));
    expect(store.load().sessions[0]?.inputSource).toBe('virtual');
    expect(screen.getByText('Teclado virtual')).toBeInTheDocument();
  });

  it('shows an empty state when there is no history', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.getByText('Nenhuma sessão ainda')).toBeInTheDocument();
  });

  it('warns when stored data is corrupted, and the warning can be dismissed', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '###');
    renderApp(storage);
    expect(screen.getByRole('alert')).toHaveTextContent(/corrompido/);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('clears the history after confirmation', () => {
    const storage = new MemoryStorage();
    new HistoryStore(storage).add(sessionFrom(typeScript(['abc'])));
    const { store } = renderApp(storage);
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar histórico' }));
    expect(store.load().sessions).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar histórico' }));
    expect(store.load().status).toBe('empty');
    expect(screen.getByText('Nenhuma sessão ainda')).toBeInTheDocument();
  });

  it('filters the history by language, with separate speed summaries', () => {
    const storage = new MemoryStorage();
    const history = new HistoryStore(storage);
    history.add(sessionFrom(typeScript(['abc']), { id: 'g', challengeId: 'go-fizzbuzz', endedAt: 1 }));
    history.add(sessionFrom(typeScript(['abcdef'], { step: 50 }), { id: 'r', languageId: 'rust', challengeId: 'rust-fizzbuzz', endedAt: 2 }));
    renderApp(storage);
    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText(/· Rust/)).toBeInTheDocument();
    const filter = screen.getByRole('group', { name: 'Filtrar por linguagem' });
    fireEvent.click(within(filter).getByRole('button', { name: 'Rust' }));
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByRole('cell', { name: /FizzBuzz com match/ })).toBeInTheDocument();
    expect(screen.getByText(/precisão média .* · 1 sessões/)).toBeInTheDocument();
    expect(screen.getByText('Mapa acumulado (1 sessões)')).toBeInTheDocument();
  });

  it('persists the keyboard layout and theme preferences', () => {
    const { storage } = renderApp();
    const select = screen.getByLabelText('Layout do teclado físico') as HTMLSelectElement;
    expect(select.value).toBe('abnt2'); // default
    fireEvent.change(select, { target: { value: 'us-ansi' } });
    fireEvent.click(screen.getByRole('button', { name: /Tema/ }));
    expect(JSON.parse(storage.getItem(PreferencesStore.KEY)!)).toEqual({ physicalLayoutId: 'us-ansi', languageId: 'go', theme: 'dark' });
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('KeyboardHeatmap', () => {
  const stats = { typed: { '{': 4, a: 1 }, deleted: { '{': 2 }, backspace: 2, del: 0 };

  it('switches views and exposes values without relying on colour', () => {
    render(<KeyboardHeatmap stats={stats} layout={US_ANSI} />);
    const bracket = screen.getByRole('button', { name: '{ [: 4 usos' });
    expect(bracket.className).toContain('heat-5');

    fireEvent.click(screen.getByRole('button', { name: 'Mais apagadas' }));
    expect(screen.getByRole('button', { name: '{ [: 2 apagados' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '{ [: 2 apagados' }));
    expect(screen.getByText(/4 caracteres \(4 com Shift/)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Mostrar números'));
    expect(within(screen.getByRole('button', { name: '{ [: 2 apagados' })).getByText('2')).toBeInTheDocument();
  });

  it('renders all panels of the virtual keyboard', () => {
    render(<KeyboardHeatmap stats={stats} layout={VIRTUAL} />);
    expect(screen.getByText('Símbolos (?123)')).toBeInTheDocument();
    expect(screen.getByText('Mais símbolos (=\\<)')).toBeInTheDocument();
  });

  it('lists characters that are not on the layout', () => {
    render(<KeyboardHeatmap stats={{ typed: { 'é': 1 }, deleted: {}, backspace: 0, del: 0 }} layout={US_ANSI} />);
    expect(screen.getByText(/Fora do layout: é \(1\)/)).toBeInTheDocument();
  });
});
