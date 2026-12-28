pub fn parallel_sum(chunks: Vec<Vec<u64>>) -> u64 {
    chunks.iter().map(|c| c.iter().sum::<u64>()).sum()
}
