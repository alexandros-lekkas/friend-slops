import type { Recipe } from '../../audio/bank';
import { sing } from '../../audio/dsp';

/** Four throats: a breathy lamb, two wavering ewes, and a low grumbling ram. */
export const SHEEP: Record<string, Recipe> = {
  'sheep-bleat': {
    lufs:-23, takes:4, near:5, far:22,
    make(rng,take) {
      const seconds=.65+take*.08, pitch=[270,225,190,160][take%4];
      return sing({seconds,rng,size:1.35+take*.12,breath:.10,rough:.22,
        mouth:[[0,'e'],[.12,'a'],[seconds*.7,'e']],
        pitch:t=>pitch*(1+.10*Math.sin(t*48)+.12*Math.sin(t*7)),
        loud:t=>Math.min(1,t/.06)*Math.min(1,(seconds-t)/.16)*(.7+.3*Math.sin(t*48)),
      });
    },
  },
};
