pub fn even_squares(nums: &[i64]) -> Vec<i64> {
    nums.iter().filter(|&&n| n % 2 == 0).map(|&n| n * n).collect()
}

pub fn longest_len(words: &[&str]) -> usize {
    words.iter().map(|w| w.chars().count()).max().unwrap_or(0)
}
