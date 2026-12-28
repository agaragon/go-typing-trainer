// Testes do desafio rust-option-parse. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn parses() {
        assert_eq!(parse_pair("3,4"), Some((3, 4)), "parse_pair(\"3,4\")");
        assert_eq!(parse_pair(" -2 , 7 "), Some((-2, 7)), "parse_pair(\" -2 , 7 \")");
        assert_eq!(parse_pair("0,0"), Some((0, 0)), "parse_pair(\"0,0\")");
    }

    #[test]
    fn rejects() {
        for s in ["", "3", "3;4", "a,4", "3,", ",4", "3,4,5"] {
            assert_eq!(parse_pair(s), None, "parse_pair({s:?})");
        }
    }
}
