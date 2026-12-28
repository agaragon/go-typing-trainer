use std::sync::mpsc;
use std::thread;

pub fn parallel_sum(chunks: Vec<Vec<u64>>) -> u64 {
    let (tx, rx) = mpsc::channel();
    for chunk in chunks {
        let tx = tx.clone();
        thread::spawn(move || {
            tx.send(chunk.iter().sum::<u64>()).unwrap();
        });
    }
    drop(tx);
    rx.iter().sum()
}
