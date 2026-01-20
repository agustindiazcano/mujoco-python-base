import asyncio
# Force reload 3
import json
import time
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from .sim import MujocoSim
# Removed old controller import
from . import controllers
from .protocol import *
from .scenes import registry

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initial load
sim = MujocoSim(registry.resolve_scene("walker_table"))
controller = controllers.get_controller("cpg_trot")

class SimState:
    running = False
    speed = 1

state = SimState()

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    
    # Initial state
    try:
        init_state = sim.get_state()
        await websocket.send_json({"type": MSG_INIT, "payload": init_state})
    except Exception as e:
        print(f"Error getting initial state: {e}")
    
    global controller
    
    try:
        while True:
            try:
                cmd_raw = await asyncio.wait_for(websocket.receive_text(), timeout=0.01)
                cmd = json.loads(cmd_raw)
                
                req_cmd = cmd.get("type") or cmd.get("cmd")
                
                if req_cmd == CMD_PLAY:
                    state.running = True
                elif req_cmd == CMD_PAUSE:
                    state.running = False
                elif req_cmd == CMD_RESET:
                    sim.reset()
                    state.running = False
                    await websocket.send_json({"type": MSG_FRAME, "payload": sim.get_state()})
                elif req_cmd == CMD_STEP:
                    if sim.data is not None:
                         sim.step(controller.get_action(sim.data.time, sim.data.qpos, sim.data.qvel))
                         await websocket.send_json({"type": MSG_FRAME, "payload": sim.get_state()})
                elif req_cmd == CMD_DUMP:
                    await websocket.send_json({"type": MSG_DUMP, "payload": sim.get_state()})
                elif req_cmd == CMD_SET_SPEED:
                    state.speed = cmd.get("payload", 1)
                
                # Scene Management
                elif req_cmd == CMD_LIST_SCENES:
                    items = registry.list_scenes()
                    await websocket.send_json({"type": MSG_SCENES, "items": items})
                    
                elif req_cmd == CMD_LOAD_SCENE:
                    scene_id = cmd.get("scene_id")
                    try:
                        path = registry.resolve_scene(scene_id)
                        sim.load(path)
                        
                        # Check if scene has a default controller preference
                        # We need registry to maybe return full item or we fetch it again
                        scene_info = next((s for s in registry.list_scenes() if s["id"] == scene_id), None)
                        if scene_info and scene_info.get("default_controller"):
                            controller = controllers.get_controller(scene_info["default_controller"])
                        # Else keep current controller
                        
                        state.running = False 
                        await websocket.send_json({"type": MSG_SCENE_LOADED, "scene_id": scene_id, "ok": True})
                        await websocket.send_json({"type": MSG_INIT, "payload": sim.get_state()})
                        
                    except Exception as e:
                        print(f"Load error: {e}")
                        await websocket.send_json({"type": MSG_ERROR, "message": str(e)})

                # Controller Management
                elif req_cmd == CMD_LIST_CONTROLLERS:
                    items = controllers.list_controllers()
                    await websocket.send_json({"type": MSG_CONTROLLERS, "items": items})
                
                elif req_cmd == CMD_SET_CONTROLLER:
                    ctrl_id = cmd.get("controller_id")
                    controller = controllers.get_controller(ctrl_id)
                    await websocket.send_json({"type": MSG_CONTROLLER_SET, "controller_id": ctrl_id})

                # Previews
                elif req_cmd == CMD_RENDER_PREVIEW:
                     scene_id = cmd.get("scene_id")
                     # Try cache first?
                     from .preview import get_cached_preview, render_preview
                     
                     img_str = get_cached_preview(scene_id)
                     if not img_str:
                         try:
                             # Render
                             path = registry.resolve_scene(scene_id)
                             img_str = render_preview(path, scene_id)
                         except Exception as e:
                             print(f"Preview error: {e}")
                             await websocket.send_json({"type": MSG_ERROR, "message": f"Preview failed: {e}"})
                             continue
                     
                     await websocket.send_json({
                         "type": MSG_PREVIEW,
                         "scene_id": scene_id,
                         "png_base64": img_str
                     })

            except asyncio.TimeoutError:
                pass
            
            if state.running and sim.model:
                try:
                    for _ in range(int(state.speed)):
                        ctrl = controller.get_action(sim.data.time, sim.data.qpos, sim.data.qvel)
                        sim.step(ctrl)
                    
                    await websocket.send_json({
                        "type": MSG_FRAME, 
                        "payload": sim.get_state()
                    })
                    
                    await asyncio.sleep(0.033)
                except Exception as e:
                    print(f"Sim loop error: {e}")
                    state.running = False
                    await websocket.send_json({"type": MSG_ERROR, "message": f"Simulation Error: {e}"})

    except WebSocketDisconnect:
        print("Client disconnected")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
