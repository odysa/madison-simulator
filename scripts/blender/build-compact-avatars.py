#!/usr/bin/env python3
"""Build clean, face-weighted, UV-baked compact (-low.glb) avatars from shipping high-res hero GLBs.

Pipeline per avatar (reads public/art/hero-avatars/{nearKey}.glb -> writes {charId}-low.glb):
  1. Parse the shipping high-res Madverse GLB losslessly (positions, normals, UVs, 15-bone weights,
     _REGION, _MIMIC, joints, embedded albedo & surface WebPs).
  2. Weld UV seams on a copy and decimate cleanly in Blender with strong facial/glasses/hand/sleeve
     protection (~2,550-2,650 tris, keeping ~650-950 tris on the face/eyes/glasses).
  3. Partition faces into clean anatomical UV charts (front face isolated as one undistorted disc,
     front/back torso, front/back arms/hands/legs, shoes), unwrap with ANGLE_BASED conformal layout,
     boost the front-face chart 3.0x for crisp portrait clarity, and pack with generous margin.
  4. Transfer Albedo (512x512, 2x2 supersampled), Tangent Normal (256x256, analytical high->low
     tangent re-projection), calibrated Roughness, and Cycles AO directly via exact BVH
     nearest-surface rasterization (zero ray-miss holes, zero cage crossover on glasses/fingers)
     with 12-pixel edge dilation.
  5. Transfer exact 15-channel skinning weights, _REGION, and _MIMIC from the high-res surface via
     BVH nearest-triangle barycentric interpolation.
  6. Emit spec-compliant glTF 2.0 GLB (< 200 KiB budget) and append ray-tracing proxy indices via
     scripts/hero-avatar-lod.mjs --rays.

Usage:
  /tmp/blender-setup/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 \
      -P scripts/blender/build-compact-avatars.py -- m20 m09 m07
"""
import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import numpy as np
from collections import defaultdict
from pathlib import Path
import json
import math
import os
import struct
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
AVATAR_DIR = Path(os.environ.get("HERO_OUT_DIR", ROOT / "public" / "art" / "hero-avatars"))

PAIRED = {
    "f04": "f04",
    "f05": "f05",
    "f07": "f07",
    "f09": "f09",
    "f14": "hero-f",
    "m04": "m04",
    "m06": "m06",
    "m07": "m07",
    "m09": "m09",
    "m11": "m11",
    "m16": "hero-m",
    "m17": "m17",
    "m20": "m20",
}

JOINT_NAMES = [
    "Pelvis", "Chest", "Head",
    "R Thigh", "R Calf", "R Foot", "R UpperArm", "R Forearm",
    "L Thigh", "L Calf", "L Foot", "L UpperArm", "L Forearm",
    "R Hand", "L Hand",
]

COMP_DTYPES = {
    5120: np.int8,
    5121: np.uint8,
    5122: np.int16,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
TYPE_COUNTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)


def read_hero_glb(path: Path):
    raw = path.read_bytes()
    magic, ver, total = struct.unpack_from("<III", raw, 0)
    assert magic == 0x46546C67 and ver == 2 and total == len(raw), f"Bad GLB {path}"
    jlen, jtype = struct.unpack_from("<II", raw, 12)
    assert jtype == 0x4E4F534A
    gltf = json.loads(raw[20:20 + jlen].decode("utf-8"))
    bhead = 20 + jlen
    blen, btype = struct.unpack_from("<II", raw, bhead)
    assert btype == 0x004E4942
    bin_data = memoryview(raw)[bhead + 8:bhead + 8 + blen]

    prim = gltf["meshes"][0]["primitives"][0]
    meta = gltf["meshes"][0]["extras"]["madverse"]

    def read_acc(idx):
        acc = gltf["accessors"][idx]
        bv = gltf["bufferViews"][acc["bufferView"]]
        off = (bv.get("byteOffset", 0) or 0) + (acc.get("byteOffset", 0) or 0)
        dt = COMP_DTYPES[acc["componentType"]]
        cnt = acc["count"]
        sz = TYPE_COUNTS[acc["type"]]
        arr = np.frombuffer(bin_data, dtype=dt, count=cnt * sz, offset=off).copy()
        return arr.reshape((cnt, sz)) if sz > 1 else arr

    attrs = {k: read_acc(v) for k, v in prim["attributes"].items()}
    indices = read_acc(prim["indices"])

    def read_img(i):
        img = gltf["images"][i]
        bv = gltf["bufferViews"][img["bufferView"]]
        off = bv.get("byteOffset", 0) or 0
        return bytes(bin_data[off:off + bv["byteLength"]])

    return {
        "meta": meta,
        "pos": attrs["POSITION"],
        "nrm": attrs["NORMAL"],
        "uv": attrs["TEXCOORD_0"],
        "jid": attrs["JOINTS_0"],
        "wgt": attrs["WEIGHTS_0"],
        "reg": attrs["_REGION"],
        "mim": attrs["_MIMIC"],
        "idx": indices,
        "albedo_webp": read_img(0),
        "surface_webp": read_img(1),
    }


def load_png_rgba(png_path: Path) -> np.ndarray:
    img = bpy.data.images.load(str(png_path), check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return arr.reshape((h, w, 4))[::-1].copy()  # top-down (row 0 = v=1)


def save_png_rgba(arr_topdown: np.ndarray, png_path: Path):
    h, w, _ = arr_topdown.shape
    flipped = np.clip(arr_topdown[::-1], 0.0, 1.0).astype(np.float32)
    img = bpy.data.images.new("_tmp_png", width=w, height=h, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    img.file_format = "PNG"
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = str(png_path)
    img.save()
    bpy.data.images.remove(img)


def encode_webp(arr_topdown: np.ndarray, tmp_dir: Path, stem: str, quality: int, alpha_q: int = 90) -> bytes:
    png_p = tmp_dir / f"{stem}.png"
    webp_p = tmp_dir / f"{stem}.webp"
    save_png_rgba(arr_topdown, png_p)
    subprocess.run(
        ["cwebp", "-quiet", "-q", str(quality), "-alpha_q", str(alpha_q), "-m", "6", str(png_p), "-o", str(webp_p)],
        check=True,
    )
    return webp_p.read_bytes()


def write_hero_glb(out_path: Path, meta: dict, pos, nrm, uv, reg, jid, wgt, mim, idx, alb_bytes: bytes, srf_bytes: bytes):
    nv = len(pos) // 3
    ni = len(idx)

    def pad4(b: bytes) -> bytes:
        rem = (-len(b)) % 4
        return b + (b"\x00" * rem) if rem else b

    buf_pos = np.asarray(pos, dtype="<f4").tobytes()
    buf_nrm = np.asarray(nrm, dtype="<f4").tobytes()
    buf_uv = np.asarray(uv, dtype="<f4").tobytes()
    buf_jid = np.asarray(jid, dtype=np.uint8).tobytes()
    buf_wgt = np.asarray(wgt, dtype=np.uint8).tobytes()
    buf_reg = np.asarray(reg, dtype=np.uint8).tobytes()
    buf_mim = np.asarray(mim, dtype=np.uint8).tobytes()
    buf_idx = np.asarray(idx, dtype="<u2").tobytes()
    ibms = np.tile(np.eye(4, dtype="<f4").ravel(), 15).tobytes()

    views = []
    chunks = []
    offset = 0

    def add_view(data: bytes, target=None):
        nonlocal offset
        v = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target is not None:
            v["target"] = target
        views.append(v)
        p = pad4(data)
        chunks.append(p)
        offset += len(p)
        return len(views) - 1

    bv_pos = add_view(buf_pos, 34962)
    bv_nrm = add_view(buf_nrm, 34962)
    bv_uv = add_view(buf_uv, 34962)
    bv_jid = add_view(buf_jid, 34962)
    bv_wgt = add_view(buf_wgt, 34962)
    bv_reg = add_view(buf_reg, 34962)
    bv_mim = add_view(buf_mim, 34962)
    bv_idx = add_view(buf_idx, 34963)
    bv_ibm = add_view(ibms)
    bv_alb = add_view(alb_bytes)
    bv_srf = add_view(srf_bytes)
    bin_blob = b"".join(chunks)

    pos_arr = np.asarray(pos, dtype=np.float32).reshape((-1, 3))
    pos_min = [round(float(x), 6) for x in pos_arr.min(axis=0)]
    pos_max = [round(float(x), 6) for x in pos_arr.max(axis=0)]

    joints = meta["joints"]
    nodes = [{"name": meta["id"] + "_mesh", "mesh": 0, "skin": 0}]
    for jname in JOINT_NAMES:
        t = joints.get(jname, joints["Pelvis"])
        nodes.append({"name": jname, "translation": [round(float(x), 6) for x in t]})

    gltf = {
        "asset": {"version": "2.0", "generator": "madverse-compact-avatar-baker"},
        "extensionsUsed": ["EXT_texture_webp"],
        "extensionsRequired": ["EXT_texture_webp"],
        "scene": 0,
        "scenes": [{"name": meta["id"], "nodes": [0, 1]}],
        "nodes": nodes,
        "skins": [{
            "name": "MadverseVisitorRig15",
            "joints": list(range(1, 16)),
            "inverseBindMatrices": 8,
        }],
        "meshes": [{
            "name": meta["id"],
            "primitives": [{
                "attributes": {
                    "POSITION": 0,
                    "NORMAL": 1,
                    "TEXCOORD_0": 2,
                    "JOINTS_0": 3,
                    "WEIGHTS_0": 4,
                    "_REGION": 5,
                    "_MIMIC": 6,
                },
                "indices": 7,
                "material": 0,
                "mode": 4,
            }],
            "extras": {"madverse": meta},
        }],
        "materials": [{
            "name": meta["id"] + "_pbr",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 0},
                "metallicFactor": 0.0,
                "roughnessFactor": 0.68,
            },
            "normalTexture": {"index": 1},
            "alphaMode": "OPAQUE",
            "doubleSided": False,
        }],
        "textures": [
            {"sampler": 0, "extensions": {"EXT_texture_webp": {"source": 0}}},
            {"sampler": 0, "extensions": {"EXT_texture_webp": {"source": 1}}},
        ],
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
        "images": [
            {"name": "albedo", "mimeType": "image/webp", "bufferView": bv_alb},
            {"name": "surface", "mimeType": "image/webp", "bufferView": bv_srf},
        ],
        "accessors": [
            {"bufferView": bv_pos, "componentType": 5126, "count": nv, "type": "VEC3", "min": pos_min, "max": pos_max},
            {"bufferView": bv_nrm, "componentType": 5126, "count": nv, "type": "VEC3"},
            {"bufferView": bv_uv,  "componentType": 5126, "count": nv, "type": "VEC2"},
            {"bufferView": bv_jid, "componentType": 5121, "count": nv, "type": "VEC4"},
            {"bufferView": bv_wgt, "componentType": 5121, "count": nv, "type": "VEC4", "normalized": True},
            {"bufferView": bv_reg, "componentType": 5121, "count": nv, "type": "SCALAR"},
            {"bufferView": bv_mim, "componentType": 5121, "count": nv, "type": "VEC4", "normalized": True},
            {"bufferView": bv_idx, "componentType": 5123, "count": ni, "type": "SCALAR"},
            {"bufferView": bv_ibm, "componentType": 5126, "count": 15, "type": "MAT4"},
        ],
        "bufferViews": views,
        "buffers": [{"byteLength": len(bin_blob)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    json_bytes += b" " * ((-len(json_bytes)) % 4)
    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)

    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_blob), 0x004E4942))
        f.write(bin_blob)


def barycentric_vec(p: Vector, a: Vector, b: Vector, c: Vector):
    v0 = b - a
    v1 = c - a
    v2 = p - a
    d00 = v0.dot(v0)
    d01 = v0.dot(v1)
    d11 = v1.dot(v1)
    d20 = v2.dot(v0)
    d21 = v2.dot(v1)
    denom = d00 * d11 - d01 * d01
    if abs(denom) < 1e-14:
        return (1.0, 0.0, 0.0)
    v = (d11 * d20 - d01 * d21) / denom
    w = (d00 * d21 - d01 * d20) / denom
    u = 1.0 - v - w
    u = max(0.0, u)
    v = max(0.0, v)
    w = max(0.0, w)
    s = u + v + w
    if s < 1e-12:
        return (1.0, 0.0, 0.0)
    return (u / s, v / s, w / s)


def compute_tri_tangents(pos: np.ndarray, uv: np.ndarray, tris: np.ndarray):
    """Per-triangle unit (T, B) vectors matching texturedNormal() in src/surface.js (OpenGL +V)."""
    p0 = pos[tris[:, 0]]
    p1 = pos[tris[:, 1]]
    p2 = pos[tris[:, 2]]
    uv0 = uv[tris[:, 0]]
    uv1 = uv[tris[:, 1]]
    uv2 = uv[tris[:, 2]]
    dp1 = p1 - p0
    dp2 = p2 - p0
    duv1 = uv1 - uv0
    duv2 = uv2 - uv0
    det = duv1[:, 0] * duv2[:, 1] - duv1[:, 1] * duv2[:, 0]
    sgn = np.where(det >= 0.0, 1.0, -1.0)[:, None]
    t = (dp1 * duv2[:, 1:2] - dp2 * duv1[:, 1:2]) * sgn
    b = (dp2 * duv1[:, 0:1] - dp1 * duv2[:, 0:1]) * sgn
    t_len = np.linalg.norm(t, axis=1, keepdims=True)
    b_len = np.linalg.norm(b, axis=1, keepdims=True)
    t = np.where(t_len > 1e-10, t / np.maximum(t_len, 1e-10), np.array([1.0, 0.0, 0.0]))
    b = np.where(b_len > 1e-10, b / np.maximum(b_len, 1e-10), np.array([0.0, 1.0, 0.0]))
    return t.astype(np.float32), b.astype(np.float32)


def sample_bilinear(img_topdown: np.ndarray, u: np.ndarray, v: np.ndarray) -> np.ndarray:
    """Bilinear sample a top-down (H, W, 4) float32 image at UV arrays (v=1 is row 0)."""
    H, W, _ = img_topdown.shape
    fx = np.clip(u, 0.0, 1.0) * (W - 1)
    fy = np.clip(1.0 - v, 0.0, 1.0) * (H - 1)
    x0 = np.floor(fx).astype(np.int32)
    y0 = np.floor(fy).astype(np.int32)
    x1 = np.minimum(x0 + 1, W - 1)
    y1 = np.minimum(y0 + 1, H - 1)
    tx = (fx - x0)[:, None]
    ty = (fy - y0)[:, None]
    c00 = img_topdown[y0, x0]
    c10 = img_topdown[y0, x1]
    c01 = img_topdown[y1, x0]
    c11 = img_topdown[y1, x1]
    return (c00 * (1.0 - tx) + c10 * tx) * (1.0 - ty) + (c01 * (1.0 - tx) + c11 * tx) * ty


def dilate_rgba(img: np.ndarray, mask: np.ndarray, iterations: int = 14) -> np.ndarray:
    """Extend valid UV texels outward into gutter pixels so mipmapping never bleeds black."""
    out = img.copy()
    valid = mask.copy()
    shifts = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
    H, W = valid.shape
    for _ in range(iterations):
        if valid.all():
            break
        acc = np.zeros_like(out)
        cnt = np.zeros((H, W), dtype=np.float32)
        for dy, dx in shifts:
            y0s, y1s = max(0, -dy), H - max(0, dy)
            x0s, x1s = max(0, -dx), W - max(0, dx)
            y0d, y1d = max(0, dy), H - max(0, -dy)
            x0d, x1d = max(0, dx), W - max(0, -dx)
            v_src = valid[y0s:y1s, x0s:x1s]
            acc[y0d:y1d, x0d:x1d] += out[y0s:y1s, x0s:x1s] * v_src[:, :, None]
            cnt[y0d:y1d, x0d:x1d] += v_src
        fill = (~valid) & (cnt > 0)
        if not fill.any():
            break
        out[fill] = acc[fill] / cnt[fill, None]
        valid[fill] = True
    return out


def bake_bvh_maps(
    lo_pos: np.ndarray,
    lo_nrm: np.ndarray,
    lo_uv: np.ndarray,
    lo_tris: np.ndarray,
    hi_bvh: BVHTree,
    hi_pos: np.ndarray,
    hi_nrm: np.ndarray,
    hi_uv: np.ndarray,
    hi_tris: np.ndarray,
    hi_alb: np.ndarray,
    hi_srf: np.ndarray,
    alb_size: int = 512,
    srf_size: int = 256,
):
    """Rasterize low-res UV triangles and transfer albedo (2x2 SSAA) + surface (tangent normal,
    roughness, AO) directly from the exact nearest surface point on the high-res BVH."""
    hi_T, hi_B = compute_tri_tangents(hi_pos, hi_uv, hi_tris)
    lo_T, lo_B = compute_tri_tangents(lo_pos, lo_uv, lo_tris)

    def rasterize_grid(size: int, ss: int):
        """Return lists of (py, px, lo_tri_idx, b0, b1, b2) for every covered sub-texel."""
        step = 1.0 / (size * ss)
        half = 0.5 * step
        py_list, px_list, ti_list, b0_list, b1_list, b2_list = [], [], [], [], [], []
        n_tris = len(lo_tris)
        # Pre-fetch UV coordinates of all low-res triangles
        uv0 = lo_uv[lo_tris[:, 0]]
        uv1 = lo_uv[lo_tris[:, 1]]
        uv2 = lo_uv[lo_tris[:, 2]]
        # Convert UV -> pixel space (y=0 at top corresponds to v=1)
        x0 = uv0[:, 0] * size
        y0 = (1.0 - uv0[:, 1]) * size
        x1 = uv1[:, 0] * size
        y1 = (1.0 - uv1[:, 1]) * size
        x2 = uv2[:, 0] * size
        y2 = (1.0 - uv2[:, 1]) * size

        for ti in range(n_tris):
            ax, ay = float(x0[ti]), float(y0[ti])
            bx, by = float(x1[ti]), float(y1[ti])
            cx, cy = float(x2[ti]), float(y2[ti])
            area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
            if abs(area) < 1e-10:
                continue
            inv_area = 1.0 / area
            min_x = max(0, int(math.floor(min(ax, bx, cx) * ss)))
            max_x = min(size * ss - 1, int(math.ceil(max(ax, bx, cx) * ss)))
            min_y = max(0, int(math.floor(min(ay, by, cy) * ss)))
            max_y = min(size * ss - 1, int(math.ceil(max(ay, by, cy) * ss)))
            if min_x > max_x or min_y > max_y:
                continue
            xs = (np.arange(min_x, max_x + 1, dtype=np.float32) + 0.5) / ss
            ys = (np.arange(min_y, max_y + 1, dtype=np.float32) + 0.5) / ss
            gx, gy = np.meshgrid(xs, ys)
            # Barycentrics
            w0 = ((bx - gx) * (cy - gy) - (cx - gx) * (by - gy)) * inv_area
            w1 = ((cx - gx) * (ay - gy) - (ax - gx) * (cy - gy)) * inv_area
            w2 = 1.0 - w0 - w1
            # Small negative tolerance catches shared edges cleanly without gaps
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not inside.any():
                continue
            iy, ix = np.nonzero(inside)
            py_list.append((min_y + iy) // ss)
            px_list.append((min_x + ix) // ss)
            ti_list.append(np.full(len(iy), ti, dtype=np.int32))
            bw0 = np.clip(w0[inside], 0.0, 1.0)
            bw1 = np.clip(w1[inside], 0.0, 1.0)
            bw2 = np.clip(w2[inside], 0.0, 1.0)
            bs = bw0 + bw1 + bw2
            b0_list.append(bw0 / bs)
            b1_list.append(bw1 / bs)
            b2_list.append(bw2 / bs)

        return (
            np.concatenate(py_list),
            np.concatenate(px_list),
            np.concatenate(ti_list),
            np.concatenate(b0_list),
            np.concatenate(b1_list),
            np.concatenate(b2_list),
        )

    def lookup_hi(pts_3d: np.ndarray):
        """Query exact nearest point on hi_bvh for every 3D point."""
        n = len(pts_3d)
        hi_ti = np.empty(n, dtype=np.int32)
        hi_loc = np.empty((n, 3), dtype=np.float32)
        fn = hi_bvh.find_nearest
        for k in range(n):
            loc, _, idx_t, _ = fn(pts_3d[k])
            hi_ti[k] = idx_t
            hi_loc[k, 0] = loc.x
            hi_loc[k, 1] = loc.y
            hi_loc[k, 2] = loc.z
        # Vectorized barycentrics on hit high-res triangles
        va = hi_pos[hi_tris[hi_ti, 0]]
        vb = hi_pos[hi_tris[hi_ti, 1]]
        vc = hi_pos[hi_tris[hi_ti, 2]]
        v0 = vb - va
        v1 = vc - va
        v2 = hi_loc - va
        d00 = np.einsum("ij,ij->i", v0, v0)
        d01 = np.einsum("ij,ij->i", v0, v1)
        d11 = np.einsum("ij,ij->i", v1, v1)
        d20 = np.einsum("ij,ij->i", v2, v0)
        d21 = np.einsum("ij,ij->i", v2, v1)
        denom = d00 * d11 - d01 * d01
        safe = np.where(np.abs(denom) > 1e-14, denom, 1.0)
        bv = np.where(np.abs(denom) > 1e-14, (d11 * d20 - d01 * d21) / safe, 0.0)
        bw = np.where(np.abs(denom) > 1e-14, (d00 * d21 - d01 * d20) / safe, 0.0)
        bu = 1.0 - bv - bw
        bu = np.clip(bu, 0.0, 1.0)
        bv = np.clip(bv, 0.0, 1.0)
        bw = np.clip(bw, 0.0, 1.0)
        bs = np.maximum(bu + bv + bw, 1e-12)
        return hi_ti, bu / bs, bv / bs, bw / bs

    # --- 1. Albedo (512x512, 2x2 supersampled) ---
    py, px, ti, b0, b1, b2 = rasterize_grid(alb_size, ss=2)
    p_lo = (
        lo_pos[lo_tris[ti, 0]] * b0[:, None]
        + lo_pos[lo_tris[ti, 1]] * b1[:, None]
        + lo_pos[lo_tris[ti, 2]] * b2[:, None]
    )
    hi_ti, hu, hv, hw = lookup_hi(p_lo)
    uv_hi = (
        hi_uv[hi_tris[hi_ti, 0]] * hu[:, None]
        + hi_uv[hi_tris[hi_ti, 1]] * hv[:, None]
        + hi_uv[hi_tris[hi_ti, 2]] * hw[:, None]
    )
    col_s = sample_bilinear(hi_alb, uv_hi[:, 0], uv_hi[:, 1])
    alb_acc = np.zeros((alb_size, alb_size, 4), dtype=np.float32)
    alb_cnt = np.zeros((alb_size, alb_size), dtype=np.float32)
    np.add.at(alb_acc, (py, px), col_s)
    np.add.at(alb_cnt, (py, px), 1.0)
    alb_mask = alb_cnt > 0
    alb_out = np.zeros_like(alb_acc)
    alb_out[alb_mask] = alb_acc[alb_mask] / alb_cnt[alb_mask, None]
    alb_out = dilate_rgba(alb_out, alb_mask, iterations=14)
    alb_out[:, :, 3] = 1.0

    # --- 2. Surface (256x256: tangent normal RG + calibrated roughness B + Cycles AO A) ---
    py, px, ti, b0, b1, b2 = rasterize_grid(srf_size, ss=1)
    p_lo = (
        lo_pos[lo_tris[ti, 0]] * b0[:, None]
        + lo_pos[lo_tris[ti, 1]] * b1[:, None]
        + lo_pos[lo_tris[ti, 2]] * b2[:, None]
    )
    n_lo = (
        lo_nrm[lo_tris[ti, 0]] * b0[:, None]
        + lo_nrm[lo_tris[ti, 1]] * b1[:, None]
        + lo_nrm[lo_tris[ti, 2]] * b2[:, None]
    )
    n_lo /= np.maximum(np.linalg.norm(n_lo, axis=1, keepdims=True), 1e-8)

    hi_ti, hu, hv, hw = lookup_hi(p_lo)
    uv_hi = (
        hi_uv[hi_tris[hi_ti, 0]] * hu[:, None]
        + hi_uv[hi_tris[hi_ti, 1]] * hv[:, None]
        + hi_uv[hi_tris[hi_ti, 2]] * hw[:, None]
    )
    srf_s = sample_bilinear(hi_srf, uv_hi[:, 0], uv_hi[:, 1])

    # Reconstruct world-space perturbed normal from high-res normal + high-res surface RG
    n_hi = (
        hi_nrm[hi_tris[hi_ti, 0]] * hu[:, None]
        + hi_nrm[hi_tris[hi_ti, 1]] * hv[:, None]
        + hi_nrm[hi_tris[hi_ti, 2]] * hw[:, None]
    )
    n_hi /= np.maximum(np.linalg.norm(n_hi, axis=1, keepdims=True), 1e-8)
    t_hi = hi_T[hi_ti]
    b_hi = hi_B[hi_ti]
    t_hi = t_hi - n_hi * np.einsum("ij,ij->i", t_hi, n_hi)[:, None]
    b_hi = b_hi - n_hi * np.einsum("ij,ij->i", b_hi, n_hi)[:, None]
    t_hi /= np.maximum(np.linalg.norm(t_hi, axis=1, keepdims=True), 1e-8)
    b_hi /= np.maximum(np.linalg.norm(b_hi, axis=1, keepdims=True), 1e-8)
    ox = srf_s[:, 0] * 2.0 - 1.0
    oy = srf_s[:, 1] * 2.0 - 1.0
    oz = np.sqrt(np.maximum(0.157, 1.0 - ox * ox - oy * oy))
    n_world = n_hi * oz[:, None] + t_hi * ox[:, None] + b_hi * oy[:, None]
    n_world /= np.maximum(np.linalg.norm(n_world, axis=1, keepdims=True), 1e-8)

    # Project n_world into low-res orthonormal tangent basis (T_lo, B_lo, N_lo)
    t_lo = lo_T[ti]
    b_lo = lo_B[ti]
    t_lo = t_lo - n_lo * np.einsum("ij,ij->i", t_lo, n_lo)[:, None]
    b_lo = b_lo - n_lo * np.einsum("ij,ij->i", b_lo, n_lo)[:, None]
    t_lo /= np.maximum(np.linalg.norm(t_lo, axis=1, keepdims=True), 1e-8)
    b_lo /= np.maximum(np.linalg.norm(b_lo, axis=1, keepdims=True), 1e-8)
    nx_lo = np.clip(np.einsum("ij,ij->i", n_world, t_lo), -0.88, 0.88)
    ny_lo = np.clip(np.einsum("ij,ij->i", n_world, b_lo), -0.88, 0.88)

    srf_packed = np.empty((len(py), 4), dtype=np.float32)
    srf_packed[:, 0] = nx_lo * 0.5 + 0.5
    srf_packed[:, 1] = ny_lo * 0.5 + 0.5
    srf_packed[:, 2] = np.clip(srf_s[:, 2], 0.32, 0.95)
    srf_packed[:, 3] = np.clip(srf_s[:, 3], 0.0, 1.0)

    srf_acc = np.zeros((srf_size, srf_size, 4), dtype=np.float32)
    srf_cnt = np.zeros((srf_size, srf_size), dtype=np.float32)
    np.add.at(srf_acc, (py, px), srf_packed)
    np.add.at(srf_cnt, (py, px), 1.0)
    srf_mask = srf_cnt > 0
    srf_out = np.zeros_like(srf_acc)
    srf_out[srf_mask] = srf_acc[srf_mask] / srf_cnt[srf_mask, None]
    srf_out = dilate_rgba(srf_out, srf_mask, iterations=12)
    return alb_out, srf_out


def build_compact(char_id: str):
    clear_scene()
    near_key = PAIRED[char_id]
    src_path = AVATAR_DIR / f"{near_key}.glb"
    out_path = AVATAR_DIR / f"{char_id}-low.glb"
    print(f"\n=== Building compact avatar {char_id}-low.glb from {near_key}.glb ===", flush=True)

    data = read_hero_glb(src_path)
    meta = data["meta"]
    joints = meta["joints"]
    pos = data["pos"]
    nrm = data["nrm"]
    uv = data["uv"]
    jid = data["jid"]
    wgt = data["wgt"]
    reg = data["reg"]
    mim = data["mim"]
    idx = data["idx"].astype(np.int32)
    tris = idx.reshape((-1, 3))

    with tempfile.TemporaryDirectory(prefix=f"compact-{char_id}-") as tmp_str:
        tmp = Path(tmp_str)
        # 1. Decode high-res albedo & surface WebP textures
        hi_alb_webp = tmp / "hi_alb.webp"
        hi_srf_webp = tmp / "hi_srf.webp"
        hi_alb_png = tmp / "hi_alb.png"
        hi_srf_png = tmp / "hi_srf.png"
        hi_alb_webp.write_bytes(data["albedo_webp"])
        hi_srf_webp.write_bytes(data["surface_webp"])
        subprocess.run(["dwebp", str(hi_alb_webp), "-quiet", "-o", str(hi_alb_png)], check=True)
        subprocess.run(["dwebp", str(hi_srf_webp), "-quiet", "-o", str(hi_srf_png)], check=True)
        hi_alb = load_png_rgba(hi_alb_png)
        hi_srf = load_png_rgba(hi_srf_png)

        # 2. Build high-res BVH and welded decimation candidate mesh
        hi_verts = [Vector(p) for p in pos.tolist()]
        hi_faces = [tuple(t) for t in tris.tolist()]
        hi_bvh = BVHTree.FromPolygons(hi_verts, hi_faces)

        lo_mesh = bpy.data.meshes.new(f"{char_id}_lo")
        lo_mesh.from_pydata([tuple(p) for p in pos.tolist()], [], hi_faces)
        lo_mesh.update()
        lo_obj = bpy.data.objects.new(f"{char_id}_lo", lo_mesh)
        bpy.context.collection.objects.link(lo_obj)

        bm = bmesh.new()
        bm.from_mesh(lo_mesh)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        bm.to_mesh(lo_mesh)
        bm.free()
        lo_mesh.update()

        # Assign decimation weights (higher weight = collapse more; lower = protect!)
        vg_dec = lo_obj.vertex_groups.new(name="_DecWeight")
        eye_y = float(joints["LEye"][1])
        eye_z = float(joints["LEye"][2])
        head_y = float(joints["Head"][1])
        pelvis_y = float(joints["Pelvis"][1])
        pelvis_z = float(joints["Pelvis"][2])
        l_sh_x = float(joints["L UpperArm"][0])
        is_m16 = (char_id == "m16")

        for v in lo_mesh.vertices:
            loc, _, tri_i, _ = hi_bvh.find_nearest(v.co)
            t = hi_faces[tri_i]
            best_vi = min(t, key=lambda vi: (hi_verts[vi] - loc).length_squared)
            r = int(reg[best_vi])
            j0 = int(jid[best_vi, 0])
            x, y, z = v.co.x, v.co.y, v.co.z

            in_face_box = (abs(x) < 0.088 and abs(y - eye_y) < 0.085 and z > eye_z - 0.095)
            in_glasses = (abs(x) < 0.092 and abs(y - eye_y) < 0.032 and z > eye_z - 0.11)
            in_m16_sleeve = (is_m16 and abs(x) > 0.138 and 1.22 < y < 1.51 and z > -0.02)
            in_m16_face = (is_m16 and abs(x) < 0.085 and 1.61 < y < 1.79 and z > 0.035)

            if in_m16_face:
                w = 0.0  # Keep >= 220 face vertices on m16 (tests/hero-avatars.mjs)
            elif r == 1 or in_glasses:
                w = 0.06  # Strongly protect face, eyes, nose, lips, glasses
            elif in_face_box:
                w = 0.25
            elif in_m16_sleeve:
                w = 0.12  # Keep >= 280 sleeve vertices on m16 (tests/hero-avatars.mjs)
            elif j0 in (13, 14):
                w = 0.42
            elif j0 in (6, 7, 11, 12):
                w = 0.68
            elif r == 2:
                w = 0.96
            else:
                w = 1.00
            vg_dec.add([v.index], w, "REPLACE")

        target_tris = 2620 if is_m16 else 2560
        cur_tris = len(lo_mesh.polygons)
        bpy.context.view_layer.objects.active = lo_obj
        mod = lo_obj.modifiers.new("CompactDecimate", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = target_tris / max(1, cur_tris)
        mod.vertex_group = vg_dec.name
        mod.vertex_group_factor = 6.0 if is_m16 else 1.85
        bpy.ops.object.modifier_apply(modifier="CompactDecimate")
        vg_rm = lo_obj.vertex_groups.get("_DecWeight")
        if vg_rm is not None:
            lo_obj.vertex_groups.remove(vg_rm)

        bm = bmesh.new()
        bm.from_mesh(lo_mesh)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.to_mesh(lo_mesh)
        bm.free()
        lo_mesh.polygons.foreach_set("use_smooth", [True] * len(lo_mesh.polygons))
        lo_mesh.update()

        # 3. Partition faces into guaranteed-closed anatomical UV charts!
        #    - Front face (above chin, facing forward) uses a clean cylindrical-frontal UV projection
        #      so eyes, glasses, nose, and mouth get uniform 1:1 undistorted texel density (ZERO
        #      conformal center-shrinking and ZERO seams on face/forehead/temples!).
        #    - Back/side scalp, torso, arms, hands, legs, shoes use clean front/back charts, with
        #      automatic UV fold detection that splits any self-overlapping island cleanly.
        neck_cut_y = head_y + 0.008
        waist_cut_y = pelvis_y - 0.035
        l_arm_x = l_sh_x * 0.88
        l_wr_y = float(joints["L Hand"][1]) + 0.025
        head_cz = float(joints["Head"][2])

        bm = bmesh.new()
        bm.from_mesh(lo_mesh)
        bm.faces.ensure_lookup_table()
        bm.edges.ensure_lookup_table()

        face_chart = {}
        for f in bm.faces:
            c = f.calc_center_median()
            n = f.normal
            loc, _, tri_i, _ = hi_bvh.find_nearest(c)
            t = hi_faces[tri_i]
            bvi = min(t, key=lambda vi: (hi_verts[vi] - loc).length_squared)
            r = int(reg[bvi])
            j0 = int(jid[bvi, 0])
            front = 1 if (c.z >= pelvis_z or n.z > 0.25) else 0

            if c.y > neck_cut_y or j0 == 2:
                # Front face portrait chart: face skin + eyes + glasses + immediate forehead/temples
                in_face = (
                    (r == 1 and c.z > head_cz - 0.01)
                    or (c.z > head_cz + 0.018 and c.y < eye_y + 0.072 and abs(c.x) < 0.088 and n.z > -0.15)
                )
                if in_face:
                    chart = 10  # FRONT FACE (cylindrical portrait projection + 2.6x boost!)
                elif c.y > eye_y + 0.055 and n.y > 0.35:
                    chart = 13  # Top of crown / cap top
                else:
                    chart = 11 if c.x >= 0.0 else 12  # Back/sides of hair & head
            elif j0 == 14:
                chart = 20 + front  # L Hand
            elif j0 == 13:
                chart = 22 + front  # R Hand
            elif j0 in (11, 12) or (c.x > l_arm_x and c.y > l_wr_y - 0.12):
                chart = 30 + front  # L Arm
            elif j0 in (6, 7) or (c.x < -l_arm_x and c.y > l_wr_y - 0.12):
                chart = 32 + front  # R Arm
            elif c.y < 0.115 or j0 in (5, 10):
                side = 0 if c.x >= 0.0 else 1
                sole = 2 if (c.y < 0.025 and n.y < -0.5) else 0
                chart = 60 + side + sole  # Shoes
            elif c.y < waist_cut_y or j0 in (3, 4, 8, 9):
                side = 0 if c.x >= 0.0 else 2
                chart = 50 + side + front  # Legs (L/R x front/back)
            else:
                chart = 40 + front  # Torso (front/back)
            face_chart[f.index] = chart

        for e in bm.edges:
            if len(e.link_faces) == 2:
                c0 = face_chart[e.link_faces[0].index]
                c1 = face_chart[e.link_faces[1].index]
                e.seam = (c0 != c1)
            else:
                e.seam = True

        bm.to_mesh(lo_mesh)
        bm.free()
        lo_mesh.update()

        bpy.ops.object.select_all(action="DESELECT")
        lo_obj.select_set(True)
        bpy.context.view_layer.objects.active = lo_obj
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=0.016)
        bpy.ops.object.mode_set(mode="OBJECT")

        # Assign clean cylindrical-frontal UV directly to the FRONT FACE chart (chart 10)
        # so eyes, glasses, nose, and mouth have uniform undistorted texel density!
        # Also detect any non-face islands with folded/inverted UV triangles and cleanly
        # smart-project ONLY those islands so ZERO UV self-overlaps exist anywhere!
        bm = bmesh.new()
        bm.from_mesh(lo_mesh)
        uv_layer = bm.loops.layers.uv.active
        bm.faces.ensure_lookup_table()
        bm.edges.ensure_lookup_table()

        face_radius = 0.088
        for f in bm.faces:
            if face_chart[f.index] == 10:
                for l in f.loops:
                    co = l.vert.co
                    ang = math.atan2(co.x, max(0.015, co.z - (head_cz - 0.02)))
                    l[uv_layer].uv.x = ang * face_radius
                    l[uv_layer].uv.y = co.y - head_y

        # Check all non-face islands for flipped/folded UV triangles
        visited = set()
        islands = []
        for f in bm.faces:
            if f.index in visited:
                continue
            stack = [f]
            isl = []
            visited.add(f.index)
            while stack:
                cf = stack.pop()
                isl.append(cf)
                for edge in cf.edges:
                    if edge.seam or len(edge.link_faces) != 2:
                        continue
                    nf = edge.link_faces[0] if edge.link_faces[1] == cf else edge.link_faces[1]
                    if nf.index not in visited:
                        visited.add(nf.index)
                        stack.append(nf)
            islands.append(isl)

        folded_face_indices = set()
        for isl in islands:
            cid_isl = face_chart[isl[0].index]
            if cid_isl == 10:
                continue
            pos_area = 0.0
            neg_area = 0.0
            for f in isl:
                pts = [l[uv_layer].uv for l in f.loops]
                if len(pts) >= 3:
                    sa = 0.5 * (
                        (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y)
                        - (pts[2].x - pts[0].x) * (pts[1].y - pts[0].y)
                    )
                    if sa >= 0.0:
                        pos_area += sa
                    else:
                        neg_area += -sa
            tot = pos_area + neg_area
            if tot > 1e-12 and min(pos_area, neg_area) / tot > 0.015:
                for f in isl:
                    folded_face_indices.add(f.index)

        bm.to_mesh(lo_mesh)
        bm.free()
        lo_mesh.update()

        if folded_face_indices:
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="DESELECT")
            bpy.ops.object.mode_set(mode="OBJECT")
            for fi in folded_face_indices:
                lo_mesh.polygons[fi].select = True
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.uv.smart_project(
                angle_limit=math.radians(66.0),
                margin_method="SCALED",
                island_margin=0.016,
                area_weight=0.0,
                correct_aspect=True,
                scale_to_bounds=False,
            )
            bpy.ops.object.mode_set(mode="OBJECT")

        # Normalize ALL UV islands (by actual UV connectivity) to 3D surface area, then boost
        # FRONT FACE (chart 10) by 2.4x and FRONT TORSO (chart 41) by 1.25x, then pack cleanly!
        bm = bmesh.new()
        bm.from_mesh(lo_mesh)
        uv_layer = bm.loops.layers.uv.active
        bm.faces.ensure_lookup_table()
        visited = set()
        islands = []
        for f in bm.faces:
            if f.index in visited:
                continue
            stack = [f]
            isl = []
            visited.add(f.index)
            while stack:
                cf = stack.pop()
                isl.append(cf)
                cf_uvs = {l.vert.index: l[uv_layer].uv for l in cf.loops}
                for edge in cf.edges:
                    if len(edge.link_faces) != 2:
                        continue
                    nf = edge.link_faces[0] if edge.link_faces[1] == cf else edge.link_faces[1]
                    if nf.index in visited:
                        continue
                    nf_uvs = {l.vert.index: l[uv_layer].uv for l in nf.loops}
                    v0, v1 = edge.verts[0].index, edge.verts[1].index
                    if (cf_uvs[v0] - nf_uvs[v0]).length < 1e-4 and (cf_uvs[v1] - nf_uvs[v1]).length < 1e-4:
                        visited.add(nf.index)
                        stack.append(nf)
            islands.append(isl)

        for isl in islands:
            area_3d = sum(f.calc_area() for f in isl)
            area_uv = 0.0
            for f in isl:
                pts = [l[uv_layer].uv for l in f.loops]
                if len(pts) >= 3:
                    area_uv += 0.5 * abs(
                        (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y)
                        - (pts[2].x - pts[0].x) * (pts[1].y - pts[0].y)
                    )
            if area_3d > 1e-8 and area_uv > 1e-10:
                chart_id = face_chart[isl[0].index]
                if chart_id == 10:
                    mult = 2.40  # Crisp undistorted front-face portrait!
                elif chart_id == 41:
                    mult = 1.25  # Front torso (logos, drawstrings, plaid)
                elif chart_id in (20, 21, 22, 23):
                    mult = 1.15  # Hands
                else:
                    mult = 1.00
                sc = math.sqrt(area_3d / area_uv) * mult
                pts_all = [l[uv_layer].uv for f in isl for l in f.loops]
                cx = sum(p.x for p in pts_all) / len(pts_all)
                cy = sum(p.y for p in pts_all) / len(pts_all)
                for p in pts_all:
                    p.x = cx + (p.x - cx) * sc
                    p.y = cy + (p.y - cy) * sc

        bm.to_mesh(lo_mesh)
        bm.free()
        lo_mesh.update()

        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(udim_source="CLOSEST_UDIM", rotate=True, scale=True, margin=0.016)
        bpy.ops.object.mode_set(mode="OBJECT")

        # 4. Transfer exact 15-channel skinning, _REGION, and _MIMIC from hi_obj -> lo_obj
        lo_mesh.calc_loop_triangles()
        uv_l = lo_mesh.uv_layers.active.data

        v_transfer = {}
        for v in lo_mesh.vertices:
            loc, _, tri_i, _ = hi_bvh.find_nearest(v.co)
            a, b, c = hi_faces[tri_i]
            pa, pb, pc = hi_verts[a], hi_verts[b], hi_verts[c]
            bw = barycentric_vec(loc, pa, pb, pc)
            ch_w = defaultdict(float)
            for vi_hi, bw_i in ((a, bw[0]), (b, bw[1]), (c, bw[2])):
                if bw_i <= 1e-6:
                    continue
                for k in range(4):
                    wk = int(wgt[vi_hi, k])
                    if wk > 0:
                        ch_w[int(jid[vi_hi, k])] += bw_i * (wk / 255.0)
            if v.co.y < 0.072:
                fch = 10 if v.co.x > 0.0 else 5
                j_out, w_out = (fch, 0, 0, 0), (255, 0, 0, 0)
            elif ch_w:
                top4 = sorted(ch_w.items(), key=lambda kv: -kv[1])[:4]
                tot = sum(val for _, val in top4)
                j_l = [0, 0, 0, 0]
                w_l = [0, 0, 0, 0]
                for ii, (ch, val) in enumerate(top4):
                    j_l[ii] = ch
                    w_l[ii] = int(round(255.0 * val / max(1e-6, tot)))
                w_l[0] += 255 - sum(w_l)
                j_out, w_out = tuple(j_l), tuple(w_l)
            else:
                j_out, w_out = (1, 0, 0, 0), (255, 0, 0, 0)

            nearest_hi = min((a, b, c), key=lambda vi: (hi_verts[vi] - loc).length_squared)
            r_out = int(reg[nearest_hi])
            m_out = tuple(int(x) for x in mim[nearest_hi])
            v_transfer[v.index] = (
                (round(float(v.co.x), 6), round(float(v.co.y), 6), round(float(v.co.z), 6)),
                j_out,
                w_out,
                r_out,
                m_out,
            )

        # Build deduplicated corner vertex buffers
        pos_o, nrm_o, uv_o, reg_o = [], [], [], []
        jid_o, wgt_o, mim_o, idx_o = [], [], [], []
        pt_m = {}
        for tri in lo_mesh.loop_triangles:
            for li in tri.loops:
                vi = lo_mesh.loops[li].vertex_index
                p_t, j_t, w_t, r_t, m_t = v_transfer[vi]
                u_c = float(uv_l[li].uv.x)
                v_c = float(uv_l[li].uv.y)
                n_vec = lo_mesh.corner_normals[li].vector.normalized()
                if n_vec.length < 0.5:
                    n_vec = Vector((0.0, 1.0, 0.0))
                n_key = (round(float(n_vec.x), 4), round(float(n_vec.y), 4), round(float(n_vec.z), 4))
                uv_key = (round(u_c, 5), round(v_c, 5))
                key = (vi, n_key, uv_key)
                oi = pt_m.get(key)
                if oi is None:
                    oi = len(pos_o) // 3
                    pt_m[key] = oi
                    pos_o.extend(p_t)
                    nrm_o.extend(n_key)
                    uv_o.extend(uv_key)
                    reg_o.append(r_t)
                    jid_o.extend(j_t)
                    wgt_o.extend(w_t)
                    mim_o.extend(m_t)
                idx_o.append(oi)

        nv_o = len(pos_o) // 3
        nt_o = len(idx_o) // 3
        face_t = sum(
            1 for i in range(0, len(idx_o), 3)
            if reg_o[idx_o[i]] == 1 or reg_o[idx_o[i + 1]] == 1 or reg_o[idx_o[i + 2]] == 1
        )
        assert nv_o < 65535 and 1500 < nt_o <= 2700, f"{char_id}: nv={nv_o} nt={nt_o}"

        # 5. Exact BVH nearest-surface rasterization bake (zero ray-miss holes, zero cage crossover!)
        lo_pos_np = np.asarray(pos_o, dtype=np.float32).reshape((-1, 3))
        lo_nrm_np = np.asarray(nrm_o, dtype=np.float32).reshape((-1, 3))
        lo_uv_np = np.asarray(uv_o, dtype=np.float32).reshape((-1, 2))
        lo_tris_np = np.asarray(idx_o, dtype=np.int32).reshape((-1, 3))

        lo_alb_512, lo_srf_256 = bake_bvh_maps(
            lo_pos_np, lo_nrm_np, lo_uv_np, lo_tris_np,
            hi_bvh, pos, nrm, uv, tris, hi_alb, hi_srf,
            alb_size=512, srf_size=256,
        )
        lo_srf_128 = lo_srf_256.reshape((128, 2, 128, 2, 4)).mean(axis=(1, 3)).astype(np.float32)

        # 6. Pick highest-quality texture pair fitting strictly under 200 KiB AFTER rayIndices
        env = dict(os.environ)
        env["PATH"] = "/opt/homebrew/bin:" + env.get("PATH", "")

        candidates = [
            (90, 256, lo_srf_256, 84),
            (88, 256, lo_srf_256, 80),
            (86, 256, lo_srf_256, 76),
            (88, 128, lo_srf_128, 82),
            (86, 128, lo_srf_128, 80),
            (82, 128, lo_srf_128, 76),
            (78, 128, lo_srf_128, 72),
            (72, 128, lo_srf_128, 68),
        ]
        base_geom_est = nv_o * 45 + nt_o * 6 + 2000 * 6 + 5200
        tex_budget = 197 * 1024 - base_geom_est

        final_bytes = 999999
        alb_q = srf_sz = srf_q = 0
        ab = sb = b""
        for idx_c, (cq, csz, csrf, csq) in enumerate(candidates):
            ab = encode_webp(lo_alb_512, tmp, f"alb_{cq}", cq, alpha_q=90)
            sb = encode_webp(csrf, tmp, f"srf_{csz}_{csq}", csq, alpha_q=92)
            if len(ab) + len(sb) > tex_budget and idx_c < len(candidates) - 1:
                continue
            alb_q, srf_sz, srf_q = cq, csz, csq
            meta_o = {
                "id": near_key,
                "hero": True,
                "opacity": True,
                "vertices": nv_o,
                "triangles": nt_o,
                "indices": len(idx_o),
                "joints": joints,
                "atlasSize": [512, 512],
                "surfaceSize": [srf_sz, srf_sz],
                "cyclesAO": True,
            }
            write_hero_glb(out_path, meta_o, pos_o, nrm_o, uv_o, reg_o, jid_o, wgt_o, mim_o, idx_o, ab, sb)
            subprocess.run(
                ["node", str(ROOT / "scripts" / "hero-avatar-lod.mjs"), "--rays", str(out_path)],
                check=True,
                env=env,
            )
            final_bytes = out_path.stat().st_size
            if final_bytes < 200 * 1024:
                break
        print(
            f"  OK {char_id}-low.glb: {final_bytes/1024:.1f} KiB | "
            f"v={nv_o} t={nt_o} faceT={face_t} islands={len(islands)} | "
            f"alb=512(q={alb_q},{len(ab)/1024:.1f}K) srf={srf_sz}(q={srf_q},{len(sb)/1024:.1f}K)",
            flush=True,
        )
        assert final_bytes < 200 * 1024, f"{char_id}-low.glb exceeded 200 KiB ({final_bytes})"


if __name__ == "__main__":
    req = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sorted(PAIRED.keys())
    for cid in req:
        if cid not in PAIRED:
            raise ValueError(f"Unknown character id: {cid}")
        build_compact(cid)
    print("\nCompact avatar baking complete!")
