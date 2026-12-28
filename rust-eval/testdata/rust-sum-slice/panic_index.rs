pub fn sum(nums: &[i64]) -> i64 {
    let mut total = nums[0];
    for &n in &nums[1..] {
        total += n;
    }
    total
}
