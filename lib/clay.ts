import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const clay = (color: string) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, diffuseRoughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.45 });

/** The same soft daylight for everything made of clay. Returns a function that cleans it up. */
export function light(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  const generator = new THREE.PMREMGenerator(renderer);
  const room = generator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = room.texture;
  scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight("#ffe9d0", 1.9);
  sun.position.set(-2, 4, 5);
  scene.add(sun);
  return () => {
    room.dispose();
    generator.dispose();
  };
}

export function clear(root: THREE.Object3D) {
  root.traverse((item) => {
    if (!(item instanceof THREE.Mesh)) return;
    item.geometry.dispose();
    (item.material as THREE.Material).dispose();
  });
}

export type Shape = "dumbbell" | "book" | "phone" | "drop" | "code" | "bulb" | "watch" | "note" | "palette" | "pencil" | "moon" | "bowl" | "shoe" | "heart" | "star";

const SHAPES: [RegExp, Shape][] = [
  [/gym|lift|workout|exercise|weights|push.?up|squat/i, "dumbbell"],
  [/read|book/i, "book"],
  [/call|phone|mum|mom|dad|family|parents|friend/i, "phone"],
  [/water|hydrat|drink|swim/i, "drop"],
  [/cod(e|ing)|dsa|program|leetcode/i, "code"],
  [/writ|journal|diary/i, "pencil"],
  [/study|learn|revis|homework|course/i, "bulb"],
  [/run|walk|jog|steps|hike/i, "shoe"],
  [/time|early|wake|focus|cycl/i, "watch"],
  [/guitar|piano|music|sing/i, "note"],
  [/draw|paint|\bart\b|sketch/i, "palette"],
  [/sleep|\bbed/i, "moon"],
  [/cook|eat|meal|breakfast|food/i, "bowl"],
  [/yoga|meditat|stretch|breath|skin/i, "heart"],
];
export const shapeOf = (name: string): Shape => SHAPES.find(([words]) => words.test(name))?.[1] ?? "star";

const CREAM = "#fff3df";
const INK = "#2a1a15";
type Spot = [number, number, number];

function model(shape: Shape, color: string) {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, paint: string, at: Spot = [0, 0, 0], turn: Spot = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, clay(paint));
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    group.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, r = 0.12) => new RoundedBoxGeometry(w, h, d, 6, r);
  const stick = (r: number, length: number) => new THREE.CapsuleGeometry(r, length, 10, 28);
  const tube = (points: Spot[], r: number, curved = false) => {
    const spots = points.map((p) => new THREE.Vector3(...p));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots, false, "catmullrom", curved ? 0.5 : 0.01), 60, r, 24);
  };
  const puffy = (outline: THREE.Shape, depth: number, bevel: number) =>
    new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 10, curveSegments: 40 }).center();
  const side = Math.PI / 2;
  /** A thick disc with soft edges. */
  const plate = (r: number, height: number) => {
    const soft = height * 0.42;
    const edge = (at: number, from: number) => Array.from({ length: 9 }, (_, i) => new THREE.Vector2(r - soft + soft * Math.cos(from + (i / 8) * side), at + soft * Math.sin(from + (i / 8) * side)));
    return new THREE.LatheGeometry([new THREE.Vector2(0.0001, -height / 2), ...edge(-height / 2 + soft, -side), ...edge(height / 2 - soft, 0), new THREE.Vector2(0.0001, height / 2)], 56);
  };

  switch (shape) {
    case "dumbbell":
      add(stick(0.17, 2.5), CREAM, [0, 0, 0], [0, 0, side]);
      for (const s of [-1, 1]) {
        add(plate(0.86, 0.34), color, [s * 0.72, 0, 0], [0, 0, side]);
        add(plate(0.62, 0.3), color, [s * 1.06, 0, 0], [0, 0, side]);
      }
      group.rotation.set(0.3, -0.5, 0.45);
      break;
    case "book":
      add(box(1.55, 2, 0.16, 0.08), color, [0, 0, 0.27]);
      add(box(1.55, 2, 0.16, 0.08), color, [0, 0, -0.27]);
      add(box(0.18, 2, 0.7, 0.08), color, [-0.74, 0, 0]);
      add(box(1.4, 1.84, 0.42, 0.04), CREAM, [0, 0, 0]);
      add(box(0.8, 0.2, 0.06, 0.03), CREAM, [0.08, 0.5, 0.35]);
      group.rotation.set(0.18, -0.6, -0.16);
      break;
    case "phone":
      add(tube([[-0.86, -0.3, 0], [-0.72, 0.34, 0], [0, 0.66, 0], [0.72, 0.34, 0], [0.86, -0.3, 0]], 0.27, true), color);
      for (const s of [-1, 1]) {
        add(box(0.78, 0.62, 0.8, 0.24), color, [s * 0.86, -0.4, 0], [0, 0, s * 0.14]);
        add(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 32), CREAM, [s * 0.9, -0.71, 0], [0, 0, s * 0.14]);
      }
      group.rotation.set(-0.3, -0.35, 0.5);
      break;
    case "drop": {
      const profile = Array.from({ length: 41 }, (_, i) => {
        const a = (i / 40) * Math.PI;
        return new THREE.Vector2(Math.max(0.0001, 0.92 * Math.sin(a) * Math.pow(Math.sin(a / 2), 1.15)), 1.12 * Math.cos(a));
      });
      add(new THREE.LatheGeometry(profile.reverse(), 48), color);
      add(new THREE.SphereGeometry(0.13, 20, 16), CREAM, [-0.32, -0.3, 0.68]).scale.set(1, 1.7, 0.5);
      group.rotation.z = -0.16;
      break;
    }
    case "code":
      for (const s of [-1, 1]) {
        const points: Spot[] = [[s * 0.62, 0.62, 0], [s * 1.18, 0, 0], [s * 0.62, -0.62, 0]];
        for (const [a, b] of [[0, 1], [1, 2]]) add(tube([points[a], points[b]], 0.2), color);
        for (const point of points) add(new THREE.SphereGeometry(0.2, 24, 20), color, point);
      }
      add(stick(0.17, 1.5), CREAM, [0, 0, 0.1], [0, 0, -0.32]);
      group.rotation.set(0.12, -0.4, 0.06);
      break;
    case "bulb":
      add(new THREE.SphereGeometry(0.84, 48, 36), color, [0, 0.3, 0]);
      add(new THREE.CylinderGeometry(0.58, 0.38, 0.52, 40), color, [0, -0.44, 0]);
      for (const y of [-0.76, -0.98]) add(new THREE.TorusGeometry(0.27, 0.13, 16, 40), CREAM, [0, y, 0], [side, 0, 0]);
      add(new THREE.SphereGeometry(0.2, 20, 16), CREAM, [0, -1.12, 0]);
      add(new THREE.SphereGeometry(0.14, 20, 16), CREAM, [-0.36, 0.62, 0.62]).scale.set(1, 1.5, 0.5);
      group.rotation.set(0.1, 0, -0.28);
      break;
    case "shoe": {
      const outline = new THREE.Shape();
      outline.moveTo(-1.05, -0.4);
      outline.lineTo(-1.08, 0.62);
      outline.quadraticCurveTo(-0.75, 0.78, -0.35, 0.66);
      outline.bezierCurveTo(-0.15, 0.2, 0.4, 0.14, 0.8, 0.02);
      outline.bezierCurveTo(1.15, -0.06, 1.2, -0.3, 1.12, -0.4);
      outline.closePath();
      add(puffy(outline, 0.45, 0.14), color, [0, 0.12, 0]);
      add(box(2.6, 0.32, 0.95, 0.15), CREAM, [0.03, -0.56, 0]);
      for (const i of [0, 1, 2]) add(stick(0.07, 0.42), CREAM, [-0.12 + i * 0.27, 0.53 - i * 0.15, 0], [side, 0, 0]);
      group.rotation.set(0.32, -0.55, 0.14);
      break;
    }
    case "watch":
      add(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 56), color, [0, -0.12, 0], [side, 0, 0]);
      add(new THREE.TorusGeometry(0.88, 0.17, 20, 60), color, [0, -0.12, 0.08]);
      add(new THREE.CylinderGeometry(0.76, 0.76, 0.1, 48), CREAM, [0, -0.12, 0.15], [side, 0, 0]);
      add(stick(0.065, 0.42), INK, [0.14, 0.1, 0.24], [0, 0, -0.6]);
      add(new THREE.SphereGeometry(0.11, 20, 16), INK, [0, -0.12, 0.24]);
      add(box(0.42, 0.3, 0.3, 0.1), color, [0, 1.05, 0]);
      group.rotation.set(0, -0.4, -0.18);
      break;
    case "note":
      for (const s of [-1, 1]) {
        add(new THREE.SphereGeometry(0.4, 36, 28), color, [s * 0.62 - 0.26, -0.78 + s * 0.1, 0], [0, 0, 0.4]).scale.set(1.1, 0.8, 0.8);
        add(stick(0.12, 1.4), color, [s * 0.62, 0.05 + s * 0.1, 0]);
      }
      add(box(1.5, 0.42, 0.34, 0.14), color, [0, 0.8, 0], [0, 0, 0.16]);
      group.rotation.set(0, -0.4, 0.05);
      break;
    case "palette":
      add(new THREE.SphereGeometry(1.1, 56, 32), color).scale.set(1, 0.82, 0.24);
      ["#fff3df", "#ffcc33", "#4f7dff", "#33b864"].forEach((paint, i) => {
        const a = 0.5 + i * 0.75;
        add(new THREE.SphereGeometry(0.19, 24, 18), paint, [Math.cos(a) * 0.66, Math.sin(a) * 0.48, 0.2]).scale.z = 0.6;
      });
      add(new THREE.SphereGeometry(0.2, 24, 18), INK, [0.2, -0.45, 0.17]).scale.z = 0.3;
      group.rotation.set(-0.25, -0.35, 0.15);
      break;
    case "pencil":
      add(new THREE.CylinderGeometry(0.34, 0.34, 1.35, 36), color, [0, 0.12, 0]);
      add(new THREE.ConeGeometry(0.34, 0.6, 36), CREAM, [0, -0.85, 0], [Math.PI, 0, 0]);
      add(new THREE.SphereGeometry(0.12, 20, 16), INK, [0, -1.06, 0]).scale.y = 1.4;
      add(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 36), CREAM, [0, 0.86, 0]);
      add(new THREE.SphereGeometry(0.34, 32, 20), "#ff9bb5", [0, 0.96, 0]);
      group.rotation.set(0.15, 0, -0.62);
      break;
    case "moon": {
      // A ring that is fat in the middle and thins out to round tips.
      const arc = Array.from({ length: 25 }, (_, i) => 0.95 + (i / 24) * (Math.PI * 2 - 1.9)).map((a): Spot => [Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0]);
      const ring = tube(arc, 0.44, true);
      const spine = ring.parameters.path as THREE.CatmullRomCurve3;
      const spots = ring.attributes.position;
      const point = new THREE.Vector3();
      for (let i = 0; i < spots.count; i++) {
        const t = Math.floor(i / 25) / 60;
        const middle = spine.getPointAt(t);
        point.fromBufferAttribute(spots, i).sub(middle).multiplyScalar(0.16 + 0.84 * Math.sin(Math.PI * t)).add(middle);
        spots.setXYZ(i, point.x, point.y, point.z);
      }
      ring.computeVertexNormals();
      add(ring, color);
      for (const end of [0, 1]) add(new THREE.SphereGeometry(0.072, 16, 12), color, spine.getPointAt(end).toArray());
      add(new THREE.SphereGeometry(0.16, 20, 16), CREAM, [0.72, 0.42, 0.1]);
      add(new THREE.SphereGeometry(0.1, 20, 16), CREAM, [0.9, -0.08, 0.1]);
      group.rotation.set(0, -0.35, 0.3);
      break;
    }
    case "bowl":
      add(new THREE.SphereGeometry(1.05, 56, 32, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), color, [0, 0.2, 0]).scale.y = 0.9;
      add(new THREE.TorusGeometry(1, 0.12, 20, 60), color, [0, 0.2, 0], [side, 0, 0]);
      add(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 48), CREAM, [0, 0.2, 0]);
      add(new THREE.SphereGeometry(0.34, 28, 20), "#ff6b4a", [-0.38, 0.38, 0.2]);
      add(new THREE.SphereGeometry(0.3, 28, 20), "#6cc070", [0.3, 0.38, 0.32]);
      add(new THREE.SphereGeometry(0.32, 28, 20), "#ffcc33", [0.15, 0.4, -0.35]);
      group.rotation.set(0.42, 0, -0.08);
      break;
    case "heart": {
      const outline = new THREE.Shape();
      outline.moveTo(0, -0.85);
      outline.bezierCurveTo(-0.5, -0.45, -0.95, -0.1, -0.95, 0.32);
      outline.bezierCurveTo(-0.95, 0.92, -0.2, 0.98, 0, 0.42);
      outline.bezierCurveTo(0.2, 0.98, 0.95, 0.92, 0.95, 0.32);
      outline.bezierCurveTo(0.95, -0.1, 0.5, -0.45, 0, -0.85);
      add(puffy(outline, 0.25, 0.22), color);
      add(new THREE.SphereGeometry(0.13, 20, 16), CREAM, [-0.52, 0.42, 0.32]).scale.set(1, 1.4, 0.4);
      group.rotation.set(0, -0.4, 0.12);
      break;
    }
    default: {
      const outline = new THREE.Shape();
      const corner = (i: number) => {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.56 : 0.95;
        return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
      };
      const start = corner(0).lerp(corner(1), 0.5);
      outline.moveTo(start.x, start.y);
      for (let i = 1; i <= 10; i++) {
        const tip = corner(i);
        const middle = tip.clone().lerp(corner(i + 1), 0.5);
        outline.quadraticCurveTo(tip.x, tip.y, middle.x, middle.y);
      }
      add(puffy(outline, 0.2, 0.22), color);
      group.rotation.set(0.05, -0.4, 0.14);
    }
  }
  return group;
}

const pictures = new Map<string, string>();
let studio: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null | undefined;

/** Takes one picture of a clay object and keeps it, so a long list costs no more than images. */
export function picture(shape: Shape, color: string) {
  const key = shape + color;
  const saved = pictures.get(key);
  if (saved) return saved;
  if (studio === undefined) {
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(320, 320, false);
      const scene = new THREE.Scene();
      light(scene, renderer);
      const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
      studio = { renderer, scene, camera };
    } catch {
      studio = null;
    }
  }
  if (!studio) return null;
  const { renderer, scene, camera } = studio;
  const object = model(shape, color);
  // Every object fills the picture equally, whatever its shape.
  const { center, radius } = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
  camera.position.set(center.x, center.y, center.z + (radius * 0.86) / Math.tan((12 * Math.PI) / 180));
  scene.add(object);
  renderer.render(scene, camera);
  const image = renderer.domElement.toDataURL("image/png");
  scene.remove(object);
  clear(object);
  pictures.set(key, image);
  return image;
}
