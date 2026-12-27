import type * as THREE from 'three';

/** Pin a camera-local model's origin to a CSS pixel. Respect the seat's off-axis framing. */
export function onCounter(camera: THREE.PerspectiveCamera, model: THREE.Group, x: number, y: number, pixelsPerUnit: number) {
  const projection = camera.projectionMatrix.elements;
  const depth = 0.46;
  model.position.set(
    depth * (2 * x / innerWidth - 1 + projection[8]) / projection[0],
    depth * (1 - 2 * y / innerHeight + projection[9]) / projection[5],
    -depth,
  );
  model.scale.setScalar(2 * depth * pixelsPerUnit / (innerHeight * projection[5]));
}
