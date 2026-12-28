pub fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if b.chars().count() >= a.chars().count() { b } else { a }
}

pub fn longest_word<'a>(text: &'a str) -> Option<&'a str> {
    text.split_whitespace().max_by_key(|w| w.chars().count())
}
