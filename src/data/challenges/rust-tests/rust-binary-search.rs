// Testes do desafio rust-binary-search. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn finds() {
        let nums = [1, 3, 5, 7, 9, 11];
        for (i, &n) in nums.iter().enumerate() {
            assert_eq!(binary_search(&nums, n), Some(i), "binary_search(&{nums:?}, {n})");
        }
        assert_eq!(binary_search(&[42], 42), Some(0), "binary_search(&[42], 42)");
    }

    #[test]
    fn misses() {
        let nums = [1, 3, 5, 7, 9, 11];
        for n in [0, 2, 6, 12] {
            assert_eq!(binary_search(&nums, n), None, "binary_search(&{nums:?}, {n})");
        }
        assert_eq!(binary_search(&[], 1), None, "binary_search(&[], 1)");
    }
}
