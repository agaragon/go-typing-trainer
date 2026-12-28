use std::cmp::Ordering;

pub fn binary_search(nums: &[i32], target: i32) -> Option<usize> {
    let (mut lo, mut hi) = (0, nums.len().saturating_sub(1));
    while lo < hi {
        let mid = (lo + hi) / 2;
        match target.cmp(&nums[mid]) {
            Ordering::Less => hi = mid,
            Ordering::Greater => lo = mid + 1,
            Ordering::Equal => return Some(mid),
        }
    }
    None
}
