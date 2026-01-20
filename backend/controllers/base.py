from abc import ABC, abstractmethod
import numpy as np

class BaseController(ABC):
    @abstractmethod
    def get_action(self, time: float, qpos: np.ndarray, qvel: np.ndarray) -> np.ndarray:
        pass
    
    @property
    def name(self):
        return self.__class__.__name__
