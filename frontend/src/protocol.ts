export const MSG_INIT = "init";
export const MSG_FRAME = "frame";
export const MSG_ERROR = "error";
export const MSG_ACK = "ack";
export const MSG_DUMP = "dump";
export const MSG_SCENES = "scenes";
export const MSG_SCENE_LOADED = "scene_loaded";

export const CMD_PLAY = "play";
export const CMD_PAUSE = "pause";
export const CMD_STEP = "step";
export const CMD_RESET = "reset";
export const CMD_DUMP = "dump";
export const CMD_SET_SPEED = "set_speed";
export const CMD_LIST_SCENES = "list_scenes";
export const CMD_LOAD_SCENE = "load_scene";
export const CMD_GET_SCENE = "get_scene";

export const CMD_LIST_CONTROLLERS = "list_controllers";
export const CMD_SET_CONTROLLER = "set_controller";

export const CMD_RENDER_PREVIEW = "render_preview";

export const MSG_CONTROLLERS = "controllers";
export const MSG_CONTROLLER_SET = "controller_set";
export const MSG_PREVIEW = "preview";

export interface Geom {
    id: number;
    name: string;
    type: number;
    pos: [number, number, number];
    matrix: number[]; // 9 elements
    size: [number, number, number];
    rgba: [number, number, number, number];
    val: number;
}

export interface Metrics {
    time: number;
    steps: number;
    energy: number;
    upright: number;
}

export interface SceneItem {
    id: string;
    filename: string;
    display_name: string;
    description: string;
    tags: string[];
    created_at: number;
}

export interface FramePayload {
    geoms: Geom[];
    metrics: Metrics;
}
