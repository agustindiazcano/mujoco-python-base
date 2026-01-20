import { CMD_PLAY, CMD_PAUSE, CMD_STEP, CMD_RESET, CMD_DUMP, CMD_SET_SPEED, CMD_LOAD_SCENE, CMD_SET_CONTROLLER, Metrics, SceneItem } from './protocol';

export class UI {
    callbacks: any;
    metricsDiv!: HTMLElement;
    labelsContainer!: HTMLElement;

    // Sim Selectors
    sceneSelector!: HTMLSelectElement;
    controllerSelector!: HTMLSelectElement;

    sceneDesc!: HTMLElement;
    sceneTags!: HTMLElement;
    previewImage!: HTMLImageElement;

    labelsMap: Map<number, HTMLElement>;
    showLabels: boolean = true;

    constructor(callbacks: any) {
        this.callbacks = callbacks;
        this.labelsMap = new Map();
        this.setup();
    }

    setup() {
        const overlay = document.getElementById('ui-overlay');
        const app = document.getElementById('app');

        // Labels Container
        this.labelsContainer = document.createElement('div');
        this.labelsContainer.id = 'labels-container';
        this.labelsContainer.style.position = 'absolute';
        this.labelsContainer.style.top = '0';
        this.labelsContainer.style.left = '0';
        this.labelsContainer.style.width = '100%';
        this.labelsContainer.style.height = '100%';
        this.labelsContainer.style.pointerEvents = 'none';
        this.labelsContainer.style.overflow = 'hidden';
        app?.appendChild(this.labelsContainer);

        if (!overlay) return;

        // --- Sim Configuration Section ---
        const simConfig = document.createElement('div');
        simConfig.className = 'scene-selector-container';

        // Scene Row
        const sceneRow = document.createElement('div');
        sceneRow.style.display = 'flex';
        sceneRow.style.gap = '5px';

        this.sceneSelector = document.createElement('select');
        this.sceneSelector.disabled = true;
        this.sceneSelector.innerHTML = '<option>Loading scenes...</option>';
        this.sceneSelector.onchange = (e) => {
            const id = (e.target as HTMLSelectElement).value;
            this.callbacks.loadScene(id);
        };

        const btnReload = document.createElement('button');
        btnReload.innerText = '⟳';
        btnReload.title = "Reload Current Scene";
        btnReload.onclick = () => {
            const id = this.sceneSelector.value;
            if (id) this.callbacks.loadScene(id);
        };

        sceneRow.appendChild(this.sceneSelector);
        sceneRow.appendChild(btnReload);
        simConfig.appendChild(sceneRow);

        // Scene Metadata
        this.sceneDesc = document.createElement('div');
        this.sceneDesc.className = 'scene-desc';
        simConfig.appendChild(this.sceneDesc);

        this.sceneTags = document.createElement('div');
        this.sceneTags.className = 'scene-tags';
        simConfig.appendChild(this.sceneTags);

        // Controller Row
        const ctrlRow = document.createElement('div');
        ctrlRow.style.display = 'flex';
        ctrlRow.style.gap = '5px';
        ctrlRow.style.marginTop = '5px';

        const ctrlLabel = document.createElement('span');
        ctrlLabel.style.fontSize = '12px';
        ctrlLabel.style.alignSelf = 'center';
        ctrlLabel.innerText = 'Ctrl:';

        this.controllerSelector = document.createElement('select');
        this.controllerSelector.disabled = true;
        this.controllerSelector.innerHTML = '<option>Loading...</option>';
        this.controllerSelector.onchange = (e) => {
            const id = (e.target as HTMLSelectElement).value;
            this.callbacks.send(CMD_SET_CONTROLLER, { controller_id: id });
        };

        ctrlRow.appendChild(ctrlLabel);
        ctrlRow.appendChild(this.controllerSelector);
        simConfig.appendChild(ctrlRow);

        overlay.appendChild(simConfig);
        overlay.appendChild(document.createElement('hr'));
        // -----------------------------

        // Controls
        const controls = document.createElement('div');
        controls.className = 'controls';

        this.createBtn(controls, 'Play', CMD_PLAY);
        this.createBtn(controls, 'Pause', CMD_PAUSE);
        this.createBtn(controls, 'Step', CMD_STEP);
        this.createBtn(controls, 'Reset', CMD_RESET);
        this.createBtn(controls, 'Dump JSON', CMD_DUMP);

        const btnLabels = document.createElement('button');
        btnLabels.innerText = 'Labels';
        btnLabels.onclick = () => {
            this.showLabels = !this.showLabels;
            this.labelsContainer.style.display = this.showLabels ? 'block' : 'none';
        };
        controls.appendChild(btnLabels);

        overlay.appendChild(controls);

        // Slider
        const sliderContainer = document.createElement('div');
        sliderContainer.style.display = 'flex';
        sliderContainer.style.alignItems = 'center';
        sliderContainer.style.gap = '10px';

        const label = document.createElement('span');
        label.innerText = 'Speed:';

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = '1';
        slider.max = '20';
        slider.value = '1';
        slider.oninput = (e: any) => {
            this.callbacks.send(CMD_SET_SPEED, parseInt(e.target.value));
        };

        sliderContainer.append(label, slider);
        overlay.appendChild(sliderContainer);

        // Metrics
        this.metricsDiv = document.createElement('div');
        this.metricsDiv.className = 'metrics';
        overlay.appendChild(this.metricsDiv);
    }

    populateScenes(items: SceneItem[], currentId: string) {
        this.sceneSelector.innerHTML = '';
        this.sceneSelector.disabled = false;

        items.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.text = item.display_name;
            if (item.id === currentId) opt.selected = true;
            this.sceneSelector.appendChild(opt);
        });

        this.updateSceneMetadata(items.find(i => i.id === this.sceneSelector.value));
    }

    populateControllers(items: { id: string, name: string }[], currentId: string) {
        this.controllerSelector.innerHTML = '';
        this.controllerSelector.disabled = false;

        items.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.text = item.name;
            if (item.id === currentId) opt.selected = true;
            this.controllerSelector.appendChild(opt);
        });
    }

    setController(id: string) {
        this.controllerSelector.value = id;
    }

    updateSceneMetadata(item?: SceneItem) {
        if (!item) return;
        this.sceneDesc.innerText = item.description;
        this.sceneTags.innerHTML = item.tags.map(t => `<span class="tag">${t}</span>`).join('');

        // Reset preview
        this.previewImage.style.display = 'none';
        // Request preview if available? Main handles logic, UI just shows if we get data.
        // Or callback to request?
        if ((item as any).has_preview) { // backend sends has_preview
            this.callbacks.requestPreview(item.id);
        }
    }

    setPreview(sceneId: string, base64: string) {
        // Only show if matches current selection? Or cache?
        // Simple: just show
        this.previewImage.src = `data:image/png;base64,${base64}`;
        this.previewImage.style.display = 'block';
    }

    createBtn(parent: HTMLElement, text: string, cmd: string) {
        const btn = document.createElement('button');
        btn.innerText = text;
        btn.onclick = () => this.callbacks.send(cmd, {}); // Send empty payload if not needed to keep consistent signature
        parent.appendChild(btn);
    }

    updateMetrics(m: Metrics) {
        if (!this.metricsDiv) return;
        this.metricsDiv.innerHTML = `
            <div>Time: ${m.time.toFixed(2)}s</div>
            <div>Steps: ${m.steps}</div>
            <div>Energy: ${m.energy.toFixed(2)}</div>
            <div>Upright: ${m.upright.toFixed(2)}</div>
        `;
    }

    updateLabels(positions: { id: number, x: number, y: number, name: string, val: number, visible: boolean }[]) {
        if (!this.showLabels) return;

        if (positions.length !== this.labelsMap.size && positions.length > 0) {
            this.labelsMap.forEach(l => l.remove());
            this.labelsMap.clear();
        }

        positions.forEach(p => {
            let label = this.labelsMap.get(p.id);
            if (!label) {
                label = document.createElement('div');
                label.className = 'scene-label';
                this.labelsContainer.appendChild(label);
                this.labelsMap.set(p.id, label);
            }

            if (p.visible) {
                label.style.display = 'block';
                label.style.transform = `translate(${p.x}px, ${p.y}px)`;
                label.innerHTML = `<strong>${p.name}</strong><br>${p.val.toFixed(2)}`;
            } else {
                label.style.display = 'none';
            }
        });
    }
}
