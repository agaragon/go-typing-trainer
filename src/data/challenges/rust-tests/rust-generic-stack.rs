// Testes do desafio rust-generic-stack. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn lifo() {
        let mut s = Stack::new();
        assert!(s.is_empty(), "uma pilha nova deve estar vazia");
        assert_eq!(s.pop(), None, "pop numa pilha vazia");
        assert_eq!(s.peek(), None, "peek numa pilha vazia");
        s.push(1);
        s.push(2);
        s.push(3);
        assert_eq!(s.len(), 3, "len depois de 3 pushes");
        assert_eq!(s.peek(), Some(&3), "peek depois de push(1), push(2), push(3)");
        assert_eq!(s.len(), 3, "peek não deve remover o item");
        assert_eq!(s.pop(), Some(3), "primeiro pop");
        assert_eq!(s.pop(), Some(2), "segundo pop");
        assert_eq!(s.pop(), Some(1), "terceiro pop");
        assert!(s.is_empty(), "a pilha deve ficar vazia depois de 3 pops");
    }

    #[test]
    fn generic() {
        let mut s: Stack<String> = Stack::new();
        s.push("go".to_string());
        s.push("rust".to_string());
        assert_eq!(s.pop().as_deref(), Some("rust"), "Stack<String>: pop");
    }
}
