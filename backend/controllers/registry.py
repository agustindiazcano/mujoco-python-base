from .base import BaseController
from .cpg_trot import CPGTrotController
from .idle import IdleController

CONTROLLERS = {
    "cpg_trot": CPGTrotController,
    "idle": IdleController,
    "default": CPGTrotController
}

def list_controllers():
    return [{"id": k, "name": v.__name__} for k, v in CONTROLLERS.items()]

def get_controller(controller_id):
    cls = CONTROLLERS.get(controller_id)
    if not cls:
        cls = CONTROLLERS["default"]
    return cls()
