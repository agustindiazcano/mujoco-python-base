import './styles.css';
import { SimScene } from './three_scene';
import { UI } from './ui';
import { MSG_INIT, MSG_FRAME, MSG_ERROR, MSG_DUMP, MSG_SCENES, MSG_SCENE_LOADED, MSG_CONTROLLERS, MSG_CONTROLLER_SET, MSG_PREVIEW, CMD_LIST_SCENES, CMD_LOAD_SCENE, CMD_LIST_CONTROLLERS, CMD_SET_CONTROLLER, CMD_RENDER_PREVIEW, SceneItem } from './protocol';

const app = document.getElementById('app') as HTMLElement;
const scene = new SimScene(app);

let ws: WebSocket;
let ui: UI;
let scenes: SceneItem[] = [];
let currentSceneId = localStorage.getItem('mujoco_scene') || 'walker_table';
let currentControllerId = localStorage.getItem('mujoco_controller') || 'cpg_trot';

function connect() {
    ws = new WebSocket('ws://localhost:8000/ws');

    ws.onopen = () => {
        console.log('Connected to backend');
        // Request scenes list and controllers
        ws.send(JSON.stringify({ cmd: CMD_LIST_SCENES }));
        ws.send(JSON.stringify({ cmd: CMD_LIST_CONTROLLERS }));
    };

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === MSG_SCENES) {
            scenes = msg.items;
            ui.populateScenes(scenes, currentSceneId);

            if (!scenes.find(s => s.id === currentSceneId) && scenes.length > 0) {
                currentSceneId = scenes[0].id;
            }
            loadScene(currentSceneId);

        } else if (msg.type === MSG_CONTROLLERS) {
            ui.populateControllers(msg.items, currentControllerId);

        } else if (msg.type === MSG_CONTROLLER_SET) {
            console.log("Controller set:", msg.controller_id);
            currentControllerId = msg.controller_id; // Update our state
            localStorage.setItem('mujoco_controller', currentControllerId);
            ui.setController(currentControllerId);

        } else if (msg.type === MSG_PREVIEW) {
            ui.setPreview(msg.scene_id, msg.png_base64);

        } else if (msg.type === MSG_SCENE_LOADED) {
            console.log("Scene loaded:", msg.scene_id);
            scene.clear();

            const s = scenes.find(i => i.id === msg.scene_id);
            if (s && (s as any).default_controller) {
                // Assume backend switched
                currentControllerId = (s as any).default_controller;
                ui.setController(currentControllerId);
            }

        } else if (msg.type === MSG_INIT) {
            scene.init(msg.payload.geoms);
            if (msg.payload.metrics) ui.updateMetrics(msg.payload.metrics);

        } else if (msg.type === MSG_FRAME) {
            scene.update(msg.payload.geoms);
            ui.updateMetrics(msg.payload.metrics);

        } else if (msg.type === MSG_DUMP) {
            console.log("Received dump");
            downloadJSON(msg.payload, `mujoco_dump_${Date.now()}.json`);

        } else if (msg.type === MSG_ERROR) {
            console.error('Protocol error:', msg.payload);
        }
    };

    ws.onclose = () => {
        console.log('Disconnected, retrying in 3s...');
        setTimeout(connect, 3000);
    };
}

function loadScene(id: string) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    console.log("Loading scene:", id);
    ws.send(JSON.stringify({ cmd: CMD_LOAD_SCENE, scene_id: id }));
    currentSceneId = id;
    localStorage.setItem('mujoco_scene', id);

    // Update metadata in UI
    const item = scenes.find(s => s.id === id);
    ui.updateSceneMetadata(item);
}


function downloadJSON(data: any, filename: string) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

ui = new UI({
    send: (type: string, payload: any) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(payload ? { ...payload, type } : { type }));
        }
    },
    loadScene: (id: string) => loadScene(id),
    requestPreview: (id: string) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ cmd: CMD_RENDER_PREVIEW, scene_id: id }));
        }
    }
});

function animate() {
    requestAnimationFrame(animate);
    scene.render();

    if (ui) {
        const positions = scene.getGeomScreenPositions();
        ui.updateLabels(positions);
    }
}

connect();
animate();
