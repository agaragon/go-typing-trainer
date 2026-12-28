// Testes do desafio rust-result-errors. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn valid_ages() {
        assert_eq!(parse_age("42"), Ok(42), "parse_age(\"42\")");
        assert_eq!(parse_age("  0 "), Ok(0), "parse_age(\"  0 \")");
        assert_eq!(parse_age("150"), Ok(150), "parse_age(\"150\")");
    }

    #[test]
    fn errors() {
        assert_eq!(parse_age(""), Err(AgeError::Empty), "parse_age(\"\")");
        assert_eq!(parse_age("   "), Err(AgeError::Empty), "parse_age(\"   \")");
        assert_eq!(parse_age(" abc "), Err(AgeError::Invalid("abc".to_string())), "parse_age(\" abc \")");
        assert_eq!(parse_age("4.5"), Err(AgeError::Invalid("4.5".to_string())), "parse_age(\"4.5\")");
        assert_eq!(parse_age("151"), Err(AgeError::OutOfRange(151)), "parse_age(\"151\")");
        assert_eq!(parse_age("-1"), Err(AgeError::OutOfRange(-1)), "parse_age(\"-1\")");
    }
}
