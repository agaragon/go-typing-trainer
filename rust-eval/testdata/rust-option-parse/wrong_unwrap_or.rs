pub fn parse_pair(s: &str) -> Option<(i32, i32)> {
    let (a, b) = s.split_once(',')?;
    Some((a.trim().parse().unwrap_or(0), b.trim().parse().unwrap_or(0)))
}
