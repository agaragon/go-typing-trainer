#[derive(Debug, PartialEq)]
pub enum AgeError {
    Empty,
    Invalid(String),
    OutOfRange(i64),
}

pub fn parse_age(s: &str) -> Result<u8, AgeError> {
    let s = s.trim();
    if s.is_empty() {
        return Err(AgeError::Empty);
    }
    let n: i64 = s.parse().map_err(|_| AgeError::Invalid(s.to_string()))?;
    match n {
        0..=150 => Ok(n as u8),
        _ => Err(AgeError::OutOfRange(n)),
    }
}
