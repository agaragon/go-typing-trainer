# Prompts usados

O projeto foi construído com o Claude Code (Claude Opus 5.5) a partir de **um único prompt**: o
enunciado completo do desafio, colado na íntegra, seguido de uma linha pedindo também a criação do
repositório no GitHub:

> *[enunciado completo do desafio "Treino de Digitação em Go para Programadores (Frontend Puro,
> Desktop e Mobile)", com objetivo, escopo, requisitos funcionais e não funcionais, restrições,
> decisões de design a justificar, entregáveis e instruções]*
>
> Ainda não há repositório no github, crie um para esse projeto também.

Não houve prompts de acompanhamento. O agente planejou a arquitetura, escreveu o código e os
testes, verificou a interface num navegador (desktop, retrato e paisagem no celular), corrigiu os
bugs encontrados nessa verificação (por exemplo, listeners de captura que o `StrictMode` do React
desanexava) e criou o repositório com `gh`.
