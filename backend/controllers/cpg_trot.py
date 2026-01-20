from .base import BaseController
import numpy as np

class CPGTrotController(BaseController):
    def get_action(self, time: float, qpos: np.ndarray, qvel: np.ndarray) -> np.ndarray:
        # 8 actuators for Quadruped
        # Logic copied from original NeuroSymbolicController
        
        freq = 3.0
        amp_hip = 0.5
        amp_knee = 0.5
        
        phase_1 = 0.0          # FL, BR
        phase_2 = np.pi        # FR, BL
        
        # Hip oscillation
        hip_fl = amp_hip * np.sin(freq * time + phase_1)
        hip_fr = amp_hip * np.sin(freq * time + phase_2)
        hip_bl = amp_hip * np.sin(freq * time + phase_2)
        hip_br = amp_hip * np.sin(freq * time + phase_1)
        
        # Knee oscillation
        knee_fl = -1.0 + amp_knee * np.sin(freq * time + phase_1 + np.pi/2)
        knee_fr = -1.0 + amp_knee * np.sin(freq * time + phase_2 + np.pi/2)
        knee_bl = -1.0 + amp_knee * np.sin(freq * time + phase_2 + np.pi/2)
        knee_br = -1.0 + amp_knee * np.sin(freq * time + phase_1 + np.pi/2)
        
        return np.array([
            hip_fl, knee_fl, 
            hip_fr, knee_fr, 
            hip_bl, knee_bl, 
            hip_br, knee_br
        ])
