use std::collections::HashMap;

pub fn word_count(text: &str) -> HashMap<String, usize> {
    text.split_whitespace().map(str::to_lowercase).fold(HashMap::new(), |mut m, w| {
        *m.entry(w).or_default() += 1;
        m
    })
}
