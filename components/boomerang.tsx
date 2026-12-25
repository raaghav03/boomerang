"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clay, clear, light } from "@/lib/clay";
import { cn } from "cn";

export type Mood = "happy" | "away" | "listening" | "home";

/** Each milestone paints a pair of stripes. They are never taken away. */
export const MILESTONES = [5, 10, 25, 50, 100];
const PAINT = ["#ffd9a0", "#fff6ea", "#ffb3cf", "#8fe3c0", "#9db8ff"];

const path = new THREE.CatmullRomCurve3(
  [[-1.72, -0.72], [-1.18, -0.14], [-0.58, 0.42], [0, 0.66], [0.58, 0.42], [1.18, -0.14], [1.72, -0.72]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
);
class Part extends THREE.Curve<THREE.Vector3> {
  constructor(private from: number, private to: number) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    return path.getPointAt(this.from + (this.to - this.from) * t, target);
  }
}

function build(total: number) {
  const body = new THREE.Group();
  const orange = clay("#ff5a0a");
  const radius = 0.47;
  body.add(new THREE.Mesh(new THREE.TubeGeometry(path, 120, radius, 40), orange));
  for (const end of [0, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 24), orange);
    cap.position.copy(path.getPointAt(end));
    body.add(cap);
  }
  MILESTONES.forEach((milestone, index) => {
    if (total < milestone) return;
    const start = 0.035 + index * 0.062;
    for (const [from, to] of [[start, start + 0.036], [1 - start - 0.036, 1 - start]]) {
      body.add(new THREE.Mesh(new THREE.TubeGeometry(new Part(from, to), 12, radius + 0.012, 40), clay(PAINT[index])));
    }
  });
  body.scale.z = 0.58;

  const face = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.25 });
  const ink = new THREE.MeshStandardMaterial({ color: "#23120c", roughness: 0.2 });
  const pupils: THREE.Mesh[] = [];
  for (const x of [-0.2, 0.2]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.165, 32, 24), white);
    eye.position.set(x, 0.74, 0.23);
    eye.scale.z = 0.6;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.092, 24, 16), ink);
    pupil.position.set(x, 0.74, 0.305);
    pupil.scale.z = 0.4;
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), new THREE.MeshBasicMaterial({ color: "#fff" }));
    shine.position.set(0.03, 0.035, 0.07);
    pupil.add(shine);
    pupils.push(pupil);
    face.add(eye, pupil);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 12, 32, Math.PI), ink);
  smile.position.set(0, 0.53, 0.275);
  smile.rotation.z = Math.PI;
  face.add(smile);

  const whole = new THREE.Group();
  whole.add(body, face);
  whole.position.y = 0.12;
  const root = new THREE.Group();
  root.add(whole);
  return { root, pupils, face };
}

/** The 3D boomerang. "home" flies in from far away, "away" leans off, "listening" leans in. */
export function Boomerang({ mood, total = 0, ground = false, className = "" }: { mood: Mood; total?: number; ground?: boolean; className?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const current = useRef(mood);
  const spin = useRef(0);
  useEffect(() => {
    current.current = mood;
  }, [mood]);

  useEffect(() => {
    const box = holder.current;
    if (!box) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return; // No WebGL: the screen still works without the character.
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
    box.append(renderer.domElement);

    const scene = new THREE.Scene();
    const unlight = light(scene, renderer);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
    camera.position.z = 7.6;
    const { root, pupils, face } = build(total);
    scene.add(root);

    const resize = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = box;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Keep the whole boomerang in view when the space is narrow.
      camera.position.z = Math.max(6.6, 10.4 / camera.aspect);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    });
    resize.observe(box);

    const begin = performance.now();
    const pose = { x: 0, y: 0, z: 0, look: 0 };
    let frame = 0;
    const draw = (now: number) => {
      const t = still ? 0 : (now - begin) / 1000;
      const m = current.current;
      const aim = m === "away" ? { x: 0.1, y: 0.5, z: -0.3, look: 0.05 } : m === "listening" ? { x: 0.16, y: 0, z: 0.1, look: 0 } : { x: 0, y: 0, z: 0, look: 0 };
      const ease = still ? 1 : 0.07;
      for (const key of ["x", "y", "z", "look"] as const) pose[key] += (aim[key] - pose[key]) * ease;

      root.rotation.set(pose.x + Math.sin(t * 1.1) * 0.05, pose.y + Math.sin(t * 0.8) * 0.2, pose.z + Math.sin(t * 1.3) * 0.045);
      root.position.set(0, Math.sin(t * 1.6) * 0.06, 0);
      root.scale.setScalar(1);
      spin.current *= 0.955;
      if (spin.current > 0.01) root.rotation.z -= spin.current;
      pupils.forEach((pupil, i) => (pupil.position.x = (i ? 0.2 : -0.2) + pose.look));
      const blink = t % 4.2 > 4.05 ? 0.12 : 1;
      face.children.forEach((part, i) => i < 4 && (part.scale.y = blink));

      const flight = m === "home" && !still ? Math.min(1, t / 1.5) : 1;
      if (flight < 1) {
        const left = 1 - (1 - Math.pow(1 - flight, 3));
        root.position.set(Math.sin(left * 2.6) * 4.2, left * 2.4 + Math.sin(left * Math.PI) * 0.6, -left * 26);
        root.rotation.z += left * 22;
      } else if (m === "home" && !still) {
        root.scale.setScalar(1 + Math.exp(-(t - 1.5) * 5) * Math.sin((t - 1.5) * 16) * 0.09);
      }
      renderer.render(scene, camera);
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      clear(scene);
      unlight();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [total]);

  return (
    <div aria-hidden className={cn("relative", className)} onPointerDown={() => (spin.current = Math.PI * 2 * (1 + Math.floor(spin.current / 6)))}>
      {ground && <span className="absolute inset-x-[12%] bottom-[9%] h-[9%] rounded-[50%] bg-[radial-gradient(closest-side,#0d2b1c66,transparent)]" />}
      <div ref={holder} className="absolute inset-0" />
    </div>
  );
}
