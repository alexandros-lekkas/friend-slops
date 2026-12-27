import { Group } from 'three';
import { furniture, workshop } from './woodwork';

/** A furniture shop's crooked door and the sofa that got stuck in it. */
export default function model() {
  const gate = new Group(), cut = workshop();
  cut(gate, '#354f49', 0, 0.08, 0.2, 5.9, 0.28, 2.9, 0.08);
  for (const x of [-2.15, 2.15]) {
    const jamb = cut(gate, '#397a75', x, 1.6, 0.1, 0.42, 3.1, 0.63, 0.05);
    jamb.rotation.z = x < 0 ? -0.05 : 0.05;
    cut(gate, '#ceac7a', x, 0.24, 0.09, 0.63, 0.44, 0.77, 0.03);
  }
  cut(gate, '#466b58', 0, 3.2, 0.1, 4.65, 0.47, 0.76, 0.055).rotation.z = 0.045;
  cut(gate, '#d3a464', 0, 3.49, 0.08, 4.9, 0.16, 0.89, 0.035).rotation.z = 0.045;
  for (const x of [-1.73, 1.73]) {
    cut(gate, '#daaf78', x, 2.55, 0.49, 0.15, 0.34, 0.16, 0.04);
    cut(gate, '#f5d891', x, 2.55, 0.56, 0.12, 0.24, 0.1, 0.025);
  }
  const sofa = furniture(0, cut);
  sofa.position.set(0, 0.22, 0.52);
  sofa.rotation.set(0.1, 0.44, -0.19);
  gate.add(sofa);
  for (let i = 0; i < 4; i++) cut(gate, '#a57b55', -2 + i * 0.37, 0.19, 1.45, 0.34, 0.09, 0.38, 0.022);
  return gate;
}
