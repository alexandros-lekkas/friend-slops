import { Group } from 'three';
import { box, shape, solid, surface, tube } from '../../render/kit';
import { WOOD_X, WOOD_Z } from '../../render/patterns';
import { animal } from './models';

export default function gate() {
  const root=new Group();
  root.add(solid([
    ...[-1,1].map(side=>shape(tube(.17,.22,3.1,9),'#7b6549',WOOD_Z,{at:[side*2.25,1.55,0],turn:[0,0,-side*.04]})),
    shape(box(5.1,.53,.28),'#66815c',WOOD_X,{at:[0,2.9,0],turn:[0,0,.025]}),
    ...[-1,1].flatMap(side=>[.5,1].map(y=>shape(box(1.1,.12,.15),'#af9166',WOOD_X,{at:[side*2.9,y,0]}))),
  ],surface));
  const sheep=animal();sheep.root.position.set(-1.4,0,.5);sheep.root.rotation.y=.65;root.add(sheep.root);
  const black=animal(true);black.root.position.set(1.3,0,-.15);black.root.rotation.y=-.7;root.add(black.root);
  return root;
}
