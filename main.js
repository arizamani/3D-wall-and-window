import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import _ from 'lodash';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { SUBTRACTION, Brush, Evaluator, GridMaterial } from 'three-bvh-csg';
import { GUI } from 'three/examples/jsm/libs/lil-gui.module.min.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { thickness } from 'three/tsl';


let camera, renderer, controls, htmlRenderer;
let room_meshes = [], room_windows = [];

let currentWallSelected = null;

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

// Frame Material
const frameMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x555555, // Dark gray (metal)
    metalness: 0.8,  // Makes it metallic
    roughness: 0.2,  // Slightly glossy
    reflectivity: 0.7, // Allows reflections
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
        material: new THREE.MeshStandardMaterial({ map: brickTexture , side: THREE.DoubleSide }),
        label: {
            value: "Back Wall",
            name: "Label: Back Wall"
        },
        window: { 
            name: "Object: Back Window",
            type: 'window',
            width: 1,
            height: 1,
            thickness: 0.04,
            position: { x: 0, y: 0, z: 0 },
            material: glassMaterial,
            frame: {
                width: 0.1,
                thickness: 0.05,
                material: frameMaterial, 
            }
        }
    },
    left: {
        type: 'wall',
        width: 4,
        height: 2,
        thickness: 0.02,
        position: { x: -2, y: 1, z: 0 }, // Positioned on the left
        rotation: { x: 0, y: Math.PI / 2, z: 0 }, // Rotate 90° for the side wall
        name: "Object: Left Wall",
        material: new THREE.MeshStandardMaterial({ map: brickTexture , side: THREE.DoubleSide }),
        label: {
            value: "Left Wall",
            name: "Label: Left Wall"
        },
        window: { 
            name: "Object: Left Window",
            type: 'window',
            width: 1,
            height: 1,
            thickness: 0.04,
            position: { x: 0, y: 0, z: 0 },
            material: glassMaterial,
            frame: {
                width: 0.1,
                thickness: 0.05,
                material: frameMaterial, 
            }
        }
    },
    right: {
        type: 'wall',
        width: 4,
        height: 2,
        thickness: 0.02,
        position: { x: 2, y: 1, z: 0 }, // Positioned on the right
        rotation: { x: 0, y: -Math.PI / 2, z: 0 }, // Rotate -90° for the side wall
        name: "Object: Right Wall",
        material: new THREE.MeshStandardMaterial({ map: brickTexture , side: THREE.DoubleSide }),
        label: {
            value: "Right Wall",
            name: "Label: Right Wall"
        },
        window: { 
            name: "Object: Right Window",
            type: 'window',
            width: 1,
            height: 1,
            thickness: 0.04,
            position: { x: 0, y: 0, z: 0 },
            material: glassMaterial,
            frame: {
                width: 0.1,
                thickness: 0.05,
                material: frameMaterial, 
            }
        }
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


// GUI
const gui = new GUI();

const guiField = {
	rear_window_x: 0,
    rear_window_y: 0,

};

let gap = 0.1;

let wall_limit_x = roomBundreis.rear.width/2 - gap;
gui.add( guiField, 'rear_window_x', -(wall_limit_x - roomBundreis.rear.window.width/2) , (wall_limit_x - roomBundreis.rear.window.width/2) ).onChange( value => {
    
    let obj = roomBundreis.rear;
    
    let brush1 = environmet.scene.getObjectByName(obj.name);

    if(brush1){

        environmet.scene.remove(brush1);

        obj.window.position.x = value;
        let mesh = cutout(obj , obj.window );
        room_meshes = addObject(mesh, obj , room_meshes);  
    }

} );

let wall_limit_y = roomBundreis.rear.height/2 - gap;
gui.add( guiField, 'rear_window_y', -(wall_limit_y - roomBundreis.rear.window.height/2) , (wall_limit_y - roomBundreis.rear.window.height/2) ).onChange( value => {
    
    let obj = roomBundreis.rear;
    
    let brush1 = environmet.scene.getObjectByName(obj.name);

    if(brush1){

        environmet.scene.remove(brush1);

        obj.window.position.y = value;
        let mesh = cutout(obj , obj.window );   
        room_meshes = addObject(mesh, obj , room_meshes);   
    }

} );

init();
animate();

function init() {

    console.log(_.size(roomBundreis));

    // roomBundreis => obj : wall Data
    _.forIn(roomBundreis, obj => {

        let mesh;

        if(obj.window){

            mesh = cutout(obj , obj.window );

        }else{

            let geometry = new THREE.BoxGeometry(obj.width, obj.height, obj.thickness); // Width, Height, Depth
            mesh = new THREE.Mesh(geometry);
            mesh.material = obj.material;
            mesh.name = obj.name; 

        }

        room_meshes = addObject(mesh, obj , room_meshes);

        // console.log(room_meshes);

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

    // if ( currentWallSelected ) currentWallSelected.material.color.set(0x00FFFF);

    
    raycaster.setFromCamera( mouse, camera );

    for (let i = 0; i < room_meshes.length; i++) {

        let intersection = raycaster.intersectObject( room_meshes[i].mesh , false );

        if ( intersection.length > 0 && !currentWallSelected) {

            // console.log(intersection[0].object.name)

            // Show Label of Wall
            if(room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name)){
                room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name).visible = true;
            }

            // Highlight Wall
            intersection[0].object.material.color.set(0x00FFFF);

        }else{
            // Hide Label of Wall
            if(room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name)){
                room_meshes[i].mesh.getObjectByName(room_meshes[i].obj.label.name).visible = false;
            }
            
            // Unhighlight Wall
            room_meshes[i].mesh.material.color.set(0xffffff);

        }

    }

    controls.update();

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

function cutout( mainData, operatorData , hasGlass = true , hasFrame = true){
    // Create Wall Geometry (Cutout)
    let mainObject = new Brush(new THREE.BoxGeometry(mainData.width, mainData.height, mainData.thickness)); // Width, Height, Depth
    mainObject.updateMatrixWorld();

    // Create Window Geometry (Cutout)
    let operatorObject = new Brush(new THREE.BoxGeometry(operatorData.width, operatorData.height, operatorData.thickness+2) );
    operatorObject.position.set(operatorData.position.x, operatorData.position.y, operatorData.position.z); // Center window
    operatorObject.name = operatorData.name;
    operatorObject.material = operatorData.material
    operatorObject.updateMatrixWorld();

    // Apply Boolean Subtraction (Wall - Window)
    let evaluator = new Evaluator();
    let result = evaluator.evaluate( mainObject, operatorObject, SUBTRACTION );
    result.material = mainData.material;
    result.name = mainData.name;
    result.userData.brush1 = mainObject;
    result.userData.brush2 = operatorObject;

    // Create Window Glass
    if (hasGlass){
        let windowGlass = new THREE.Mesh(new THREE.BoxGeometry(operatorData.width, operatorData.height, operatorData.thickness/2), operatorData.material);
        windowGlass.position.set(operatorData.position.x, operatorData.position.y, operatorData.position.z);
        windowGlass.name = operatorData.name + " Glass";
        windowGlass.updateMatrixWorld();
    
        result.add(windowGlass);
    }

    // Create Window Frame
    if (hasFrame){

        let indent = 0.02

        let windowFrameTop = new THREE.Mesh(new THREE.BoxGeometry(operatorData.width + 2 * (operatorData.frame.width - indent), operatorData.frame.width, operatorData.frame.thickness) , operatorData.frame.material);
        let windowFrameBottom = new THREE.Mesh(new THREE.BoxGeometry(operatorData.width + 2 * (operatorData.frame.width - indent), operatorData.frame.width, operatorData.frame.thickness) , operatorData.frame.material);
        let windowFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(operatorData.frame.width, operatorData.height + 2 * (operatorData.frame.width - indent) , operatorData.frame.thickness) , operatorData.frame.material);
        let windowFrameRight = new THREE.Mesh(new THREE.BoxGeometry(operatorData.frame.width, operatorData.height + 2 * (operatorData.frame.width - indent), operatorData.frame.thickness) , operatorData.frame.material);
        
        windowFrameTop.position.set(operatorData.position.x, operatorData.position.y + (operatorData.height + operatorData.frame.width) / 2 - indent , operatorData.position.z );
        windowFrameBottom.position.set(operatorData.position.x, operatorData.position.y - (operatorData.height + operatorData.frame.width) / 2 + indent , operatorData.position.z);
        windowFrameLeft.position.set(operatorData.position.x - (operatorData.height + operatorData.frame.width) / 2 + indent , operatorData.position.y , operatorData.position.z );
        windowFrameRight.position.set(operatorData.position.x + (operatorData.height + operatorData.frame.width) / 2 - indent , operatorData.position.y , operatorData.position.z);
        
        // Create Frame Group 
        let frameGroup = new THREE.Group();

        frameGroup.add(windowFrameTop);
        frameGroup.add(windowFrameBottom);
        frameGroup.add(windowFrameLeft);
        frameGroup.add(windowFrameRight);
        
        frameGroup.updateMatrixWorld();

        result.add(frameGroup);

    }

    return result;
}

function addObject(mesh, data , collection ) {

    mesh.position.set(data.position.x, data.position.y, data.position.z);
    mesh.rotation.set(data.rotation.x, data.rotation.y, data.rotation.z);
    
    let label = new CSS2DObject(createHtmlLabel(data.label.value));
    if (label){
        label.position.set(0, data.height / 2 + 0.1, 0); // Centered above the obj
        label.name = data.label.name;
        label.visible = false;

        mesh.add(label);
    }

    environmet.scene.add(mesh);

    let memeber = {mesh : mesh, obj : data};

    let index = _.findIndex(collection, m  => m.mesh.name == memeber.mesh.name);
    
    if(index > 0){
        room_meshes[index] = memeber;
    }else{
        room_meshes.push(memeber);
    }

    return collection;
}

