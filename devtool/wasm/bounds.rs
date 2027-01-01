// Match Three's sphere around the box centre of the uploaded f32 vertices.
// Facades span multiple fixed-size pages, so track box and radius separately.
pub struct Bounds {
    low: [f32; 3],
    high: [f32; 3],
    pub sphere: [f64; 4],
}

impl Default for Bounds {
    fn default() -> Self {
        Self {
            low: [f32::INFINITY; 3],
            high: [f32::NEG_INFINITY; 3],
            sphere: [0.; 4],
        }
    }
}

impl Bounds {
    pub fn include(&mut self, points: &[[f32; 3]]) {
        for p in points {
            for k in 0..3 {
                if p[k] < self.low[k] {
                    self.low[k] = p[k];
                }
                if p[k] > self.high[k] {
                    self.high[k] = p[k];
                }
            }
        }
    }

    pub fn center(&mut self) {
        for k in 0..3 {
            self.sphere[k] = (self.low[k] as f64 + self.high[k] as f64) * 0.5;
        }
    }

    pub fn radius(&mut self, points: &[[f32; 3]]) {
        let [x, y, z, mut max2] = self.sphere;
        for &[px, py, pz] in points {
            let dx = x - px as f64;
            let dy = y - py as f64;
            let dz = z - pz as f64;
            max2 = max2.max(dx * dx + dy * dy + dz * dz);
        }
        self.sphere[3] = max2;
    }

    pub fn finish(&mut self) -> [f64; 4] {
        self.sphere[3] = self.sphere[3].sqrt();
        self.sphere
    }
}
