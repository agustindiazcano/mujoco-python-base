import os
import glob
import json
import time

SCENES_DIR = os.path.dirname(__file__)
MANIFEST_FILE = os.path.join(SCENES_DIR, "scenes.json")

def list_scenes():
    scenes = []
    
    # Check for manifest
    if os.path.exists(MANIFEST_FILE):
        try:
            with open(MANIFEST_FILE, 'r') as f:
                manifest_items = json.load(f)
                
            # Validate and populate
            seen_ids = set()
            for item in manifest_items:
                s_id = item.get("id")
                f_name = item.get("file")
                
                if not s_id or not f_name:
                    continue # Skip invalid items
                    
                if s_id in seen_ids:
                    continue # Skip duplicates
                seen_ids.add(s_id)
                
                # Verify file existence / path traversal
                if ".." in f_name or "/" in f_name or "\\" in f_name:
                    # Basic check, allow simple filenames only for now to be strict
                    continue
                
                abs_path = os.path.join(SCENES_DIR, f_name)
                if not os.path.exists(abs_path):
                    continue # Skip missing files
                    
                stats = os.stat(abs_path)
                
                scenes.append({
                    "id": s_id,
                    "filename": f_name,
                    "display_name": item.get("name", s_id),
                    "description": item.get("description", ""),
                    "tags": item.get("tags", []),
                    "created_at": stats.st_ctime,
                    "default_controller": item.get("default_controller"),
                    "has_preview": has_preview(s_id)
                })
            
            return scenes
            
        except Exception as e:
            print(f"Error reading scenes.json: {e}")
            # Fallback to scan if manifest is corrupt? 
            # User said "Si no existe, autogenerar". If it exists but crashes, maybe fallback is safer.
            pass

    # Fallback: Scan for .xml files
    files = glob.glob(os.path.join(SCENES_DIR, "*.xml"))
    for f in files:
        filename = os.path.basename(f)
        scene_id = os.path.splitext(filename)[0]
        
        stats = os.stat(f)
        created_at = stats.st_ctime
        
        scenes.append({
            "id": scene_id,
            "filename": filename,
            "display_name": scene_id.replace("_", " ").title(),
            "description": f"Auto-generated from {filename}",
            "tags": ["auto"],
            "created_at": created_at,
            "has_preview": has_preview(scene_id)
        })
    
    # Sort by name
    scenes.sort(key=lambda x: x["id"])
    return scenes

def resolve_scene(scene_id):
    # If manifest exists, we should use the mapping from the manifest?
    # Or just resolve assuming id matches filename OR id maps to filename?
    # To be efficient, list_scenes() logic already mapped id -> filename. 
    # But list_scenes is not cached here.
    # Let's rebuild the map quickly.
    
    filename = None
    
    if os.path.exists(MANIFEST_FILE):
        try:
            with open(MANIFEST_FILE, 'r') as f:
                manifest_items = json.load(f)
                for item in manifest_items:
                    if item.get("id") == scene_id:
                        filename = item.get("file")
                        break
        except:
            pass
            
    if not filename:
        # Fallback: assume id == filename (without ext) for auto-generated
        # Check if valid id for file
        if ".." in scene_id or "/" in scene_id or "\\" in scene_id:
             raise ValueError("Invalid scene ID")
        filename = f"{scene_id}.xml"

    # Security check again on the resolved filename
    if ".." in filename or "/" in filename or "\\" in filename:
        raise ValueError("Invalid filename in manifest")

    path = os.path.join(SCENES_DIR, filename)
    if not os.path.exists(path):
        raise FileNotFoundError(f"Scene file for {scene_id} not found: {path}")
        
    path = os.path.join(SCENES_DIR, filename)
    if not os.path.exists(path):
        raise FileNotFoundError(f"Scene file for {scene_id} not found: {path}")
        
    abs_path = os.path.abspath(path)
    if os.path.dirname(abs_path) != os.path.abspath(SCENES_DIR):
         raise ValueError("Invalid path resolution")
         
    return abs_path

def has_preview(scene_id):
    # Check if preview exists in cache
    # Circular import avoidance: just check path manually here or import?
    # Path is generic: .cache/previews/{id}.png
    cache_path = os.path.join(SCENES_DIR, ".cache", "previews", f"{scene_id}.png")
    return os.path.exists(cache_path)

