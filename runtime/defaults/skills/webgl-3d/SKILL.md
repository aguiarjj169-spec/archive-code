---
id: webgl-3d
name: WebGL 3D
description: Three.js, React Three Fiber e alternativas para cena 3D no navegador, com camera, luz, material, loader, loop, resize, instancing e descarte. Use ao criar experiencia 3D, configurador, visualizacao, WebGL/WebGPU ou cena interativa. Trigger on three.js, react three fiber, r3f, webgl, webgpu, 3d, shader, gltf, camera, material, instancing, babylon, pixi, playcanvas.
---

# WebGL 3D

## Escolha da stack
| Necessidade | Stack |
|---|---|
| cena 3D em React | React Three Fiber + drei |
| cena 3D em JS puro | Three.js |
| jogo/app 3D completo | Babylon.js ou PlayCanvas |
| 2D acelerado | PixiJS |
| efeito pontual | CSS 3D ou canvas 2D |
| fisica | Rapier com R3F |

## Three.js minimo
```js
import * as THREE from "three";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(width, height);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
camera.position.set(0, 0, 5);

const mesh = new THREE.Mesh(
  new THREE.IcosahedronGeometry(1, 1),
  new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.35, metalness: 0.2 })
);
scene.add(mesh);
scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, 1.2));
const key = new THREE.DirectionalLight(0xffffff, 2);
key.position.set(3, 4, 2);
scene.add(key);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  mesh.rotation.y = t * 0.3;
  renderer.render(scene, camera);
});
```

## Regras de cena
- Camera: FOV 35-55; 50 e neutro. Ajuste posicao antes de mover o modelo.
- Luz: uma key direcional, uma fill hemisferica, uma rim opcional. Sem 5 luzes.
- Material: `MeshStandardMaterial` para PBR; `MeshBasicMaterial` so para flat; `physical` para vidro.
- Cor: defina `outputColorSpace = SRGBColorSpace` e texturas em `SRGBColorSpace`.
- Escala: 1 unidade = 1 metro. Mantenha proporcao real.
- Fundo: transparente (`alpha: true`) ou cor solida; evitar gradiente pesado.
- Post-processing: bloom e DOF custam; use so quando a cena justifica.

## Loader
```js
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const gltf = await new GLTFLoader().loadAsync("/model.glb");
scene.add(gltf.scene);
gltf.scene.traverse(o => { if (o.isMesh) o.castShadow = true; });
```
- Prefira `.glb` a `.gltf` + binarios.
- Comprima com Draco/Meshopt; texturas em KTX2 quando disponivel.
- Defina `mesh.frustumCulled` e bounding box para camera.
- Clone com `SkeletonUtils.clone` para modelos riggados.

## React Three Fiber
```jsx
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Environment, useGLTF } from "@react-three/drei";
import { useRef } from "react";

function Model() {
  const ref = useRef();
  const { scene } = useGLTF("/model.glb");
  useFrame((state, delta) => { ref.current.rotation.y += delta * 0.3; });
  return <primitive ref={ref} object={scene} />;
}

export function Viewer() {
  return (
    <Canvas dpr={[1, 2]} camera={{ fov: 45, position: [0, 0, 5] }} gl={{ antialias: true }}>
      <color attach="background" args={["#0b0d12"]} />
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 4, 2]} intensity={2} />
      <Environment preset="city" />
      <Model />
      <OrbitControls enablePan={false} />
    </Canvas>
  );
}
```
- `useFrame` roda a 60 fps; nao faca setState por frame.
- `useThree` para renderer, size, viewport.
- `Suspense` + fallback para loader.
- `drei` traz `Environment`, `ContactShadows`, `Html`, `Text`, `Instances`.

## Performance
| Regra | Efeito |
|---|---|
| `dpr` maximo 2 | evita 4K em retina |
| instancing para >100 objetos iguais | 1 draw call |
| geometria low-poly + normal map | menos vertices |
| textura <= 2048 | memoria e banda |
| frustum culling ligado | nao desenha fora da tela |
| `powerPreference: "high-performance"` | GPU dedicada |
| pausar loop fora da viewport | bateria e CPU |
| dispose de geometria/material/textura | evita leak |

```js
useEffect(() => () => {
  geometry.dispose(); material.dispose(); texture.dispose();
  renderer.dispose();
}, []);
```

## Resize e DPR
```js
function resize() {
  const w = container.clientWidth, h = container.clientHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
}
```
Use `ResizeObserver`, nao `window.resize` apenas.

## Acessibilidade e fallback
- Ofereca imagem estatica ou video para reduced-motion e dispositivo fraco.
- Canvas precisa de `role="img"` e `aria-label` quando comunica conteudo.
- Controles de orbita nao podem sequestrar scroll da pagina.
- Teste sem WebGL: mensagem clara.

## Checklist
1. Renderer com cor e tonemapping corretos.
2. Loop pausado fora da tela.
3. Dispose no unmount.
4. DPR limitado.
5. Modelo comprimido.
6. Fallback estatico.
7. Sem animacao obrigatoria para entender o conteudo.

Fonte: adaptado de freshtechbro/claudedesignskills `threejs-webgl` e `react-three-fiber`.
