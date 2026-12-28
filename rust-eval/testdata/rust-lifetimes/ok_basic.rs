pub fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if b.chars().count() > a.chars().count() { b } else { a }
}

pub fn longest_word<'a>(text: &'a str) -> Option<&'a str> {
    let mut best: Option<&'a str> = None;
    for w in text.split_whitespace() {
        if best.map_or(true, |b| w.chars().count() > b.chars().count()) {
            best = Some(w);
        }
    }
    best
}
