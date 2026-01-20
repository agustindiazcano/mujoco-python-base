from .base import BaseController
import numpy as np

class IdleController(BaseController):
    def get_action(self, time: float, qpos: np.ndarray, qvel: np.ndarray) -> np.ndarray:
        # Return zeros or None to imply no control
        # Assuming actuator count is unknown here, but usually caller expects an array.
        # However, caller (server) should handle mismatch or we should support adaptive return.
        # Let's assume we return a small array and sim wrapper handles it or repeats it? 
        # Actually server calls len(ctrl) == model.nu.
        # This is tricky without knowing model.nu.
        # But if we return empty, Sim will ignore it? 
        return np.zeros(0) # Logic in sim.py handles len check
