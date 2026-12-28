pub fn make_counter() -> impl FnMut() -> u32 {
    let mut count = 0u32;
    move || { count += 1; count }
}

pub fn apply_n<F>(f: F, n: usize, mut x: i64) -> i64
where
    F: Fn(i64) -> i64,
{
    for _ in 0..n {
        x = f(x);
    }
    x
}
