# Go Typing — treino de digitação de código Go, Rust, TLA+ e Z3

Aplicação React + TypeScript para treinar a movimentação dos dedos, a precisão
e a velocidade digitando código Go, Rust, especificações TLA+ e restrições SMT-LIB para o Z3. O usuário escolhe um desafio, escreve a solução numa área de
texto e, ao final, vê métricas da sessão, um **mapa de calor do teclado** e se a solução está
**correta**. Em Go, o código é verificado com o type checker oficial e testado num interpretador,
tudo dentro do navegador. Em Rust, ele é compilado e testado pelo
[Rust Playground](https://play.rust-lang.org) oficial. Em TLA+, a especificação é analisada e todos os
estados alcançáveis são explorados no navegador, conferindo invariantes, passos permitidos e deadlock. Em Z3, o próprio solver roda no navegador e prova que as restrições do usuário garantem o que o enunciado pede. Funciona com teclado físico (desktop) e com teclado virtual (celular), e
guarda o histórico no navegador (com sincronização opcional entre aparelhos).

**Demo:** https://agaragon.github.io/go-typing-trainer/ (publicada pelo GitHub Actions a cada push em `main`)

---

## Sumário

- [Setup](#setup)
- [Como testar no celular](#como-testar-no-celular)
- [Como usar](#como-usar)
- [Métricas](#métricas)
- [Mapa de calor](#mapa-de-calor)
- [Avaliação da solução](#avaliação-da-solução)
- [Arquitetura](#arquitetura)
- [Sincronização entre aparelhos (Convex)](#sincronização-entre-aparelhos-convex)
- [Como adicionar um desafio](#como-adicionar-um-desafio)
- [Como adicionar outra linguagem](#como-adicionar-outra-linguagem)
- [Decisões de design](#decisões-de-design)
- [Testes e cobertura](#testes-e-cobertura)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

---

## Setup

Requisitos: Node 20+ (testado com Node 22), npm e Go 1.27+ (para gerar o avaliador Go). O
`rustc` (stable) só é preciso para `npm run test:rust`.

```bash
npm ci
npm run build:wasm   # gera public/wasm/goeval.wasm (uma vez, e após mudar go-eval/)
```

Sem o `build:wasm`, o app funciona normalmente e a avaliação de Go aparece como "indisponível". O
avaliador TLA+ não precisa de toolchain: `npm run build:tla` monta `public/tla/spectacle.js` e roda
sozinho antes de `dev`, `build`, `test` e `coverage`. O Z3 também: `npm run build:z3` copia o build
oficial em WebAssembly do pacote `z3-solver` para `public/z3/`.

```bash
npm run dev          # http://localhost:5173
```

| Script | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run dev:host` | idem, exposto na rede local (para testar no celular) |
| `npm test` | testes unitários e de interface (Vitest + Testing Library) |
| `npm run coverage` | testes + relatório de cobertura em `coverage/` (`coverage/index.html`) |
| `npm run typecheck` | checagem de tipos |
| `npm run build:wasm` | compila o avaliador Go para WebAssembly em `public/wasm/` |
| `npm run test:go` | testes do avaliador e de todos os desafios contra as soluções de referência |
| `npm run test:rust` | todos os desafios Rust contra as soluções de referência, com o `rustc` local |
| `npm run build:tla` | monta o interpretador TLA+ (`public/tla/spectacle.js`) a partir de `tla-eval/vendor/` |
| `npm run build:z3` | copia o Z3 em WebAssembly (`z3-solver`, MIT) para `public/z3/` |
| `npm run build` | build de produção em `dist/` |
| `npm run preview` | serve o build (também na rede local) |
| `npx convex dev` | (opcional) publica as funções em `convex/` num deployment de desenvolvimento e grava `VITE_CONVEX_URL` em `.env.local` |

Docker (opcional): `docker build -t go-typing . && docker run -p 8080:80 go-typing`.

## Como testar no celular

1. **Deploy de preview (mais simples):** abra a demo acima no celular. O workflow
   [`ci.yml`](.github/workflows/ci.yml) roda os testes, gera o build e publica no GitHub Pages.
2. **Rede local:** com o celular na mesma rede Wi-Fi do computador, rode `npm run dev:host` e abra
   o endereço `Network:` que o Vite imprime (ex.: `http://192.168.0.10:5173`).
3. **Instalar como app:** no Android/Chrome, toque em **Instalar** no cabeçalho (ou menu ⋮ ▸
   Instalar app); no iPhone/iPad, Safari ▸ Compartilhar ▸ **Adicionar à Tela de Início**. O app
   instalado abre em tela cheia e funciona offline.
4. **Depuração:** Android → `chrome://inspect` no desktop com o cabo USB; iOS → Safari ▸
   Desenvolvedor ▸ [seu iPhone].

Pontos a conferir no celular: o enunciado e a área de texto continuam visíveis com o teclado
aberto (retrato e paisagem), o botão **⇥ Tab** insere tabulação, a sessão é marcada como
"Teclado virtual" e o mapa de calor mostra o layout virtual.

## Como usar

1. **Desafios:** escolha um card (a dificuldade aparece em cada um), filtre por dificuldade ou
   use **Aleatório** (`Alt+A`).
2. **Prática:** o cronômetro começa na **primeira tecla**. A barra inferior mostra, de forma
   discreta, tempo ativo, teclas, apagamentos e precisão (pode ser ocultada).
3. **Resumo:** métricas, comparação com a sessão anterior do mesmo desafio (mesmo tipo de
   entrada), teclas mais problemáticas, sugestão do próximo desafio e o mapa de calor.
4. **Histórico:** melhor velocidade e médias **separadas por tipo de entrada**, mapa de calor
   acumulado (filtrável por tipo de entrada e layout), lista de sessões, exportação em JSON.

Atalhos (desktop — tudo pode ser feito só com o teclado):

| Onde | Atalho | Ação |
| --- | --- | --- |
| Lista | `Tab` / `Enter` | navegar e abrir um desafio (o primeiro card já vem com foco) |
| Lista | `Alt+A` | desafio aleatório (respeita o filtro) |
| Prática | (digitar) | inicia a sessão e o cronômetro |
| Prática | `Ctrl+Enter` / `⌘+Enter` | encerra a sessão |
| Prática | `Alt+R` | reinicia a sessão |
| Prática | `Tab` | insere `\t` (indentação do gofmt) |
| Prática | `Esc` e depois `Tab`, ou `Shift+Tab` | sai da área de texto |
| Resumo | `Enter` | repetir o desafio (botão já focado) |

## Métricas

Todas são calculadas por funções puras em [`src/domain/metrics.ts`](src/domain/metrics.ts) a
partir da sequência de eventos de entrada.

| Métrica | Definição |
| --- | --- |
| **Teclas** | teclas que alteram texto: caracteres digitados + pressões de apagar. Teclas de navegação (setas etc.) não contam, porque o teclado virtual não as tem (ver [comparabilidade](#4-comparabilidade-entre-dispositivos)). |
| **Apagamentos** | pressões de Backspace/Delete (ou apagar do teclado virtual), **inclusive** quando não havia nada para apagar. |
| **Caracteres removidos** | quantos caracteres esses apagamentos removeram (selecionar e apagar remove vários de uma vez). |
| **Correções imediatas / tardias** | um caractere apagado é uma correção *imediata* se no máximo 3 caracteres foram digitados depois dele; caso contrário é *tardia*. |
| **Precisão** | `1 − (imediatas + 1,5 × tardias + apagamentos vazios) / caracteres digitados`, limitada a [0, 1]. Detalhes [abaixo](#3-definição-de-precisão). |
| **Tempo ativo** | soma dos intervalos entre eventos, cada um limitado a 5 s. É a base da velocidade. |
| **Tempo total** | do primeiro ao último evento. |
| **Velocidade** | `cpm` = (digitados − removidos) ÷ minutos ativos; `ppm` = `cpm ÷ 5` (palavra padrão de 5 caracteres). |

## Mapa de calor

- Cada tecla é colorida em 6 níveis discretos (0 = não usada … 5 = mais usada), relativos à tecla
  mais quente da visão atual.
- **Visões:** *Mais usadas* (caracteres produzidos pela tecla + vezes em que foi usada como
  modificador) e *Mais apagadas* (caracteres produzidos pela tecla que depois foram apagados).
- **Acessibilidade:** a cor nunca é o único canal. Cada tecla é um botão com nome acessível
  ("`{ [`: 4 usos"); ao selecionar uma tecla aparecem os valores detalhados; a opção
  **Mostrar números** escreve o valor em cada tecla. A escala de cores também varia em
  luminosidade, não só em matiz.
- **Layouts:** ABNT2 (padrão), US (ANSI) e um teclado virtual genérico (páginas *Letras*, *?123* e
  *=\<*). No resumo, o layout segue o tipo de entrada da sessão; no histórico, pode ser escolhido.
- **Telas pequenas:** o teclado físico (15 teclas por fileira) rola na horizontal em vez de
  encolher as teclas abaixo de um tamanho legível; o teclado virtual cabe na largura do celular.
- O mapa acumulado soma as estatísticas por caractere de todas as sessões filtradas.

## Avaliação da solução

### Go

Ao finalizar, a solução é avaliada em três camadas, **sem servidor**:

| Camada | Executa o código? | O que verifica | Como |
| --- | --- | --- | --- |
| 1. Compila? | Não | sintaxe e tipos, com linha e coluna | `go/parser` + `go/types` (o type checker oficial) |
| 2. Cumpre o enunciado? | Não | assinaturas exigidas (`Reverse: func(string) string`, `Stack.Pop: func() (T, bool)`) e construções exigidas (`go`, `select`, generics…) | consultas sobre a AST e os tipos |
| 3. Está correto? | Sim, isolado | o comportamento, com casos de teste | interpretador [Yaegi](https://github.com/traefik/yaegi) |

Veredito: **Aprovado**, **Não compila**, **Não atende ao enunciado**, **Reprovado nos testes**,
**Tempo esgotado** (laço infinito), **Erro de execução** (panic, deadlock) ou **Avaliação
indisponível** (avaliador não carregou; nada é salvo e dá para tentar de novo).

**Por que não comparar com um gabarito (AST ou VM própria)?** Decidir se dois programas são
equivalentes é indecidível no caso geral (teorema de Rice). Qualquer comparação estrutural reprova
soluções corretas escritas de outro jeito (`strings.Builder` × troca de runas, laço × recursão).
Testes de comportamento aceitam qualquer implementação correta. Em `go-eval/testdata/` há, para cada
desafio, soluções corretas escritas de formas diferentes (`ok_*.go`) e soluções com erros típicos
(`wrong_*.go`, `hang_*.go`, `panic_*.go`); `npm run test:go` garante que os testes aprovam todas
as corretas e reprovam todas as erradas.

**Como roda no navegador:**

- As duas ferramentas são compiladas num único módulo WebAssembly
  ([`go-eval/cmd/goeval`](go-eval/cmd/goeval/main.go)): ~17 MB, **~4 MB com gzip**.
- Ele é baixado só quando um desafio é aberto, enquanto você digita, e o service worker o guarda
  para uso offline.
- Roda num Web Worker ([`public/wasm/eval-worker.js`](public/wasm/eval-worker.js)): a página nunca
  trava. Se os testes passarem de 5 s, o worker é encerrado e recriado. Um deadlock aborta o runtime
  Go do worker, que também é recriado.
- O type checker usa os dados de tipo da biblioteca padrão gerados no build
  (`go-eval/tools/genstdlib`), por isso os imports aceitos são os 18 pacotes que o interpretador
  também conhece (`fmt`, `strings`, `sync`, `context`, `time`, `encoding/json`, `sort`…).

A camada 1 é a autoridade sobre "compila": o Yaegi às vezes aceita código que o compilador real
recusa (por exemplo variável não usada). Os testes só rodam se as camadas 1 e 2 passarem.

**Cada desafio declara** os requisitos no JSON e os testes num arquivo Go:

```go
// src/data/challenges/go-tests/go-reverse-string.go
package main

import "fmt"

func checkSolution() []string { // uma mensagem por expectativa falha
	var f []string
	if got := Reverse("olá"); got != "álo" {
		f = append(f, fmt.Sprintf("Reverse(%q) = %q; esperado %q", "olá", got, "álo"))
	}
	return f
}
```

Os testes são compilados junto com a solução, no mesmo pacote, e o `main` do usuário é ignorado.
O histórico guarda o código digitado e um resumo do veredito (as cinco primeiras mensagens),
que também é sincronizado. A lista de desafios marca os já resolvidos.

**Limites:** testes incompletos podem aprovar código errado (por isso cada desafio tem soluções
erradas de referência); goroutines contam no limite de tempo mas não no de memória; os desafios
pedem funções com assinatura fixa, não programas que imprimem.

### Rust

Rust não dá para avaliar dentro do navegador: o `rustc` não tem versão para WebAssembly que um
celular consiga baixar (os experimentos têm centenas de MB) e não existe um interpretador maduro como o
Yaegi. Saber se o código compila depende do borrow checker e do sistema de traits, que só existem
no compilador de verdade. Por isso a avaliação usa o **Rust Playground oficial**
(`https://play.rust-lang.org/execute`), que aceita chamadas de qualquer site (CORS `*`) e roda
`cargo test` (edição 2024, canal stable).

[`src/evaluation/rustPlayground.ts`](src/evaluation/rustPlayground.ts):

1. **Requisitos no navegador, antes de enviar:** as construções pedidas (`"uses": ["match"]`,
   `["thread::spawn", "mpsc"]`, `["'a"]`) são procuradas no texto sem comentários e strings.
   Palavras casam como palavra inteira (`for` não casa com `format!`). É uma checagem textual,
   porque não há parser de Rust no navegador.
2. **Programa:** a solução e o arquivo de testes do desafio (`rust-tests/<id>.rs`, um
   `#[cfg(test)] mod checks { use super::*; … }`) viram um único `lib.rs`.
3. **Resposta → veredito** (função pura `interpret`, testada com respostas reais capturadas):
   - erro do compilador na solução → **Não compila**, com linha e coluna e a mensagem principal
     do `rustc` (inclusive de borrow checker);
   - erros só no trecho dos testes (a solução compila sozinha, mas falta a função pedida ou a
     assinatura é outra) → **Não atende ao enunciado**;
   - `assert_eq!` que falha nos testes → **Reprovado nos testes**, com "obtido X, esperado Y";
   - panic dentro da solução (`unwrap` em `None`, índice fora da faixa) ou estouro de pilha →
     **Erro de execução**, com a linha;
   - o Playground interrompe a execução em ~10 s → **Tempo esgotado**;
   - sem internet, limite de uso (HTTP 429) ou resposta estranha → **Avaliação indisponível**
     (nada é salvo, dá para tentar de novo).

**O que muda em relação ao Go:**

- **Precisa de internet:** sem conexão, os desafios funcionam para digitação e a avaliação fica
  indisponível até você tentar de novo.
- **O código sai do aparelho:** a tela de prática avisa que a solução vai para o Rust
  Playground. Só o código do exercício é enviado.
- **O serviço é comunitário:** é mantido pelo projeto Rust, sem garantia de disponibilidade, e
  pede uso moderado. O app faz uma chamada por sessão finalizada (ou por clique em "tentar de
  novo"), nunca enquanto você digita. Uma avaliação leva cerca de 1,5 s.

**Garantia dos testes:** em `rust-eval/testdata/<id>/` há soluções de referência cujo prefixo diz
o veredito esperado: `ok_` (aprovado), `wrong_` (reprovado), `cerr_` (não compila),
`badsig_`/`req_` (não atende), `panic_` (erro de execução) e `hang_` (tempo esgotado).
`npm run test:rust` monta cada uma com o mesmo `buildProgram`, roda `rustc --test` localmente
(laço infinito cortado em 5 s) e passa a saída pelo mesmo `interpret` do app. A CI falha se um
desafio aprovar uma solução errada ou reprovar uma correta. Hoje são 43 soluções para 14 desafios.

### TLA+

Em TLA+, a "solução" é uma especificação: o usuário declara as variáveis e escreve `Init` e `Next`.
Comparar o texto com um gabarito reprovaria especificações corretas escritas de outro jeito. Mas,
com constantes pequenas, o conjunto de estados alcançáveis é **finito**, então dá para explorar
todos e conferir propriedades, como faz o TLC. Ao contrário de um programa Go, aqui a pergunta "está
certo?" tem resposta exata para o modelo do desafio.

O TLC oficial é Java e não roda no navegador. A avaliação usa o interpretador em JavaScript do
[Spectacle](https://github.com/will62794/spectacle) (MIT), que usa o parser
[tree-sitter-tlaplus](https://github.com/tlaplus-community/tree-sitter-tlaplus) em WebAssembly. O
autor testa o interpretador comparando o grafo de estados com o do TLC. Tudo roda num Web Worker, sem
internet depois do primeiro uso: são cerca de 430 KB comprimidos, baixados quando um desafio TLA+ é
aberto e guardados pelo service worker.

[`src/evaluation/tla/explore.ts`](src/evaluation/tla/explore.ts):

1. **Sintaxe** (tree-sitter): erro com linha e coluna; se o módulo inteiro não analisa, aponta a
   definição onde o erro começa. Falta de `---- MODULE Nome ----` ou de `====` tem mensagem própria.
2. **Enunciado:** exatamente as `VARIABLES` pedidas (as verificações se referem a elas), as
   definições exigidas (`Init` e `Next` por padrão), tokens obrigatórios (`EXCEPT`, `\E`,
   `UNCHANGED`…, procurados no texto sem comentários e strings), só módulos padrão no `EXTENDS` e
   nenhuma `CONSTANT` (os valores são definidos com `==`, para o modelo ser finito).
3. **Exploração em largura** de todos os estados alcançáveis, conferindo o arquivo de verificações
   do desafio ([`tla-tests/<id>.cfg`](src/data/challenges/tla-tests/), num formato parecido com o
   `.cfg` do TLC):
   - `INIT Nome` — vale em todo estado inicial;
   - `INVARIANT Nome` — vale em todo estado alcançável;
   - `STEP Nome` — vale em todo passo que muda alguma variável (usa `x` e `x'`), para conferir a
     ordem das transições, e não só os estados;
   - `REACHABLE Nome` — algum estado alcançável satisfaz a expressão. Isso barra especificações
     vazias: `Next == FALSE` satisfaz qualquer invariante;
   - deadlock (estado sem sucessor) reprova, a menos que haja `ALLOW_DEADLOCK`;
   - `MAX_STATES n` (padrão 2000) e um tempo limite cortam modelos grandes demais ou infinitos.

Vereditos: **Não compila** (sintaxe ou identificador desconhecido, como no SANY), **Não atende ao
enunciado**, **Reprovado nos testes** com o **contraexemplo** mais curto (a BFS garante) e, num
`STEP`, o passo proibido marcado, **Erro de execução** (por exemplo, um passo que esquece uma
variável: a mensagem sugere `UNCHANGED`) e **Tempo esgotado** (mais estados que o limite).

Na digitação, em TLA+ a tecla Tab insere 2 espaços em vez de `\t`, porque o alinhamento das listas
`/\` e `\/` faz parte da sintaxe.

**Garantia das verificações:** `tla-eval/testdata/<id>/` tem soluções de referência com prefixo
`ok` (aprovada), `wrong_` (reprovada), `cerr_` (não compila) e `req_` (não atende).
[`tla-eval/references.test.ts`](tla-eval/references.test.ts) roda todas com o mesmo avaliador do app,
dentro da suíte normal (`npm test`). Hoje são 60 soluções para 12 desafios, em cerca de 2 s.

**Limitações:** o Spectacle não é o TLC. Ele pode não suportar algum recurso da linguagem, e o
fingerprint de estados é um hash de 32 bits, o que é suficiente para modelos de centenas de estados.
Só propriedades de segurança: liveness e fairness (`<>`, `~>`, `WF_`) ficam de fora. Cada estado
custa alguns milissegundos, por isso os desafios usam modelos pequenos.

### Z3

Em Z3, a solução é um script SMT-LIB: declarações (`declare-const`, `declare-fun`,
`declare-datatypes`), definições (`define-fun`) e restrições (`assert`), terminando em `(check-sat)`.
O Z3 é um provador: em vez de comparar com um gabarito, a avaliação pergunta ao próprio Z3 se a
solução **garante** o que o enunciado pede. Para isso o app usa o build oficial do Z3 em WebAssembly
(pacote [`z3-solver`](https://www.npmjs.com/package/z3-solver), MIT), rodando num Web Worker, sem
servidor e sem internet depois do primeiro uso.

[`src/evaluation/z3/smt.ts`](src/evaluation/z3/smt.ts) monta um único programa: a solução, um
marcador e, depois, cada verificação do desafio entre `(push)` e `(pop)`. As verificações ficam em
[`z3-tests/<id>.cfg`](src/data/challenges/z3-tests/):

- `EXPECT sat|unsat` — a resposta esperada da última `(check-sat)` da solução (padrão `sat`). Em
  desafios de prova, `unsat` é o objetivo: a negação da tese não tem modelo.
- `CHECK Nome` + comandos indentados — roda **com** as restrições do usuário e precisa dar `unsat`.
  Por exemplo, `(assert (not (= x 7)))`: se nenhum modelo das restrições tem `x ≠ 7`, então toda
  solução tem `x = 7`. Isso aceita qualquer forma de escrever as restrições (`x = y + 4` ou
  `x - y = 4`), e também vários desafios com muitas respostas certas (a agenda, a coloração), porque
  confere propriedades e não valores.
- `PROVE Nome` — roda depois de `(reset-assertions)`: só as declarações e definições do usuário
  continuam valendo. Serve para funções (`abs2`, `max3`, `troca`): prova que a função do usuário é
  igual à de referência **para todas as entradas**, e impede que um `(assert false)` passe tudo.

Vereditos: **Não compila** (erro do Z3 com linha e coluna, como parêntese faltando, tipo errado ou
nome não declarado), **Não atende ao enunciado** (falta um símbolo pedido, como `distinct` ou
`forall`, falta `(check-sat)` ou a verificação usa um nome que a solução não definiu), **Reprovado
nos testes** com o **contraexemplo** que o Z3 encontrou (por exemplo, `n = -1` para um `abs2`
errado) e **Tempo esgotado** quando o Z3 responde `unknown` ou não termina.

O Z3 usa threads, e o navegador só libera `SharedArrayBuffer` numa página *cross-origin isolated*.
Quem faz isso é o service worker (veja PWA em [Outras decisões](#outras-decisões)). Se a página ainda
não está isolada, o resultado é "indisponível", pedindo para recarregar.

**Garantia das verificações:** `z3-eval/testdata/<id>/` tem soluções de referência `ok`, `wrong_`,
`cerr_` e `req_`, e [`z3-eval/references.test.ts`](z3-eval/references.test.ts) roda todas com o Z3
de verdade (o mesmo pacote, em Node) e o mesmo código do app, no `npm test`. Hoje são 59 soluções
para 12 desafios, inclusive tentativas de burlar (hipótese `false` numa prova, `forall` trocado por
um valor só).

## Arquitetura

```
src/
├── domain/            # lógica pura: sem React, DOM ou armazenamento
│   ├── types.ts       # Language, Challenge, InputEvent, SessionRecord…
│   ├── metrics.ts     # eventos → métricas; eventos → contagem por caractere
│   ├── layouts.ts     # layouts de teclado como dados; caractere → tecla (+ modificadores)
│   ├── heatmap.ts     # contagem por caractere + layout → contagem por tecla
│   └── progress.ts    # estatísticas por tipo de entrada, comparação, sugestão
├── capture/           # única camada que conhece eventos do DOM
│   ├── textDiff.ts    # diff de uma região entre dois textos
│   └── inputCapture.ts# keydown/beforeinput/input → InputEvent comum
├── storage/
│   └── historyStore.ts# localStorage versionado, migração, dados corrompidos, cota
├── sync/              # sincronização opcional (local-first) com o Convex
│   ├── syncKey.ts     # código de sincronização e links de pareamento
│   ├── merge.ts       # união de históricos; formato remoto
│   ├── remote.ts      # interface RemoteHistory + implementação Convex (HTTP)
│   └── syncService.ts # fila de envio persistente, sync serializado, status
├── evaluation/        # avaliação da solução (independente de React)
│   ├── types.ts       # contrato CodeEvaluator; CheckResult/RunResult do módulo WASM
│   ├── verdict.ts     # Go: função pura verificação + testes → veredito
│   ├── workerEvaluator.ts # Go: Web Worker, tempo limite, recriação após travar
│   ├── rustPlayground.ts  # Rust: requisitos, programa, Playground, resposta → veredito
│   └── tla/               # TLA+: tudo no navegador
│       ├── checks.ts      # arquivo de verificações (INIT/INVARIANT/STEP/REACHABLE…)
│       ├── explore.ts     # sintaxe, requisitos, BFS dos estados, contraexemplos
│       ├── engine.ts      # tipos do Spectacle e do tree-sitter; carregamento
│       ├── tla.worker.ts  # Web Worker (carrega public/tla/ no primeiro uso)
│       └── tlaEvaluator.ts# lado do app (usa jobWorker.ts: fila, tempo limite, worker novo após falha)
│   ├── jobWorker.ts       # avaliador genérico sobre um Web Worker (TLA+ e Z3)
│   └── z3/                # Z3: tudo no navegador
│       ├── smt.ts         # verificações (EXPECT/CHECK/PROVE), programa, saída do Z3 → veredito
│       ├── z3.worker.ts   # Web Worker com o Z3 oficial (carrega public/z3/ no primeiro uso)
│       ├── z3Evaluator.ts # lado do app; pede para recarregar se a página não está isolada
│       └── nodeZ3.ts      # o mesmo Z3 em Node, para os testes
├── data/              # desafios e linguagens como dados + carregador validado
│   ├── languages.json
│   ├── challenges/go.json      # enunciado, dificuldade, requisitos
│   ├── challenges/go-tests/    # um arquivo de testes Go por desafio
│   ├── challenges/rust.json    # idem para Rust
│   ├── challenges/rust-tests/  # um módulo #[cfg(test)] por desafio
│   ├── challenges/tla.json     # idem para TLA+
│   ├── challenges/tla-tests/   # um arquivo de verificações .cfg por desafio
│   ├── challenges/z3.json      # idem para Z3 (SMT-LIB)
│   ├── challenges/z3-tests/    # verificações EXPECT/CHECK/PROVE por desafio
│   └── catalog.ts
└── ui/                # React: telas, componentes, hooks

go-eval/               # avaliador em Go, compilado para WebAssembly
├── check/             # camadas 1 e 2: go/parser + go/types, requisitos
├── run/               # camada 3: Yaegi com uma biblioteca padrão reduzida
├── cmd/goeval/        # ponto de entrada WASM (goCheck, goRun)
├── challenges/        # testa cada desafio contra as soluções de referência
├── testdata/<id>/     # soluções ok_/wrong_/hang_/panic_ por desafio
└── tools/genstdlib/   # gera os dados de tipo da biblioteca padrão

rust-eval/             # verificação dos desafios Rust com o rustc local (npm run test:rust)
├── references.check.ts
└── testdata/<id>/     # soluções ok_/wrong_/cerr_/badsig_/req_/hang_/panic_ por desafio

tla-eval/              # interpretador TLA+ e verificação dos desafios TLA+
├── vendor/            # Spectacle (eval.js), lodash e hash-sum, com as licenças (MIT)
├── bundle.mjs         # vendor/ → public/tla/spectacle.js (npm run build:tla)
├── references.test.ts # cada desafio contra as soluções de referência
└── testdata/<id>/     # soluções ok/wrong_/cerr_/req_ por desafio

z3-eval/               # Z3: cópia do build oficial e verificação dos desafios
├── copy.mjs           # node_modules/z3-solver → public/z3/ (npm run build:z3)
├── references.test.ts # cada desafio contra as soluções de referência, com o Z3 de verdade
└── testdata/<id>/     # soluções ok/wrong_/cerr_/req_ por desafio (.smt2)

public/tla/            # tree-sitter.js + .wasm e a gramática TLA+ (MIT), servidos como estão
```

Backend opcional em [`convex/`](convex/): `schema.ts` (tabela `sessions`) e `sessions.ts`
(`list`, `upsert`, `clear`).

Fluxo:

```
DOM events ──► capture (InputCapture) ──► InputEvent[] ──► domain (metrics, charStats)
                                                              │
                         ui (Practice/Summary/History) ◄──────┤
                                                              ▼
                                         storage (HistoryStore: SessionRecord)
                                                              │ outbox / merge
                                                              ▼
                                         sync (SyncService) ◄──► Convex (opcional)
```

As dependências apontam para dentro: `ui` usa `capture`, `domain` e `storage`; `capture` e
`storage` usam apenas os *tipos* de `domain`; `domain` não depende de ninguém. As funções de
`domain` recebem eventos com tempos e devolvem números, por isso são testadas sem DOM e valem
igualmente para eventos vindos do desktop e do celular.

## Sincronização entre aparelhos (Convex)

Opcional: sem a variável `VITE_CONVEX_URL`, o app é 100% local, como antes.

**Como funciona para o usuário:** em **Histórico ▸ Sincronização entre aparelhos** aparece um
link do tipo `…/#sync=<código>`. Abrir esse link em outro aparelho (ou colar o código no campo
*Conectar*) faz os dois compartilharem o mesmo histórico. Um ícone no cabeçalho mostra o estado
(☁ sincronizado, ⟳ sincronizando, ⚠ erro).

**Desenho (local-first):**

- O `localStorage` continua sendo a fonte da interface: o app abre instantaneamente e funciona
  offline.
- Cada sessão nova ou editada entra numa **fila de envio persistida** (`go-typing-trainer:sync`),
  então nada se perde se a internet cair ou a aba fechar antes do envio.
- `sync()` = esvazia a fila (`upsert`, idempotente) → baixa tudo (`list`) → **une por `id`**.
  Sessões só são criadas, nunca alteradas, exceto pela correção do tipo de entrada; nesse caso
  vence a edição mais recente (`updatedAt`). Sincronizações concorrentes são serializadas.
- Sincroniza ao abrir o app, ao terminar ou corrigir uma sessão, ao voltar a ficar online e no
  botão *Sincronizar agora*. *Apagar histórico* apaga também a cópia na nuvem; se ela não puder
  ser apagada, nada é apagado.
- **Identidade sem login:** o código tem 26 caracteres aleatórios (~134 bits), impossível de
  adivinhar. Funciona como uma senha: quem tem o link lê e grava naquele histórico. Para dados de
  treino de digitação, a troca simplicidade × segurança vale a pena. Se o app virar multiusuário,
  dá para trocar por Convex Auth sem mudar a interface `RemoteHistory`.
- No servidor, `charStats` é guardado como JSON em texto, porque as chaves são caracteres
  arbitrários (`{`, espaço, `\n`) que não são nomes de campo válidos no Convex. As funções
  validam o formato e o tamanho dos argumentos.

**Configuração local:**

```bash
npx convex dev
```

Na primeira vez, ele faz login no navegador, cria ou escolhe o projeto, publica as funções num
deployment de desenvolvimento e grava `VITE_CONVEX_URL` em `.env.local`. Deixe-o rodando junto com
`npm run dev`.

**Produção (GitHub Pages):** crie uma *Production Deploy Key* no painel do Convex (Settings ▸
Deploy Keys) e salve-a no repositório como secret `CONVEX_DEPLOY_KEY`. A cada push em `main`, a CI
roda `npx convex deploy --cmd 'npm run build'`, que publica as funções em produção e gera o site já
apontando para elas. Sem o secret, o site é publicado no modo local.

## Como adicionar um desafio

Edite [`src/data/challenges/go.json`](src/data/challenges/go.json) (ou `rust.json`) e acrescente um objeto:

```json
{
  "id": "go-mutex-counter",
  "title": "Contador com Mutex",
  "difficulty": "medium",
  "prompt": "Implemente type Counter struct { mu sync.Mutex; n map[string]int } …",
  "symbols": ["{", "}", "[", "]", "*", "&", ":="],
  "requirements": { "funcs": { "Counter.Inc": "func(string)" }, "uses": ["defer"] },
  "docs": [
    { "title": "pkg.go.dev: sync.Mutex", "url": "https://pkg.go.dev/sync#Mutex" },
    { "title": "Especificação: instrução defer", "url": "https://go.dev/ref/spec#Defer_statements" }
  ]
}
```

- `id` precisa ser **único e estável**: é a chave usada no histórico (renomear um id "órfã" as
  sessões antigas, que continuam aparecendo como "(removido)").
- `difficulty`: `easy`, `medium` ou `hard`.
- `symbols`: símbolos que o desafio exercita; aparecem no card e alimentam a sugestão de próximo
  desafio.
- `docs`: links para a documentação oficial que ajuda naquele desafio (especificação e Tour de Go,
  pkg.go.dev, o Livro e a documentação da `std` de Rust, os materiais do Lamport e os exemplos
  oficiais de TLA+). Aparecem embaixo do enunciado e de novo no resumo quando a solução é
  reprovada; abrem numa aba nova, para não perder a sessão. Só `https` é aceito, e um teste exige
  pelo menos dois links de domínios oficiais por desafio.
- `requirements` (opcional): assinaturas (sem nomes de parâmetros; métodos como `Tipo.Metodo`) e
  construções que a solução precisa ter.

Para a avaliação, crie `src/data/challenges/go-tests/<id>.go` com `func checkSolution() []string`
e, em `go-eval/testdata/<id>/`, pelo menos uma solução correta (`ok_*.go`) e uma errada
(`wrong_*.go`). Rode `npm run test:go`: ele falha se os testes reprovarem uma solução correta ou
aprovarem uma errada. Um desafio sem arquivo de testes fica só como treino de digitação.

Em Rust: os testes ficam em `src/data/challenges/rust-tests/<id>.rs` (copie um existente: um
`#[cfg(test)] mod checks` com `#[test]` e `assert_eq!(…, "contexto")`), as soluções de referência em
`rust-eval/testdata/<id>/` e a verificação é `npm run test:rust`. Em `requirements`, só `uses` vale
(tokens procurados no texto).

Em TLA+: as verificações ficam em `src/data/challenges/tla-tests/<id>.cfg` (veja o formato em
[Avaliação da solução → TLA+](#tla)), as soluções de referência em `tla-eval/testdata/<id>/` e a
verificação roda no `npm test`. Em `requirements`, `vars` lista as `VARIABLES` exatas, `defs` as
definições obrigatórias (padrão `Init` e `Next`) e `uses` os tokens.

Em Z3: as verificações ficam em `src/data/challenges/z3-tests/<id>.cfg` (formato em
[Avaliação da solução → Z3](#z3)), as soluções de referência (`.smt2`) em `z3-eval/testdata/<id>/` e a
verificação roda no `npm test`. Em `requirements`, só `uses` vale (símbolos procurados no texto sem
comentários e strings).

Nenhum código muda. O carregador ([`catalog.ts`](src/data/catalog.ts)) valida cada entrada e
recusa ids duplicados, e um teste garante que o catálogo continua válido.

## Como adicionar outra linguagem

A linguagem é um conceito explícito do modelo (`Language`, `Challenge.languageId`,
`SessionRecord.languageId`). Rust, TLA+ e Z3 entraram exatamente por este caminho:

1. Uma entrada em [`languages.json`](src/data/languages.json):
   `{ "id": "rust", "name": "Rust", "tabSize": 4, "focusSymbols": ["::", "->", …] }`.
2. `src/data/challenges/<id>.json` e a pasta de testes `<id>-tests/`, registrados em
   `CHALLENGE_FILES` ([`catalog.ts`](src/data/catalog.ts)).
3. Para avaliar soluções, uma implementação de `CodeEvaluator` (`src/evaluation/types.ts`)
   registrada em `main.tsx` (`evaluators.rust = new PlaygroundEvaluator()`). O `notice` opcional do
   avaliador aparece na tela de prática. Sem avaliador, os desafios funcionam só como treino de
   digitação. TLA+ usa `evaluators.tla = browserTlaEvaluator()` e Z3 usa
   `evaluators.z3 = browserZ3Evaluator()`.
4. Se a indentação faz parte da sintaxe, `"indentWithSpaces": true` faz a tecla Tab inserir espaços
   (até o próximo múltiplo de `tabSize`), como em TLA+.

A interface se adapta sozinha: com mais de uma linguagem, a lista de desafios ganha o seletor (a
escolha fica nas preferências e vale também para "Aleatório" e para o atalho do app instalado), e o
histórico ganha um filtro por linguagem. As velocidades do resumo seguem esse filtro, porque digitar
Rust e Go não é comparável. A sugestão de próximo desafio fica na mesma linguagem.

Nada em métricas, captura, mapa de calor, persistência ou sincronização mudou: eles trabalham com
caracteres e eventos, não com linguagens. O histórico existente continuou válido porque toda sessão
já gravava `languageId: "go"`, e os ids de desafio são globais (prefixos `go-`, `rust-`, `tla-` e `z3-`),
então não colidem.

---

## Decisões de design

### 1. Captura de entrada entre plataformas

**Problema:** em teclados virtuais (Android/Gboard, por exemplo), `keydown` costuma vir com
`key: "Unidentified"` e `keyCode: 229`. Já o iOS envia valores reais de tecla também no teclado
virtual. `keydown` não serve, portanto, para saber *o que* foi digitado.

**Solução:** um único caminho de código para as duas plataformas, em
[`inputCapture.ts`](src/capture/inputCapture.ts):

| Evento | Uso |
| --- | --- |
| `beforeinput` | **intenção** (`inputType`) e *snapshot* do valor antes da mudança. Também bloqueia colar/arrastar/desfazer e detecta um apagar **sem efeito** (cursor no início): nesse caso o navegador não dispara `input`, mas a tentativa de correção precisa contar. |
| `input` | **efeito**: diff entre o snapshot e o valor novo ([`textDiff.ts`](src/capture/textDiff.ts)) devolve exatamente o que saiu e o que entrou, e onde. Isso funciona mesmo quando o teclado reescreve a palavra inteira numa composição (`fun` → `func` vira "inseriu `c`"). A posição do cursor desfaz a ambiguidade com caracteres repetidos. |
| `keydown` | apenas `Tab`/`Esc` e uma **dica de origem** (tecla identificada ou não). |

Tudo vira um `InputEvent` comum: `insert { t, text, pos, source }` ou
`delete { t, text, pos, direction, source }`. Selecionar e digitar por cima gera `delete` +
`insert`.

**Origem (físico × virtual)**, por evento: sem `keydown` identificado logo antes → virtual;
`keydown` identificado, mas em tela de toque com o *visual viewport* encolhido (teclado na tela
aberto, caso do iOS) → virtual; senão → físico (inclui teclado Bluetooth no tablet). A sessão
recebe a origem majoritária, e o resumo permite **corrigir** a detecção com um clique.

**Tab:** como é código, `Tab` insere `\t` (o que o gofmt usa). A decisão foi consciente: para
não prender o foco, `Esc` seguido de `Tab`, ou `Shift+Tab`, sai do campo (o mesmo padrão do
CodeMirror e do VS Code), e isso aparece na ajuda da tela. No celular, que não tem tecla Tab,
há um botão **⇥ Tab**.

**Interferência do navegador:** `autocomplete`, `autocorrect`, `autocapitalize` desligados,
`spellcheck=false`, `writingsuggestions=false`, atributos que desligam o Grammarly, colar
bloqueado e fonte de 16 px (evita o zoom automático do iOS).

### 2. Mapa de calor: caractere → tecla

- Layouts são **dados** ([`layouts.ts`](src/domain/layouts.ts)): painéis → fileiras → teclas,
  cada tecla com os caracteres da camada base e da camada com Shift. Um painel pode exigir
  "teclas de acesso" (`via`), que é como o teclado virtual chega a `?123` e `=\<`.
- `buildCharMap(layout)` gera `caractere → { tecla, modificadores }` a partir desses dados.
- **Caracteres com Shift (`{`, `&`, `*`) contam para ambas:** a tecla base recebe o uso (e
  guarda quantos vieram com modificador) e o **Shift** recebe um uso como modificador. O motivo é
  que os dois dedos se moveram; para treino, interessa saber que `[`/`{` é difícil *e* quanto o
  mindinho trabalha no Shift. No teclado virtual vale o mesmo para trocas de página: `{` conta
  para `{` e para `?123` e `=\<`, o que mostra o custo real de símbolos no celular.
- Os apagamentos são atribuídos à tecla que **produziu o caractere apagado**, não ao Backspace
  (o Backspace tem contagem própria).
- **ABNT2 × US:** não dá para descobrir o layout físico pelo navegador de forma confiável
  (`navigator.keyboard.getLayoutMap()` só existe no Chromium e não diz o nome do layout).
  Por isso o usuário escolhe ABNT2 (padrão) ou US no cabeçalho, e **o histórico guarda contagens por
  caractere, não por tecla**. Trocar o layout reprojeta todo o histórico sem perder nada. Teclas
  mortas do ABNT2 (`` ` ``, `^`, `~`) são atribuídas à tecla morta.
- Caracteres que não existem no layout aparecem como "Fora do layout".

### 3. Definição de precisão

Sem uma solução de referência, a única evidência de erro é o próprio usuário **apagar**. Premissa:
todo caractere apagado foi um erro.

```
erros    = correções imediatas + 1,5 × correções tardias + apagamentos vazios
precisão = clamp(1 − erros / caracteres digitados, 0, 1)
```

- Para saber *quando* cada caractere foi digitado, `computeMetrics` simula o documento: cada
  caractere guarda o número da inserção que o criou. Ao ser apagado, mede-se quantos caracteres
  foram digitados depois dele.
- **Correção imediata (≤ 3 caracteres depois) pesa 1; tardia pesa 1,5.** Um erro notado só
  muito depois custa mais (o usuário precisa voltar com o cursor, e o erro "sobreviveu"). Segurar
  Backspace para apagar a palavra que acabou de digitar conta como imediato.
- **Apagamento vazio** (Backspace sem nada para apagar) conta 1: é um gesto de correção.
- Casos extremos: sessão vazia → 1 (neutra, e não pode ser salva); só apagamentos → 0.

**Limitações:** (a) um erro não corrigido é invisível; (b) apagar algo correto para reescrever
"de outro jeito" (refatorar) conta como erro; (c) os parâmetros (3 caracteres, peso 1,5) são
heurísticos e estão em `DEFAULT_METRICS_OPTIONS`; (d) diferenças de autocorreção entre teclados
virtuais podem gerar substituições que contam como apagamento.

### 4. Comparabilidade entre dispositivos

Digitar no celular é estruturalmente diferente (dois polegares, troca de página para símbolos).
**Não normalizamos**, porque qualquer fator seria arbitrário. **Separamos**:

- toda sessão grava `inputSource`;
- melhor velocidade, médias e precisão no histórico são exibidas **por tipo de entrada**;
- a comparação "vs. sessão anterior" só usa sessões do **mesmo desafio e mesmo tipo de entrada**;
- o mapa acumulado pode ser filtrado por tipo de entrada e projetado no layout correspondente.

"Teclas" só conta teclas que mudam texto, porque o teclado virtual não tem setas nem Home/End e
o número precisa significar a mesma coisa nos dois casos.

### 5. Início e fim do cronômetro

- **Começa na primeira tecla**, não ao abrir o desafio: ler o enunciado não é digitar.
- **Termina** em *Finalizar* (`Ctrl+Enter`). O tempo total vai do primeiro ao último evento.
- **Pausas longas e segundo plano:** a velocidade usa o *tempo ativo*, em que cada intervalo entre
  eventos é limitado a 5 s. Uma pausa para pensar ou o app ir para segundo plano no celular vale
  no máximo 5 s, sem precisar escutar `visibilitychange`: a regra é a mesma para qualquer origem e
  é uma função pura e testável. O tempo total (sem limite) também é mostrado.

### 6. Modelagem dos dados e extensibilidade

```ts
Language      { id, name, tabSize, focusSymbols }
Challenge     { id, languageId, title, prompt, difficulty, symbols }
SessionRecord { id, languageId, challengeId, startedAt, endedAt, inputSource, layoutId,
                metrics: SessionMetrics, charStats: { typed, deleted, backspace, del } }
```

- **O que guardar:** métricas finais **e contagens por caractere**, **não** a sequência completa
  de eventos. As contagens bastam para reconstruir o mapa de calor em qualquer layout e mantêm
  cada sessão em ~1–2 KB, contra dezenas de KB com os eventos. O preço é não poder recalcular
  métricas se a fórmula mudar. Por isso as métricas já calculadas ficam gravadas e a versão do
  esquema permite migrar.
- **Nuvem:** opcional, via Convex; ver [Sincronização](#sincronização-entre-aparelhos-convex).
  O `localStorage` continua sendo o armazenamento primário.
- **`localStorage` × `IndexedDB`:** `localStorage`, porque o volume é pequeno (limite de 1000
  sessões ≈ 1–2 MB), a API é síncrona e simples de testar, e funciona em todos os navegadores
  atuais. Se um dia guardarmos eventos brutos, a interface de `HistoryStore` permite trocar
  para IndexedDB sem tocar no resto.
- **Versionamento:** envelope `{ version, sessions }`. `migrate()` atualiza versões antigas (a
  v1, de antes de existirem linguagens, ganha `languageId: "go"` e `layoutId: "us-ansi"`). Dados
  de uma versão **mais nova** nunca são sobrescritos: o app avisa e não salva.
- **Dados corrompidos:** JSON inválido ou com formato errado é copiado para
  `go-typing-trainer:history:corrupt:<timestamp>` e o app começa um histórico novo com um aviso.
  Sessões inválidas isoladas são descartadas, e as válidas são mantidas (status "partial").
- **Limite de espaço:** no `QuotaExceededError`, descarta os 10% mais antigos e tenta de novo, para
  que a sessão nova não se perca. Há também um teto de 1000 sessões. Se o armazenamento estiver
  indisponível (modo privado restrito), o app funciona só em memória e avisa.
- **Segunda linguagem:** ver [acima](#como-adicionar-outra-linguagem). Como `languageId` existe
  desde a primeira versão, nada no histórico quebra.

### Outras decisões

- **Sem roteador:** quatro telas controladas por estado em `App.tsx`. Menos dependências; o
  estado de uma sessão em andamento não deve sobreviver a uma navegação acidental.
- **Layout móvel com teclado aberto:** o iOS não redimensiona o *layout viewport* quando o teclado
  abre. A tela de prática usa a altura do **visual viewport** (variável CSS `--app-height`) e entra
  em modo compacto (cabeçalho escondido, enunciado limitado e rolável) quando a altura visível fica
  pequena. O Chrome Android recebe também `interactive-widget=resizes-content`.
- **PWA (instalável e offline):**
  - Manifesto com ícones PNG 192/512, ícone *maskable* para Android e atalhos ("Desafio aleatório",
    "Histórico") no ícone instalado. Para iOS, `apple-touch-icon` e as metatags `apple-mobile-web-app-*`.
  - Botão **Instalar** no cabeçalho: no Chrome/Edge/Android abre o diálogo do navegador
    (`beforeinstallprompt`); no iPhone/iPad, que não tem essa API, explica o caminho
    Compartilhar ▸ Adicionar à Tela de Início. Some quando o app já está instalado.
  - Service worker ([`public/sw.js`](public/sw.js)): na instalação, guarda o app inteiro (HTML,
    JS/CSS, ícones), então o app abre offline já depois da primeira visita. A lista de arquivos e a
    versão do cache são geradas no build ([`pwa/precache.ts`](pwa/precache.ts)); cada deploy cria um
    cache novo e apaga o antigo. Páginas e os avaliadores (`wasm/`, `tla/` e `z3/`, sem hash no nome)
    usam *network-first*; o resto usa *cache-first*. Os avaliadores (17 MB o de Go, 1 MB o de TLA+,
    40 MB o de Z3) não entram no pré-cache: são guardados na primeira vez que um desafio da linguagem
    é aberto.
  - O service worker também acrescenta os cabeçalhos COOP/COEP a toda resposta do próprio site,
    porque o GitHub Pages não deixa configurá-los. Eles deixam a página *cross-origin isolated*, a
    única forma de o navegador liberar `SharedArrayBuffer`, que as threads do Z3 exigem. Na primeira
    visita a página carregou antes do service worker existir, então ela recarrega uma vez quando ele
    assume (se o usuário ainda não começou a digitar). Tudo o que o app carrega é do próprio site; o
    Convex e o Rust Playground são acessados com CORS, que o COEP permite.
  - Os ícones vêm de [`pwa/icon.svg`](pwa/icon.svg) e [`pwa/icon-maskable.svg`](pwa/icon-maskable.svg),
    desenhados só com formas, sem depender de fontes; os PNGs foram gerados com `rsvg-convert`.
- **Tema claro/escuro:** segue o sistema, com alternância manual (auto → escuro → claro).

## Testes e cobertura

```bash
npm run coverage
```

333 testes em 25 arquivos (Vitest), mais os testes Go do avaliador (`npm run test:go`) e os desafios
Rust contra o `rustc` (`npm run test:rust`), cobrindo:

| Área | Arquivo | Destaques |
| --- | --- | --- |
| Métricas | `domain/metrics.test.ts` | sessão vazia, sem apagamentos, só apagamentos, correções imediatas × tardias, pausas, posições fora de faixa |
| Mapa de calor e layouts | `domain/heatmap.test.ts` | Shift conta para base e modificador, ABNT2, páginas do teclado virtual, todos os caracteres ASCII de Go mapeados em todos os layouts |
| Progresso | `domain/progress.test.ts` | estatísticas por origem, sessão anterior comparável, sugestão |
| Captura | `capture/*.test.ts` | teclado físico, Android (`Unidentified`), iOS (tecla real + teclado aberto), composição, Tab/Esc, colar bloqueado, apagar vazio |
| Persistência | `storage/historyStore.test.ts` | ida e volta, corrompido, parcial, migração v1, versão mais nova, cota, teto |
| Sincronização | `sync/*.test.ts`, `ui/AppSync.test.tsx` | dois aparelhos com o mesmo código, fila offline que sobrevive a recarregar, sync serializado, pareamento por link `#sync=` e por código colado, erro de rede, apagar na nuvem, chamadas ao Convex (servidor falso em memória) |
| Catálogo | `data/catalog.test.ts` | ≥ 10 desafios por linguagem, símbolos de Go, Rust e TLA+, links oficiais, validação, segunda linguagem só com dados |
| Avaliação | `evaluation/*.test.ts`, `ui/AppEvaluation.test.tsx` | todos os vereditos, tempo limite e recriação do worker, deadlock, avaliador indisponível e nova tentativa, linha com erro destacada, veredito salvo |
| Avaliação Rust | `evaluation/rustPlayground.test.ts` | respostas reais do Playground (teste falhando, erro de compilação, tempo esgotado, estouro de pilha), panic na solução × no teste × em thread criada pela solução, erro só nos testes → enunciado, requisitos textuais, offline, HTTP 429 |
| Desafios (Rust) | `rust-eval/references.check.ts` | cada desafio contra 43 soluções de referência com o `rustc` local |
| Avaliação TLA+ | `evaluation/tla/*.test.ts` | interpretador real em Node: contraexemplo mais curto, passo proibido, estado inicial, alcançabilidade, deadlock, limite de estados e de tempo, posição de erros de sintaxe, identificador desconhecido, variável esquecida, requisitos; arquivo de verificações; worker falso (indisponível, nova tentativa, tempo limite) |
| Desafios (TLA+) | `tla-eval/references.test.ts` | cada desafio contra 60 soluções de referência |
| Avaliação Z3 | `evaluation/z3/*.test.ts` | formato das verificações, programa enviado ao Z3, erros com linha e coluna, resposta errada, `unknown` → tempo esgotado, contraexemplo, nome não declarado, página não isolada, worker que não responde |
| Desafios (Z3) | `z3-eval/references.test.ts` | cada desafio contra 59 soluções de referência, com o Z3 real em Node |
| Desafios (Go) | `go-eval/challenges`, `check`, `run` | cada desafio contra 36 soluções de referência (corretas de formas diferentes, erradas, laço infinito, panic), diagnósticos, imports, requisitos |
| PWA | `ui/hooks/useInstallPrompt.test.tsx`, `pwa/precache.test.ts` | diálogo de instalação aceito e recusado, instruções no iOS e iPadOS, já instalado, atalhos do manifesto, lista de pré-cache e versão que muda com o conteúdo |
| Interface | `ui/App.test.tsx`, `ErrorBoundary.test.tsx` | fluxo completo prática → resumo → histórico, atalhos, reinício, aleatório, correção da origem, estados vazio e de erro, preferências, mapa de calor acessível |

Cobertura atual: ~95% das linhas no total, ~99% em `domain`, 100% das linhas em `capture` e `sync`. O
`vite.config.ts` define limites mínimos por pasta, mais altos para a lógica pura, e a CI falha se
algum deles não for atingido. O relatório HTML fica em `coverage/index.html` e é publicado como
artefato da CI.

## Limitações e próximos passos

- A avaliação depende de testes escritos à mão; testes incompletos podem aprovar código errado.
- A avaliação de Rust depende do Rust Playground: precisa de internet e de o serviço estar no ar.
  Os requisitos de Rust são checados no texto, não numa AST.
- O Z3 tem ~9 MB comprimidos (40 MB descomprimidos), baixados na primeira vez que um desafio Z3 é
  aberto, e exige a página isolada (veja PWA). Em aparelhos com pouca memória pode não carregar. O
  tempo limite do Z3 é por `(check-sat)`; um problema que o Z3 não decide vira "Tempo esgotado".
- A avaliação de TLA+ usa o interpretador do Spectacle, não o TLC: só propriedades de segurança,
  modelos pequenos, e ainda não há uma verificação na CI que compare o resultado das soluções de
  referência com o do TLC.
- O avaliador tem ~4 MB (gzip), baixados na primeira vez que um desafio é aberto; testado no
  Chromium (desktop), ainda não no Safari/iOS.
- A detecção de origem é heurística; por isso existe a correção manual no resumo.
- Alguns teclados Android não disparam `beforeinput` ao apagar com o campo vazio; nesse caso o
  apagamento vazio não é contado.
- O layout virtual é genérico: as posições exatas variam entre Gboard, SwiftKey e iOS, mas o
  número de trocas de página até cada símbolo, que é o que importa para o treino, é parecido.
- A sincronização não é em tempo real: um aparelho só vê sessões novas do outro na próxima
  sincronização (ao abrir, finalizar, voltar a ficar online ou no botão).
- Possíveis evoluções: modo contagem regressiva, gráfico de evolução, importação do JSON
  exportado, login (Convex Auth) e mais linguagens.
