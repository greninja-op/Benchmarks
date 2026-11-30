import os
import shutil
from PIL import Image

extracted_dir = r"references/extracted-images"
base_ref = r"references"

mapping = {
    # Page 1: Hero visual target
    "page_01_img_01_4.png": ("keyframes", "phase_01_hero_target.png"),
    # Page 2: Storyboards
    "page_02_img_01_7.png": ("storyboard", "storyboard_composite_early.png"),
    "page_02_img_02_8.png": ("storyboard", "storyboard_composite_revised.png"),
    # Page 3: Arrival in studio
    "page_03_img_01_11.png": ("keyframes", "phase_01_arrival_studio.png"),
    # Page 4: Date / sapphire optics
    "page_04_img_01_13.png": ("keyframes", "phase_02_date_optics.png"),
    # Page 5: Crown / time adjustment
    "page_05_img_01_15.png": ("keyframes", "phase_03_crown_time_adjustment.png"),
    # Page 6: Bezel / transition
    "page_06_img_01_17.png": ("keyframes", "phase_04_bezel_transition.png"),
    # Page 7: Front explosion
    "page_07_img_01_19.png": ("keyframes", "phase_05_front_explosion.png"),
    # Page 8: Rear architecture
    "page_08_img_01_21.png": ("keyframes", "phase_06_rear_architecture.png"),
    # Page 9: Chromalight
    "page_09_img_01_23.jpeg": ("keyframes", "phase_07_chromalight_lume.jpeg"),
    # Page 10: Before the dive
    "page_10_img_01_25.png": ("keyframes", "phase_08_pre_dive_dry.png"),
    # Page 11: Water impact
    "page_11_img_01_27.png": ("keyframes", "phase_09_water_impact.png"),
    # Page 12: Depth / performance
    "page_12_img_01_29.png": ("keyframes", "phase_10_depth_performance.png"),
    # Page 13: Final signature
    "page_13_img_01_31.png": ("keyframes", "phase_11_final_signature.png"),
    # Page 14: Environment reference plates
    "page_14_img_01_23.jpeg": ("environments", "env_plate_chromalight.jpeg"),
    "page_14_img_02_4.png": ("environments", "env_plate_white_studio.png"),
    "page_14_img_03_33.png": ("environments", "env_plate_ocean_caustics.png"),
}

for fname in os.listdir(extracted_dir):
    fpath = os.path.join(extracted_dir, fname)
    if fname in mapping:
        subfolder, target_name = mapping[fname]
        dest_path = os.path.join(base_ref, subfolder, target_name)
        shutil.copy2(fpath, dest_path)
        print(f"Mapped {fname} -> {subfolder}/{target_name}")
    elif fname.startswith("page_17"):
        dest_path = os.path.join(base_ref, "mechanical-details", fname)
        shutil.copy2(fpath, dest_path)
        print(f"Mapped {fname} -> mechanical-details/{fname}")
    elif fname.startswith("page_18"):
        dest_path = os.path.join(base_ref, "environments", fname)
        shutil.copy2(fpath, dest_path)
        print(f"Mapped {fname} -> environments/{fname}")

print("Mapping complete.")
