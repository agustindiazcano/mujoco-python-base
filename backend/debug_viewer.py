import mujoco
import mujoco.viewer
import time
import sys
import os
from pynput import keyboard
from controller import NeuroSymbolicController

# Load Model
scene_path = os.path.join(os.path.dirname(__file__), "scenes/walker_table.xml")
model = mujoco.MjModel.from_xml_path(scene_path)
data = mujoco.MjData(model)
controller = NeuroSymbolicController()

# State
running = False
reset_req = False
step_req = False
speed = 1 # substeps

def on_press(key):
    global running, reset_req, step_req, speed
    try:
        if key == keyboard.Key.space:
            running = not running
            print(f"\nPaused: {not running}")
        
        if hasattr(key, 'char'):
            if key.char == 'r':
                reset_req = True
                print("\nReset request")
            elif key.char == '.':
                step_req = True
                print("\nStep once")
            elif key.char == '+':
                speed += 1
                print(f"\nSpeed: {speed}")
            elif key.char == '-':
                speed = max(1, speed - 1)
                print(f"\nSpeed: {speed}")
    except AttributeError:
        pass

listener = keyboard.Listener(on_press=on_press)
listener.start()

print("Launching viewer...")
print("Controls: [Space] Play/Pause, [R] Reset, [.] Step, [+/-] Speed")

with mujoco.viewer.launch_passive(model, data) as viewer:
    start_time = time.time()
    while viewer.is_running():
        step_start = time.time()

        if reset_req:
            mujoco.mj_resetData(model, data)
            data.qpos[2] = 0.8
            mujoco.mj_forward(model, data)
            reset_req = False
            viewer.sync()

        if running or step_req:
            loops = 1 if step_req else speed
            
            for _ in range(loops):
                ctrl = controller.get_action(data.time, data.qpos, data.qvel)
                if len(ctrl) == model.nu:
                    data.ctrl[:] = ctrl
                mujoco.mj_step(model, data)
            
            viewer.sync()
            step_req = False

            # Metrics logging every ~60 frames (approx 1s if running 60fps)
            # Actually let's just do it by time or step count
            if int(data.time / 0.005) % 200 == 0: 
                print(f"\rTime: {data.time:.2f} | Energy: {data.energy[0]+data.energy[1]:.2f}", end="")

        # Limit FPS
        time_until_next_frame = model.opt.timestep - (time.time() - step_start)
        if time_until_next_frame > 0:
            time.sleep(time_until_next_frame)
