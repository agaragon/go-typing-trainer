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

## Prompts seguintes

Depois da entrega inicial, o projeto continuou com estes pedidos (em ordem):

1. "você consegue publicar esse projeto gratuitamente na web para que eu o acesse apropriadamente
   de qualquer lugar?" (já estava no GitHub Pages)
2. "Tem alguma maneira de persistirmos os resultados em algum lugar gratuitamente? por exemplo com
   um backend simples no 'convex'?"
3. "ignore o fato de que isso era um desafio. Eu já tenho uma conta no convex. Você pode instalar
   localmente tudo que é necessário para o Convex e apenas pedir para mim as ações necessárias do
   meu lado? Além disso, o teclado padrão deve ser ABNT2 e não US" (sincronização via Convex)
4. "agora me ajude a encontrar uma forma de avaliar se o código está correto ou não. […] se
   possível, quero que a gente faça isso sem de fato executar o código. Eu pensei em […] criar uma
   AST e verificar se as duas AST […] são equivalentes. […] uma alternativa seria ter uma VM criada
   por nós mesmos […]" (a análise levou à abordagem em camadas descrita no README)
5. "Sim, faça o protótipo" e "Sim, integre no app" (avaliador Go em WebAssembly)
6. "Você consegue tornar o app um PWA?" (instalável em Android/iOS/desktop e offline desde a primeira visita)
7. "Existe alguma maneira de fazer desafios semelhantes mas em Rust?" e "Faça como você sugeriu."
   (14 desafios em Rust, avaliados pelo Rust Playground oficial)
8. "O rust deve ter um lexer e um parser igual a golang, certo? O lexer e o parser tão
   complexos/pesados?" (só análise, sem mudanças)
9. "Você pode adicionar TLA+? O quão complexo seria?" e "pode dar início a implementação"
   (12 desafios em TLA+, avaliados no navegador com o interpretador do Spectacle: exploração de
   todos os estados, invariantes, passos e contraexemplos)
10. "Adicione também em cada um dos treinos, links para a documentação oficial do projeto que
    ajudem a resolver aquele desafio em especial." (104 links conferidos, inclusive as âncoras)
11. "Depois disso, planeje, e se possível implemente Z3 como opção de treino" (12 desafios SMT-LIB
    avaliados pelo Z3 oficial em WebAssembly, no navegador)
