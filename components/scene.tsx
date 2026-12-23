"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { Component, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import * as THREE from "three";
import { createCarShapes } from "@/lib/car-geometry";
import { SoftwareScene } from "./software-scene";

export type StudioVehicle = "four-wheeler" | "bike" | "three-wheeler";

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function Wheel({ position, radius = 0.4, width = 0.24, spokes = 8 }: {
  position: [number, number, number];
  radius?: number;
  width?: number;
  spokes?: number;
}) {
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius, width, 32]} />
        <meshStandardMaterial color="#141817" roughness={0.8} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[radius * 0.72, radius * 0.72, width + 0.02, 28]} />
        <meshStandardMaterial color="#2c3431" metalness={0.7} roughness={0.32} />
      </mesh>
      {Array.from({ length: spokes }, (_, i) => {
        const theta = (i * Math.PI * 2) / spokes;
        return (
          <mesh key={i} position={[Math.cos(theta) * radius * 0.4, 0, Math.sin(theta) * radius * 0.4]} rotation={[0, -theta, 0]}>
            <boxGeometry args={[radius * 0.52, width + 0.035, 0.032]} />
            <meshStandardMaterial color="#c4d1ca" metalness={0.8} roughness={0.25} />
          </mesh>
        );
      })}
      <mesh>
        <cylinderGeometry args={[radius * 0.19, radius * 0.19, width + 0.05, 18]} />
        <meshStandardMaterial color="#aeb9b0" metalness={0.82} />
      </mesh>
    </group>
  );
}

function FourWheelerModel() {
  const shapes = useMemo(createCarShapes, []);
  useEffect(() => () => Object.values(shapes).forEach((shape) => shape.dispose()), [shapes]);

  return (
    <group position={[-0.15, 0.16, -0.18]} rotation={[0, -0.1, 0]}>
      <mesh geometry={shapes.body} castShadow>
        <meshPhysicalMaterial color="#3c7da0" metalness={0.65} roughness={0.2} clearcoat={1} clearcoatRoughness={0.12} />
      </mesh>
      <mesh geometry={shapes.roof}><meshPhysicalMaterial color="#2f5670" metalness={0.6} roughness={0.22} clearcoat={0.9} /></mesh>
      <mesh geometry={shapes.glass}><meshPhysicalMaterial color="#172638" metalness={0.55} roughness={0.1} clearcoat={1} /></mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <RoundedBox args={[0.13, 0.30, 0.055]} radius={0.018} position={[-0.08, 1.10, side * 0.71]}><meshStandardMaterial color="#325975" metalness={0.45} /></RoundedBox>
          <RoundedBox args={[0.19, 0.045, 0.032]} radius={0.016} position={[-0.27, 0.73, side * 0.917]}><meshStandardMaterial color="#a3bcce" metalness={0.68} /></RoundedBox>
          <RoundedBox args={[0.16, 0.10, 0.22]} radius={0.045} position={[0.70, 0.92, side * 0.86]}><meshStandardMaterial color="#5085a4" metalness={0.6} /></RoundedBox>
          <RoundedBox args={[0.16, 0.10, 0.54]} radius={0.037} rotation={[0, side * 0.22, 0]} position={[2.165, 0.62, side * 0.60]}><meshStandardMaterial color="#e9faff" emissive="#b9edff" emissiveIntensity={0.85} roughness={0.22} /></RoundedBox>
          <RoundedBox args={[0.12, 0.095, 0.49]} radius={0.029} position={[-2.075, 0.56, side * 0.61]}><meshStandardMaterial color="#c23c36" emissive="#e2372a" emissiveIntensity={0.42} /></RoundedBox>
          <Wheel position={[-1.31, 0.30, side * 0.87]} radius={0.402} width={0.26} spokes={8} />
          <Wheel position={[1.30, 0.30, side * 0.87]} radius={0.402} width={0.26} spokes={8} />
        </group>
      ))}
      <RoundedBox args={[0.12, 0.22, 1.02]} radius={0.065} position={[2.175, 0.34, 0]}><meshStandardMaterial color="#101a17" metalness={0.30} roughness={0.40} /></RoundedBox>
    </group>
  );
}

function BikeModel() {
  return (
    <group position={[-0.1, 0.04, -0.25]} scale={1.18}>
      {/* Front & Rear Wheels */}
      <Wheel position={[1.05, 0.44, 0]} radius={0.44} width={0.14} spokes={10} />
      <Wheel position={[-1.02, 0.44, 0]} radius={0.44} width={0.16} spokes={10} />

      {/* Chassis & Engine Block */}
      <RoundedBox args={[0.85, 0.42, 0.34]} radius={0.06} position={[-0.02, 0.64, 0]} castShadow>
        <meshStandardMaterial color="#2b3842" metalness={0.72} roughness={0.32} />
      </RoundedBox>
      <mesh position={[-0.08, 0.58, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 0.06, 20]} />
        <meshStandardMaterial color="#8fa5b5" metalness={0.85} roughness={0.25} />
      </mesh>

      {/* Sculpted Fuel Tank */}
      <RoundedBox args={[0.78, 0.34, 0.42]} radius={0.14} position={[0.25, 1.08, 0]} rotation={[0, 0, -0.14]} castShadow>
        <meshPhysicalMaterial color="#1e91c4" metalness={0.68} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} />
      </RoundedBox>

      {/* Rider & Pillion Seat */}
      <RoundedBox args={[0.92, 0.16, 0.34]} radius={0.07} position={[-0.56, 1.0, 0]} rotation={[0, 0, 0.08]}>
        <meshStandardMaterial color="#19212a" roughness={0.78} />
      </RoundedBox>
      <RoundedBox args={[0.52, 0.14, 0.28]} radius={0.06} position={[-1.08, 1.05, 0]} rotation={[0, 0, 0.18]}>
        <meshPhysicalMaterial color="#156b96" metalness={0.55} roughness={0.25} clearcoat={0.9} />
      </RoundedBox>

      {/* Front Forks & Handlebars */}
      {[-0.12, 0.12].map((z) => (
        <mesh key={z} position={[0.86, 0.88, z]} rotation={[0, 0, 0.34]}>
          <cylinderGeometry args={[0.032, 0.032, 1.02, 16]} />
          <meshStandardMaterial color="#c8d8e3" metalness={0.88} roughness={0.18} />
        </mesh>
      ))}
      <mesh position={[0.68, 1.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.82, 14]} />
        <meshStandardMaterial color="#1a222b" metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Headlight & Tail Light */}
      <mesh position={[0.94, 1.18, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.14, 0.18, 22]} />
        <meshStandardMaterial color="#e8fbff" emissive="#a8ebff" emissiveIntensity={0.85} roughness={0.2} />
      </mesh>
      <RoundedBox args={[0.1, 0.08, 0.16]} radius={0.03} position={[-1.32, 1.06, 0]}>
        <meshStandardMaterial color="#d43d35" emissive="#e83f35" emissiveIntensity={0.5} />
      </RoundedBox>

      {/* Exhaust Pipe */}
      <mesh position={[-0.66, 0.46, 0.24]} rotation={[0, 0, Math.PI / 2 - 0.14]}>
        <cylinderGeometry args={[0.055, 0.042, 0.92, 18]} />
        <meshStandardMaterial color="#aebcc7" metalness={0.9} roughness={0.2} />
      </mesh>
    </group>
  );
}

function ThreeWheelerModel() {
  return (
    <group position={[-0.1, 0.06, -0.2]} scale={1.06}>
      {/* 1 Front Wheel + 2 Rear Wheels */}
      <Wheel position={[1.28, 0.32, 0]} radius={0.32} width={0.16} spokes={6} />
      <Wheel position={[-1.08, 0.32, 0.72]} radius={0.32} width={0.18} spokes={6} />
      <Wheel position={[-1.08, 0.32, -0.72]} radius={0.32} width={0.18} spokes={6} />

      {/* Lower Body - Classic Green & Yellow Auto-Rickshaw */}
      <RoundedBox args={[2.55, 0.52, 1.44]} radius={0.12} position={[-0.08, 0.56, 0]} castShadow>
        <meshPhysicalMaterial color="#1b7f4c" metalness={0.35} roughness={0.28} clearcoat={0.85} />
      </RoundedBox>
      {/* Yellow Mid Stripe & Front Nose */}
      <RoundedBox args={[0.72, 0.62, 1.24]} radius={0.18} position={[1.08, 0.76, 0]} castShadow>
        <meshPhysicalMaterial color="#f2be22" metalness={0.25} roughness={0.3} clearcoat={0.8} />
      </RoundedBox>
      <RoundedBox args={[1.65, 0.2, 1.46]} radius={0.05} position={[-0.48, 0.78, 0]}>
        <meshPhysicalMaterial color="#f2be22" metalness={0.25} roughness={0.3} clearcoat={0.8} />
      </RoundedBox>

      {/* Windscreen */}
      <RoundedBox args={[0.08, 0.64, 1.12]} radius={0.03} position={[0.98, 1.38, 0]} rotation={[0, 0, -0.2]}>
        <meshPhysicalMaterial color="#183047" metalness={0.4} roughness={0.1} clearcoat={1} transparent opacity={0.82} />
      </RoundedBox>

      {/* Canopy Roof & Pillars */}
      <RoundedBox args={[2.32, 0.24, 1.42]} radius={0.12} position={[-0.15, 1.82, 0]} castShadow>
        <meshStandardMaterial color="#18232d" roughness={0.65} />
      </RoundedBox>
      {[-0.64, 0.64].map((z) => (
        <group key={z}>
          <mesh position={[0.74, 1.34, z]}><cylinderGeometry args={[0.03, 0.03, 0.92, 12]} /><meshStandardMaterial color="#1a242c" metalness={0.5} /></mesh>
          <mesh position={[-1.12, 1.34, z]}><cylinderGeometry args={[0.035, 0.035, 0.92, 12]} /><meshStandardMaterial color="#1a242c" metalness={0.5} /></mesh>
        </group>
      ))}

      {/* Rear Back Panel & Passenger Bench */}
      <RoundedBox args={[0.14, 0.92, 1.36]} radius={0.05} position={[-1.24, 1.28, 0]}>
        <meshPhysicalMaterial color="#1b7f4c" metalness={0.3} roughness={0.32} clearcoat={0.75} />
      </RoundedBox>
      <RoundedBox args={[0.48, 0.16, 1.2]} radius={0.06} position={[-0.86, 0.88, 0]}>
        <meshStandardMaterial color="#2a2f36" roughness={0.8} />
      </RoundedBox>

      {/* Front Headlight */}
      <mesh position={[1.45, 0.84, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.13, 0.13, 0.08, 22]} />
        <meshStandardMaterial color="#f0fcff" emissive="#c2f2ff" emissiveIntensity={0.85} />
      </mesh>
    </group>
  );
}

function WashTechnicianAndMachines({ animating }: { animating: boolean }) {
  const armRef = useRef<THREE.Group>(null);
  const sprayRef = useRef<THREE.Group>(null);

  const droplets = useMemo(() => (
    Array.from({ length: 16 }, (_, i) => ({
      t: i / 16,
      spreadX: ((i % 5) - 2) * 0.055,
      spreadY: (((i * 3) % 5) - 2) * 0.045,
      size: 0.024 + (i % 3) * 0.011,
    }))
  ), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (armRef.current) {
      armRef.current.rotation.y = animating ? Math.sin(t * 2.1) * 0.24 : 0;
      armRef.current.rotation.z = animating ? Math.cos(t * 1.7) * 0.08 : 0;
    }
    if (sprayRef.current) {
      sprayRef.current.children.forEach((child, i) => {
        const d = droplets[i];
        if (!d) return;
        const progress = animating ? (d.t + t * 1.45) % 1 : d.t;
        child.position.set(
          d.spreadX * (0.4 + progress * 2.1),
          d.spreadY * (0.4 + progress * 1.9) - progress * progress * 0.12,
          -0.55 - progress * 1.35
        );
        const s = 0.7 + progress * 0.9;
        child.scale.setScalar(s);
      });
    }
  });

  return (
    <group>
      {/* 3D Wash Technician standing beside vehicle */}
      <group position={[0.45, 0, 1.92]} rotation={[0, -0.18, 0]}>
        {/* Boots & Legs */}
        {[-0.13, 0.13].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <RoundedBox args={[0.14, 0.11, 0.24]} radius={0.03} position={[0, 0.055, -0.03]}>
              <meshStandardMaterial color="#121820" roughness={0.7} />
            </RoundedBox>
            <mesh position={[0, 0.42, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.068, 0.66, 14]} />
              <meshStandardMaterial color="#1c2f45" roughness={0.75} />
            </mesh>
          </group>
        ))}

        {/* Torso - Branded Rinse Lane Teal Uniform */}
        <RoundedBox args={[0.44, 0.58, 0.24]} radius={0.09} position={[0, 1.04, 0]} castShadow>
          <meshStandardMaterial color="#1484b5" roughness={0.48} />
        </RoundedBox>
        {/* Reflective Safety Apron Accent */}
        <RoundedBox args={[0.34, 0.36, 0.26]} radius={0.04} position={[0, 0.96, 0]}>
          <meshStandardMaterial color="#0d3954" roughness={0.55} />
        </RoundedBox>

        {/* Head & Cap */}
        <mesh position={[0, 1.49, 0]} castShadow>
          <sphereGeometry args={[0.155, 20, 20]} />
          <meshStandardMaterial color="#d8a27c" roughness={0.62} />
        </mesh>
        <mesh position={[0, 1.57, -0.01]}>
          <sphereGeometry args={[0.162, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#0e5b82" roughness={0.5} />
        </mesh>
        <RoundedBox args={[0.2, 0.03, 0.18]} radius={0.015} position={[0, 1.56, -0.14]}>
          <meshStandardMaterial color="#0e5b82" roughness={0.5} />
        </RoundedBox>

        {/* Left Stabilizing Arm */}
        <mesh position={[-0.26, 1.06, -0.14]} rotation={[0.75, 0.2, 0.18]}>
          <cylinderGeometry args={[0.055, 0.05, 0.46, 12]} />
          <meshStandardMaterial color="#1484b5" roughness={0.5} />
        </mesh>

        {/* Right Spray Arm + High-Pressure Foam Lance + Live Spray */}
        <group ref={armRef} position={[0.24, 1.12, -0.05]}>
          <mesh position={[0, -0.06, -0.22]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.05, 0.48, 12]} />
            <meshStandardMaterial color="#1484b5" roughness={0.5} />
          </mesh>
          {/* Spray Gun Handle & Lance */}
          <RoundedBox args={[0.07, 0.15, 0.18]} radius={0.02} position={[0, -0.06, -0.45]}>
            <meshStandardMaterial color="#17202a" roughness={0.4} />
          </RoundedBox>
          {/* Foam Bottle under Nozzle */}
          <mesh position={[0, -0.2, -0.58]}>
            <cylinderGeometry args={[0.065, 0.075, 0.18, 16]} />
            <meshPhysicalMaterial color="#e8f9ff" roughness={0.18} clearcoat={1} transparent opacity={0.9} />
          </mesh>
          {/* Metal Wand */}
          <mesh position={[0, -0.02, -0.68]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.48, 12]} />
            <meshStandardMaterial color="#cbd9e3" metalness={0.85} roughness={0.2} />
          </mesh>
          {/* Animated Water & Foam Spray Droplets */}
          <group ref={sprayRef} position={[0, -0.02, -0.4]}>
            {droplets.map((d, i) => (
              <mesh key={i}>
                <sphereGeometry args={[d.size, 10, 10]} />
                <meshPhysicalMaterial
                  color={i % 2 === 0 ? "#e6fbff" : "#7ee3ff"}
                  emissive="#64d7ff"
                  emissiveIntensity={0.45}
                  roughness={0.1}
                  transparent
                  opacity={0.85}
                />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* Machine 1: Portable 120-Bar Pressure Washer Unit */}
      <group position={[1.55, 0, 1.55]} rotation={[0, -0.55, 0]}>
        <RoundedBox args={[0.44, 0.56, 0.36]} radius={0.07} position={[0, 0.34, 0]} castShadow>
          <meshPhysicalMaterial color="#f0b429" metalness={0.25} roughness={0.32} clearcoat={0.7} />
        </RoundedBox>
        <RoundedBox args={[0.32, 0.24, 0.39]} radius={0.04} position={[0, 0.36, 0]}>
          <meshStandardMaterial color="#16222e" roughness={0.5} />
        </RoundedBox>
        {/* Top Handle */}
        <RoundedBox args={[0.3, 0.045, 0.05]} radius={0.02} position={[0, 0.72, -0.08]}>
          <meshStandardMaterial color="#16222e" roughness={0.45} />
        </RoundedBox>
        {/* Machine Wheels */}
        {[-0.24, 0.24].map((x) => (
          <mesh key={x} position={[x, 0.11, -0.06]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.11, 0.11, 0.05, 18]} />
            <meshStandardMaterial color="#121619" roughness={0.8} />
          </mesh>
        ))}
        {/* Pressure Gauge */}
        <mesh position={[0, 0.56, 0.19]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.03, 16]} />
          <meshStandardMaterial color="#e8f7ff" emissive="#8fe3ff" emissiveIntensity={0.3} />
        </mesh>
      </group>

      {/* Machine 2: Wet & Dry Cabin Vacuum Drum */}
      <group position={[-1.45, 0, 1.62]}>
        <mesh position={[0, 0.32, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.23, 0.56, 24]} />
          <meshStandardMaterial color="#b9ccd9" metalness={0.78} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.66, 0]}>
          <cylinderGeometry args={[0.22, 0.26, 0.18, 24]} />
          <meshStandardMaterial color="#134e6f" roughness={0.42} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.06, 20]} />
          <meshStandardMaterial color="#161f28" roughness={0.7} />
        </mesh>
      </group>

      {/* Machine 3: Microfiber & Foam Wash Bucket */}
      <group position={[-0.78, 0, 1.88]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.16, 0.38, 20]} />
          <meshPhysicalMaterial color="#1982b8" roughness={0.35} clearcoat={0.6} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 0.04, 18]} />
          <meshStandardMaterial color="#f2fbff" roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}

function TurntableStage({ vehicle, angle, autoRotate }: {
  vehicle: StudioVehicle;
  angle: number;
  autoRotate: boolean;
}) {
  const turntable = useRef<THREE.Group>(null);
  const spinOffset = useRef(0);

  useFrame((_, delta) => {
    if (!turntable.current) return;
    if (autoRotate) {
      spinOffset.current += Math.min(delta, 0.05) * 0.26;
    }
    turntable.current.rotation.y = angle * (Math.PI / 180) + spinOffset.current;
  });

  return (
    <group ref={turntable} rotation={[0, angle * (Math.PI / 180), 0]}>
      {vehicle === "four-wheeler" && <FourWheelerModel />}
      {vehicle === "bike" && <BikeModel />}
      {vehicle === "three-wheeler" && <ThreeWheelerModel />}
      <WashTechnicianAndMachines animating={autoRotate} />

      {/* Glossy studio floor ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.3]}>
        <ringGeometry args={[2.85, 2.98, 64]} />
        <meshBasicMaterial color="#6ad6f7" transparent opacity={0.42} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export default function Scene({ vehicle = "four-wheeler", angle, onTurn, onInteract }: {
  vehicle?: StudioVehicle;
  angle: number;
  onTurn: (angle: number) => void;
  onInteract: () => void;
}) {
  const [hasWebGL, setHasWebGL] = useState<boolean | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAutoRotate(!reduced);
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      setHasWebGL(!!gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      setHasWebGL(false);
    }
  }, []);

  const fallback = <SoftwareScene angle={angle} onTurn={onTurn} />;
  return (
    <div className="interactive-scene">
      {hasWebGL === null && <div className="scene-message" role="status">Loading the 3D view…</div>}
      {hasWebGL === false && fallback}
      {hasWebGL && <SceneBoundary fallback={fallback}>
        <Canvas frameloop={autoRotate ? "always" : "demand"} dpr={[1, 1.55]} gl={{ antialias: true, powerPreference: "high-performance" }} fallback={fallback} camera={{ position: [5.9, 3.35, 5.8], fov: 39 }} aria-label="Interactive 3D vehicle wash studio">
          <color attach="background" args={["#0b2138"]} />
          <fog attach="fog" args={["#0b2138", 12, 26]} />
          <ambientLight intensity={0.95} />
          <directionalLight intensity={2.7} position={[2, 7, 5]} color="#e7f7ff" />
          <directionalLight intensity={1.5} position={[-5, 3.5, -4]} color="#79c9ed" />
          <pointLight intensity={1.8} position={[0.4, 3.4, 1.5]} color="#9be8ff" distance={9} />
          <Environment resolution={128}>
            <Lightformer intensity={2.6} position={[2, 5, 2]} scale={[5, 2, 1]} rotation={[Math.PI / 2, 0, 0]} color="#f1fbff" />
            <Lightformer intensity={2.0} position={[-4, 2, 3]} scale={[3, 2, 1]} rotation={[0, Math.PI / 3, 0]} color="#c1e9fa" />
            <Lightformer intensity={1.3} position={[0, 3, -4]} scale={[6, 1, 1]} color="#83c7f5" />
          </Environment>
          <TurntableStage vehicle={vehicle} angle={angle} autoRotate={autoRotate} />
          <ContactShadows position={[0, 0.002, 0.2]} opacity={0.65} scale={10} blur={2.4} far={4.5} resolution={256} frames={1} />
          <OrbitControls
            ref={controlsRef}
            target={[0.1, 0.78, 0.25]}
            enableZoom={false}
            enablePan={false}
            maxPolarAngle={Math.PI / 2.05}
            minPolarAngle={0.38}
            onStart={() => {
              setAutoRotate(false);
              onInteract();
            }}
          />
        </Canvas>
      </SceneBoundary>}
      <div className="scene-controls" aria-label="3D scene controls">
        {hasWebGL && (
          <button type="button" className="scene-auto-btn" onClick={() => setAutoRotate((prev) => !prev)} aria-pressed={autoRotate}>
            {autoRotate ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            <span>{autoRotate ? "Pause 3D" : "Auto spin"}</span>
          </button>
        )}
        <label className="scene-angle">Rotate <input type="range" min="-180" max="180" value={angle} onChange={(event) => {
          setAutoRotate(false);
          controlsRef.current?.reset();
          onTurn(Number(event.target.value));
        }} /></label>
      </div>
    </div>
  );
}
