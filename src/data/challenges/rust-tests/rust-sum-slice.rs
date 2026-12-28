// Testes do desafio rust-sum-slice. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn sums() {
        let cases: [(&[i64], i64); 5] = [(&[], 0), (&[7], 7), (&[1, 2, 3], 6), (&[-4, 4, 10], 10), (&[i32::MAX as i64, 1], 2_147_483_648)];
        for (nums, want) in cases {
            assert_eq!(sum(nums), want, "sum(&{nums:?})");
        }
    }
}
