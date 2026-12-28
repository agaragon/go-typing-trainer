pub fn reverse(s: &str) -> String {
    let chars: Vec<char> = s.chars().rev().collect();
    let bytes: Vec<u8> = s.bytes().rev().collect();
    if chars.len() == bytes.len() { chars.into_iter().collect() } else { String::from_utf8_lossy(&bytes).into_owned() }
}
