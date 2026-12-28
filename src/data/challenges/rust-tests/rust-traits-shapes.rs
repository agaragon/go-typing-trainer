// Testes do desafio rust-traits-shapes. Rodam com `cargo test` logo depois da sua solução,
// no mesmo arquivo: cada assert que falha vira uma linha no resultado.
#[cfg(test)]
mod checks {
    use super::*;

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() < 1e-9
    }

    #[test]
    fn areas_and_names() {
        let c = Circle { radius: 2.0 };
        let r = Rect { w: 3.0, h: 4.5 };
        assert!(close(c.area(), std::f64::consts::PI * 4.0), "área do círculo de raio 2: obtido {}", c.area());
        assert!(close(r.area(), 13.5), "área do retângulo 3 × 4,5: obtido {}", r.area());
        assert_eq!(c.name(), "círculo", "Circle::name");
        assert_eq!(r.name(), "retângulo", "Rect::name");
    }

    #[test]
    fn total() {
        let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Rect { w: 2.0, h: 5.0 }), Box::new(Circle { radius: 1.0 }), Box::new(Rect { w: 1.0, h: 1.0 })];
        let total = total_area(&shapes);
        assert!(close(total, 11.0 + std::f64::consts::PI), "total_area: obtido {total}, esperado {}", 11.0 + std::f64::consts::PI);
        assert_eq!(total_area(&[]), 0.0, "total_area(&[])");
    }
}
