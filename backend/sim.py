import mujoco
import numpy as np
import os

class MujocoSim:
    def __init__(self, model_path):
        self.model = None
        self.data = None
        self.sim_time = 0.0
        self.steps = 0
        self.load(model_path)

    def load(self, model_path):
        self.model = mujoco.MjModel.from_xml_path(model_path)
        self.data = mujoco.MjData(self.model)
        self.reset()
        
    def reset(self):
        if self.model is None: return
        mujoco.mj_resetData(self.model, self.data)
        self.sim_time = 0.0
        self.steps = 0
        # Try to find a good initial pos if needed, or just default
        # self.data.qpos[2] = 0.8 # specific to walker_table, generic might fail or be weird
        # Let's check if qpos has enough elements
        if len(self.data.qpos) > 2:
             # Basic heuristic: lift slightly if root is free/floating?
             # For now, let's just rely on default or mj_forward
             pass
        mujoco.mj_forward(self.model, self.data)

    def step(self, ctrl=None):
        if ctrl is not None:
            # Check control size
            if len(ctrl) == self.model.nu:
                self.data.ctrl[:] = ctrl
        mujoco.mj_step(self.model, self.data)
        self.sim_time = self.data.time
        self.steps += 1

    def get_state(self):
        geoms = []
        for i in range(self.model.ngeom):
            pos = self.data.geom_xpos[i]
            # Get 3x3 rotation matrix (flattened)
            # geom_xmat is 9 floats
            mat = self.data.geom_xmat[i].tolist()
            
            name = mujoco.mj_id2name(self.model, mujoco.mjtObj.mjOBJ_GEOM, i)
            if name is None:
                name = f"geom_{i}"
            
            gtype = self.model.geom_type[i]
            size = self.model.geom_size[i]
            
            # Simple "value" for label (e.g. height or velocity norm)
            # Just using height for now as a dynamic value
            val = float(pos[2])
            
            geoms.append({
                "id": i,
                "name": name,
                "type": int(gtype),
                "pos": pos.tolist(),
                "matrix": mat,
                "size": size.tolist(),
                "rgba": self.model.geom_rgba[i].tolist(),
                "val": val
            })
            
        metrics = {
            "time": self.sim_time,
            "steps": self.steps,
            "energy": float(self.data.energy[0] + self.data.energy[1]),
            "upright": float(self.data.qpos[2]),
        }
        
        return {
            "geoms": geoms,
            "metrics": metrics
        }
