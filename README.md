# Go Typing — treino de digitação de código Go

Aplicação React + TypeScript, **sem backend**, para treinar a movimentação dos dedos, a precisão
e a velocidade digitando código Go. O usuário escolhe um desafio, escreve a solução numa área de
texto e, ao final, vê métricas da sessão e um **mapa de calor do teclado**. Funciona com teclado
físico (desktop) e com teclado virtual (celular), e guarda o histórico no navegador.

**Demo:** https://agaragon.github.io/go-typing-trainer/ (publicada pelo GitHub Actions a cada push em `main`)

---

## Sumário

- [Setup](#setup)
- [Como testar no celular](#como-testar-no-celular)
- [Como usar](#como-usar)
- [Métricas](#métricas)
- [Mapa de calor](#mapa-de-calor)
- [Arquitetura](#arquitetura)
- [Como adicionar um desafio](#como-adicionar-um-desafio)
- [Como adicionar outra linguagem](#como-adicionar-outra-linguagem)
- [Decisões de design](#decisões-de-design)
- [Testes e cobertura](#testes-e-cobertura)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

---

## Setup

Requisitos: Node 20+ (testado com Node 22) e npm.

```bash
npm ci
```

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
| `npm run build` | build de produção em `dist/` |
| `npm run preview` | serve o build (também na rede local) |

Docker (opcional): `docker build -t go-typing . && docker run -p 8080:80 go-typing`.

## Como testar no celular

1. **Deploy de preview (mais simples):** abra a demo acima no celular. O workflow
   [`ci.yml`](.github/workflows/ci.yml) roda os testes, gera o build e publica no GitHub Pages.
2. **Rede local:** com o celular na mesma rede Wi-Fi do computador, rode `npm run dev:host` e abra
   o endereço `Network:` que o Vite imprime (ex.: `http://192.168.0.10:5173`).
3. **Depuração:** Android → `chrome://inspect` no desktop com o cabo USB; iOS → Safari ▸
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
- **Layouts:** US (ANSI), ABNT2 e um teclado virtual genérico (páginas *Letras*, *?123* e
  *=\<*). No resumo, o layout segue o tipo de entrada da sessão; no histórico, pode ser escolhido.
- **Telas pequenas:** o teclado físico (15 teclas por fileira) rola na horizontal em vez de
  encolher as teclas abaixo de um tamanho legível; o teclado virtual cabe na largura do celular.
- O mapa acumulado soma as estatísticas por caractere de todas as sessões filtradas.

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
├── data/              # desafios e linguagens como JSON + carregador validado
│   ├── languages.json
│   ├── challenges/go.json
│   └── catalog.ts
└── ui/                # React: telas, componentes, hooks
```

Fluxo:

```
DOM events ──► capture (InputCapture) ──► InputEvent[] ──► domain (metrics, charStats)
                                                              │
                         ui (Practice/Summary/History) ◄──────┤
                                                              ▼
                                         storage (HistoryStore: SessionRecord)
```

As dependências apontam para dentro: `ui` usa `capture`, `domain` e `storage`; `capture` e
`storage` usam apenas os *tipos* de `domain`; `domain` não depende de ninguém. As funções de
`domain` recebem eventos com tempos e devolvem números, por isso são testadas sem DOM e valem
igualmente para eventos vindos do desktop e do celular.

## Como adicionar um desafio

Edite [`src/data/challenges/go.json`](src/data/challenges/go.json) e acrescente um objeto:

```json
{
  "id": "go-mutex-counter",
  "title": "Contador com Mutex",
  "difficulty": "medium",
  "prompt": "Implemente type Counter struct { mu sync.Mutex; n map[string]int } …",
  "symbols": ["{", "}", "[", "]", "*", "&", ":="]
}
```

- `id` precisa ser **único e estável**: é a chave usada no histórico (renomear um id "órfã" as
  sessões antigas, que continuam aparecendo como "(removido)").
- `difficulty`: `easy`, `medium` ou `hard`.
- `symbols`: símbolos que o desafio exercita; aparecem no card e alimentam a sugestão de próximo
  desafio.

Nenhum código muda. O carregador ([`catalog.ts`](src/data/catalog.ts)) valida cada entrada e
recusa ids duplicados, e um teste garante que o catálogo continua válido.

## Como adicionar outra linguagem

A linguagem é um conceito explícito do modelo (`Language`, `Challenge.languageId`,
`SessionRecord.languageId`), mesmo com uma só linguagem hoje. Para adicionar, por exemplo, Rust:

1. Acrescente `{ "id": "rust", "name": "Rust", "tabSize": 4, "focusSymbols": ["::", "->", "&mut"] }`
   em `languages.json`.
2. Crie `src/data/challenges/rust.json` e registre o arquivo em `CHALLENGE_FILES`
   (`catalog.ts`).
3. Na interface, um filtro por linguagem na lista de desafios (o `ChallengeList` já recebe a
   lista pronta).

Nada em métricas, captura, mapa de calor ou persistência muda: eles trabalham com caracteres e
eventos, não com linguagens. O histórico existente continua válido porque toda sessão já grava
`languageId: "go"`; ids de desafio são globais (prefixo `go-`), então não colidem. O teste
`supports adding a second language purely with data` cobre esse caminho.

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
  Por isso o usuário escolhe US ou ABNT2 no cabeçalho, e **o histórico guarda contagens por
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
- **PWA:** manifesto + service worker mínimo (network-first para páginas, cache-first para
  assets) para funcionar offline.
- **Tema claro/escuro:** segue o sistema, com alternância manual (auto → escuro → claro).

## Testes e cobertura

```bash
npm run coverage
```

85 testes em 9 arquivos, cobrindo:

| Área | Arquivo | Destaques |
| --- | --- | --- |
| Métricas | `domain/metrics.test.ts` | sessão vazia, sem apagamentos, só apagamentos, correções imediatas × tardias, pausas, posições fora de faixa |
| Mapa de calor e layouts | `domain/heatmap.test.ts` | Shift conta para base e modificador, ABNT2, páginas do teclado virtual, todos os caracteres ASCII de Go mapeados em todos os layouts |
| Progresso | `domain/progress.test.ts` | estatísticas por origem, sessão anterior comparável, sugestão |
| Captura | `capture/*.test.ts` | teclado físico, Android (`Unidentified`), iOS (tecla real + teclado aberto), composição, Tab/Esc, colar bloqueado, apagar vazio |
| Persistência | `storage/historyStore.test.ts` | ida e volta, corrompido, parcial, migração v1, versão mais nova, cota, teto |
| Catálogo | `data/catalog.test.ts` | ≥ 10 desafios, símbolos de Go, validação, segunda linguagem só com dados |
| Interface | `ui/App.test.tsx`, `ErrorBoundary.test.tsx` | fluxo completo prática → resumo → histórico, atalhos, reinício, aleatório, correção da origem, estados vazio e de erro, preferências, mapa de calor acessível |

Cobertura atual: ~93% das linhas no total, ~99% em `domain`, 100% das linhas em `capture`. O
`vite.config.ts` define limites mínimos por pasta, mais altos para a lógica pura, e a CI falha se
algum deles não for atingido. O relatório HTML fica em `coverage/index.html` e é publicado como
artefato da CI.

## Limitações e próximos passos

- A solução digitada não é compilada nem comparada com um gabarito (fora do escopo da v1).
- A detecção de origem é heurística; por isso existe a correção manual no resumo.
- Alguns teclados Android não disparam `beforeinput` ao apagar com o campo vazio; nesse caso o
  apagamento vazio não é contado.
- O layout virtual é genérico: as posições exatas variam entre Gboard, SwiftKey e iOS, mas o
  número de trocas de página até cada símbolo, que é o que importa para o treino, é parecido.
- Possíveis evoluções: modo contagem regressiva, gráfico de evolução, importação do JSON
  exportado e mais linguagens.
