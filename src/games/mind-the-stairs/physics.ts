import type Rapier from '@dimforge/rapier3d-compat';
import { ITEMS, JAMBS, PROPS, WALLS } from './course';
import type { State } from './move';

/** Leaning on a wall is quiet. Running into one is not. */
const KNOCK = 75;
let loading: Promise<void> | undefined;
let engine: typeof Rapier | undefined;

export function warmPhysics(): Promise<void> {
  return loading ??= import('@dimforge/rapier3d-compat').then(async ({ default: rapier }) => {
    await rapier.init();
    engine = rapier;
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
}

export function makePhysics(state: State) {
  if (!engine) return;
  const { World, RigidBodyDesc, ColliderDesc, EventQueue, ActiveEvents } = engine;
  const world = new World({ x: 0, y: 0, z: 0 });
  const events = new EventQueue(true);
  const block = (x: number, z: number, w: number, d: number) =>
    world.createCollider(ColliderDesc.cuboid(w / 2, 1, d / 2).setTranslation(x, 0, z).setFriction(0.12));
  WALLS.forEach(({ x, z, w, d }) => block(x, z, w, d));
  JAMBS.forEach(({ x, z, w, d }) => block(x, z, w, d));
  const props = new Map<number, number>();
  PROPS.forEach(({ x, z }, id) => {
    if (!(state.broken & (1 << id))) props.set(block(x, z, 0.48, 0.46).handle, id);
  });

  const item = ITEMS[state.item];
  const body = world.createRigidBody(RigidBodyDesc.dynamic()
    .setTranslation(state.x, 0, state.z)
    .setRotation({ x: 0, y: Math.sin(state.yaw / 2), z: 0, w: Math.cos(state.yaw / 2) })
    .setLinvel(state.vx, 0, state.vz).setAngvel({ x: 0, y: state.spin, z: 0 })
    .enabledTranslations(true, false, true).enabledRotations(false, true, false)
    .setLinearDamping(2.3).setAngularDamping(2.8).setCcdEnabled(true).setCanSleep(false));
  const furniture = world.createCollider(ColliderDesc.roundCuboid(item.width / 2 + 0.1, 0.5, item.depth / 2 - 0.1, 0.1)
    .setMass(item.mass).setFriction(0.12).setActiveEvents(ActiveEvents.CONTACT_FORCE_EVENTS)
    .setContactForceEventThreshold(2), body);
  return {
    body,
    step(): { broken: number[]; knocked: boolean } {
      world.step(events);
      const broken = new Set<number>();
      let knocked = false;
      events.drainContactForceEvents((event) => {
        const a = event.collider1(), b = event.collider2();
        if (a !== furniture.handle && b !== furniture.handle) return;
        const handle = a === furniture.handle ? b : a;
        if (props.has(handle)) broken.add(handle);
        else if (event.totalForceMagnitude() > KNOCK) knocked = true;
      });
      const broke = [...broken].map((handle) => {
        const id = props.get(handle)!;
        props.delete(handle);
        world.removeCollider(world.getCollider(handle), false);
        return id;
      });
      return { broken: broke, knocked };
    },
    free() { events.free(); world.free(); },
  };
}
