import os
import mujoco
import numpy as np
from PIL import Image
import base64
from io import BytesIO

CACHE_DIR = os.path.join(os.path.dirname(__file__), "scenes", ".cache", "previews")

def ensure_cache_dir():
    if not os.path.exists(CACHE_DIR):
        os.makedirs(CACHE_DIR)

def get_preview_path(scene_id):
    return os.path.join(CACHE_DIR, f"{scene_id}.png")

def render_preview(scene_path, scene_id):
    """
    Renders a 256x256 preview of the scene and caches it.
    Returns base64 encoded string.
    """
    ensure_cache_dir()
    cache_path = get_preview_path(scene_id)
    
    # Check cache first?
    # User might want to force regen. Protocol implied command "render_preview" which sounds like action.
    # But usually we return cached if exists. 
    # Let's assume this function forces render if called, or checks cache outside.
    # Actually, let's implement force render here.
    
    try:
        model = mujoco.MjModel.from_xml_path(scene_path)
        data = mujoco.MjData(model)
        
        # Advance a bit to settle? 
        mujoco.mj_forward(model, data)
        
        # Renderer
        width, height = 256, 256
        renderer = mujoco.Renderer(model, height, width)
        
        # Update scene
        renderer.update_scene(data)
        
        # Render
        img_array = renderer.render()
        
        # Save to PIL
        img = Image.fromarray(img_array)
        img.save(cache_path)
        
        # To Base64
        buffered = BytesIO()
        img.save(buffered, format="PNG")
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
        
        return img_str
        
    except Exception as e:
        print(f"Preview render error: {e}")
        # Return Error or None?
        raise e

def get_cached_preview(scene_id):
    path = get_preview_path(scene_id)
    if os.path.exists(path):
        with open(path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode("utf-8")
    return None
