# Campus rendering comparisons

Ten matched outdoor views from two separate production builds. [WebGL2 reference](https://github.com/odysa/madverse/tree/5e74e92) uses main with the existing development test handle exposed. [WebGPU candidate](https://github.com/odysa/madverse/tree/9686dde) runs the full campus. The game builds, lighting, crowds and textures are local. No frames were resized, masked, aligned or retouched.

Chromium 156.0.8078.79 with SwiftShader on Linux, 480 × 270, DPR 1, Balanced, HDR, TAA, no MSAA. Morning in fall with summer piers. Auto rays were inactive on both software backends. The camera records, streaming counts and render settings match. The comparison freezes simulation time at 12 s, drains the world queue and waits for the shop textures, then resets and fills the temporal history. These frames do not measure speed.

[WebGL2 records](webgl.json) · [WebGPU records](webgpu.json) · [Pixel metrics](metrics.json) · [Reproduction steps](../../webgpu-routes.md)

| View | SSIM | RGB MAE / 255 | RGB RMS / 255 | Pixels over 16 | Tiles |
|---|---:|---:|---:|---:|---:|
| [Memorial Union Terrace](#terrace) | 0.996135 | 0.6190 | 2.8928 | 0.414% | 646 |
| [Lakeshore Path](#lakeshore) | 0.994423 | 0.5040 | 2.6290 | 0.501% | 571 |
| [Bascom Hill](#bascom) | 0.995148 | 0.7713 | 3.6496 | 0.488% | 740 |
| [State Street](#state-street) | 0.996765 | 0.3296 | 1.5784 | 0.262% | 725 |
| [Lake Mendota](#mendota) | 0.996136 | 0.4732 | 2.4660 | 0.327% | 589 |
| [Brats sign](#brats-sign) | 0.998585 | 0.1932 | 1.0622 | 0.154% | 721 |
| [Brats storefront](#brats-front) | 0.999368 | 0.0937 | 0.6559 | 0.019% | 721 |
| [State Street outfitter](#outfitter) | 0.999243 | 0.1696 | 0.5416 | 0.013% | 736 |
| [Library entrance](#library-door) | 0.998212 | 0.3257 | 0.8093 | 0.024% | 648 |
| [Gilman storefront](#gilman) | 0.999250 | 0.1678 | 0.6875 | 0.040% | 608 |

SSIM uses luminance with an 11 × 11 Gaussian window. The error columns use all channels of all pixels. The threshold counts a pixel once if any RGB channel differs by more than 16. Fine branches, leaves and moving details still differ. A high structural score does not guarantee an exact match or full coverage of game states.

Verify the saved PNGs with `python3 tests/webgpu-compare.py docs/webgpu/parity`. The records omit the optional GLSL source inventory. Allocation counters estimate requested GPU storage before automatic reclamation and exclude driver overhead. They cannot establish physical VRAM use.

<a id="terrace"></a>

## Memorial Union Terrace

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Memorial Union Terrace · webgl](webgl-terrace.png)](webgl-terrace.png) | [![Memorial Union Terrace · webgpu](webgpu-terrace.png)](webgpu-terrace.png) |

<a id="lakeshore"></a>

## Lakeshore Path

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Lakeshore Path · webgl](webgl-lakeshore.png)](webgl-lakeshore.png) | [![Lakeshore Path · webgpu](webgpu-lakeshore.png)](webgpu-lakeshore.png) |

<a id="bascom"></a>

## Bascom Hill

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Bascom Hill · webgl](webgl-bascom.png)](webgl-bascom.png) | [![Bascom Hill · webgpu](webgpu-bascom.png)](webgpu-bascom.png) |

<a id="state-street"></a>

## State Street

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![State Street · webgl](webgl-state-street.png)](webgl-state-street.png) | [![State Street · webgpu](webgpu-state-street.png)](webgpu-state-street.png) |

<a id="mendota"></a>

## Lake Mendota

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Lake Mendota · webgl](webgl-mendota.png)](webgl-mendota.png) | [![Lake Mendota · webgpu](webgpu-mendota.png)](webgpu-mendota.png) |

<a id="brats-sign"></a>

## Brats sign

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Brats sign · webgl](webgl-brats-sign.png)](webgl-brats-sign.png) | [![Brats sign · webgpu](webgpu-brats-sign.png)](webgpu-brats-sign.png) |

<a id="brats-front"></a>

## Brats storefront

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Brats storefront · webgl](webgl-brats-front.png)](webgl-brats-front.png) | [![Brats storefront · webgpu](webgpu-brats-front.png)](webgpu-brats-front.png) |

<a id="outfitter"></a>

## State Street outfitter

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![State Street outfitter · webgl](webgl-outfitter.png)](webgl-outfitter.png) | [![State Street outfitter · webgpu](webgpu-outfitter.png)](webgpu-outfitter.png) |

<a id="library-door"></a>

## Library entrance

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Library entrance · webgl](webgl-library-door.png)](webgl-library-door.png) | [![Library entrance · webgpu](webgpu-library-door.png)](webgpu-library-door.png) |

<a id="gilman"></a>

## Gilman storefront

| WebGL2 · main | WebGPU · experimental |
|---|---|
| [![Gilman storefront · webgl](webgl-gilman.png)](webgl-gilman.png) | [![Gilman storefront · webgpu](webgpu-gilman.png)](webgpu-gilman.png) |
