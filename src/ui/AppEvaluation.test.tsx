import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { HistoryStore, PreferencesStore } from '../storage/historyStore';
import { MemoryStorage } from '../test/factories';
import { typeInto } from '../test/simulate';
import type { CodeEvaluator, Evaluation } from '../evaluation/types';

const base: Evaluation = { verdict: 'passed', diagnostics: [], missing: [], failures: [], ms: 12 };

function setup(results: Evaluation[]) {
  const storage = new MemoryStorage();
  const store = new HistoryStore(storage, () => 1_700_000_000_000);
  let resolve: (e: Evaluation) => void = () => {};
  const evaluator: CodeEvaluator = {
    warmUp: vi.fn(),
    evaluate: vi.fn(
      () =>
        new Promise<Evaluation>((r) => {
          resolve = (e) => r(e);
        }),
    ),
  };
  let clock = 0;
  render(
    <App
      store={store}
      prefsStore={new PreferencesStore(storage)}
      now={() => (clock += 200)}
      wallClock={() => 1_700_000_000_000}
      random={() => 0}
      evaluators={{ go: evaluator }}
    />,
  );
  const finishWith = async (code: string) => {
    act(() => typeInto(screen.getByLabelText(/Sua solução em Go/), code));
    fireEvent.keyDown(screen.getByLabelText(/Sua solução em Go/), { key: 'Enter', ctrlKey: true });
  };
  return { store, evaluator, finishWith, settle: (i: number) => act(async () => resolve(results[i]!)) };
}

describe('code evaluation', () => {
  it('warms up while typing, evaluates on finish and stores the verdict', async () => {
    const { store, evaluator, finishWith, settle } = setup([base]);
    fireEvent.click(screen.getByRole('button', { name: /Soma variádica/ }));
    expect(evaluator.warmUp).toHaveBeenCalled();

    await finishWith('func Sum(n ...int) int { return 0 }');
    expect(screen.getByText('Avaliando a solução…')).toBeInTheDocument();
    expect(evaluator.evaluate).toHaveBeenCalledWith(
      'func Sum(n ...int) int { return 0 }',
      expect.objectContaining({ requirements: { funcs: { Sum: 'func(...int) int' } }, tests: expect.stringContaining('checkSolution') }),
    );

    await settle(0);
    expect(screen.getByText('Aprovado')).toBeInTheDocument();
    expect(store.load().sessions[0]).toMatchObject({ code: 'func Sum(n ...int) int { return 0 }', evaluation: { verdict: 'passed', messages: [] } });

    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.getByText('✅ Aprovado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Desafios' }));
    expect(screen.getByText('✓ Resolvido')).toBeInTheDocument();
  });

  it('shows diagnostics with the failing line highlighted', async () => {
    const failed: Evaluation = {
      ...base,
      verdict: 'compile-error',
      diagnostics: [{ line: 2, col: 1, msg: 'declared and not used: x', kind: 'type' }],
    };
    const { store, finishWith, settle } = setup([failed]);
    fireEvent.click(screen.getByRole('button', { name: /Soma variádica/ }));
    // While practising: official documentation for this challenge, opening in a new tab.
    const docs = screen.getByRole('navigation', { name: 'Documentação oficial' });
    const spec = screen.getByRole('link', { name: 'Especificação: parâmetros variádicos (...)' });
    expect(docs).toContainElement(spec);
    expect(spec).toHaveAttribute('href', 'https://go.dev/ref/spec#Passing_arguments_to_..._parameters');
    expect(spec).toHaveAttribute('target', '_blank');
    expect(spec).toHaveAttribute('rel', 'noopener noreferrer');
    await finishWith('package main\nx := 1');
    await settle(0);
    // After a failed evaluation, the same links are offered to fix it.
    expect(screen.getByText(/Para corrigir, veja:/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tour de Go: range' })).toHaveAttribute('href', 'https://go.dev/tour/moretypes/16');
    expect(screen.getByText('Não compila')).toBeInTheDocument();
    expect(screen.getByText('declared and not used: x')).toBeInTheDocument();
    expect(document.querySelector('.code-line--error')).toHaveTextContent('x := 1');
    expect(store.load().sessions[0]?.evaluation).toEqual({ verdict: 'compile-error', messages: ['2:1: declared and not used: x'] });
  });

  it('offers a retry when the evaluator is unavailable and stores nothing', async () => {
    const { store, evaluator, finishWith, settle } = setup([{ ...base, verdict: 'unavailable', error: 'offline' }, base]);
    fireEvent.click(screen.getByRole('button', { name: /Soma variádica/ }));
    await finishWith('x');
    await settle(0);
    expect(screen.getByText('Avaliação indisponível')).toBeInTheDocument();
    expect(store.load().sessions[0]?.evaluation).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar avaliar de novo' }));
    await settle(1);
    expect(evaluator.evaluate).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Aprovado')).toBeInTheDocument();
  });
});

describe('Rust challenges', () => {
  it('switches the list to Rust, warns that the code leaves the device and uses the Rust evaluator', async () => {
    const storage = new MemoryStorage();
    const goEvaluator: CodeEvaluator = { warmUp: vi.fn(), evaluate: vi.fn() };
    const rustEvaluator: CodeEvaluator = {
      notice: 'Sua solução é enviada ao Rust Playground.',
      warmUp: vi.fn(),
      evaluate: vi.fn(async () => ({ ...base, ms: 1500, via: 'pelo Rust Playground' })),
    };
    let clock = 0;
    render(
      <App
        store={new HistoryStore(storage, () => 1_700_000_000_000)}
        prefsStore={new PreferencesStore(storage)}
        now={() => (clock += 200)}
        wallClock={() => 1_700_000_000_000}
        random={() => 0}
        evaluators={{ go: goEvaluator, rust: rustEvaluator }}
      />,
    );
    expect(screen.queryByRole('button', { name: /Pilha genérica/ })).toBeInTheDocument(); // Go list
    fireEvent.click(screen.getByRole('button', { name: 'Rust' }));
    expect(screen.queryByRole('button', { name: /Soma variádica/ })).not.toBeInTheDocument();
    expect(JSON.parse(storage.getItem(PreferencesStore.KEY)!)).toMatchObject({ languageId: 'rust' });

    fireEvent.click(screen.getByRole('button', { name: /Aleatório/ }));
    expect(screen.getByText('Sua solução é enviada ao Rust Playground.')).toBeInTheDocument();
    const input = screen.getByLabelText(/Sua solução em Rust/) as HTMLTextAreaElement;
    act(() => typeInto(input, 'pub fn x() {}'));
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    await act(async () => {});
    expect(rustEvaluator.evaluate).toHaveBeenCalledWith('pub fn x() {}', expect.objectContaining({ tests: expect.stringContaining('mod checks') }));
    expect(goEvaluator.evaluate).not.toHaveBeenCalled();
    expect(screen.getByText('Aprovado')).toBeInTheDocument();
    expect(screen.getByText(/pelo Rust Playground/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
    expect(screen.getByRole('cell', { name: 'FizzBuzz com match' })).toBeInTheDocument();
  });
});
