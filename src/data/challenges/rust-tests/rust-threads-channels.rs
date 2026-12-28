// Testes do desafio rust-threads-channels. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn sums_in_parallel() {
        assert_eq!(parallel_sum(vec![]), 0, "parallel_sum(vec![])");
        assert_eq!(parallel_sum(vec![vec![1, 2, 3]]), 6, "um pedaço");
        assert_eq!(parallel_sum(vec![vec![1, 2], vec![], vec![10, 20, 30], vec![100]]), 163, "quatro pedaços");
        let big: Vec<Vec<u64>> = (0..8).map(|i| (i * 1000..(i + 1) * 1000).collect()).collect();
        assert_eq!(parallel_sum(big), (0..8000).sum::<u64>(), "8 pedaços de 1000 números");
    }
}
