import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import _ from 'lodash';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { SUBTRACTION, Brush, Evaluator, GridMaterial } from 'three-bvh-csg';
import { GUI } from 'three/examples/jsm/libs/lil-gui.module.min.js';
import { DragControls } from 'three/examples/jsm/controls/DragControls.js';
import textureBric from './assets/textures/brick_diffuse_02-min.jpg';




let camera, renderer , htmlRenderer;
let room_meshes = [], room_windows = [] , room_faces = [] , dragables = [];
let draggingObject = null;

let lerp = 0;

let gap = 0.1; // To prevent window to stock on the wall edges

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

// Controls
let controls = {
    orbit: new OrbitControls( camera, renderer.domElement ),
    drag: new DragControls( room_windows, camera, renderer.domElement )
}

controls.orbit.enableDamping = true;
// controls.orbit.enableZoom = false;
controls.orbit.enablePan = false;

controls.drag.recursive = true;
controls.drag.transformGroup = true;

// Load Brick Texture
const textureLoader = new THREE.TextureLoader();
const brickTexture = textureLoader.load(textureBric);

//Color
const clGlass = 0x88CCFF;
const clFrame = 0x555555;

// Glass Material
const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: clGlass, // Light blue tint
    transmission: 0.8, // Allows light to pass through
    roughness: 0,
    metalness: 0,
    transparent: true,
    opacity: 0.5
});

// Frame Material
const frameMaterial = new THREE.MeshPhysicalMaterial({
    color: clFrame, // Dark gray (metal)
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
        material: new THREE.MeshStandardMaterial({ map: brickTexture }),
        normalAxis: 'z',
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
        material: new THREE.MeshStandardMaterial({ map: brickTexture }),
        normalAxis: 'y',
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
        material: new THREE.MeshStandardMaterial({ map: brickTexture }),
        normalAxis: 'y',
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
    'Get Camera': function() {
        console.log(camera);
    },

};



let wall_limit_x = roomBundreis.rear.width/2 - gap;
gui.add( guiField, 'rear_window_x', -(wall_limit_x - roomBundreis.rear.window.width/2) , (wall_limit_x - roomBundreis.rear.window.width/2) ).onChange( value => {
    
    let obj = roomBundreis.rear;
    
    let brush1 = environmet.scene.getObjectByName(obj.name);

    if(brush1){

        environmet.scene.remove(brush1);

        obj.window.position.x = value;
        let mesh = cutout(obj , obj.window );
        room_meshes = addObject(mesh, obj , room_meshes); 

        [room_faces , room_windows] = updateWallsAndWindowsArray(room_meshes);
        // Update Array objects of drag control
        controls.drag.objects = room_windows;

    }

} );

let wall_limit_y = roomBundreis.rear.height/2 - gap;
gui.add( guiField, 'rear_window_y', -(wall_limit_y - roomBundreis.rear.window.height/2) , (wall_limit_y - roomBundreis.rear.window.height/2) ).onChange( value => {
    
    let obj = roomBundreis.rear;
    
    let brush1 = environmet.scene.getObjectByName(obj.name);

    if(brush1){

        environmet.scene.remove(brush1);

        obj.window.position.y = value;

        console.log(environmet.scene.children.length)
        let mesh = cutout(obj , obj.window );   
        room_meshes = addObject(mesh, obj , room_meshes);
        
        [room_faces , room_windows] = updateWallsAndWindowsArray(room_meshes);
        // Update Array objects of drag control
        controls.drag.objects = room_windows;

    }

} );

gui.add( guiField, 'Get Camera' );

init();
animate();

function init() {

    // console.log(_.size(roomBundreis));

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

    });

    const light = new THREE.HemisphereLight( 0xffffff, 0x888888, 3 );
    light.position.set( 0, 1, 0 );
    environmet.scene.add( light );

    /*
    * Since we need to use intersectObjects instead of intersectObject
    * and it accepts array of meshes, we extract mesh members of room_meshes
    * object as an arry. 
    */
    [room_faces , room_windows] = updateWallsAndWindowsArray(room_meshes);

    console.log(room_faces);
    console.log(room_windows);

    // Update Array objects of drag control
    controls.drag.objects = room_windows;


    // Define Events
    window.addEventListener( 'resize', onWindowResize );
    document.addEventListener( 'mousemove', onMouseMove );

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    controls.drag.addEventListener( 'dragstart', onDragStart);
    controls.drag.addEventListener( 'dragend', onDragEnd);
    controls.drag.addEventListener( 'drag', onDrag);

    // console.log(controls.drag);

}

function onWindowResize( event ) {
    controls.orbit.update();
    camera.updateProjectionMatrix();
}

// 🛠 Mouse Down: Select the Window
function onMouseDown(event) {

    event.preventDefault();

    
    // camera.position.z = 0;
    // camera.position.x = -2;
    // camera.position.y = 1.5;
    // console.log(camera)

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(room_windows , true);

    if (intersects.length > 0) {
        
        if(intersects[0] && intersects[0].object) {

            // draggingObject = intersects[0].object.parent;
            // console.log(draggingObject);
 
            // controls.orbit.enabled = false;
            // Highlight Window group
            intersects[0].object.parent.traverse((child) => {
                if (child.isMesh) {

                    child.material.color.set(0xDC143C); // Set all meshes to red

                }
            });
        }

    }

}

// 🛠 Mouse Up: Stop Dragging
function onMouseUp() {

    // Clean all Highlight on windows
    _.forIn(room_windows, group => {

        group.traverse((child) => {

            if (child.isMesh && child.userData.color) {
                child.material.color.set(child.userData.color); // using default color stored in userData.color
            }

        });

    });

    // controls.orbit.enabled = true;

    // if (draggingObject) draggingObject = null;

}

function onMouseMove( event ) {
    event.preventDefault();
    const rect = viewport.canvas.getBoundingClientRect(); // Get canvas position

    // Normalized mous position relatives to canvas dimension and position
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

}

function onDragStart( event ) {

    // controls.orbit.target = new THREE.Vector3 (0,2,0)
    controls.orbit.enabled = false;

    draggingObject = event.object;

}

function onDragEnd( event ) {

    controls.orbit.enabled = true;

    draggingObject = null;
}

function onDrag( event ) {

    // console.log(event.object.position)
    event.object.position.z = 0;

    let newMesh = event.object.clone();

    let wall = event.object.parent;

    let obj = _.find(roomBundreis , m => m.name == wall.name);

    // Limits
    if (event.object.position.x < wall.userData.x_min) event.object.position.x = wall.userData.x_min;
    if (event.object.position.x > wall.userData.x_max) event.object.position.x = wall.userData.x_max;
    if (event.object.position.y < wall.userData.y_min) event.object.position.y = wall.userData.y_min;
    if (event.object.position.y > wall.userData.y_max) event.object.position.y = wall.userData.y_max; 
    
    let intersection = controls.drag.raycaster.intersectObject(event.object);

    let brush = environmet.scene.getObjectByName(obj.name);

    
    if(intersection[0]){
        console.log(intersection[0].point)
    }

    obj.window.position.x = event.object.position.x;
    obj.window.position.y = event.object.position.y;

    environmet.scene.remove(brush);

    let mesh = cutout(obj , obj.window );
    room_meshes = addObject(mesh, obj , room_meshes); 

    [room_faces , room_windows] = updateWallsAndWindowsArray(room_meshes);
    // Update Array objects of drag control
    controls.drag.objects = room_windows;

}

function animate() {

    // Clean all Highlights and labels
    _.forIn(room_faces, mesh => {

        // Back to default all Highligts
        mesh.material.color.set(0xffffff);

        // Hide all labels
        if (mesh.children.length > 0){
            let label = _.find(mesh.children, m => m.userData.isLabel);
            if (label) label.visible = false;
        }

    });
    
    if (!draggingObject){
        raycaster.setFromCamera( mouse, camera );

        let intersection = raycaster.intersectObjects( room_faces , false );
        
        if ( intersection.length > 0 ) {
    
            // console.log(intersection)
    
            if(intersection[0] && intersection[0].object) {
    
                // console.log(intersection[0].point)
                // Show Label of Wall
                if (intersection[0].object.children.length > 0){
                    let label = _.find(intersection[0].object.children, m => m.userData.isLabel);
                    if (label) label.visible = true;
                }
                
                // Highlight Wall
                intersection[0].object.material.color.set(0x00FFFF);
                // console.log(intersection[0].point);
    
            }
        }
    }


    controls.orbit.update();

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

/*
* This function do cutout for window and add frame and glass
* if needed and return result (e.x. wall) as a mesh included
* window.
*/
function cutout( mainData, operatorData , hasGlass = true , hasFrame = true){
    // Create Wall Geometry (Cutout)
    let mainObject = new Brush(new THREE.BoxGeometry(mainData.width, mainData.height, mainData.thickness)); // Width, Height, Depth
    mainObject.updateMatrixWorld();

    // Create Window Geometry (Cutout)
    let operatorObject = new Brush(new THREE.BoxGeometry(operatorData.width, operatorData.height, operatorData.thickness+2) );
    operatorObject.position.set(operatorData.position.x, operatorData.position.y, operatorData.position.z); // Center window
    operatorObject.name = operatorData.name;
    operatorObject.updateMatrixWorld();

    // Apply Boolean Subtraction (Wall - Window)
    let evaluator = new Evaluator();
    let result = evaluator.evaluate( mainObject, operatorObject, SUBTRACTION );
    result.material = mainData.material;
    result.name = mainData.name;
    result.userData.thickness = mainData.thickness;
    result.userData = {
        thickness : mainData.thickness,
        x_min: -((mainData.width - operatorData.width)/2 - gap),
        x_max: (mainData.width - operatorData.width)/2 - gap,
        y_min: -((mainData.height - operatorData.height)/2 - gap),
        y_max: (mainData.height - operatorData.height)/2 - gap,
    }


    // Create Window Group 
    let windowGroup = new THREE.Group();
    windowGroup.name = operatorData.name;
    windowGroup.userData.isWindow = true;

    /*
    * Since Meshes share materials, when for one mesh some parameter
    * in material got changed, all meshes which using that, got changed. 
    * To prevent this behavior, we use .clone(). in this way a new material 
    * creat and assine to meshes.
    */

    // Create Window Glass
    if (hasGlass){

        let windowGlass = new THREE.Mesh(new THREE.BoxGeometry(operatorData.width, operatorData.height, operatorData.thickness/2), operatorData.material.clone());
        windowGlass.position.set(operatorData.position.x, operatorData.position.y, operatorData.position.z);
        windowGlass.name = operatorData.name + " Glass";
        windowGlass.userData.color = clGlass;
        windowGlass.updateMatrixWorld();

        windowGroup.add(windowGlass);
    
    }

    // Create Window Frame
    if (hasFrame){

        let indent = 0.02; // to inner face of frames cover inner face of window cutout

        let windowFrameTop = new THREE.Mesh(new THREE.BoxGeometry(operatorData.width + 2 * (operatorData.frame.width - indent), operatorData.frame.width, operatorData.frame.thickness) , operatorData.frame.material.clone());
        let windowFrameBottom = new THREE.Mesh(new THREE.BoxGeometry(operatorData.width + 2 * (operatorData.frame.width - indent), operatorData.frame.width, operatorData.frame.thickness) , operatorData.frame.material.clone());
        let windowFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(operatorData.frame.width, operatorData.height + 2 * (operatorData.frame.width - indent) , operatorData.frame.thickness) , operatorData.frame.material.clone());
        let windowFrameRight = new THREE.Mesh(new THREE.BoxGeometry(operatorData.frame.width, operatorData.height + 2 * (operatorData.frame.width - indent), operatorData.frame.thickness) , operatorData.frame.material.clone());
        
        windowFrameTop.userData.color = clFrame;
        windowFrameBottom.userData.color = clFrame;
        windowFrameLeft.userData.color = clFrame;
        windowFrameRight.userData.color = clFrame;

        windowFrameTop.position.set(operatorData.position.x, operatorData.position.y + (operatorData.height + operatorData.frame.width) / 2 - indent , operatorData.position.z );
        windowFrameBottom.position.set(operatorData.position.x, operatorData.position.y - (operatorData.height + operatorData.frame.width) / 2 + indent , operatorData.position.z);
        windowFrameLeft.position.set(operatorData.position.x - (operatorData.height + operatorData.frame.width) / 2 + indent , operatorData.position.y , operatorData.position.z );
        windowFrameRight.position.set(operatorData.position.x + (operatorData.height + operatorData.frame.width) / 2 - indent , operatorData.position.y , operatorData.position.z);
        
        // Create Frame Group 
        let frameGroup = new THREE.Group();
        frameGroup.name = operatorData.name + " Frames";

        frameGroup.add(windowFrameTop);
        frameGroup.add(windowFrameBottom);
        frameGroup.add(windowFrameLeft);
        frameGroup.add(windowFrameRight);

        frameGroup.updateMatrixWorld();

        windowGroup.add(frameGroup);
        
    }

    if (windowGroup.children.length > 0){
        result.add(windowGroup);
    }
    

    return result;
}

/*
* This function get a mesh, Give it position and rotation,
* Add labels, and finally add it to the scene. Furthermore
* it update of collection (e.x. room_meshes) in a way if mesh 
* exists, It will be updated and if not, Will be added and return
* collection as a result.
*/
function addObject(mesh, data , collection ) {

    mesh.position.set(data.position.x, data.position.y, data.position.z);
    mesh.rotation.set(data.rotation.x, data.rotation.y, data.rotation.z);
    
    let tag = new CSS2DObject(createHtmlLabel(data.label.value));
    if (tag){
        tag.position.set(0, data.height / 2 + 0.1, 0); // Centered above the obj
        tag.name = data.label.name;
        tag.visible = false;
        tag.userData.isLabel = true; // to find label as a children of paren mesh

        mesh.add(tag);
    }

    environmet.scene.add(mesh);

    let memeber = {mesh : mesh, obj : data};

    let index = _.findIndex(collection, m  => m.mesh.name == memeber.mesh.name);
    
    if(index >= 0){
        collection[index] = memeber;
    }else{
        collection.push(memeber);
    }

    return collection;
}

function updateWallsAndWindowsArray(roomMeshes) {
    // Update room_faces based on new changes in brush
    let roomFaces = _.map(roomMeshes, 'mesh');

    // Update room_windows based on new changes in room_faces
    let roomWindows = _.filter(_.map(roomFaces, m => _.find(m.children, mm => mm.userData.isWindow)) , mmm => mmm && true);

    //Positional Destructuring based on ES6
    return [roomFaces , roomWindows];
}

