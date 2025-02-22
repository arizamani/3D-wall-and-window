import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import _ from 'lodash';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { SUBTRACTION, Brush, Evaluator, GridMaterial } from 'three-bvh-csg';



let camera, renderer, controls, htmlRenderer;
let room_meshes = [], room_windows = [];

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2( 1, 1 );

const canvasElm = document.getElementById("3d-environment");
const html3DContainer = document.getElementById("2d-environment");

const viewport = {
    canvas : canvasElm,
    width: canvasElm.width,
    height: canvasElm.height,
    aspectRatio : canvasElm.width / canvasElm.height
}

const environmet = {
    background: 0xF0F8FF,
    scene: new THREE.Scene()
}
environmet.scene.background = new THREE.Color().setHex( environmet.background );

// Render
renderer = new THREE.WebGLRenderer({ canvas: viewport.canvas , antialias : true});
renderer.setPixelRatio( viewport.aspectRatio );
renderer.setAnimationLoop( animate );

htmlRenderer = new CSS2DRenderer({ element : html3DContainer});
htmlRenderer.setSize(viewport.width, viewport.height);


// Camera
camera = new THREE.PerspectiveCamera(75, viewport.aspectRatio, 0.1, 1000);
camera.position.set(0, 1, 5); // Set position slightly above ground level
camera.lookAt( 0, 0, 0 );

// Orbit Control
controls = new OrbitControls( camera, renderer.domElement );
controls.enableDamping = true;
// controls.enableZoom = false;
controls.enablePan = false;

// Load Brick Texture
const textureLoader = new THREE.TextureLoader();
const brickTexture = textureLoader.load('https://threejs.org/examples/textures/brick_diffuse.jpg');

// Glass Material
const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x88CCFF, // Light blue tint
    transmission: 0.8, // Allows light to pass through
    roughness: 0,
    metalness: 0,
    transparent: true,
    opacity: 0.5
});

const roomBundreis = {
    rear: {
        type: 'wall',
        width: 4,
        height: 2,
        thickness: 0.02,
        position: { x: 0, y: 1, z: -2 }, // Positioned at the back
        rotation: { x: 0, y: 0, z: 0 },
        name: "Object: Back Wall",
        material: new THREE.MeshStandardMaterial({ map: brickTexture }),
        label: {
            value: "Back Wall",
            name: "Label: Back Wall"
        },
        window: { 
            name: "Object: Back Window",
            type: 'window',
            width: 1,
            height: 1,
            position: { x: 0, y: 0, z: 0 },
            material: glassMaterial,
        } // Window in the middle
    },
    left: {
        type: 'wall',
        width: 4,
        height: 2,
        thickness: 0.02,
        position: { x: -2, y: 1, z: 0 }, // Positioned on the left
        rotation: { x: 0, y: Math.PI / 2, z: 0 }, // Rotate 90° for the side wall
        name: "Object: Left Wall",
        material: new THREE.MeshStandardMaterial({ map: brickTexture }),
        label: {
            value: "Left Wall",
            name: "Label: Left Wall"
        },
        window: { 
            name: "Object: Left Window",
            type: 'window',
            width: 1,
            height: 1,
            position: { x: 0, y: 0, z: 0 },
            material: glassMaterial,
        } // Window in the middle
    },
    right: {
        type: 'wall',
        width: 4,
        height: 2,
        thickness: 0.02,
        position: { x: 2, y: 1, z: 0 }, // Positioned on the right
        rotation: { x: 0, y: -Math.PI / 2, z: 0 }, // Rotate -90° for the side wall
        name: "Object: Right Wall",
        material: new THREE.MeshStandardMaterial({ map: brickTexture }),
        label: {
            value: "Right Wall",
            name: "Label: Right Wall"
        },
        window: { 
            name: "Object: Right Window",
            type: 'window',
            width: 1,
            height: 1,
            position: { x: 0, y: 0, z: 0 },
            material: glassMaterial,
        } // Window in the middle
    },
    floor: {
        width: 4,
        height: 4,
        thickness: 0.02,
        position: { x: 0, y: 0, z: 0 }, // Floor at y = 0
        rotation: { x: -Math.PI / 2, y: 0, z: 0 }, // Rotate to lay flat
        name: "Object: Floor",
        material: new THREE.MeshStandardMaterial({
            color: 0x888888, // Gray color
            metalness: 0.7, // Makes it shiny
            roughness: 0.1 // Makes it reflective
        }),
        label: {
            value: "Floor",
            name: "Label: Floor"
        }
    }
};

init();
animate();

function init() {

    console.log(_.size(roomBundreis));

    // roomBundreis
    _.forIn(roomBundreis, obj => {

        let mesh, type;

        if(obj.window){

            let wall = new Brush(new THREE.BoxGeometry(obj.width, obj.height, obj.thickness)); // Width, Height, Depth
            wall.updateMatrixWorld();

            // Create Window Geometry (Cutout)
            let window = new Brush(new THREE.BoxGeometry(obj.window.width, obj.window.height, obj.thickness * 2) );
            window.position.set(obj.window.position.x, obj.window.position.y, obj.window.position.z); // Center window
            window.updateMatrixWorld();

            // Apply Boolean Subtraction (Wall - Window)
            let evaluator = new Evaluator();
            mesh = evaluator.evaluate( wall, window, SUBTRACTION );

            // Create Window Mesh (For Hover Detection)
            const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(obj.window.width, obj.window.height, obj.thickness), obj.window.material);
            windowMesh.position.set(obj.position.x, obj.position.y, obj.position.z);
            windowMesh.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
            windowMesh.name = obj.window.name;
            windowMesh.updateMatrixWorld();

            environmet.scene.add(windowMesh);

            room_windows.push({
                mesh : windowMesh,
            });


        }else{

            let geometry = new THREE.BoxGeometry(obj.width, obj.height, obj.thickness); // Width, Height, Depth
            mesh = new THREE.Mesh(geometry);

        }

        mesh.material = obj.material;
        mesh.position.set(obj.position.x, obj.position.y, obj.position.z);
        mesh.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
        mesh.name = obj.name; 

        environmet.scene.add(mesh);

        let label = new CSS2DObject(createHtmlLabel(obj.label.value));
        if (label){
            label.position.set(0, obj.height / 2 + 0.1, 0); // Centered above the obj
            label.name = obj.label.name;
            label.visible = false;

            mesh.add(label);
        }

        room_meshes.push({
            mesh : mesh,
            obj : obj
        });
    })


    const light = new THREE.HemisphereLight( 0xffffff, 0x888888, 3 );
    light.position.set( 0, 1, 0 );
    environmet.scene.add( light );

    window.addEventListener( 'resize', onWindowResize );
    document.addEventListener( 'mousemove', onMouseMove );

}

function onWindowResize( event ) {
    controls.update();
    camera.updateProjectionMatrix();
}

function onMouseMove( event ) {
    event.preventDefault();
    const rect = viewport.canvas.getBoundingClientRect(); // Get canvas position
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function animate() {

    controls.update();

    raycaster.setFromCamera( mouse, camera );

    for (let i = 0; i < room_meshes.length; i++) {

        let intersection = raycaster.intersectObject( room_meshes[i].mesh );

        if ( intersection.length > 0 ) {

            // Show Label of Wall
            if(room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name)){
                room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name).visible = true;
            }

            // Highlight Wall
            room_meshes[i].mesh.material.color.set(0x00FFFF);

        }else{

            if(room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name)){
                room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name).visible = false;
            }

            room_meshes[i].mesh.material.color.set(0xffffff);
        }

    }

    renderer.render( environmet.scene, camera );
    htmlRenderer.render( environmet.scene, camera );

}

function createHtmlLabel (value){
    const elm = document.createElement('div');
    elm.textContent = value;
    elm.style.color = 'white';
    elm.style.fontSize = '18px';
    elm.style.padding = '5px 10px';
    elm.style.background = 'rgba(0, 0, 0, 0.6)';
    elm.style.borderRadius = '5px';
    return elm;
}
