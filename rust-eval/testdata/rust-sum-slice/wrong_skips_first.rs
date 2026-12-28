pub fn sum(nums: &[i64]) -> i64 {
    let mut total = 0;
    for &n in nums.iter().skip(1) {
        total += n;
    }
    total
}
