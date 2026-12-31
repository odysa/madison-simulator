# Realism in the existing renderer

Optimize the current raster and hybrid paths first. Compare against the
[art direction](../../docs/art-direction.md) at walking height, along moving
routes and across the lake. Apply the [device budgets](../../docs/mobile-art-budget.md).

1. Geometry and materials. Check construction, scale, joints, texture
   density, roughness, normal response, occlusion, water intersections
   and repeated assets in direct sun, shade and wet weather.
2. Lighting. Trace surface inputs through direct and indirect light, shadows,
   reflections, fog, exposure and tone mapping. Verify both hybrid effects
   and fallback behavior with active and control views.
3. Distance. Check facade cues, foliage silhouettes, atmospheric perspective
   and landmarks at transitions between levels of detail.
4. Motion. Check approaching, leaving and settling at transitions for
   flicker, trails, loss of detail and popping. Separate camera motion from
   animation and time-of-day changes.
5. Mobile validation. Use the [profiling workflow](../../docs/device-profiling.md).
   Distinguish software captures from hardware frame times, memory and
   thermal behavior. Verify the actual backend and display resolution.

Only consider a separate distant-background experiment such as Gaussian
splatting after documenting the residual limitations of the best existing
path, evaluating representative routes and obtaining a decision to enter
that phase. Keep an ordinary fallback. Follow the [workflow](../README.md).
