// Testes do desafio rust-struct-point. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    #[test]
    fn new_and_fields() {
        let p = Point::new(1.5, -2.0);
        assert_eq!((p.x, p.y), (1.5, -2.0), "Point::new(1.5, -2.0)");
    }

    #[test]
    fn distance() {
        let d = Point::new(0.0, 0.0).distance(&Point::new(3.0, 4.0));
        assert!((d - 5.0).abs() < 1e-9, "distância de (0, 0) a (3, 4): obtido {d}, esperado 5");
        let same = Point::new(2.0, 2.0);
        assert_eq!(same.distance(&same), 0.0, "distância de um ponto a ele mesmo");
    }

    #[test]
    fn add() {
        let p = Point::new(1.0, 2.0) + Point::new(10.0, -5.0);
        assert_eq!(p, Point { x: 11.0, y: -3.0 }, "(1, 2) + (10, -5)");
        let copy = p;
        assert_eq!(copy, p, "Point deve ser Copy");
    }
}
