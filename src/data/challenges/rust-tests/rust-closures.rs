// Testes do desafio rust-closures. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn counter() {
        let mut c = make_counter();
        let got: Vec<u32> = (0..3).map(|_| c()).collect();
        assert_eq!(got, vec![1, 2, 3], "três chamadas de make_counter()");
        let mut other = make_counter();
        assert_eq!(other(), 1, "cada contador começa do zero");
        assert_eq!(c(), 4, "os contadores são independentes");
    }

    #[test]
    fn apply() {
        assert_eq!(apply_n(|v| v * 2, 3, 1), 8, "apply_n(|v| v * 2, 3, 1)");
        assert_eq!(apply_n(|v| v + 10, 0, 5), 5, "apply_n(f, 0, 5)");
        let offset = 7;
        assert_eq!(apply_n(move |v| v - offset, 2, 0), -14, "apply_n(move |v| v - 7, 2, 0)");
    }
}
