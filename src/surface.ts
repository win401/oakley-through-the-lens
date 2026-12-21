// Work in display colour, like the untagged photo textures. vRoute = distance, lateral offset, height, material.
export const surfaceShader = `
uniform sampler2D atlas;
uniform float travel;
uniform float portal;
varying vec4 vRoute;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 world;

vec3 tile(vec2 uv,vec2 corner) {
  // Preserve the texture footprint across the atlas repeat seam.
  return textureGrad(atlas,corner+.006+.488*fract(uv),.488*dFdx(uv),.488*dFdy(uv)).rgb;
}
float band(float v, float halfWidth) {
  float aa = max(fwidth(v)*.54,.0004);
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(v));
}
void main(){
  float s=vRoute.x,x=vRoute.y,y=vRoute.z;
  int kind=int(vRoute.w+.5);
  float outside=smoothstep(portal-6.,portal+1.5,s);
  float sun=smoothstep(portal-13.,portal+.5,s);
  float lamp=abs(mod(s-3.+2.75,5.5)-2.75);
  float lit=exp(-.44*lamp*lamp);
  vec3 amber=vec3(1.,.55,.185);
  vec3 color;
  vec3 view=normalize(world-cameraPosition);
  float d=length(world-cameraPosition);
  float skyLight=1.-smoothstep(.04,.48,abs(view.x-.095));
  float adapt=1.-smoothstep(portal-2.,portal+7.,travel);
  if(kind==1){
    vec2 uv=vec2(x,s);
    vec3 base=tile(uv/2.65,vec2(.5));
    float noise=tile(uv*.109,vec2(0.,.5)).r;
    float track=abs(mod(x,1.75)-.85);
    float grit=base.r*.77+noise*.23;
    float wet=clamp(grit*2.1+.14*sin(track*4.)-.25,0.,1.);
    float stripe=max(band(abs(x)-3.72,.068),band(x,.072)*band(mod(s+.5,4.8)-1.,.95));
    vec3 asphalt=mix(base*.85+.10*noise,vec3(.74,.73,.67)+base*.34,stripe);
    vec3 ambient=vec3(.37,.405,.46)+.11*noise;
    vec3 morning=vec3(1.58,1.47,1.33);
    float shadow=smoothstep(2.3,2.6,x+.65*sin(.44*s)+.12*sin(s*4.)+.84*noise);
    vec3 light=mix(ambient,morning-vec3(.62,.51,.36)*shadow,outside);
    color=asphalt*light;
    // A long sky reflection down the damp lane and shorter pools under each fixture.
    float spec=exp(-abs(view.x-.095)*12.);
    color+=wet*(vec3(.35,.39,.45)*sun*skyLight+.52*spec*vec3(1.,.72,.36))*(1.-.68*outside);
    color+=amber*(.045+.14*lit)*wet*(1.-outside);
    color+=sun*spec*.31*amber*wet;
    color*=1.-.5*smoothstep(3.79,4.25,abs(x));
  }else if(kind==2){
    vec3 wall=tile(vUv/5.5,vec2(0.,.5));
    vec3 stain=tile(vUv/vec2(13.,8.),vec2(0.,.5));
    float weather=stain.r*.55+.78;
    float bounce=exp(-.75*abs(y-2.75));
    vec3 light=vec3(.335,.36,.395)+vec3(.94,1.,1.06)*sun;
    light+=amber*(.11+lit*.62)*(.36+bounce);
    float lower=1.-smoothstep(1.53,1.58,y);
    light+=vec3(.25,.26,.28)*lower;
    color=wall*light*weather;
    color+=amber*lit*.1*bounce;
    color*=.43+.57*smoothstep(.1,.66,y);
    color*=1.-.32*band(mod(s+.03,5.5)-.07,.024);
  }else if(kind==3){
    color=tile(vUv/1.6,vec2(0.,.5))*(.42+sun)+.09*lit;
  }else if(kind==4){
    color=vec3(.068,.062,.051)+.05*lit*amber+.15*sun;
  }else if(kind==5){
    color=vec3(1.6,1.09,.66);
  }else if(kind==6){
    color=vec3(1.,.53,.125);
  }else if(kind==7){
    color=tile(vUv/2.5,vec2(.5,0.))*(1.13+.15*sin(s*3.));
    color*=1.-.48*smoothstep(4.3,5.5,x);
    color*=.78+.22*cos(3.*x);
  }else if(kind==8){
    vec3 rock=tile(vUv/8.,vec2(0.));
    vec3 detail=tile(vUv/3.,vec2(0.));
    vec3 grain=tile(vUv.yx/1.1,vec2(0.));
    vec3 N=normalize(vNormal);
    color=(rock*.93+detail*.36+grain*.18-.155)*vec3(.76,.8,.92);
    color+=rock*max(0.,dot(N,vec3(.1,.21,-.94)))*vec3(.75,.52,.26);
    color*=.56+.44*smoothstep(0.,.88,y);
  }else if(kind==11){
    color=mix(vec3(.27,.32,.12),vec3(.97,.74,.34),vUv.x*vUv.x)*(.48+.75*vUv.y);
    if(x>0.)color*=.66;
  }else{
    float ridge=.5+.5*cos(41.*(y-.55));
    color=vec3(.29,.28,.28)+vec3(.46,.45,.41)*ridge+skyLight*vec3(.26,.17,.08);
    color+=tile(vUv*2.,vec2(.5))*.16;
    if(kind==10)color*=.53;
  }
  if(y>4.5 && s<portal) {
    float glow=length(vec2(x,max(lamp-.64,0.)));
    color+=amber*(.34*exp(-glow*2.)+.81*exp(-glow*5.));
  }
  color*=1.+.15*adapt*outside;
  color=mix(color,vec3(.94,.83,.67),.28*smoothstep(14.,58.,d));
  float glare=exp(-length(view.xy-vec2(.095,.064))*6.);
  float flare=smoothstep(portal-6.,portal,travel)*(1.-smoothstep(portal,portal+6.,travel));
  color+=vec3(1.,.73,.42)*glare*(.28+.37*adapt+.35*flare)*smoothstep(4.,17.,d);
  gl_FragColor=vec4(color,1.);
}`;
