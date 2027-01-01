# Código de terceiros (MIT)

| Arquivo | Origem | Licença |
| --- | --- | --- |
| `eval.js` | [will62794/spectacle](https://github.com/will62794/spectacle) `js/eval.js`, commit `8193eb02717a90a64cfe5b03f40d90c2b4bc18a2` (2026-10-23) | MIT, `LICENSE-spectacle` |
| `lodash.min.js` | cópia incluída no Spectacle (`js/lib/`) | MIT (cabeçalho do arquivo) |
| `hash-sum.js` | cópia incluída no Spectacle (`js/hash-sum/`) | MIT, `LICENSE-hash-sum` |
| `../../public/tla/tree-sitter.js`, `tree-sitter.wasm` | [web-tree-sitter](https://github.com/tree-sitter/tree-sitter), cópia incluída no Spectacle | MIT |
| `../../public/tla/tree-sitter-tlaplus.wasm` | [tree-sitter-tlaplus](https://github.com/tlaplus-community/tree-sitter-tlaplus), cópia incluída no Spectacle | MIT |

Os arquivos não foram alterados. `tla-eval/bundle.mjs` os junta em `public/tla/spectacle.js`, um
script comum (não um módulo ES), porque o código original usa variáveis globais implícitas, que o
modo estrito dos módulos proíbe. O bundle também silencia o `console.log` do interpretador, que é
muito verboso.

Para atualizar: copie `js/eval.js`, `js/lib/lodash.min.js`, `js/hash-sum/hash-sum.js`,
`js/tree-sitter.js`, `js/tree-sitter.wasm` e `js/tree-sitter-tlaplus.wasm` de um commit novo do
Spectacle, rode `npm test` (as soluções de referência de `tla-eval/testdata/` precisam continuar com
o veredito esperado) e atualize o commit nesta tabela.
