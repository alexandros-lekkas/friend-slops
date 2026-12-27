import { MathUtils, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';

/** How far from the middle the land begins, the same for the drawn shore and the foam along it. */
export const shoreAt = (z: number, side: number) =>
  21 + 3.2 * Math.sin(z * 0.17 + side * 1.3) + 1.5 * Math.sin(z * 0.47 + side * 2.1) + Math.max(0, z + 4) * 0.5 - 17 * MathUtils.smoothstep(-z, 50, 120);
export const RINGS = 16;

/** Cold green water that mirrors the walls and the low sun. It foams round the raft, the shore and whoever fell in. */
export function sea(sun: Vector3) {
  const material = new ShaderMaterial({
    uniforms: {
      time: { value: 0 }, sun: { value: sun.clone().normalize() }, raft: { value: new Vector2(5.25, 4.5) }, heel: { value: new Vector2() },
      rings: { value: Array.from({ length: RINGS }, () => new Vector4(0, 0, 9, 0)) },
    },
    vertexShader: 'varying vec3 spot; void main(){vec4 w=modelMatrix*vec4(position,1.);spot=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `
      uniform float time; uniform vec3 sun; uniform vec2 raft; uniform vec2 heel; uniform vec4 rings[${RINGS}]; varying vec3 spot;
      // Whole numbers only: neighbours must agree to the last bit, or the water shows creases.
      float hash(vec2 p){p=mod(p,289.);float h=mod((p.x*34.+1.)*p.x,289.);h=mod(h+p.y,289.);return fract(mod((h*34.+1.)*h,289.)/41.);}
      vec3 noised(vec2 p){
        vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
        float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));
        return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));
      }
      void main(){
        vec2 p=spot.xz; vec3 eye=spot-cameraPosition; float away=length(eye); eye/=away;
        vec2 slope=vec2(0.); float t=time;
        vec3 n1=noised(p*.34+vec2(t*.16,t*.22)),n2=noised(mat2(.8,-.6,.6,.8)*p*.83+vec2(-t*.3,t*.24)),n3=noised(mat2(.6,.8,-.8,.6)*p*2.1+vec2(t*.42,-t*.5));
        slope+=n1.yz*.1*exp(-away*.008)+n2.yz*mat2(.8,.6,-.6,.8)*.1*exp(-away*.026)+n3.yz*.055*exp(-away*.06);
        // Gusts: some patches ripple, others lie still.
        slope*=mix(.25,1.15,smoothstep(.25,.72,noised(p*vec2(.045,.085)+vec2(t*.03,-t*.02)).x));
        float foam=0.,fizz=n3.x*.6+n2.x*.4;
        for(int i=0;i<${RINGS};i++){
          vec4 k=rings[i]; if(k.w<=0.) continue;
          vec2 d=p-k.xy; float r=length(d); if(r>7.) continue;
          float reach=.5+k.z*2.6,fade=k.w*exp(-k.z*1.5),off=r-reach;
          slope+=d/max(r,.1)*sin(off*7.)*exp(-off*off*2.4)*fade*.55;
          foam+=fade*(smoothstep(.34,.0,abs(off)-fizz*.22)*.8+smoothstep(reach,.0,r)*step(k.z,.9)*.8*fizz);
        }
        vec2 q=abs(p)-raft; float hull=length(max(q,0.))+min(max(q.x,q.y),0.);
        // Only what stands out of the water breaks it, so the edge moves in over a sunken side.
        hull=max(hull,(dot(heel,p)-.86)/max(length(heel),.05));
        slope+=normalize(p+.01)*sin(hull*5.-t*2.6)*exp(-max(hull,0.)*1.1)*.1;
        foam+=(1.-smoothstep(.0,.42,abs(hull-.1)-fizz*.5+.1*sin(t*1.7+p.x*1.3+p.y)))*.6*smoothstep(.2,.6,fizz+.15);
        float side=sign(p.x),coast=21.+3.2*sin(p.y*.17+side*1.3)+1.5*sin(p.y*.47+side*2.1)+max(0.,p.y+4.)*.5-17.*smoothstep(50.,120.,-p.y)-abs(p.x);
        foam+=(1.-smoothstep(.0,.8,coast-fizz*.9+.3*sin(t*.9+p.y*.8)))*.5;
        vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),r=reflect(eye,n); r.y=abs(r.y);
        float fresnel=.035+.965*pow(1.-max(dot(-eye,n),0.),5.);
        // Sky above, and the walls of the fjord to both sides, mirrored without drawing them twice.
        vec3 sky=mix(vec3(.92,.76,.56),vec3(.27,.46,.66),smoothstep(.02,.5,r.y));
        float wall=smoothstep(.06,.0,r.y-.62*pow(abs(r.x)/max(length(r.xz),.01),1.6)*(1.-.18*n1.x));
        sky=mix(sky,vec3(.115,.17,.15),wall*.86);
        vec3 deep=mix(vec3(.012,.092,.108),vec3(.035,.2,.2),smoothstep(-.25,.5,slope.x+slope.y+n1.x*.4));
        deep=mix(deep,vec3(.06,.3,.27),exp(-max(hull,0.)*.55)*.55+smoothstep(6.,.5,coast)*.35);
        vec3 c=mix(deep,sky,fresnel);
        float glint=max(dot(r,sun),0.);
        c+=vec3(1.,.72,.38)*(pow(glint,900.)*9.+pow(glint,90.)*.55+pow(glint,14.)*.09)*(1.-wall*.8);
        c=mix(c,vec3(.83,.9,.86),clamp(foam,0.,.92));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new Mesh(new PlaneGeometry(420, 420), material);
  water.rotation.x = -Math.PI / 2;
  return water;
}

/** White water down a cleft, over a strip that already lies on the rock. */
export const falls = () => new ShaderMaterial({
  uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 at; void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `
    uniform float time; varying vec2 at;
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    void main(){
      float v=noise(vec2(at.x*9.,at.y*7.+time*1.9))*.6+noise(vec2(at.x*23.,at.y*18.+time*3.4))*.4;
      float edge=smoothstep(.0,.3,at.x+v*.16-.06)*smoothstep(1.,.7,at.x-v*.16+.06);
      gl_FragColor=vec4(mix(vec3(.5,.66,.7),vec3(.97,.98,.95),v),edge*(.55+.45*v));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
