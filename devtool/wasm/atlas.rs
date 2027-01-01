// One small, standalone module shared by the texture worker and main
// thread fallback. SIMD is optional. Keep the scalar game kernels separate.
#![no_std]
use core::arch::wasm32::*;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unreachable()
}

const PAGE: usize = 65536;
static mut PIXELS: [u8; PAGE] = [0; PAGE];

#[no_mangle]
pub extern "C" fn atlas_page() -> *mut u8 {
    core::ptr::addr_of_mut!(PIXELS).cast()
}

#[inline]
fn multiply(c: v128, a: v128) -> v128 {
    // For 0 <= x <= 65025, round(x/255) == ((x+128)*257)>>16.
    let t = i16x8_add(i16x8_mul(c, a), i16x8_splat(128));
    u16x8_shr(i16x8_add(t, u16x8_shr(t, 8)), 8)
}

#[no_mangle]
pub extern "C" fn atlas_alpha(bytes: usize) {
    assert!(bytes <= PAGE && bytes % 16 == 0);
    let p = atlas_page();
    for i in (0..bytes).step_by(16) {
        // SAFETY: this synchronous module has no imports or shared memory.
        // The check above bounds every 16-byte access within PIXELS.
        unsafe {
            let ptr = p.add(i).cast::<v128>();
            let rgba = v128_load(ptr);
            let alpha =
                i8x16_shuffle::<3, 3, 3, 3, 7, 7, 7, 7, 11, 11, 11, 11, 15, 15, 15, 15>(rgba, rgba);
            let factors = v128_or(alpha, i32x4_splat(0xff000000u32 as i32));
            let low = multiply(
                u16x8_extend_low_u8x16(rgba),
                u16x8_extend_low_u8x16(factors),
            );
            let high = multiply(
                u16x8_extend_high_u8x16(rgba),
                u16x8_extend_high_u8x16(factors),
            );
            v128_store(ptr, u8x16_narrow_i16x8(low, high));
        }
    }
}
