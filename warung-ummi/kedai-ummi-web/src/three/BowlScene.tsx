import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import {
  ContactShadows,
  Float,
  PerspectiveCamera,
} from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";

function Bowl() {
  const geometry = useMemo(() => {
    const points = [
      new THREE.Vector2(0, -0.72),
      new THREE.Vector2(0.5, -0.76),
      new THREE.Vector2(0.86, -0.66),
      new THREE.Vector2(1.12, -0.42),
      new THREE.Vector2(1.3, -0.08),
      new THREE.Vector2(1.4, 0.24),
      new THREE.Vector2(1.42, 0.3),
      new THREE.Vector2(1.35, 0.3),
      new THREE.Vector2(1.27, 0.05),
      new THREE.Vector2(1.14, -0.22),
      new THREE.Vector2(0.86, -0.46),
      new THREE.Vector2(0.44, -0.58),
      new THREE.Vector2(0, -0.6),
    ];
    return new THREE.LatheGeometry(points, 128);
  }, []);

  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#f4eee3"
          roughness={0.36}
          metalness={0.02}
          clearcoat={0.55}
          clearcoatRoughness={0.5}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.415, 0.014, 12, 128]} />
        <meshStandardMaterial color="#b4542f" roughness={0.4} />
      </mesh>
    </group>
  );
}

function Noodles() {
  const curves = useMemo(() => {
    return Array.from({ length: 5 }, (_, index) => {
      const offset = index * 1.37;
      const points: THREE.Vector3[] = [];
      for (let i = 0; i < 64; i += 1) {
        const t = i / 63;
        const angle = t * Math.PI * 4.6 + offset;
        const radius = 0.24 + t * 0.78;
        points.push(
          new THREE.Vector3(
            Math.cos(angle) * radius + Math.sin(t * 26 + offset) * 0.035,
            -0.3 + Math.sin(t * 16 + offset) * 0.035 + index * 0.012,
            Math.sin(angle) * radius * 0.94 +
              Math.cos(t * 21 + offset) * 0.03,
          ),
        );
      }
      return new THREE.CatmullRomCurve3(points);
    });
  }, []);

  return (
    <group>
      {curves.map((curve, index) => (
        <mesh key={index} castShadow>
          <tubeGeometry args={[curve, 96, 0.032, 6, false]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? "#efcf8c" : "#e4bd72"}
            roughness={0.48}
          />
        </mesh>
      ))}
    </group>
  );
}

function Egg({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation={[0.16, 0.55, 0.32]}>
      <mesh castShadow scale={[0.34, 0.17, 0.25]}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshStandardMaterial color="#f7f1e4" roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.145, 0]} scale={[0.16, 0.055, 0.13]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial
          color="#e39a3b"
          roughness={0.35}
          emissive="#5c2f05"
          emissiveIntensity={0.12}
        />
      </mesh>
    </group>
  );
}

function Toppings() {
  const meat = [
    { position: [0.36, -0.24, 0.14] as [number, number, number], rotation: 0.2 },
    { position: [0.28, -0.22, 0.34] as [number, number, number], rotation: 0.6 },
    { position: [0.48, -0.25, 0.36] as [number, number, number], rotation: -0.2 },
  ];

  return (
    <group>
      <Egg position={[-0.52, -0.16, 0.16]} />
      <Egg position={[0.08, -0.17, -0.44]} />
      {meat.map((slice, index) => (
        <mesh
          key={index}
          position={slice.position}
          rotation={[0.04, slice.rotation, 0.12]}
          castShadow
        >
          <cylinderGeometry args={[0.25, 0.27, 0.055, 28]} />
          <meshStandardMaterial color="#7c4526" roughness={0.55} />
        </mesh>
      ))}
      {[
        [-0.08, -0.2, -0.5],
        [0.62, -0.16, -0.32],
        [0.72, -0.16, 0.02],
        [-0.78, -0.18, -0.18],
      ].map((position, index) => (
        <mesh
          key={index}
          position={position as [number, number, number]}
          rotation={[0.2, index * 1.1, 0.35]}
          castShadow
        >
          <boxGeometry args={[0.34, 0.035, 0.12]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? "#5c7a3d" : "#77954c"}
            roughness={0.6}
          />
        </mesh>
      ))}
      {[0, 1, 2].map((index) => (
        <mesh
          key={index}
          position={[
            0.52 + index * 0.1,
            -0.15 + index * 0.012,
            -0.28 + index * 0.13,
          ]}
          rotation={[Math.PI / 2, 0.4, index * 0.8]}
          castShadow
        >
          <torusGeometry args={[0.11, 0.026, 8, 18, Math.PI * 1.25]} />
          <meshStandardMaterial color="#b23a28" roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
}

function Chopsticks() {
  return (
    <group position={[0.15, 0.42, 0.28]} rotation={[0.12, -0.18, 1.18]}>
      {[0, 0.13].map((offset) => (
        <mesh key={offset} position={[0, 0, offset]} castShadow>
          <cylinderGeometry args={[0.026, 0.032, 2.7, 10]} />
          <meshStandardMaterial color="#8f5b32" roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

function Steam({ reducedMotion }: { reducedMotion: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const seeds = useMemo(
    () =>
      Array.from({ length: 4 }, (_, index) => ({
        x: -0.35 + index * 0.24,
        z: -0.15 + Math.sin(index * 2) * 0.22,
        offset: index * 0.9,
      })),
    [],
  );

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const time = clock.getElapsedTime();
    refs.current.forEach((mesh, index) => {
      if (!mesh) return;
      const seed = seeds[index];
      const progress = (time * 0.22 + seed.offset) % 1;
      mesh.position.y = 0.35 + progress * 1.25;
      mesh.position.x = seed.x + Math.sin(time * 0.7 + seed.offset) * 0.08;
      mesh.position.z = seed.z;
      const scale = 0.5 + progress * 0.9;
      mesh.scale.setScalar(scale);
      const material = mesh.material as THREE.MeshStandardMaterial;
      material.opacity = 0.16 * (1 - progress);
    });
  });

  if (reducedMotion) return null;

  return (
    <group>
      {seeds.map((seed, index) => (
        <mesh
          key={index}
          ref={(node) => {
            refs.current[index] = node;
          }}
          position={[seed.x, 0.5, seed.z]}
        >
          <sphereGeometry args={[0.14, 16, 16]} />
          <meshStandardMaterial
            color="#ffffff"
            transparent
            opacity={0.12}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function Composition({ reducedMotion }: { reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null);

  useFrame(({ clock, pointer }, delta) => {
    if (!group.current) return;
    const time = clock.getElapsedTime();
    const targetY = reducedMotion
      ? 0.4
      : 0.4 +
        Math.sin(time * 0.16) * 0.18 +
        pointer.x * 0.32;
    const targetX = reducedMotion ? 0 : pointer.y * -0.08;
    group.current.rotation.y = THREE.MathUtils.damp(
      group.current.rotation.y,
      targetY,
      2.2,
      delta,
    );
    group.current.rotation.x = THREE.MathUtils.damp(
      group.current.rotation.x,
      targetX,
      2.2,
      delta,
    );
    if (!reducedMotion) {
      group.current.position.y =
        -0.05 + Math.sin(time * 0.55) * 0.035;
    }
  });

  return (
    <group ref={group} position={[0, -0.05, 0]} rotation={[0, 0.4, 0]}>
      <Bowl />
      <mesh position={[0, -0.36, 0]} receiveShadow>
        <cylinderGeometry args={[1.24, 1.18, 0.08, 64]} />
        <meshStandardMaterial color="#704125" roughness={0.22} />
      </mesh>
      <Noodles />
      <Toppings />
      <Chopsticks />
      <Steam reducedMotion={reducedMotion} />
    </group>
  );
}

export function BowlScene({
  className,
  variant = "hero",
}: {
  className?: string;
  variant?: "hero" | "auth";
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const cameraPosition: [number, number, number] =
    variant === "auth" ? [0, 2.7, 6.5] : [0, 2.1, 4.7];

  return (
    <div className={className} aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: cameraPosition, fov: 34 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ width: "100%", height: "100%", touchAction: "pan-y" }}
      >
        <PerspectiveCamera
          makeDefault
          position={cameraPosition}
          fov={34}
          onUpdate={(camera) => camera.lookAt(0, -0.05, 0)}
        />
        <ambientLight intensity={0.72} color="#fff7ec" />
        <directionalLight
          position={[3.6, 6.4, 4.2]}
          intensity={2.4}
          color="#fff1dc"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <pointLight
          position={[-4, 2.4, -2.6]}
          intensity={18}
          distance={9}
          color="#d8a273"
        />
        <pointLight
          position={[3.4, 1.2, -3.2]}
          intensity={10}
          distance={8}
          color="#f4e2c8"
        />
        <Composition reducedMotion={reducedMotion} />
        <Float speed={1.4} rotationIntensity={0} floatIntensity={0.28}>
          <group position={[0, 0, 0]} />
        </Float>
        <ContactShadows
          position={[0, -0.92, 0]}
          opacity={0.32}
          scale={8}
          blur={2.8}
          far={2.2}
          color="#3a2a1e"
        />
      </Canvas>
    </div>
  );
}
