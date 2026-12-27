import * as THREE from 'three';
export default function gate(): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), new THREE.MeshStandardMaterial({ color: '#e5261c' }));
  for (const x of [-2.4, 2.4]) { const p = post.clone(); p.position.set(x, 2, 0); g.add(p); }
  return g;
}
