// Testes do desafio rust-word-count. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    fn counts(pairs: &[(&str, usize)]) -> std::collections::HashMap<String, usize> {
        pairs.iter().map(|&(w, n)| (w.to_string(), n)).collect()
    }

    #[test]
    fn counts_words() {
        assert_eq!(word_count(""), counts(&[]), "word_count(\"\")");
        assert_eq!(word_count("go rust go"), counts(&[("go", 2), ("rust", 1)]), "word_count(\"go rust go\")");
        assert_eq!(word_count("  Rust\trust\n RUST  "), counts(&[("rust", 3)]), "maiúsculas e espaços variados");
    }
}
