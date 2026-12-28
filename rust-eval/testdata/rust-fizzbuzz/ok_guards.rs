pub fn fizzbuzz(n: u32) -> String {
    match n {
        n if n % 15 == 0 => String::from("FizzBuzz"),
        n if n % 3 == 0 => String::from("Fizz"),
        n if n % 5 == 0 => String::from("Buzz"),
        n => format!("{n}"),
    }
}
