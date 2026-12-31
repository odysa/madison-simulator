// Dev-only kernels. Each browser thread owns one independent instance.
// Typed array views into linear memory are valid only until the next allocation.
mod bvh;
mod terrain;
mod walk;

#[no_mangle]
pub extern "C" fn simd_enabled() -> bool {
    cfg!(target_feature = "simd128")
}
