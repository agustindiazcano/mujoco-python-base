# Mujoco Cockpit

Monorepo for MuJoCo simulation with Neurosymbolic control and Web visualization.
Based on *mujoco-python-base*.

## Structure
- `backend/`: Python FastAPI + MuJoCo
- `frontend/`: TypeScript + Vite + Three.js

## Installation

### Backend
Requires Python 3.8+.
```bash
cd backend
pip install -r requirements.txt
```

### Frontend
Requires Node.js 18+.
```bash
cd frontend
npm install
```

## Running

### Web Dashboard (Server + Client)
1. **Backend**:
   ```bash
   # From root
   python -m uvicorn backend.server:app --reload --port 8000
   ```

2. **Frontend**:
   ```bash
   # From root/frontend
   npm run dev -- --port 5173
   ```
   Open [http://localhost:5173](http://localhost:5173).

### Debug Viewer (Standalone)
Run the passive viewer directly with keyboard controls.
```bash
# From root
python backend/debug_viewer.py
```
**Controls**:
- `Space`: Pause/Play
- `r`: Reset
- `.`: Step once
- `+ / -`: Increase/Decreate speed (substeps)

> [!NOTE] 
> **MacOS Users**: If you encounter issues running the viewer, use `mjpython` instead of `python`:
> ```bash
> mjpython backend/debug_viewer.py
> ```

## Protocol
WebSocket at `ws://localhost:8000/ws`.
Messages: `init`, `frame`, `ack`, `error`, `dump`.
