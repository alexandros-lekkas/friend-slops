import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three';

export default function gateModel() {
  const body = new Group();
  const steel = new MeshStandardMaterial({ color: '#527675', roughness: 0.83 });
  const brass = new MeshStandardMaterial({ color: '#c39151', roughness: 0.71 });
  const blue = new MeshStandardMaterial({ color: '#79cacf', roughness: 0.28, emissive: '#124345' });
  function add(g: BoxGeometry | CapsuleGeometry | CylinderGeometry | SphereGeometry | TorusGeometry, m: MeshStandardMaterial, x: number, y: number, z: number) {
    const mesh = new Mesh(g, m);
    mesh.position.set(x, y, z);
    body.add(mesh);
    return mesh;
  }
  add(new CapsuleGeometry(0.86, 2.6, 6, 16), steel, 0, 1.02, 0).rotation.x = Math.PI / 2;
  for (const z of [-0.87, 0.86]) add(new TorusGeometry(0.86, 0.055, 6, 20), brass, 0, 1.02, z);
  add(new CylinderGeometry(0.36, 0.44, 0.61, 12), steel, 0, 1.95, -0.3);
  add(new TorusGeometry(0.34, 0.055, 6, 16), brass, 0, 2.27, -0.3).rotation.x = Math.PI / 2;
  add(new BoxGeometry(0.12, 0.45, 0.12), brass, 0, 2.42, -0.25);
  add(new BoxGeometry(0.12, 0.12, 0.35), brass, 0, 2.62, -0.13);
  add(new SphereGeometry(0.53, 20, 12), blue, 0, 1.05, 1.83).scale.z = 0.75;
  add(new TorusGeometry(0.48, 0.09, 8, 24), brass, 0, 1.05, 2.02);
  for (const x of [-0.98, 0.98]) {
    add(new BoxGeometry(0.93, 0.1, 0.65), steel, x, 0.58, -1.25).rotation.y = x * 0.33;
  }
  return body;
}
