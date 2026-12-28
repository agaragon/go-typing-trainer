// Testes do desafio rust-iterators. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn evens_squared() {
        assert_eq!(even_squares(&[]), Vec::<i64>::new(), "even_squares(&[])");
        assert_eq!(even_squares(&[1, 2, 3, 4, -6]), vec![4, 16, 36], "even_squares(&[1, 2, 3, 4, -6])");
        assert_eq!(even_squares(&[1, 3, 5]), Vec::<i64>::new(), "even_squares(&[1, 3, 5])");
    }

    #[test]
    fn longest() {
        assert_eq!(longest_len(&[]), 0, "longest_len(&[])");
        assert_eq!(longest_len(&["go", "rust", "c"]), 4, "longest_len(&[\"go\", \"rust\", \"c\"])");
        assert_eq!(longest_len(&["ação", "abc"]), 4, "conta caracteres, não bytes: longest_len(&[\"ação\", \"abc\"])");
    }
}
