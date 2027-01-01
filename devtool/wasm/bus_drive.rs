// Reconstruct the velocity and elapsed-time profile between two stored
// points of a bus trip. Keep the 20 searches and operation order of
// bus-plan.js, including the short-segment acceleration and braking caps.
use std::cell::RefCell;

#[derive(Default)]
struct Drive {
    limits: Vec<f64>,
    most: Vec<f64>,
    least: Vec<f64>,
    result: Vec<f64>,
}
thread_local! {static DRIVE:RefCell<Drive>=RefCell::default();}

#[no_mangle]
pub extern "C" fn drive_limits(n: usize) -> *mut f64 {
    DRIVE.with_borrow_mut(|d| {
        d.limits.resize(n + 1, 0.);
        d.limits.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn drive_profile(
    va: f64,
    vb: f64,
    h: f64,
    need: f64,
    time: f64,
    top: f64,
) -> *const f64 {
    DRIVE.with_borrow_mut(|d| {
        let Drive {
            limits,
            most,
            least,
            result,
        } = d;
        let n = limits.len() - 1;
        most.resize(n + 1, 0.);
        least.resize(n + 1, 0.);
        result.resize(2 * (n + 1) + 1, 0.);
        let (velocity, tail) = result.split_at_mut(n + 1);
        let (times, factor) = tail.split_at_mut(n + 1);
        let down = (-need).max(1.1);
        let up = |speed: f64| need.max(if speed < 8. { 1. } else { 0.7 });
        least[n] = vb;
        most[n] = vb * vb;
        for i in (0..n).rev() {
            let v = least[i + 1];
            most[i] = most[i + 1] + 2. * down * h;
            least[i] = (v * v - 2. * up(v) * h).max(0.).sqrt();
        }
        let slow = down.max(1.5);
        for i in 0..=n {
            most[i] = most[i].sqrt();
            least[i] = least[i].max((va * va - 2. * slow * (i as f64) * h).max(0.).sqrt())
        }
        let elapsed = |sum: f64| 2. * h / if sum == 0. { 0.001 } else { sum };
        let mut run = |share: f64| {
            let mut seconds = 0.;
            velocity[0] = va;
            for i in 1..=n {
                let v = velocity[i - 1];
                velocity[i] = most[i]
                    .min((v * v + 2. * up(v) * h).sqrt())
                    .min((share * limits[i]).max(least[i]));
                seconds += elapsed(v + velocity[i])
            }
            seconds
        };
        let (mut lo, mut hi) = (0.01, top);
        for _ in 0..20 {
            let share = (lo + hi) / 2.;
            if run(share) > time {
                lo = share
            } else {
                hi = share
            }
        }
        let f = time / run(hi);
        times[0] = 0.;
        for i in 1..=n {
            times[i] = times[i - 1] + elapsed(velocity[i] + velocity[i - 1]) * f;
        }
        factor[0] = f;
        result.as_ptr()
    })
}
