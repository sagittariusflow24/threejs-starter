import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; 
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js'; 
import Stats from 'three/addons/libs/stats.module.js'; 
import { M3D, createLabel2D, FPS } from './utils-module.js';

// =========================================================================================
// 1. ตัวแปรส่วนกลาง (Global Variables)
// =========================================================================================
const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader(); 
const cubeTextureLoader = new THREE.CubeTextureLoader(); // 🌟 เพิ่ม Cube Texture Loader
let riverMesh; 
let time = 0;
let treeBaseMesh = null; 

// ตัวแปรควบคุมแอนิเมชัน
let clouds = []; 
const waveSpeed = 10;
const waveHeight = 0.8; 

// =========================================================================================
// 2. ฟังก์ชันหลัก (Main Execution)
// =========================================================================================
document.addEventListener("DOMContentLoaded", main);

function main() {
    document.body.appendChild(M3D.renderer.domElement);
    document.body.appendChild(M3D.cssRenderer.domElement);

    // การตั้งค่า Renderer
    M3D.renderer.setClearColor(0x333333); 
    M3D.renderer.setPixelRatio(window.devicePixelRatio); 
    M3D.renderer.shadowMap.enabled = true; 
    M3D.renderer.shadowMap.type = THREE.PCFSoftShadowMap; 
    
    // ตั้งค่ากล้องเริ่มต้น
    M3D.camera.position.set(20, 15, 30);
    M3D.controls.target.set(0, 5, 0); 

    createScenery(); 

    const stats = new Stats(); 
    document.body.appendChild(stats.dom); 
    const gui = new GUI(); 
    
    M3D.renderer.setAnimationLoop(() => animate(stats)); 
}

// =========================================================================================
// 3. ฟังก์ชันสร้างองค์ประกอบฉาก (Scene Builder)
// =========================================================================================

function createScenery() {
    setupLighting();
    createSunAndSky();
    createGroundAndRiver();
    createMountain();
    loadExternalModels();
    createClouds(); 
}

// --------------------- แสงสว่างพื้นฐาน (Hemisphere/Ambient Light) - แก้เงาขาด ---------------------
function setupLighting() {
    // 1. แสงรอบข้าง (AmbientLight) - คงความสว่าง 1.5 เพื่อให้เงาไม่มืดสนิท
    const ambientLight = new THREE.AmbientLight(0xEE4900, 1.5); 
    M3D.scene.add(ambientLight);
    
    // 2. แสงรอง (Hemisphere Light) - ปรับโทนแสงให้เข้ากับยามเย็น
    const hemiLight = new THREE.HemisphereLight(
        0xFF8C00, // 🌟 SkyColor: เปลี่ยนเป็น Dark Orange เพื่อรับโทนยามเย็นจากด้านบน
        0x6B8E23, // GroundColor 
        0.5 
    );
    M3D.scene.add(hemiLight);
}

// --------------------- องค์ประกอบที่ 2: พระอาทิตย์ & ท้องฟ้า (ใช้ Skybox ไล่สี) ---------------------
function createSunAndSky() {
    
    // 1. โมเดลดวงอาทิตย์ (Mesh)
    const sunGeometry = new THREE.SphereGeometry(20, 32, 32); 
    const sunMaterial = new THREE.MeshPhongMaterial({
        color: 0xFF8F00,     
        emissive: 0xFF8F00,  
        emissiveIntensity: 1.0 
    });
    const sun = new THREE.Mesh(sunGeometry, sunMaterial);
    sun.position.set(100, 150, 250); 
    M3D.scene.add(sun);
    
    // 2. แหล่งกำเนิดแสงหลัก (DirectionalLight)
    const sunLight = new THREE.DirectionalLight(0xEE4900, 3); // เพิ่มความสว่างหลัก
    sunLight.position.set(100, 50, 250); 
    sunLight.castShadow = true;
    
    // 🌟🌟🌟 แก้ไข: ขยายขอบเขตกล้องเงาให้ครอบคลุมฉาก 500x500 🌟🌟🌟
    const shadowArea = 300; 
    sunLight.shadow.camera.left = -shadowArea;
    sunLight.shadow.camera.right = shadowArea;
    sunLight.shadow.camera.top = shadowArea;
    sunLight.shadow.camera.bottom = -shadowArea;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;

    M3D.scene.add(sunLight);
    
    // 🌟🌟🌟 แก้ไข: ใช้ Skybox สำหรับ Background ไล่สี 🌟🌟🌟
    const skyboxPath = 'textures/sunset_skybox/';
    const skyboxTextures = [
        'px.png', 'nx.png', 
        'py.png', 'ny.png', 
        'pz.png', 'nz.png'  
    ];
    
    const cubeTexture = cubeTextureLoader.load(skyboxTextures, () => {
        M3D.scene.background = cubeTexture;
    }, undefined, (error) => {
        console.error('Error loading sunset skybox textures. Using solid color fallback:', error);
        M3D.scene.background = new THREE.Color(0xFFA07A); // Light Salmon fallback
    });
    
}

// --------------------- องค์ประกอบที่ 3: ท้องนา & 6: แม่น้ำ (เพิ่ม Texture และ Physical Material) ---------------------
function createGroundAndRiver() {
    // ------------------------------------
    // 3. ท้องนา (พื้นดิน)
    // ------------------------------------
    const fieldWidth = 500;
    const fieldDepth = 500;
    const fieldHeight = 5; 
    
    const fieldGeometry = new THREE.BoxGeometry(fieldWidth, fieldHeight, fieldDepth); 
    
    // 🌟🌟🌟 แก้ไข: เพิ่ม Texture ให้กับพื้นดิน 🌟🌟🌟
    const grassTexture = textureLoader.load('textures/grass.jpg'); 
    grassTexture.wrapS = THREE.RepeatWrapping;
    grassTexture.wrapT = THREE.RepeatWrapping;
    grassTexture.repeat.set(50, 50); 
    
    const fieldMaterial = new THREE.MeshStandardMaterial({
        color: 0xFFFFFF, 
        map: grassTexture, 
    });
    
    const field = new THREE.Mesh(fieldGeometry, fieldMaterial);
    field.position.y = -(fieldHeight / 2); 
    field.receiveShadow = true;
    field.castShadow = true; 
    M3D.scene.add(field);

    // ------------------------------------
    // 6. แม่น้ำ (River)
    // ------------------------------------
    const riverLength = 500; 
    const riverGeometry = new THREE.PlaneGeometry(300, riverLength, 100, 100); 
    
    // **ส่วน Tapering และ Bending (โค้ดเดิม)**
    const positionAttribute = riverGeometry.getAttribute('position');
    const bendFactor = 130;      
    const waveFrequency = 0.015; 
    const maxWidth = 180;       
    const minWidth = 0.2;       
    const taperingPower = 1.5;  
    const yMax = riverLength / 2;
    
    for (let i = 0; i < positionAttribute.count; i++) {
        const x = positionAttribute.getX(i); 
        let y = positionAttribute.getY(i);  
        
        const xOffset = Math.sin((y - yMax) * waveFrequency) * bendFactor; 
        
        const normalizedY = (y + yMax) / riverLength; 
        const inverseNormalizedY = 1 - normalizedY; 

        const currentWidthRatio = Math.pow(inverseNormalizedY, taperingPower); 
        const currentWidth = (currentWidthRatio * (maxWidth - minWidth)) + minWidth;
        
        positionAttribute.setX(i, (x / 150) * (currentWidth / 1.5) + xOffset); 
    }
    
    // 🌟🌟🌟 แก้ไข Material ของแม่น้ำเป็น MeshPhysicalMaterial 🌟🌟🌟
    const riverMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x4A7C99, // <--- ใช้สีฟ้าอ่อนสว่าง
        transparent: true,
        opacity: 100,
        metalness: 0.3, 
        roughness: 0.1,
        ior: 1.33, 
    });
    riverMesh = new THREE.Mesh(riverGeometry, riverMaterial); 
    
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.set(0, 0.2, 0); 
    
    riverMesh.receiveShadow = true;
    M3D.scene.add(riverMesh);
}

// --------------------- องค์ประกอบที่ 1: ภูเขา (คงเดิม) ---------------------
function createMountain() {
    const mountainMaterial = new THREE.MeshStandardMaterial({
        color: 0x93A3B1,
        flatShading: true,
    });

    const m1 = new THREE.Mesh(new THREE.ConeGeometry(35, 60, 18), mountainMaterial); 
    m1.position.set(-60, 30, -215);
    m1.rotation.y = Math.PI / 8;
    m1.castShadow = true;
    m1.receiveShadow = true;
    M3D.scene.add(m1);
    
    const m2 = new THREE.Mesh(new THREE.ConeGeometry(25, 40, 12), mountainMaterial);
    m2.position.set(0, 20, -215);
    m2.rotation.y = -Math.PI / 4;
    m2.castShadow = true;
    m2.receiveShadow = true;
    M3D.scene.add(m2);
}

// --------------------- องค์ประกอบที่ 7: ก้อนเมฆ (คงเดิม) ---------------------
function createClouds() {
    const cloudMaterial = new THREE.MeshLambertMaterial({ 
        color: 0xEEEEEE, 
        transparent: true,
        opacity: 0.9
    });
    
    for (let i = 0; i < 5; i++) {
        const cloudGroup = new THREE.Group();
        const numBubbles = Math.floor(Math.random() * 5) + 3; 
        
        for (let j = 0; j < numBubbles; j++) {
            const size = Math.random() * 8 + 4;
            const cloudPart = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 8), cloudMaterial);
            
            cloudPart.position.x = Math.random() * 15 - 7.5;
            cloudPart.position.y = Math.random() * 5 - 2.5;
            cloudPart.position.z = Math.random() * 5 - 2.5;
            cloudGroup.add(cloudPart);
        }
        
        cloudGroup.position.set(
            Math.random() * 400 - 200, 
            Math.random() * 30 + 150,  
            Math.random() * 200 - 400  
        );
        cloudGroup.scale.setScalar(Math.random() * 1.5 + 1); 
        
        clouds.push(cloudGroup);
        M3D.scene.add(cloudGroup);
    }
}
    
// --------------------- Helper Function: เพิ่มต้นไม้ (คงเดิม) ---------------------
function addTree(x, y, z, scale, rotationY = Math.random() * Math.PI * 2) {
    if (!treeBaseMesh) {
        console.error("Tree base model not loaded yet.");
        return;
    }
    const newTree = treeBaseMesh.clone(); 
    newTree.scale.set(scale, scale, scale); 
    newTree.position.set(x, y, z);          
    newTree.rotation.y = rotationY;         
    M3D.scene.add(newTree);
}

// --------------------- องค์ประกอบที่ 4 & 5: โหลดโมเดล (คงเดิม) ---------------------
function loadExternalModels() {
    
    const houseConfig = {
        path: 'models/cabin.glb',
        scale: 12,       
        position: [140, 10, -50] 
    };

    const treeConfig = {
        path: 'models/tree.glb',
        count: 0, 
        spreadArea: -40 
    };
    
    // 5. บ้าน/กระท่อม (House/Cottage)
    gltfLoader.load(
        houseConfig.path, 
        (glb) => {
            const house = glb.scene;
            house.scale.set(houseConfig.scale, houseConfig.scale, houseConfig.scale); 
            house.position.set(houseConfig.position[0], houseConfig.position[1], houseConfig.position[2]);
            house.traverse((node) => {
                if (node.isMesh) {
                    node.castShadow = true;
                    node.receiveShadow = true;
                }
            });
            M3D.scene.add(house);
        },
        (xhr) => { console.log(`House: ${ (xhr.loaded / xhr.total * 100) }% loaded`); },
        (error) => { console.error('Error loading house model:', error); }
    );
    
    // 4. ต้นไม้ (Tree)
    gltfLoader.load(
        treeConfig.path, 
        (glb) => {
            treeBaseMesh = glb.scene; 
            
            treeBaseMesh.traverse((node) => {
                if (node.isMesh) {
                    node.castShadow = true;  
                    node.receiveShadow = true; 
                }
            });

            addTree(100, 0, -150, 5);  
            addTree(170, 0, -150, 4);  
            addTree(180, 0, 175, 3);    
            addTree(-80, 0, 40, 5);    
            addTree(-110, 0, 70, 5);     
            addTree(-50, 0, 85, 2);    
            
        },
        (xhr) => { console.log(`Tree: ${ (xhr.loaded / xhr.total * 100) }% loaded`); },
        (error) => { console.error('Error loading tree model:', error); }
    );
} 

// =========================================================================================
// 4. Animation Loop (แก้ไขคลื่นน้ำ & เพิ่มเมฆเคลื่อนไหว)
// =========================================================================================

function animate(stats) {
    M3D.controls.update(); 
    stats.update(); 
    FPS.update(); 
    
    time += 0.01; 

    // 🌟🌟🌟 แอนิเมชันน้ำไหล (แก้ไขคลื่นน้ำให้ถูกต้อง) 🌟🌟🌟
    if (riverMesh) {
        const positionAttribute = riverMesh.geometry.getAttribute('position');
        
        for (let i = 0; i < positionAttribute.count; i++) {
            const x = positionAttribute.getX(i); 
            const y_original = positionAttribute.getY(i); 
            
            const displacement = Math.sin(x / waveSpeed * 2 + time * 5.0) * waveHeight * 0.05 + 
                                 Math.sin(y_original / waveSpeed * 1 + time * 3.0) * waveHeight * 0.1; 

            positionAttribute.setZ(i, 0 + displacement);
        }
        
        positionAttribute.needsUpdate = true;
        
        riverMesh.material.opacity = 0.8 + Math.sin(time * 0.5) * 0.05;
    }
    
    // 🌟🌟🌟 แอนิเมชันก้อนเมฆเคลื่อนไหว 🌟🌟🌟
    const cloudSpeed = 0.05;
    clouds.forEach(cloud => {
        cloud.position.x -= cloudSpeed;
        
        if (cloud.position.x < -250) {
            cloud.position.x = 250;
        }
    });

    M3D.renderer.render(M3D.scene, M3D.camera); 
    M3D.cssRenderer.render(M3D.scene, M3D.camera); 
}