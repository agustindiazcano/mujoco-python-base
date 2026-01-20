import * as THREE from 'three';
import { Geom } from './protocol';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export class SimScene {
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    meshes: Map<number, THREE.Mesh>;
    geomData: Map<number, Geom>;

    constructor(container: HTMLElement) {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1a1a1a);

        // Lights
        const ambient = new THREE.AmbientLight(0xffffff, 0.4);
        this.scene.add(ambient);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
        dirLight.position.set(5, 10, 5);
        dirLight.castShadow = true;
        this.scene.add(dirLight);

        // Grid
        const grid = new THREE.GridHelper(10, 10, 0x444444, 0x222222);
        this.scene.add(grid);

        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
        this.camera.position.set(3, 3, 3);

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;

        this.meshes = new Map();
        this.geomData = new Map();

        window.addEventListener('resize', this.onResize.bind(this));
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    init(geoms: Geom[]) {
        this.meshes.forEach(m => this.scene.remove(m));
        this.meshes.clear();
        this.geomData.clear();

        geoms.forEach(g => {
            let geometry: THREE.BufferGeometry;
            if (g.type === 0) { // Plane
                geometry = new THREE.PlaneGeometry(g.size[0] * 2, g.size[1] * 2);
            } else if (g.type === 2) { // Sphere
                geometry = new THREE.SphereGeometry(g.size[0]);
            } else if (g.type === 3) { // Capsule - MuJoCo: radius, half-len? or from-to
                // Assuming standard capsule r, len.
                geometry = new THREE.CapsuleGeometry(g.size[0], g.size[1] * 2, 4, 8);
                geometry.rotateX(Math.PI / 2); // Align Z-up (MuJoCo) to Y-up (Three)
            } else if (g.type === 5) { // Cylinder
                geometry = new THREE.CylinderGeometry(g.size[0], g.size[0], g.size[1] * 2, 16);
                geometry.rotateX(Math.PI / 2); // Align Z-up (MuJoCo) to Y-up (Three)
            } else if (g.type === 6) { // Box
                geometry = new THREE.BoxGeometry(g.size[0] * 2, g.size[1] * 2, g.size[2] * 2);
            } else {
                geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
            }

            const material = new THREE.MeshStandardMaterial({
                color: new THREE.Color(g.rgba[0], g.rgba[1], g.rgba[2]),
                roughness: 0.5,
                metalness: 0.1,
                transparent: g.rgba[3] < 1.0,
                opacity: g.rgba[3]
            });

            const mesh = new THREE.Mesh(geometry, material);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.scene.add(mesh);
            this.meshes.set(g.id, mesh);
            this.geomData.set(g.id, g);
        });
    }

    update(geoms: Geom[]) {
        const mat4 = new THREE.Matrix4();
        geoms.forEach(g => {
            const mesh = this.meshes.get(g.id);
            if (mesh) {
                mesh.position.set(g.pos[0], g.pos[1], g.pos[2]);

                // Construct Matrix4 from 3x3 rotation
                // m.set(n11, n12, n13, n14, n21, ... ) row-major
                // MuJoCo mat is row-major usually if flat?
                // Let's assume standard row-major for now.
                const m = g.matrix;
                mat4.set(
                    m[0], m[1], m[2], 0,
                    m[3], m[4], m[5], 0,
                    m[6], m[7], m[8], 0,
                    0, 0, 0, 1
                );

                mesh.quaternion.setFromRotationMatrix(mat4);
                this.geomData.set(g.id, g); // update stored data for labels
            }
        });
    }

    // New method for manual projection
    getGeomScreenPositions(): { id: number, x: number, y: number, name: string, val: number, visible: boolean }[] {
        const positions: any[] = [];
        const width = window.innerWidth;
        const height = window.innerHeight;
        const widthHalf = width / 2;
        const heightHalf = height / 2;

        this.meshes.forEach((mesh, id) => {
            const geom = this.geomData.get(id);
            if (!geom) return;

            // Project 3D -> 2D
            // Clone position to avoid modifying mesh position reference
            const pos = mesh.position.clone();
            pos.project(this.camera);

            // Check if inside frustum (basic check, z [-1, 1])
            // Also can check frustum for more precision
            if (pos.z < -1 || pos.z > 1) {
                // slightly out of view/clipped
            }

            const x = (pos.x * widthHalf) + widthHalf;
            const y = - (pos.y * heightHalf) + heightHalf;

            // Check canvas bounds (optional, but good for labels)
            const visible = (pos.z < 1 && x >= 0 && x <= width && y >= 0 && y <= height);

            positions.push({
                id: id,
                x: x,
                y: y,
                name: geom.name,
                val: geom.val,
                visible: visible
            });
        });
        return positions;
    }


    clear() {
        this.meshes.forEach(m => {
            this.scene.remove(m);
            if (m.geometry) m.geometry.dispose();
            // materials are shared or not? Simple heuristic: dispose if not shared
            // we created unique materials per geom in init
            if (Array.isArray(m.material)) {
                m.material.forEach(mat => mat.dispose());
            } else {
                m.material.dispose();
            }
        });
        this.meshes.clear();
        this.geomData.clear();
    }

    render() {
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
}
