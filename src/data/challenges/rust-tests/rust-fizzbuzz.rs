// Testes do desafio rust-fizzbuzz. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn fizzbuzz_values() {
        for (n, want) in [(1, "1"), (2, "2"), (3, "Fizz"), (5, "Buzz"), (9, "Fizz"), (10, "Buzz"), (15, "FizzBuzz"), (30, "FizzBuzz"), (98, "98")] {
            assert_eq!(fizzbuzz(n), want, "fizzbuzz({n})");
        }
    }
}
