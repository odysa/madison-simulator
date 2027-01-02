#!/usr/bin/env python3
"""Pack rigged photoreal PBR UW-Madison Hero Avatar GLBs for Madverse (WebGPU + WebGL 2).

Reads the rigged PBR GLB inputs listed in SPECS from HERO_SRC_DIR
and outputs lean, spec-compliant glTF 2.0 binaries to public/art/hero-avatars/:
  - public/art/hero-avatars/hero-f.glb  (UW-Madison female student)
  - public/art/hero-avatars/hero-m.glb  (UW-Madison male student)

Pipeline steps per avatar:
  1. Import rigged GLB into Blender 4.3.2 (discarding unused auxiliary objects).
  2. Pose the armature cleanly from wide A-pose into Madverse's relaxed neutral standing bind pose
     (arms naturally at sides with slight natural elbow bend, zero shoulder pinch or forearm twist)
     and apply the posed mesh.
  3. Ground feet soles cleanly at y = 0.000, center pelvis Z, convert to Madverse coordinates
     (+X left, +Y up, +Z forward) without mirroring, and extract all 15 Madverse rig joints.
  4. Remap the 24 humanoid bone weights cleanly onto Madverse's exact 15 bone channels (0..14),
     renormalized to sum to 1.0, with foot sole weights anchored cleanly for ground contact.
  5. Bake real Blender Cycles CPU ray-traced Ambient Occlusion (short crevice + contact AO)
     directly onto the posed mesh's native UV layout.
  6. Classify per-vertex material attributes (_REGION, _MIMIC) cleanly for Cinema PBR shading
     (skin SSS, hair anisotropic sheen, Charlie cloth sheen, sneaker dielectric, and per-character
     outfit/hair/skin tinting while preserving neutral-white UW logos and keeping the single-shell
     face 100% artifact-free with zero vertex tearing).
  7. Pack 2048x2048 WebP sRGB Albedo + 1024x1024 WebP Surface (tangent Normal RG + calibrated
     Roughness B + Cycles AO A) into spec-compliant glTF 2.0 .glb with EXT_texture_webp.

For a new local export, see docs/meshy-avatar-intake.md.

Usage:
  /tmp/blender-setup/Blender.app/Contents/MacOS/Blender -b --python-exit-code 1 -P scripts/blender/pack-meshy-hero.py
"""
import bpy
import bmesh
from mathutils import Matrix, Vector
import numpy as np
from collections import defaultdict
from pathlib import Path
import json
import math
import os
import struct
import sys
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
SRC_DIR = Path(os.environ.get("HERO_SRC_DIR", "/tmp/meshy-hero-v3"))
OUT_DIR = Path(os.environ.get("HERO_OUT_DIR", ROOT / "public" / "art" / "hero-avatars"))
DEBUG_DIR = Path(os.environ.get("HERO_DEBUG_DIR", "/tmp/hero-avatar-cache/meshy_debug"))
OUT_DIR.mkdir(parents=True, exist_ok=True)
DEBUG_DIR.mkdir(parents=True, exist_ok=True)

# Coordinate conversion: Blender (-Y forward, +Z up, +X left) -> Madverse (+Z forward, +Y up, +X left)
CONV = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))

# Exact 15-bone Madverse visitor rig channel order (matches src/life-visitor.js Visitor constructor!)
JOINT_NAMES = [
    "Pelvis", "Chest", "Head",
    "R Thigh", "R Calf", "R Foot", "R UpperArm", "R Forearm",
    "L Thigh", "L Calf", "L Foot", "L UpperArm", "L Forearm",
    "R Hand", "L Hand",
]

MESHY_TO_MADVERSE = {
    "Hips": 0,
    "Spine": 1, "Spine01": 1, "Spine02": 1, "neck": 1,
    "LeftShoulder": 1, "RightShoulder": 1,
    "Head": 2, "head_end": 2, "headfront": 2,
    "RightUpLeg": 3, "RightLeg": 4, "RightFoot": 5, "RightToeBase": 5,
    "RightArm": 6, "RightForeArm": 7,
    "LeftUpLeg": 8, "LeftLeg": 9, "LeftFoot": 10, "LeftToeBase": 10,
    "LeftArm": 11, "LeftForeArm": 12,
    "RightHand": 13,
    "LeftHand": 14,
}

# Optional tip / finger bones present on newer Meshy rigs (e.g. Meshy 7.5 meshyrig).
EXTRA_BONE_TO_MADVERSE = {
    "LeftHand_End": 14,
    "RightHand_End": 13,
    "LeftToe_end": 10,
    "RightToe_end": 5,
    "LeftToeEnd": 10,
    "RightToeEnd": 5,
}


def map_bone_to_channel(bname: str):
    """Map a Meshy humanoid bone name (including terminal tips and finger bones) to channel 0..14."""
    ch = MESHY_TO_MADVERSE.get(bname)
    if ch is not None:
        return ch
    ch = EXTRA_BONE_TO_MADVERSE.get(bname)
    if ch is not None:
        return ch
    low = bname.lower()
    if low.startswith("lefthand") or low.startswith("leftfinger") or low.startswith("l_hand"):
        return 14
    if low.startswith("righthand") or low.startswith("rightfinger") or low.startswith("r_hand"):
        return 13
    if low.startswith("lefttoe"):
        return 10
    if low.startswith("righttoe"):
        return 5
    return None


def resolve_pbr_images(mesh_obj, src_path: Path):
    """Resolve baseColor, metallicRoughness, and tangent normal images via Principled BSDF links,
    falling back to standard Blender glTF datablock names when needed."""
    def trace_image(socket):
        if not socket or not socket.is_linked:
            return None
        visited = set()
        stack = [socket.links[0].from_node]
        while stack:
            node = stack.pop()
            if node in visited:
                continue
            visited.add(node)
            if node.type == "TEX_IMAGE" and node.image is not None:
                return node.image
            for inp in node.inputs:
                if inp.is_linked:
                    stack.append(inp.links[0].from_node)
        return None

    albedo_img = mr_img = norm_img = None
    for mat in mesh_obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        albedo_img = albedo_img or trace_image(bsdf.inputs.get("Base Color"))
        mr_img = mr_img or trace_image(bsdf.inputs.get("Roughness")) or trace_image(bsdf.inputs.get("Metallic"))
        norm_img = norm_img or trace_image(bsdf.inputs.get("Normal"))
        if albedo_img and mr_img and norm_img:
            break

    albedo_img = albedo_img or bpy.data.images.get("Image_0")
    mr_img = mr_img or bpy.data.images.get("Image_1")
    norm_img = norm_img or bpy.data.images.get("normal") or bpy.data.images.get("Image_2")
    assert albedo_img and mr_img and norm_img, (
        f"Missing expected PBR images in {src_path} "
        f"(found {[img.name for img in bpy.data.images]})"
    )
    return albedo_img, mr_img, norm_img


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m, do_unlink=True)
    for a in list(bpy.data.armatures):
        bpy.data.armatures.remove(a, do_unlink=True)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)


def image_to_rgba(img) -> np.ndarray:
    """Read a Blender image into float32 (H, W, 4) top-down (row 0 = top)."""
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    return arr.reshape((h, w, 4))[::-1].copy()


def resize_rgba(arr: np.ndarray, out_h: int, out_w: int) -> np.ndarray:
    h, w, _ = arr.shape
    if h == out_h and w == out_w:
        return arr.copy()
    # Exact box average for clean integer power-of-two downsampling (e.g. 4096 -> 2048/1024)
    if h > out_h and w > out_w and h % out_h == 0 and w % out_w == 0:
        fy = h // out_h
        fx = w // out_w
        return arr.reshape((out_h, fy, out_w, fx, 4)).mean(axis=(1, 3)).astype(np.float32)
    ys = (np.arange(out_h, dtype=np.float32) + 0.5) * (h / out_h) - 0.5
    xs = (np.arange(out_w, dtype=np.float32) + 0.5) * (w / out_w) - 0.5
    y0 = np.clip(np.floor(ys).astype(np.int32), 0, h - 1)
    x0 = np.clip(np.floor(xs).astype(np.int32), 0, w - 1)
    y1 = np.clip(y0 + 1, 0, h - 1)
    x1 = np.clip(x0 + 1, 0, w - 1)
    fy = (ys - y0)[:, None, None]
    fx = (xs - x0)[None, :, None]
    top = arr[y0][:, x0] * (1.0 - fx) + arr[y0][:, x1] * fx
    bot = arr[y1][:, x0] * (1.0 - fx) + arr[y1][:, x1] * fx
    return top * (1.0 - fy) + bot * fy


def save_webp(arr: np.ndarray, out_webp: Path, quality: int = 86, alpha_q: int = 92):
    H, W, _ = arr.shape
    flipped = np.clip(arr[::-1], 0.0, 1.0).astype(np.float32)
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
        tmp_png = Path(tf.name)
    try:
        img = bpy.data.images.new("_tmp_export", width=W, height=H, alpha=True)
        img.file_format = "PNG"
        img.pixels.foreach_set(flipped.ravel())
        img.filepath_raw = str(tmp_png)
        img.save()
        bpy.data.images.remove(img)
        cmd = ["cwebp", "-quiet", "-q", str(quality), "-alpha_q", str(alpha_q), "-m", "5", str(tmp_png), "-o", str(out_webp)]
        subprocess.run(cmd, check=True)
    finally:
        if tmp_png.exists():
            tmp_png.unlink()


def rotate_pose_bone_world(arm_obj, bone_name: str, world_axis: Vector, angle_rad: float):
    """Apply an incremental world-space rotation to a pose bone cleanly."""
    pb = arm_obj.pose.bones[bone_name]
    pb.rotation_mode = "QUATERNION"
    bpy.context.view_layer.update()
    # Current bone world rotation matrix (3x3)
    arm_rot = arm_obj.matrix_world.to_3x3().normalized()
    bone_world = arm_rot @ pb.matrix.to_3x3().normalized()
    # World rotation delta mapped into bone's local space
    delta_world = Matrix.Rotation(angle_rad, 3, world_axis.normalized())
    delta_local = bone_world.inverted() @ delta_world @ bone_world
    pb.rotation_quaternion = (pb.rotation_quaternion.to_matrix() @ delta_local).to_quaternion()
    bpy.context.view_layer.update()


def pose_to_neutral_bind(arm_obj, spec: dict):
    """Relax A-pose or T-pose arms down into Madverse's neutral standing bind pose (~10-14 deg
    off vertical) so runtime shoulder/armpit skinning has zero pinch and forearms never twist."""
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    def limb_off_vert_deg(side: str, b0: str, b1: str) -> float:
        p0 = arm_obj.matrix_world @ arm_obj.pose.bones[f"{side}{b0}"].head
        p1 = arm_obj.matrix_world @ arm_obj.pose.bones[f"{side}{b1}"].head
        d = p1 - p0
        sign = 1.0 if side == "Left" else -1.0
        # Blender space: +X left, +Z up -> downward is -Z, outward is sign*+X
        return math.degrees(math.atan2(sign * d.x, -d.z))

    raw_l_ua = limb_off_vert_deg("Left", "Arm", "ForeArm")
    raw_r_ua = limb_off_vert_deg("Right", "Arm", "ForeArm")
    is_tpose = max(raw_l_ua, raw_r_ua) >= 45.0
    elbow_fwd_deg = spec["elbow_fwd_deg"]

    if is_tpose:
        # T-pose rig (e.g. Meshy 7.5): drop clavicles gently first to avoid deltoid/armpit pinch,
        # then rotate each upper arm and forearm cleanly to the target standing off-vertical angles.
        female = spec.get("fit", spec["id"]) == "hero-f"
        sh_drop = spec.get("shoulder_drop_deg", 7.0)
        target_ua = spec.get("target_ua_deg", 13.5 if female else 10.5)
        target_fa = spec.get("target_fa_deg", 11.5 if female else 9.0)
        print(f"  T-pose detected (L_ua={raw_l_ua:.1f} deg, R_ua={raw_r_ua:.1f} deg) -> target ua={target_ua:.1f}, fa={target_fa:.1f}", flush=True)

        rotate_pose_bone_world(arm_obj, "LeftShoulder", Vector((0.0, 1.0, 0.0)), math.radians(sh_drop))
        rotate_pose_bone_world(arm_obj, "RightShoulder", Vector((0.0, 1.0, 0.0)), math.radians(-sh_drop))

        l_ua_delta = limb_off_vert_deg("Left", "Arm", "ForeArm") - target_ua
        r_ua_delta = limb_off_vert_deg("Right", "Arm", "ForeArm") - target_ua
        rotate_pose_bone_world(arm_obj, "LeftArm", Vector((0.0, 1.0, 0.0)), math.radians(l_ua_delta))
        rotate_pose_bone_world(arm_obj, "RightArm", Vector((0.0, 1.0, 0.0)), math.radians(-r_ua_delta))

        l_fa_delta = limb_off_vert_deg("Left", "ForeArm", "Hand") - target_fa
        r_fa_delta = limb_off_vert_deg("Right", "ForeArm", "Hand") - target_fa
        rotate_pose_bone_world(arm_obj, "LeftForeArm", Vector((0.0, 1.0, 0.0)), math.radians(l_fa_delta))
        rotate_pose_bone_world(arm_obj, "RightForeArm", Vector((0.0, 1.0, 0.0)), math.radians(-r_fa_delta))

        # Gently widen overly narrow T-pose stances (touching ankles/shoes) before seam welding
        # so left/right footwear stay separated and walk strides never clip inner soles.
        l_hip = arm_obj.matrix_world @ arm_obj.pose.bones["LeftUpLeg"].head
        l_foot = arm_obj.matrix_world @ arm_obj.pose.bones["LeftFoot"].head
        r_foot = arm_obj.matrix_world @ arm_obj.pose.bones["RightFoot"].head
        leg_len = max(0.25, (l_hip - l_foot).length)
        foot_span = abs(l_foot.x - r_foot.x)
        if foot_span / leg_len < 0.20:
            abduct_rad = math.asin(min(0.14, (0.26 - foot_span / leg_len) * 0.5))
            abduct_deg = math.degrees(abduct_rad)
            print(f"  Narrow stance detected (span/leg={foot_span/leg_len:.3f}) -> abducting legs {abduct_deg:.1f} deg", flush=True)
            rotate_pose_bone_world(arm_obj, "LeftUpLeg", Vector((0.0, 1.0, 0.0)), -abduct_rad)
            rotate_pose_bone_world(arm_obj, "RightUpLeg", Vector((0.0, 1.0, 0.0)), abduct_rad)
            rotate_pose_bone_world(arm_obj, "LeftFoot", Vector((0.0, 1.0, 0.0)), abduct_rad)
            rotate_pose_bone_world(arm_obj, "RightFoot", Vector((0.0, 1.0, 0.0)), -abduct_rad)
    else:
        # Wide A-pose rig (existing hero-f, hero-m, m04 presets): exact legacy incremental deltas.
        ua_deg = spec["upper_arm_in_deg"]
        fa_deg = spec["forearm_in_deg"]
        rotate_pose_bone_world(arm_obj, "LeftArm", Vector((0.0, 1.0, 0.0)), math.radians(ua_deg))
        rotate_pose_bone_world(arm_obj, "RightArm", Vector((0.0, 1.0, 0.0)), math.radians(-ua_deg))
        rotate_pose_bone_world(arm_obj, "LeftForeArm", Vector((0.0, 1.0, 0.0)), math.radians(fa_deg))
        rotate_pose_bone_world(arm_obj, "RightForeArm", Vector((0.0, 1.0, 0.0)), math.radians(-fa_deg))

    # Ensure every T-pose rig finishes with a natural >= 10.5 deg forward elbow bend so
    # runtime wave/dance IK never hits a near-collinear elbow singularity.
    for side in ("Left", "Right"):
        fwd_deg = elbow_fwd_deg
        if is_tpose:
            p_ua = arm_obj.matrix_world @ arm_obj.pose.bones[f"{side}Arm"].head
            p_fa = arm_obj.matrix_world @ arm_obj.pose.bones[f"{side}ForeArm"].head
            p_ha = arm_obj.matrix_world @ arm_obj.pose.bones[f"{side}Hand"].head
            # Forward in Blender is -Y, downward is -Z
            d1 = (p_fa - p_ua)
            d2 = (p_ha - p_fa)
            a1 = math.degrees(math.atan2(-d1.y, -d1.z))
            a2 = math.degrees(math.atan2(-d2.y, -d2.z))
            cur_bend = a2 - a1
            if cur_bend + fwd_deg < 10.5:
                fwd_deg = 10.5 - cur_bend
        rotate_pose_bone_world(arm_obj, f"{side}ForeArm", Vector((1.0, 0.0, 0.0)), math.radians(-fwd_deg))

    # Image-to-3D generators tend to stretch arms and enlarge hands. Shorten the upper
    # arm and forearm along their length (thickness unchanged) and shrink the hand
    # uniformly. Children ignore parent scale so each segment is scaled exactly once
    # while still following the shortened parent's tail.
    upper, forearm, hand = spec["tpose_arm_scale"] if (is_tpose and "tpose_arm_scale" in spec) else spec["arm_scale"]
    for side in ("Left", "Right"):
        arm_obj.data.bones[f"{side}ForeArm"].inherit_scale = "NONE"
        arm_obj.data.bones[f"{side}Hand"].inherit_scale = "NONE"
        arm_obj.pose.bones[f"{side}Arm"].scale = (1.0, upper, 1.0)
        arm_obj.pose.bones[f"{side}ForeArm"].scale = (1.0, forearm, 1.0)
        arm_obj.pose.bones[f"{side}Hand"].scale = (hand, hand, hand)

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()


def bake_cycles_ao(mesh_obj, size: int = 1024) -> np.ndarray:
    """Bake real Blender 4.3.2 Cycles CPU ray-traced Ambient Occlusion onto the posed mesh."""
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True
    scene.render.bake.margin = 6
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True

    ao_img = bpy.data.images.new("_CyclesAO", width=size, height=size, alpha=False, float_buffer=True)
    ao_img.colorspace_settings.name = "Non-Color"
    ao_img.pixels.foreach_set(np.ones(size * size * 4, dtype=np.float32))

    mat_ao = bpy.data.materials.new("_CyclesAOBakeMat")
    mat_ao.use_nodes = True
    nt = mat_ao.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputMaterial")
    emit_n = nt.nodes.new("ShaderNodeEmission")
    ao_short = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao_short.samples = 8
    ao_short.inputs["Distance"].default_value = 0.032
    ao_med = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao_med.samples = 12
    ao_med.inputs["Distance"].default_value = 0.140
    mix_n = nt.nodes.new("ShaderNodeMix")
    mix_n.data_type = "FLOAT"
    mix_n.inputs["Factor"].default_value = 0.50
    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = ao_img
    nt.nodes.active = tex_n
    nt.links.new(ao_short.outputs["AO"], mix_n.inputs["A"])
    nt.links.new(ao_med.outputs["AO"], mix_n.inputs["B"])
    nt.links.new(mix_n.outputs["Result"], emit_n.inputs["Color"])
    nt.links.new(emit_n.outputs["Emission"], out_n.inputs["Surface"])

    prev_mats = list(mesh_obj.data.materials)
    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(mat_ao)

    for o in bpy.data.objects:
        vis = o == mesh_obj
        o.hide_render = not vis
        o.hide_viewport = not vis

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    print(f"    Cycles AO baking {mesh_obj.name} ({len(mesh_obj.data.polygons)} tris) at {size}x{size}...", flush=True)
    bpy.ops.object.bake(type="EMIT")

    mesh_obj.data.materials.clear()
    for pm in prev_mats:
        mesh_obj.data.materials.append(pm)

    arr = np.empty(size * size * 4, dtype=np.float32)
    ao_img.pixels.foreach_get(arr)
    bpy.data.images.remove(ao_img)
    ao_2d = arr.reshape((size, size, 4))[::-1, :, 0].copy()
    # Keep Cycles AO rich and luminous (never crushed black on dark clothing)
    return np.clip(0.42 + 0.58 * ao_2d, 0.42, 1.0)


def bake_class_uv_mask(mesh_obj, v_class: dict, size: int = 1024) -> np.ndarray:
    """Bake per-vertex semantic material classes into UV space (R=skin, G=hair, B=shoe, 0=cloth)
    so roughness calibration respects geometry regions rather than fragile pixel-RGB thresholds."""
    me = mesh_obj.data
    attr = me.color_attributes.get("_ClassMask")
    if attr is not None:
        me.color_attributes.remove(attr)
    attr = me.color_attributes.new(name="_ClassMask", type="FLOAT_COLOR", domain="POINT")
    cls_rgb = np.zeros((len(me.vertices), 4), dtype=np.float32)
    cls_rgb[:, 3] = 1.0
    for vi, cls in v_class.items():
        if cls in ("face_skin", "hand_skin", "neck_skin"):
            cls_rgb[vi, 0] = 1.0
        elif cls == "hair":
            cls_rgb[vi, 1] = 1.0
        elif cls == "shoe":
            cls_rgb[vi, 2] = 1.0
    attr.data.foreach_set("color", cls_rgb.ravel())

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 1
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.render.bake.margin = 8
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True

    mask_img = bpy.data.images.new("_ClassUVMask", width=size, height=size, alpha=False, float_buffer=True)
    mask_img.colorspace_settings.name = "Non-Color"
    mask_img.pixels.foreach_set(np.zeros(size * size * 4, dtype=np.float32))

    mat_m = bpy.data.materials.new("_ClassUVBakeMat")
    mat_m.use_nodes = True
    nt = mat_m.node_tree
    nt.nodes.clear()
    out_n = nt.nodes.new("ShaderNodeOutputMaterial")
    emit_n = nt.nodes.new("ShaderNodeEmission")
    attr_n = nt.nodes.new("ShaderNodeAttribute")
    attr_n.attribute_name = "_ClassMask"
    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = mask_img
    nt.nodes.active = tex_n
    nt.links.new(attr_n.outputs["Color"], emit_n.inputs["Color"])
    nt.links.new(emit_n.outputs["Emission"], out_n.inputs["Surface"])

    prev_mats = list(mesh_obj.data.materials)
    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(mat_m)
    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.bake(type="EMIT")

    mesh_obj.data.materials.clear()
    for pm in prev_mats:
        mesh_obj.data.materials.append(pm)
    me.color_attributes.remove(attr)

    arr = np.empty(size * size * 4, dtype=np.float32)
    mask_img.pixels.foreach_get(arr)
    bpy.data.images.remove(mask_img)
    return arr.reshape((size, size, 4))[::-1].copy()


def write_glb(out_path: Path, meta: dict, positions, normals, uvs, regions, joint_ids, weights, mimic, indices, albedo_webp: bytes, surface_webp: bytes):
    nv = len(positions) // 3
    ni = len(indices)

    pos_arr = np.asarray(positions, dtype="<f4")
    nrm_arr = np.asarray(normals, dtype="<f4")
    uv_arr = np.asarray(uvs, dtype="<f4")
    reg_arr = np.asarray(regions, dtype="<u1")
    jid_arr = np.asarray(joint_ids, dtype="<u1")
    wgt_arr = np.asarray(weights, dtype="<u1")
    mim_arr = np.asarray(mimic, dtype="<u1")
    idx_arr = np.asarray(indices, dtype="<u2")

    pos_min = pos_arr.reshape(-1, 3).min(axis=0).astype(float).tolist()
    pos_max = pos_arr.reshape(-1, 3).max(axis=0).astype(float).tolist()
    ibm = np.tile(np.eye(4, dtype="<f4"), (15, 1, 1))

    chunks, views = [], []

    def add_view(raw_bytes: bytes, target=None):
        offset = sum(len(c) for c in chunks)
        pad = (-len(raw_bytes)) % 4
        chunks.append(raw_bytes + b"\x00" * pad)
        v = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw_bytes)}
        if target is not None:
            v["target"] = target
        views.append(v)
        return len(views) - 1

    bv_pos = add_view(pos_arr.tobytes(), 34962)
    bv_nrm = add_view(nrm_arr.tobytes(), 34962)
    bv_uv  = add_view(uv_arr.tobytes(), 34962)
    bv_jid = add_view(jid_arr.tobytes(), 34962)
    bv_wgt = add_view(wgt_arr.tobytes(), 34962)
    bv_reg = add_view(reg_arr.tobytes(), 34962)
    bv_mim = add_view(mim_arr.tobytes(), 34962)
    bv_idx = add_view(idx_arr.tobytes(), 34963)
    bv_ibm = add_view(ibm.tobytes())
    bv_alb = add_view(albedo_webp)
    bv_srf = add_view(surface_webp)

    bin_blob = b"".join(chunks)

    joints_dict = meta["joints"]
    joint_pos_map = {
        "Pelvis": joints_dict["Pelvis"],
        "Chest": joints_dict["Head"],
        "Head": joints_dict["Head"],
        "R Thigh": joints_dict["R Thigh"],
        "R Calf": joints_dict["R Calf"],
        "R Foot": joints_dict["R Foot"],
        "R UpperArm": joints_dict["R UpperArm"],
        "R Forearm": joints_dict["R Forearm"],
        "L Thigh": joints_dict["L Thigh"],
        "L Calf": joints_dict["L Calf"],
        "L Foot": joints_dict["L Foot"],
        "L UpperArm": joints_dict["L UpperArm"],
        "L Forearm": joints_dict["L Forearm"],
        "R Hand": joints_dict["R Hand"],
        "L Hand": joints_dict["L Hand"],
    }
    nodes = [{"name": meta["id"], "mesh": 0, "skin": 0}]
    for jname in JOINT_NAMES:
        nodes.append({"name": jname, "translation": [round(x, 5) for x in joint_pos_map[jname]]})

    gltf = {
        "asset": {
            "version": "2.0",
            "generator": "Madverse Cinema Hero Avatar Packer (Blender 4.3.2 + Cycles AO)",
        },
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


def pack_hero(spec: dict):
    clear_scene()
    hero_id = spec["id"]
    female = spec.get("fit", hero_id) == "hero-f"
    src_path = SRC_DIR / spec["src"]
    print(f"\n=== Packing Photoreal Hero Avatar: {hero_id} from {src_path.name} ===", flush=True)
    bpy.ops.import_scene.gltf(filepath=str(src_path))

    rigs = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.find_armature()]
    if len(rigs) != 1 or len(meshes) != 1:
        raise ValueError(f"{hero_id}: expected one armature and one consolidated skinned mesh")
    arm_obj, mesh_obj = rigs[0], meshes[0]
    missing = set(MESHY_TO_MADVERSE).difference({"headfront"}, arm_obj.data.bones.keys())
    if missing or not mesh_obj.data.uv_layers.active or mesh_obj.find_armature() != arm_obj:
        raise ValueError(f"{hero_id}: expected one skinned UV mesh with the Meshy rig, missing {sorted(missing)}")
    # Delete any auxiliary objects (e.g., Icosphere)
    for o in list(bpy.data.objects):
        if o not in (arm_obj, mesh_obj):
            bpy.data.objects.remove(o, do_unlink=True)

    # Extract PBR source images before baking (resolved from Principled BSDF node links)
    albedo_img, mr_img, norm_img = resolve_pbr_images(mesh_obj, src_path)
    print(
        f"  PBR maps: albedo={albedo_img.name}{tuple(albedo_img.size)}, "
        f"mr={mr_img.name}{tuple(mr_img.size)}, normal={norm_img.name}{tuple(norm_img.size)}",
        flush=True,
    )

    albedo_arr = image_to_rgba(albedo_img)  # sRGB top-down (downsample cleanly to 2048^2 if 4K)
    if albedo_arr.shape[0] > 2048 or albedo_arr.shape[1] > 2048:
        albedo_arr = resize_rgba(albedo_arr, 2048, 2048)
    mr_arr = image_to_rgba(mr_img)          # Non-Color (G = roughness)
    norm_arr = image_to_rgba(norm_img)      # Non-Color (RG = tangent normal)
    albedo_arr[:, :, 3] = 1.0

    # 0. If narrow-stance lower legs/shoes are fused across x=0 in the raw mesh (e.g. touching
    #    heels/cuffs in an auto-generated T-pose), bisect cleanly at x=0 below the crotch, cap
    #    the inner shoe/cuff slits with matching local UVs, and strip cross-leg skin weights
    #    before posing so leg abduction & walk strides never stretch geometry across the gap.
    bpy.context.view_layer.update()
    mw = mesh_obj.matrix_world.copy()
    mw_inv = mw.inverted()
    wcos_raw = [mw @ v.co for v in mesh_obj.data.vertices]
    min_z_raw = min(p.z for p in wcos_raw)
    h_raw = max(p.z for p in wcos_raw) - min_z_raw
    split_z = min_z_raw + 0.375 * h_raw
    mid_faces = sum(
        1 for poly in mesh_obj.data.polygons
        if (sum(wcos_raw[vi].z for vi in poly.vertices) / len(poly.vertices)) < split_z
        and min(wcos_raw[vi].x for vi in poly.vertices) <= 0.002
        and max(wcos_raw[vi].x for vi in poly.vertices) >= -0.002
    )
    if mid_faces > 0:
        print(f"  Fused lower legs detected ({mid_faces} midline faces below z={split_z - min_z_raw:.3f}m) -> bisecting & cleaning leg weights", flush=True)
        bm = bmesh.new()
        bm.from_mesh(mesh_obj.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        uv_lay = bm.loops.layers.uv.active
        dvert_lay = bm.verts.layers.deform.verify()
        bm.verts.ensure_lookup_table()

        low_faces = [
            f for f in bm.faces
            if any((mw @ v.co).z < split_z for v in f.verts)
        ]
        low_edges = list({e for f in low_faces for e in f.edges})
        low_verts = list({v for f in low_faces for v in f.verts})
        plane_co = mw_inv @ Vector((0.0, 0.0, 0.0))
        plane_no = (mw_inv.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()
        bmesh.ops.bisect_plane(
            bm,
            geom=low_verts + low_edges + low_faces,
            dist=1e-5,
            plane_co=plane_co,
            plane_no=plane_no,
            clear_inner=False,
            clear_outer=False,
        )
        bm.verts.ensure_lookup_table()
        bm.edges.ensure_lookup_table()
        bm.faces.ensure_lookup_table()

        # Delete any degenerate faces lying flat in the cut plane, then split EVERY edge
        # shared between a Left face (avg_x >= 0) and a Right face (avg_x < 0) below split_z.
        def face_avg_x(f):
            return sum((mw @ v.co).x for v in f.verts) / len(f.verts)

        def face_avg_z(f):
            return sum((mw @ v.co).z for v in f.verts) / len(f.verts)

        cut_edges = []
        for e in bm.edges:
            if not all((mw @ v.co).z < split_z + 0.015 for v in e.verts):
                continue
            fs = [f for f in e.link_faces if face_avg_z(f) < split_z]
            if len(fs) >= 2:
                has_l = any(face_avg_x(f) >= 0.0 for f in fs)
                has_r = any(face_avg_x(f) < 0.0 for f in fs)
                if has_l and has_r:
                    cut_edges.append(e)
        if cut_edges:
            bmesh.ops.split_edges(bm, edges=cut_edges)
        bm.verts.ensure_lookup_table()
        bm.edges.ensure_lookup_table()
        bm.faces.ensure_lookup_table()

        # Separate Left vs Right boundary loops created on the cut plane and cap each side
        # cleanly with triangle_fill so both legs are watertight independent manifolds.
        left_b, right_b = [], []
        nudge_l = mw_inv.to_3x3() @ Vector((0.002, 0.0, 0.0))
        nudge_r = mw_inv.to_3x3() @ Vector((-0.002, 0.0, 0.0))
        nudged = set()
        for e in bm.edges:
            if not e.is_boundary or len(e.link_faces) != 1:
                continue
            if not all(abs((mw @ v.co).x) < 0.003 and (mw @ v.co).z < split_z + 0.015 for v in e.verts):
                continue
            f = e.link_faces[0]
            if face_avg_x(f) >= 0.0:
                left_b.append(e)
                for v in e.verts:
                    if v.index not in nudged:
                        v.co += nudge_l
                        nudged.add(v.index)
            else:
                right_b.append(e)
                for v in e.verts:
                    if v.index not in nudged:
                        v.co += nudge_r
                        nudged.add(v.index)

        cap_faces = []
        for b_edges in (left_b, right_b):
            if b_edges:
                res = bmesh.ops.triangle_fill(bm, edges=b_edges, use_beauty=True, use_dissolve=False)
                cap_faces.extend(f for f in res.get("geom", []) if isinstance(f, bmesh.types.BMFace) and f.is_valid)
        if cap_faces:
            # Assign each cap triangle UVs within a single local UV chart (avoiding cross-atlas
            # streaks when a cap spans two adjacent UV islands on the inner shoe or trouser cuff).
            cap_set = set(cap_faces)
            if uv_lay is not None:
                for f in cap_faces:
                    cand_uvs = []
                    for lp in f.loops:
                        v_uvs = [olp[uv_lay].uv.copy() for olp in lp.vert.link_loops if olp.face not in cap_set]
                        cand_uvs.append(v_uvs)
                    anchor = next((uvs[0] for uvs in cand_uvs if uvs), None)
                    if anchor is not None:
                        for lp, v_uvs in zip(f.loops, cand_uvs):
                            best = min(v_uvs, key=lambda u: (u - anchor).length) if v_uvs else anchor
                            lp[uv_lay].uv = best if (best - anchor).length < 0.06 else anchor.copy()
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

        # Strip cross-leg skin weights below split_z so Left leg only follows Left bones and Right follows Right
        vg_names_pre = [g.name for g in mesh_obj.vertex_groups]
        vg_idx_pre = {n: i for i, n in enumerate(vg_names_pre)}
        left_gids = {i for i, n in enumerate(vg_names_pre) if "Left" in n}
        right_gids = {i for i, n in enumerate(vg_names_pre) if "Right" in n}
        cleaned_w = 0
        for v in bm.verts:
            wp = mw @ v.co
            if wp.z >= split_z:
                continue
            dv = v[dvert_lay]
            drop = right_gids if wp.x >= 0.0 else left_gids
            changed = False
            for gid in list(dv.keys()):
                if gid in drop:
                    del dv[gid]
                    changed = True
            if changed:
                cleaned_w += 1
            tot = sum(dv.values())
            if tot > 1e-6:
                for gid in list(dv.keys()):
                    dv[gid] /= tot
            else:
                side = "Left" if wp.x >= 0.0 else "Right"
                fb = f"{side}Foot" if (wp.z - min_z_raw) < 0.16 else (f"{side}Leg" if (wp.z - min_z_raw) < 0.50 else f"{side}UpLeg")
                if fb in vg_idx_pre:
                    dv[vg_idx_pre[fb]] = 1.0
        print(f"  Bisected fused legs: {len(left_b)}L/{len(right_b)}R cut edges, {len(cap_faces)} cap tris, {cleaned_w} cross-weighted verts cleaned", flush=True)
        bm.to_mesh(mesh_obj.data)
        bm.free()
        mesh_obj.data.update()

    # 1. Pose armature from A-pose -> relaxed Madverse neutral bind pose
    pose_to_neutral_bind(arm_obj, spec)

    # Read posed bone world positions into plain Vectors BEFORE Cycles bake updates depsgraph
    dg = bpy.context.evaluated_depsgraph_get()
    arm_ev = arm_obj.evaluated_get(dg)
    mesh_ev = mesh_obj.evaluated_get(dg)
    posed_heads = {pb.name: (arm_ev.matrix_world @ pb.head).copy() for pb in arm_ev.pose.bones}
    _ua = (posed_heads["LeftForeArm"] - posed_heads["LeftArm"]).length
    _fa = (posed_heads["LeftHand"] - posed_heads["LeftForeArm"]).length
    print(f"  Posed arm segments (pre-normalise): upper={_ua:.3f} fore={_fa:.3f}", flush=True)

    def pose_head_bl(bname: str) -> Vector:
        return posed_heads[bname]

    # Bake posed vertex positions directly into mesh_obj and remove Armature modifier cleanly
    posed_me = mesh_ev.to_mesh()
    posed_coords = [mesh_ev.matrix_world @ v.co for v in posed_me.vertices]
    mesh_ev.to_mesh_clear()

    for mod in list(mesh_obj.modifiers):
        mesh_obj.modifiers.remove(mod)
    mesh_obj.parent = None
    mesh_obj.matrix_world = Matrix.Identity(4)
    for v, co in zip(mesh_obj.data.vertices, posed_coords):
        v.co = co
    # Weld spatially coincident UV-seam duplicates into a watertight manifold mesh
    # (preserving per-loop UVs and deform vertex groups) so normals stay smooth across
    # seams and downstream LOD simplification collapses cleanly without UV tearing.
    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.to_mesh(mesh_obj.data)
    bm.free()
    mesh_obj.data.polygons.foreach_set("use_smooth", [True] * len(mesh_obj.data.polygons))
    mesh_obj.data.update()

    # 2. Bake real Blender Cycles CPU ray-traced Ambient Occlusion on the posed mesh!
    cycles_ao = bake_cycles_ao(mesh_obj, size=1024)
    print(f"  Cycles AO baked: min={cycles_ao.min():.3f}, p10={float(np.percentile(cycles_ao,10)):.3f}, mean={cycles_ao.mean():.3f}", flush=True)

    # 3. Compute exact ground min_y and pelvis_z in Madverse coordinates (+X left, +Y up, +Z forward)
    me = mesh_obj.data
    mad_verts = [CONV @ v.co for v in me.vertices]
    min_y = min(p.y for p in mad_verts)
    max_y_raw = max(p.y for p in mad_verts)
    # Normalize height gently if needed (target exact realistic height: 1.66m female, 1.78m male)
    scale_h = spec["target_height"] / (max_y_raw - min_y)
    pelvis_mad = CONV @ pose_head_bl("Hips")
    pelvis_z = pelvis_mad.z

    def to_mad(pt_bl: Vector) -> tuple:
        p = CONV @ pt_bl
        return (
            round(float(p.x * scale_h), 6),
            round(float((p.y - min_y) * scale_h), 6),
            round(float((p.z - pelvis_z) * scale_h), 6),
        )

    def v_mad(pt_bl: Vector) -> Vector:
        t = to_mad(pt_bl)
        return Vector(t)

    # Compute Madverse 15-bone joint coordinates from posed armature + hand mesh centroids
    vg_names = [g.name for g in mesh_obj.vertex_groups]
    vg_index = {name: i for i, name in enumerate(vg_names)}

    def hand_fingertip_joints(side_prefix: str):
        wrist_v = v_mad(pose_head_bl(f"{side_prefix}Hand"))
        gid = vg_index.get(f"{side_prefix}Hand")
        pts = []
        if gid is not None:
            for v in me.vertices:
                for g in v.groups:
                    if g.group == gid and g.weight > 0.5:
                        pts.append(v_mad(v.co))
        palm_offset = 0.074
        if pts:
            # Find farthest vertices from wrist along hand axis
            farthest = sorted(pts, key=lambda p: (p - wrist_v).length, reverse=True)[:12]
            tip = sum(farthest, Vector()) / len(farthest)
            axis = (tip - wrist_v)
            if axis.length > 0.02:
                palm_offset = axis.length * 0.45
                axis.normalize()
            else:
                axis = Vector((0.0, -1.0, 0.0))
        else:
            axis = Vector((0.0, -1.0, 0.0))
        f2 = wrist_v + axis * palm_offset
        # Thumbs/index forward (+Z), pinky back (-Z) -> Finger4 - Finger1 points -Z cleanly
        fwd = Vector((0.0, 0.0, 1.0))
        f1 = f2 + fwd * 0.022
        f4 = f2 - fwd * 0.022
        return (
            tuple(round(x, 6) for x in f1),
            tuple(round(x, 6) for x in f2),
            tuple(round(x, 6) for x in f4),
        )

    l_f1, l_f2, l_f4 = hand_fingertip_joints("Left")
    r_f1, r_f2, r_f4 = hand_fingertip_joints("Right")

    neck_v = v_mad(pose_head_bl("neck"))
    head_v = v_mad(pose_head_bl("Head"))
    head_end_v = v_mad(pose_head_bl("head_end"))
    head_pivot = neck_v.lerp(head_v, 0.60 if spec["target_height"] < 1.66 else 0.45)
    # Estimate eye height cleanly from nose tip (+32 mm above nose tip) when the facial profile
    # is present, ignoring hats/cap brims (which sit higher or have cool/non-skin color).
    # Falls back to head-bone interpolation if outside reasonable bounds.
    eye_y_bone = float(head_v.y + (head_end_v.y - head_v.y) * 0.44)
    me.calc_loop_triangles()
    uv_layer = me.uv_layers.active.data
    AH, AW, _ = albedo_arr.shape
    vert_uvs = defaultdict(list)
    for poly in me.polygons:
        for li in poly.loop_indices:
            vert_uvs[me.loops[li].vertex_index].append((float(uv_layer[li].uv.x), float(uv_layer[li].uv.y)))

    def sample_rgb(u: float, v: float):
        cx = int(np.clip(round(u * (AW - 1)), 0, AW - 1))
        cy = int(np.clip(round((1.0 - v) * (AH - 1)), 0, AH - 1))
        px = albedo_arr[cy, cx]
        return float(px[0]), float(px[1]), float(px[2])

    nose_candidates = []
    for v in me.vertices:
        p = v_mad(v.co)
        if abs(p.x) < 0.018 and head_v.y + 0.035 < p.y < min(head_v.y + 0.135, head_end_v.y - 0.04):
            uvs_v = vert_uvs.get(v.index)
            if uvs_v:
                r0, g0, b0 = sample_rgb(*uvs_v[0])
                if r0 > b0 + 0.02:
                    nose_candidates.append(p)
    if nose_candidates:
        nose_tip = max(nose_candidates, key=lambda p: p.z)
        eye_y = float(np.clip(nose_tip.y + 0.032, head_v.y + 0.055, head_end_v.y - 0.055))
    else:
        eye_y = eye_y_bone
    head_front_z = max(
        (v_mad(v.co).z for v in me.vertices if abs(v_mad(v.co).x) < 0.05 and abs(v_mad(v.co).y - eye_y) < 0.03),
        default=float(head_v.z + 0.09),
    )
    eye_z = float(head_front_z - 0.015)

    l_foot_v = v_mad(pose_head_bl("LeftFoot"))
    r_foot_v = v_mad(pose_head_bl("RightFoot"))
    l_toe_v = Vector((l_foot_v.x, 0.022, l_foot_v.z + 0.125))
    r_toe_v = Vector((r_foot_v.x, 0.022, r_foot_v.z + 0.125))

    joints = {
        "Pelvis": to_mad(pose_head_bl("Hips")),
        "Head": tuple(round(x, 6) for x in head_pivot),
        "REye": (-0.031, round(eye_y, 6), round(eye_z, 6)),
        "LEye": (+0.031, round(eye_y, 6), round(eye_z, 6)),
        "L Thigh": to_mad(pose_head_bl("LeftUpLeg")),
        "L Calf": to_mad(pose_head_bl("LeftLeg")),
        "L Foot": to_mad(pose_head_bl("LeftFoot")),
        "L Toe0": tuple(round(x, 6) for x in l_toe_v),
        "L UpperArm": to_mad(pose_head_bl("LeftArm")),
        "L Forearm": to_mad(pose_head_bl("LeftForeArm")),
        "L Hand": to_mad(pose_head_bl("LeftHand")),
        "L Finger1": l_f1,
        "L Finger2": l_f2,
        "L Finger4": l_f4,
        "R Thigh": to_mad(pose_head_bl("RightUpLeg")),
        "R Calf": to_mad(pose_head_bl("RightLeg")),
        "R Foot": to_mad(pose_head_bl("RightFoot")),
        "R Toe0": tuple(round(x, 6) for x in r_toe_v),
        "R UpperArm": to_mad(pose_head_bl("RightArm")),
        "R Forearm": to_mad(pose_head_bl("RightForeArm")),
        "R Hand": to_mad(pose_head_bl("RightHand")),
        "R Finger1": r_f1,
        "R Finger2": r_f2,
        "R Finger4": r_f4,
    }
    assert joints["R Thigh"][0] < 0 < joints["L Thigh"][0], f"Bad handedness: {joints['R Thigh']} vs {joints['L Thigh']}"
    print(f"  Posed wrists: L={joints['L Hand']} R={joints['R Hand']} (head={joints['Head']}, eyeY={eye_y:.3f})", flush=True)

    # 4. Precompute per-vertex skinning (15 Madverse channels) + semantic classification from bone weights,
    #    3D position, and sampled albedo color (vert_uvs & sample_rgb already initialized above).
    pelvis_y = joints["Pelvis"][1]
    neck_y = float(neck_v.y)
    head_y = float(head_v.y)
    head_cz = float(head_v.z)
    waist_y = pelvis_y + (0.04 if female else 0.02)

    # Measure each avatar's actual cheek skin color so skin/hair classification works accurately
    # across all complexions (from deep brown to fair) and hair colors (from black to sandy blond)
    # without ever altering skin tone.
    cheek_samples = []
    for v in me.vertices:
        pos = to_mad(v.co)
        if abs(pos[0]) < 0.055 and pos[2] > head_cz + 0.04 and (eye_y - 0.060) < pos[1] < (eye_y - 0.010):
            uvs_v = vert_uvs.get(v.index)
            if uvs_v:
                rgb = sample_rgb(*uvs_v[0])
                # Warm cheek skin always has R > B
                if rgb[0] > rgb[2] + 0.03:
                    cheek_samples.append(rgb)
    if cheek_samples:
        cs = np.asarray(cheek_samples, dtype=np.float32)
        cs_lum = 0.299 * cs[:, 0] + 0.587 * cs[:, 1] + 0.114 * cs[:, 2]
        # Take median of brighter 60% of cheek samples to ignore nostril/lip/shadow crevices
        bright = cs[cs_lum >= np.percentile(cs_lum, 40)]
        skin_ref = np.median(bright, axis=0)
    else:
        skin_ref = np.array([0.65, 0.48, 0.38], dtype=np.float32)
    sr, sg, sb = float(skin_ref[0]), float(skin_ref[1]), float(skin_ref[2])
    skin_lum = max(0.08, 0.299 * sr + 0.587 * sg + 0.114 * sb)
    sr_n, sg_n, sb_n = sr / skin_lum, sg / skin_lum, sb / skin_lum
    print(f"  Sampled cheek skin_ref=({sr:.3f},{sg:.3f},{sb:.3f}) lum={skin_lum:.3f} (n={len(cheek_samples)})", flush=True)

    def matches_skin(r: float, g: float, b: float, lum: float) -> bool:
        if r <= b + 0.03 or r < g * 0.96 or g < b * 0.90:
            return False
        if lum < 0.45 * skin_lum or lum > min(1.0, 1.55 * skin_lum):
            return False
        inv = 1.0 / max(lum, 0.05)
        return (abs(r * inv - sr_n) < 0.42) and (abs(b * inv - sb_n) < 0.42)

    def is_hair_color(r: float, g: float, b: float, lum: float) -> bool:
        # Hair relative to the character's own skin tone:
        # - Significantly darker than face skin (black/dark-brown curls on any complexion, or medium brown on fair)
        # - Or warm sandy-blond/auburn on fair skin (lower blue channel & luminance than face skin)
        # Exclude distinctly cool blue/green garments or bright cardinal red scarves/linings.
        if b > r + 0.04 or (g > r + 0.03):
            return False
        if r > 0.45 and (r - g) > 0.24:
            return False
        dark_ratio = 0.48 if skin_lum < 0.58 else 0.62
        if lum < dark_ratio * skin_lum and (r - b) < 0.20:
            return True
        if skin_lum > 0.55 and lum < 0.84 * skin_lum and b < 0.72 * sb and (r - b) > 0.10:
            return True
        return False

    def emit_mesh_glb(target_mesh_obj, out_path: Path, alb_img_arr: np.ndarray, srf_img_arr: np.ndarray, alb_q: int = 86, srf_q: int = 88, debug_suffix: str = ""):
        me_loc = target_mesh_obj.data
        me_loc.calc_loop_triangles()
        uv_l = me_loc.uv_layers.active.data
        vg_l = [g.name for g in target_mesh_obj.vertex_groups]
        v_uvs_loc = defaultdict(list)
        for poly in me_loc.polygons:
            for li in poly.loop_indices:
                v_uvs_loc[me_loc.loops[li].vertex_index].append((float(uv_l[li].uv.x), float(uv_l[li].uv.y)))

        v_skin_loc = {}
        v_cls_loc = {}
        for v in me_loc.vertices:
            pos = to_mad(v.co)
            ch_w = defaultdict(float)
            raw_w = {}
            hand_w = 0.0
            for g in v.groups:
                if g.group < len(vg_l) and g.weight > 0.0:
                    bname = vg_l[g.group]
                    raw_w[bname] = g.weight
                    ch = map_bone_to_channel(bname)
                    if ch is not None:
                        ch_w[ch] += g.weight
                        if ch in (13, 14):
                            hand_w += g.weight
            if pos[1] < 0.072:
                fch = 10 if pos[0] > 0.0 else 5
                jid, w8 = (fch, 0, 0, 0), (255, 0, 0, 0)
            elif ch_w:
                top4 = sorted(ch_w.items(), key=lambda kv: -kv[1])[:4]
                tot = sum(val for _, val in top4)
                j_ids = [0, 0, 0, 0]
                w_u8 = [0, 0, 0, 0]
                for idx, (ch, val) in enumerate(top4):
                    j_ids[idx] = ch
                    w_u8[idx] = int(round(255.0 * val / max(1e-6, tot)))
                w_u8[0] += 255 - sum(w_u8)
                jid, w8 = tuple(j_ids), tuple(w_u8)
            else:
                jid, w8 = (1, 0, 0, 0), (255, 0, 0, 0)
            v_skin_loc[v.index] = (pos, jid, w8)
            uvs_v = v_uvs_loc.get(v.index)
            r, g, b = sample_rgb(*uvs_v[0]) if uvs_v else (0.5, 0.5, 0.5)
            v_cls_loc[v.index] = classify_vertex(pos, raw_w, hand_w, r, g, b)

        pos_o, nrm_o, uv_o, reg_o = [], [], [], []
        jid_o, wgt_o, mim_o, idx_o = [], [], [], []
        pt_m = {}
        nrm_mat = CONV.to_3x3().inverted().transposed()
        for tri in me_loc.loop_triangles:
            for li in tri.loops:
                vi = me_loc.loops[li].vertex_index
                pos, jid, w8 = v_skin_loc[vi]
                cls = v_cls_loc[vi]
                u, v_c = float(uv_l[li].uv.x), float(uv_l[li].uv.y)
                n_vec = (nrm_mat @ me_loc.corner_normals[li].vector).normalized()
                if n_vec.length < 0.5:
                    n_vec = Vector((0.0, 1.0, 0.0))
                if cls == "face_skin":
                    reg, vmim = 1, (0, 0, 0, 0)
                elif cls == "hair":
                    reg, vmim = 2, (0, 0, 0, 0)
                elif cls in ("hand_skin", "neck_skin"):
                    reg, vmim = 0, (0, 0, 0, 102)
                elif cls == "shoe":
                    reg, vmim = 0, (0, 0, 255, 0)
                elif cls == "jeans":
                    reg, vmim = 0, (0, 140, 0, 0)
                elif cls == "inner_tee":
                    reg, vmim = 0, (0, 200, 0, 0)
                else:
                    reg, vmim = 0, (255, 232, 0, 0)
                n_key = (round(n_vec.x, 4), round(n_vec.y, 4), round(n_vec.z, 4))
                uv_key = (round(u, 5), round(v_c, 5))
                key = (vi, n_key, uv_key, reg, vmim)
                oi = pt_m.get(key)
                if oi is None:
                    oi = len(pos_o) // 3
                    pt_m[key] = oi
                    pos_o.extend(pos)
                    nrm_o.extend(n_key)
                    uv_o.extend(uv_key)
                    reg_o.append(reg)
                    jid_o.extend(jid)
                    wgt_o.extend(w8)
                    mim_o.extend(vmim)
                idx_o.append(oi)

        nv_o = len(pos_o) // 3
        nt_o = len(idx_o) // 3
        assert nv_o < 65535, f"Vertex count {nv_o} exceeds uint16 index limit"
        ap = DEBUG_DIR / f"{hero_id}{debug_suffix}-albedo.webp"
        sp = DEBUG_DIR / f"{hero_id}{debug_suffix}-surface.webp"
        save_webp(alb_img_arr, ap, quality=alb_q, alpha_q=92)
        save_webp(srf_img_arr, sp, quality=srf_q, alpha_q=94)
        ab, sb_ = ap.read_bytes(), sp.read_bytes()
        meta_o = {
            "id": hero_id,
            "hero": True,
            "opacity": True,
            "vertices": nv_o,
            "triangles": nt_o,
            "indices": len(idx_o),
            "joints": joints,
            "atlasSize": [alb_img_arr.shape[1], alb_img_arr.shape[0]],
            "surfaceSize": [srf_img_arr.shape[1], srf_img_arr.shape[0]],
            "cyclesAO": True,
        }
        write_glb(out_path, meta_o, pos_o, nrm_o, uv_o, reg_o, jid_o, wgt_o, mim_o, idx_o, ab, sb_)
        print(
            f"  Wrote {out_path}: {out_path.stat().st_size:,} bytes "
            f"({nv_o} verts, {nt_o} tris, height={max(pos_o[1::3]):.3f}m, "
            f"albedo={len(ab):,}, surface={len(sb_):,})",
            flush=True,
        )

    def classify_vertex(pos, raw_w, hand_w, r, g, b):
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        foot_w = (
            raw_w.get("LeftFoot", 0.0) + raw_w.get("RightFoot", 0.0)
            + raw_w.get("LeftToeBase", 0.0) + raw_w.get("RightToeBase", 0.0)
        )
        head_w = raw_w.get("Head", 0.0) + raw_w.get("head_end", 0.0) + raw_w.get("headfront", 0.0)
        leg_w = raw_w.get("LeftUpLeg", 0.0) + raw_w.get("RightUpLeg", 0.0) + raw_w.get("LeftLeg", 0.0) + raw_w.get("RightLeg", 0.0)
        arm_w = raw_w.get("LeftArm", 0.0) + raw_w.get("RightArm", 0.0) + raw_w.get("LeftForeArm", 0.0) + raw_w.get("RightForeArm", 0.0)
        is_skin_rgb = matches_skin(r, g, b, lum)
        is_hair_rgb = is_hair_color(r, g, b, lum)
        is_cardinal_rgb = (r > 0.34) and ((r - g) > 0.14) and ((r - b) > 0.10)
        if foot_w > 0.35 or pos[1] < 0.112:
            return "shoe"
        if hand_w > 0.28 or (arm_w > 0.35 and pos[1] < waist_y + 0.35 and abs(pos[0]) > 0.17 and is_skin_rgb):
            return "hand_skin"
        if head_w > 0.28 or pos[1] > head_y - 0.01:
            is_garment_at_collar = (
                pos[1] < head_y + 0.025
                and (b > r + 0.03 or (r > 0.45 and (r - g) > 0.22) or (lum > 0.65 and (r - b) < 0.08))
            )
            # Detect cool-colored headwear (e.g. navy baseball cap on m17) cleanly as cloth
            is_cap_fabric = (pos[1] > eye_y + 0.025) and (b > r + 0.025)
            is_beard = (not female) and (pos[1] < eye_y - 0.048) and (pos[1] > head_y + 0.015) and is_hair_rgb and not is_skin_rgb
            in_front_face = (pos[2] > head_cz + 0.025) and (pos[1] <= eye_y + 0.036) and (abs(pos[0]) < 0.068) and not is_beard
            in_forehead = (pos[2] > head_cz + 0.055) and (pos[1] <= eye_y + 0.068) and (abs(pos[0]) < 0.058) and is_skin_rgb
            in_ear = (abs(pos[0]) > 0.055) and (abs(pos[1] - (eye_y - 0.012)) < 0.038) and (pos[2] > head_cz - 0.018) and is_skin_rgb
            if is_garment_at_collar or is_cap_fabric:
                return "upper"
            if in_front_face or in_forehead or in_ear:
                return "face_skin"
            if (
                is_beard
                or (pos[1] > eye_y + 0.078 and not is_skin_rgb)
                or (is_hair_rgb and (pos[1] > eye_y + 0.032 or pos[2] < head_cz + 0.015 or abs(pos[0]) > 0.062))
            ):
                return "hair"
            return "face_skin"
        if female and pos[1] > neck_y - 0.075 and abs(pos[0]) < 0.14 and pos[2] < head_cz + 0.01 and is_hair_rgb and not is_cardinal_rgb and not is_skin_rgb:
            return "hair"
        if pos[1] > neck_y - 0.045 and abs(pos[0]) < 0.090 and pos[2] > head_cz - 0.01 and is_skin_rgb:
            return "neck_skin"
        if leg_w > 0.45 or (pos[1] < waist_y and (b >= r - 0.04) and lum < 0.48):
            return "jeans"
        if (not female) and is_cardinal_rgb and abs(pos[0]) < 0.115 and pos[2] > head_cz + 0.01:
            return "inner_tee"
        return "upper"

    v_skin = {}
    v_class = {}
    class_counts = defaultdict(int)
    for v in me.vertices:
        pos = to_mad(v.co)
        raw_w = {}
        hand_w = 0.0
        for g in v.groups:
            if g.group < len(vg_names) and g.weight > 0.0:
                bname = vg_names[g.group]
                raw_w[bname] = g.weight
                ch = map_bone_to_channel(bname)
                if ch in (13, 14):
                    hand_w += g.weight
        uvs_v = vert_uvs.get(v.index)
        r, g, b = sample_rgb(*uvs_v[0]) if uvs_v else (0.5, 0.5, 0.5)
        cls = classify_vertex(pos, raw_w, hand_w, r, g, b)
        v_class[v.index] = cls
        class_counts[cls] += 1

    print("  Vertex classes:", dict(class_counts), flush=True)

    # 5. Calibrate 1024x1024 Surface Texture: Meshy tangent Normal (RG) + Calibrated Roughness (B) + Cycles AO (A)
    #    Bake the classified vertex regions directly into UV space so roughness never misclassifies
    #    deep brown skin, sandy blond hair, tan boots, or dark plaid/denim fabrics.
    SH, SW = 1024, 1024
    norm_s = resize_rgba(norm_arr, SH, SW)
    mr_s = resize_rgba(mr_arr, SH, SW)
    class_uv = bake_class_uv_mask(mesh_obj, v_class, size=SH)

    raw_rough = mr_s[:, :, 1]
    w_skin = np.clip(class_uv[:, :, 0], 0.0, 1.0)
    w_hair = np.clip(class_uv[:, :, 1], 0.0, 1.0)
    w_shoe = np.clip(class_uv[:, :, 2], 0.0, 1.0)
    w_cloth = np.clip(1.0 - w_skin - w_hair - w_shoe, 0.0, 1.0)

    r_cloth = np.clip(raw_rough * 0.35 + 0.60, 0.78, 0.94)
    r_skin = np.clip(raw_rough * 0.40 + 0.24, 0.38, 0.56)
    r_hair = np.clip(raw_rough * 0.45 + 0.16, 0.34, 0.50)
    r_shoe = np.clip(raw_rough * 0.45 + 0.38, 0.52, 0.78)
    cal_rough = np.clip(
        w_cloth * r_cloth + w_skin * r_skin + w_hair * r_hair + w_shoe * r_shoe,
        0.32, 0.95,
    )

    surface = np.empty((SH, SW, 4), dtype=np.float32)
    surface[:, :, 0:2] = np.clip(norm_s[:, :, 0:2], 0.0, 1.0)
    surface[:, :, 2] = cal_rough
    surface[:, :, 3] = cycles_ao

    ao_path = DEBUG_DIR / f"{hero_id}-cycles-ao.webp"
    ao_vis = np.repeat(cycles_ao[:, :, None], 4, axis=2); ao_vis[:, :, 3] = 1.0
    save_webp(ao_vis, ao_path, quality=90)
    save_webp(class_uv, DEBUG_DIR / f"{hero_id}-class-uv.webp", quality=90)

    # 6. Emit unified glTF master (2048x2048 Albedo + 1024x1024 Surface)
    emit_mesh_glb(mesh_obj, OUT_DIR / f"{hero_id}.glb", albedo_arr, surface, alb_q=86, srf_q=88)

    # Optional UV-delimited Blender decimation for compact LODs on high-genus curl meshes
    # where strict attribute simplification stalls on UV chart corners.
    compact_tris = int(os.environ.get("HERO_COMPACT_TRIS", "0"))
    if compact_tris > 0:
        low_obj = mesh_obj.copy()
        low_obj.data = mesh_obj.data.copy()
        bpy.context.collection.objects.link(low_obj)
        bpy.context.view_layer.objects.active = low_obj
        # Pass 1: Collapse dense hair puffs first without touching face or body geometry.
        hair_verts = [vi for vi, cls in v_class.items() if cls == "hair"]
        hair_tris = sum(1 for p in low_obj.data.polygons if all(v_class.get(vi) == "hair" for vi in p.vertices))
        if hair_tris > 1200:
            vg1 = low_obj.vertex_groups.new(name="_DecHair")
            vg1.add(hair_verts, 1.0, "REPLACE")
            m1 = low_obj.modifiers.new("DecHair", "DECIMATE")
            m1.decimate_type = "COLLAPSE"
            m1.delimit = {"UV"}
            m1.vertex_group = vg1.name
            m1.vertex_group_factor = 1.0
            m1.ratio = max(0.5, (len(low_obj.data.polygons) - hair_tris + 1000) / max(1, len(low_obj.data.polygons)))
            bpy.ops.object.modifier_apply(modifier="DecHair")
            vg_rm1 = low_obj.vertex_groups.get("_DecHair")
            if vg_rm1 is not None:
                low_obj.vertex_groups.remove(vg_rm1)
        # Pass 2: Collapse the full mesh to target while gently protecting facial contours.
        vg2 = low_obj.vertex_groups.new(name="_DecAll")
        me2 = low_obj.data
        uv2 = me2.uv_layers.active.data
        v2_uv = {}
        for poly in me2.polygons:
            for li in poly.loop_indices:
                vi = me2.loops[li].vertex_index
                if vi not in v2_uv:
                    v2_uv[vi] = (float(uv2[li].uv.x), float(uv2[li].uv.y))
        vg2_names = [g.name for g in low_obj.vertex_groups]
        for v in me2.vertices:
            pos = to_mad(v.co)
            rw = {}
            hw = 0.0
            for g in v.groups:
                if g.group < len(vg2_names) and g.weight > 0.0:
                    bn = vg2_names[g.group]
                    rw[bn] = g.weight
                    if map_bone_to_channel(bn) in (13, 14):
                        hw += g.weight
            r, g, b = sample_rgb(*v2_uv[v.index]) if v.index in v2_uv else (0.5, 0.5, 0.5)
            cls = classify_vertex(pos, rw, hw, r, g, b)
            w = 0.18 if cls == "face_skin" else (0.85 if cls == "hair" else 1.0)
            vg2.add([v.index], w, "REPLACE")
        mod = low_obj.modifiers.new("CompactDecimate", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = compact_tris / max(1, len(low_obj.data.polygons))
        mod.delimit = {"UV"}
        mod.vertex_group = vg2.name
        mod.vertex_group_factor = 1.35
        bpy.ops.object.modifier_apply(modifier="CompactDecimate")
        vg_rm = low_obj.vertex_groups.get("_DecAll")
        if vg_rm is not None:
            low_obj.vertex_groups.remove(vg_rm)
        low_obj.data.polygons.foreach_set("use_smooth", [True] * len(low_obj.data.polygons))
        low_obj.data.update()
        alb_low = resize_rgba(albedo_arr, 256, 256)
        srf_low = resize_rgba(surface, 128, 128)
        emit_mesh_glb(low_obj, OUT_DIR / f"{hero_id}-low.glb", alb_low, srf_low, alb_q=86, srf_q=80, debug_suffix="-low")
        bpy.data.objects.remove(low_obj, do_unlink=True)


SPECS = [
    {
        "id": "hero-f",
        "src": "hero_f_v2_rigged.glb",
        "target_height": 1.700,
        "upper_arm_in_deg": 15.0,
        "forearm_in_deg": 12.0,
        "elbow_fwd_deg": 5.0,
        "arm_scale": (0.92, 0.81, 0.78),
        "tpose_arm_scale": (0.98, 0.85, 0.86),
    },
    {
        "id": "hero-m",
        "src": "hero_m_v3_rigged.glb",
        "target_height": 1.880,
        "upper_arm_in_deg": 14.0,
        "forearm_in_deg": 10.0,
        "elbow_fwd_deg": 5.0,
        "arm_scale": (0.88, 0.86, 0.90),
        "tpose_arm_scale": (0.93, 0.84, 0.86),
    },
]

if __name__ == "__main__":
    requested = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    jacket = {
        "id": "m04",
        "src": "hero_m_rigged.glb",
        "target_height": 1.80,
        "upper_arm_in_deg": 16.0,
        "forearm_in_deg": 10.0,
        "elbow_fwd_deg": 5.0,
        "arm_scale": (0.88, 0.86, 0.88),
    }
    specs = {spec["id"]: spec for spec in [*SPECS, jacket]}
    if requested[:1] == ["--profile"]:
        # Stage new bodies outside the shipping tree. The fit is a starting
        # point for proportions, never a replacement for visual review.
        import re
        if len(requested) != 4:
            raise ValueError("Expected --profile <id> <fit> <height in metres>")
        _, profile, fit, height = requested
        if fit not in specs or not re.fullmatch(r"[fm][0-9]{2}", profile) or not 0 < float(height) < math.inf:
            raise ValueError("Expected a profile ID, an existing fit and a standing height in metres")
        if OUT_DIR.resolve().is_relative_to((ROOT / "public").resolve()):
            raise ValueError("Set HERO_OUT_DIR outside public for unreviewed profiles")
        specs[profile] = dict(specs[fit], id=profile, src=profile+"_rigged.glb", fit=fit,
                              target_height=float(height))
        requested = [profile]
    for hero_id in requested or [spec["id"] for spec in SPECS]:
        pack_hero(specs[hero_id])
    print("\nAll photoreal Hero Avatars packed successfully!")
