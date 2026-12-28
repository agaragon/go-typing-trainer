pub fn make_counter() -> impl FnMut() -> u32 {
    let mut count = 0;
    move || { let c = count; count += 1; c }
}

pub fn apply_n<F: Fn(i64) -> i64>(f: F, n: usize, x: i64) -> i64 {
    (0..n).fold(x, |acc, _| f(acc))
}
