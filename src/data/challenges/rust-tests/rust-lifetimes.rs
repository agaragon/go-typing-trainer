// Testes do desafio rust-lifetimes. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn longest_of_two() {
        assert_eq!(longest("go", "rust"), "rust", "longest(\"go\", \"rust\")");
        assert_eq!(longest("rust", "go"), "rust", "longest(\"rust\", \"go\")");
        assert_eq!(longest("abc", "xyz"), "abc", "empate: a primeira");
        assert_eq!(longest("ação", "abcde"), "abcde", "conta caracteres: longest(\"ação\", \"abcde\")");
        let owned = String::from("lifetime");
        let result;
        {
            let short = String::from("a");
            result = longest(owned.as_str(), short.as_str()).to_string();
        }
        assert_eq!(result, "lifetime", "longest com Strings");
    }

    #[test]
    fn longest_word_in_text() {
        assert_eq!(longest_word(""), None, "longest_word(\"\")");
        assert_eq!(longest_word("   "), None, "longest_word(\"   \")");
        assert_eq!(longest_word("um dois três"), Some("dois"), "longest_word(\"um dois três\")");
        assert_eq!(longest_word("a bb cc"), Some("bb"), "empate: a primeira");
    }
}
