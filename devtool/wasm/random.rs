pub(super) struct Rng(pub(super) u32);
impl Rng {
    // geo.random, with the same 32-bit wrapping and unsigned shifts.
    pub(super) fn word(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x6d2b79f5);
        let mut n = self.0;
        n = (n ^ (n >> 15)).wrapping_mul(1 | n);
        n ^= n.wrapping_add((n ^ (n >> 7)).wrapping_mul(61 | n));
        n ^ (n >> 14)
    }
    pub(super) fn next(&mut self) -> f64 {
        self.word() as f64 / 4294967296.
    }
}
