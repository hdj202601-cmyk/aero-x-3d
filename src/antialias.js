import {Vector2} from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

// Luminance-directed edge smoothing on the final display image.
export function createEdgePass(){
  const pass=new ShaderPass({
    uniforms:{ tDiffuse:{value:null},px:{value:new Vector2(1,1)} },
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:[
      'varying vec2 coord; uniform sampler2D tDiffuse; uniform vec2 px;',
      'vec3 sampleAt(vec2 offset){return textureLod(tDiffuse,coord+offset*px,0.).rgb;}',
      'float light(vec3 c){return dot(c,vec3(.26,.63,.11));}',
      'void main(){',
      '  vec3 center=sampleAt(vec2(0.));',
      '  float a=light(sampleAt(vec2(-1.,-1.))),b=light(sampleAt(vec2(1.,-1.)));',
      '  float c=light(sampleAt(vec2(-1.,1.))),d=light(sampleAt(vec2(1.,1.)));',
      '  float lo=min(light(center),min(min(a,b),min(c,d)));',
      '  float hi=max(light(center),max(max(a,b),max(c,d)));',
      '  vec2 dir=vec2(c+d-a-b,a+c-b-d);',
      '  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.025+.024*(a+b+c+d)),-6.,6.);',
      '  vec3 core=(sampleAt(dir*.16667)+sampleAt(-dir*.16667))*.5;',
      '  vec3 edge=core*.5+.25*(sampleAt(dir*.5)+sampleAt(-dir*.5));',
      '  float l=light(edge);',
      '  vec3 filtered=(l<lo||l>hi)?core:edge;',
      '  gl_FragColor=vec4(mix(center,filtered,.89*smoothstep(.04,.18,hi-lo)),1.);',
      '}'
    ].join('\n')
  });
  pass.setSize=(w,h)=>pass.uniforms.px.value.set(1/w,1/h);
  return pass;
}
