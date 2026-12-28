// Testes do desafio rust-reverse-string. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn reverses_by_char() {
        for (input, want) in [("", ""), ("a", "a"), ("abc", "cba"), ("olá", "álo"), ("Rust🦀", "🦀tsuR")] {
            assert_eq!(reverse(input), want, "reverse({input:?})");
        }
    }
}
