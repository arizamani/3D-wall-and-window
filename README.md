# Three.js Room Editor with Draggable Windows

A small interactive 3D room editor built with **Three.js** that demonstrates:

- Constructive Solid Geometry (CSG) using **three-bvh-csg** to cut window openings in walls
- Draggable windows (glass + frame) using **DragControls**
- Real-time wall highlighting and CSS2D labels on hover
- GUI controls (lil-gui) for precise window positioning on the back wall
- Brick texture on walls and reflective floor
- Orbit camera with damping

The scene consists of three brick walls (back, left, right), a metallic floor, and one window per wall that can be dragged within the wall boundaries.

## Tech Stack

- **Three.js** r173
- **three-bvh-csg** – boolean operations (subtract window from wall)
- **three-mesh-bvh** – accelerated raycasting
- **OrbitControls**, **DragControls**, **CSS2DRenderer**
- **lil-gui** – debug GUI
- **Vite** – development server & build tool
- **lodash** – utility functions

## Project Structure

```bash
├── assets/
│ └── textures/
│ ├── brick_diffuse_01-min.jpg
│ └── brick_diffuse_02-min.jpg
├── index.html
├── main.js
├── package-lock.json
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js (v18 or later recommended)

### Installation

```bash
git clone https://github.com/arizamani/3D-wall-and-window.git

cd 3D-wall-and-window

npm install
```

### Run locally

```bash
npx vite
```
