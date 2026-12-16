// Shaders del helado artesanal. Todo se mide en px del mundo (la foto "helado 1 bolita", 1752×2336; y hacia abajo).
const cab = '#version 300 es\nprecision highp float;precision highp int;\n';
const camara = `
uniform vec4 uCam; // escala, desplazamiento x, y, (sin uso)
uniform vec2 uPant;
vec4 proyecta(vec2 w, float z){ vec2 p=(w*uCam.x+uCam.yz)/uPant; return vec4(p.x*2.-1.,1.-p.y*2.,-z/4000.,1.); }`;
const bolaT = `
uniform vec4 uPos; // centro de la base x, y, escala x, y
uniform vec3 uDef; // giro, gelB, gelT
vec2 deforma(vec2 l){
  float v=clamp(1.+l.y/1082.,0.,1.);
  l.x*=1.+uDef.y*v*v-uDef.y*.25*(1.-v)+uDef.z*(1.-v)*(1.-v);
  l*=uPos.zw; float c=cos(uDef.x),s=sin(uDef.x);
  return uPos.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c);
}`;

export const vBola = `${cab}${camara}${bolaT}
in vec2 aP; uniform vec4 uCaja; out vec2 vUv; out vec2 vW;
void main(){ vUv=aP; vec2 l=uCaja.xy+aP*uCaja.zw; vW=deforma(l); gl_Position=proyecta(vW,0.); }`;

const sombras = `
uniform sampler2D uSombra; uniform vec4 uSob[2]; // bolas de encima: x, base, escala, fuerza
float sombra(vec2 w){ float o=0.;
  for(int i=0;i<2;i++){ if(uSob[i].w<=0.) continue;
    vec2 l=(w-uSob[i].xy)/uSob[i].z;
    vec2 a=(l-vec2(14.,26.)-vec2(-984.,-1410.))/vec2(1968.,1738.); // contacto
    vec2 b=(l-vec2(34.,92.)-vec2(-984.,-1410.))/vec2(1968.,1738.); // suave
    o=max(o,uSob[i].w*(.62*texture(uSombra,a).r+.5*texture(uSombra,b).g)); }
  return min(o*1.25,1.); }`;

export const fBola = `${cab}
in vec2 vUv; in vec2 vW; out vec4 o;
uniform sampler2D uLuz,uForma,uAlto; uniform float uAlfa,uMez,uZ,uGiroIds;
uniform vec3 uTA[6],uTB[6],uGA[6],uGB[6],uCA[6],uCB[6]; uniform vec3 uHayA,uHayB; // cantidad de trozos, hay motas, brillo
uniform float uQ[6];
${sombras}
vec3 rampa(vec3 t[6],float v){
  vec3 c=t[0]; for(int i=1;i<6;i++) c=mix(c,t[i],clamp((v-uQ[i-1])/(uQ[i]-uQ[i-1]),0.,1.)); return c; }
float tono(float v,float s){ return pow(clamp(v,0.,1.),.80)*(1.-.84*s)-.10*s; }
vec3 pinta(vec3 t[6],vec3 g[6],vec3 c[6],vec3 hay,vec4 L,vec3 F,vec3 I,float s){
  float mg=F.g*step(fract(I.r+uGiroIds),hay.x-.001), mc=F.b*hay.y*(1.-mg), m=max(mg,mc);
  float v=tono(mix(L.x,L.y,m),s);
  vec3 r=rampa(t,v); if(hay.y>0.) r=mix(r,rampa(c,v),mc); if(hay.x>0.) r=mix(r,rampa(g,v),mg);
  float gr=dot(r,vec3(.3,.59,.11)); r=mix(vec3(gr),r,1.07);
  return r+mix(L.z,L.w,m)*(.05+.30*mg*hay.z)*(1.-s); }
void main(){
  vec3 F=texture(uForma,vec2(vUv.x,vUv.y*.5)).rgb; if(F.r<.02) discard;
  vec3 I=texture(uForma,vec2(vUv.x,clamp(vUv.y,.002,.998)*.5+.5)).rgb;
  float y=clamp(vUv.y,.002,.998)*.25;
  vec4 L=vec4(texture(uLuz,vec2(vUv.x,y)).r,texture(uLuz,vec2(vUv.x,y+.25)).r,texture(uLuz,vec2(vUv.x,y+.5)).r,texture(uLuz,vec2(vUv.x,y+.75)).r);
  float s=sombra(vW);
  vec3 r=pinta(uTB,uGB,uCB,uHayB,L,F,I,s);
  if(uMez<1.){
    // el sabor nuevo baja desde la cima como crema, siguiendo el relieve
    float d=vUv.y+.10*sin(vUv.x*9.+1.)+.05*sin(vUv.x*23.)+(.5-L.x)*.16;
    float f=mix(-.28,1.28,uMez), m=smoothstep(f+.05,f-.05,d);
    r=mix(pinta(uTA,uGA,uCA,uHayA,L,F,I,s),r,m)+.10*exp(-pow((d-f)/.045,2.));
  }
  float a=F.r*uAlfa; o=vec4(clamp(r,0.,1.)*a,a);
  gl_FragDepth=clamp(.5-(uZ+texture(uAlto,vUv).a)/8000.,0.,1.)+(a<.5?.4:0.);
}`;

export const fCono = `${cab}
in vec2 vUv; in vec2 vW; out vec4 o; uniform sampler2D uTex;
${sombras}
void main(){ vec4 c=texture(uTex,vUv); float s=sombra(vW); c.rgb*=mix(vec3(1.),vec3(.34,.22,.15),s*.9); o=c; gl_FragDepth=.95; }`;

// ── Salsa: 1) grosor del líquido en este instante, 2) tensión superficial (suaviza), 3) luz ──
export const vPlano = `${cab} in vec2 aP; out vec2 vUv; void main(){ vUv=aP; gl_Position=vec4(aP*2.-1.,0.,1.); }`;
export const fGrosor = `${cab}
in vec2 vUv; out vec4 o; uniform sampler2D uMapa; uniform float uFila,uFilas,uP,uFin,uT,uMov;
void main(){
  vec3 m=texture(uMapa,vec2(vUv.x,(uFila+clamp(vUv.y,.003,.997))/uFilas)).rgb;
  float T=m.g+.045*(1.-m.r)+.012*sin(vUv.x*60.);          // por el centro corre más rápido que por la orilla
  float d=(uP*1.16-T)/.055;
  float frente=smoothstep(0.,1.,d);
  float gota=exp(-pow((d-1.1)/1.1,2.))*.55*uMov;          // la punta empuja más líquido
  float ola=.10*uMov*sin(T*46.-uT*9.)*smoothstep(1.,5.,d); // pulsos que bajan mientras se vierte
  float cola=smoothstep(-.10,.10,T-(uFin*1.4-.15));        // al retirarla escurre desde arriba
  o=vec4(m.r*frente*(1.+gota+ola)*cola,0.,0.,1.); }`;
export const fSuave = `${cab}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uD;
void main(){ float s=texture(uTex,vUv).r*.2270270; 
  s+=(texture(uTex,vUv+uD*1.3846).r+texture(uTex,vUv-uD*1.3846).r)*.3162162;
  s+=(texture(uTex,vUv+uD*3.2308).r+texture(uTex,vUv-uD*3.2308).r)*.0702703; o=vec4(s,0.,0.,1.); }`;
export const fSalsa = `${cab}
in vec2 vUv; in vec2 vW; out vec4 o;
uniform sampler2D uTex,uAlto,uEsfera,uLuz,uForma; uniform vec3 uColor; uniform float uA; uniform vec2 uPx;
float H(vec2 d){ return texture(uTex,vUv+d*uPx).r; }
void main(){
  vec2 b=vec2(vUv.x,(vUv.y*354.-20.)/334.);               // uv de la bola
  float h=H(vec2(0.));
  float dentro=texture(uForma,vec2(b.x,clamp(b.y,.004,.99)*.5)).r; if(b.y<.004) dentro*=smoothstep(-.02,.004,b.y);
  float som=smoothstep(.04,.42,H(vec2(-2.6,-4.6)))*.55*dentro;
  float a=smoothstep(.12,.22,h)*mix(.0,1.,smoothstep(.0,.5,dentro));
  if(max(a,som)<.004) discard;
  vec2 g=vec2(H(vec2(1.,0.))-H(vec2(-1.,0.)),H(vec2(0.,1.))-H(vec2(0.,-1.)));
  vec2 p2=vec2(.0030,.0036); vec2 bl=vec2(b.x,clamp(b.y,.01,.99)*.25);
  vec2 rel=vec2(texture(uLuz,bl+vec2(p2.x,0.)).r-texture(uLuz,bl-vec2(p2.x,0.)).r,texture(uLuz,bl+vec2(0.,p2.y*.25)).r-texture(uLuz,bl-vec2(0.,p2.y*.25)).r);
  vec3 n=texture(uAlto,clamp(b,.01,.99)).xyz;
  n.xy=n.xy*.8+vec2(-g.x,g.y)*5.2+vec2(rel.x,-rel.y)*.012; n=normalize(n);
  vec3 e=texture(uEsfera,vec2(.5+n.x*.47,.5-n.y*.47)).rgb; e*=e;
  float grueso=clamp(h,0.,1.1);
  // donde es delgada deja pasar la luz; donde es gruesa el color se concentra
  vec3 c=pow(uColor,vec3(2.2)); c=pow(c,vec3(mix(.66,1.12,grueso)));
  float frente=clamp(n.z,0.,1.);
  vec3 r=c*(.22+1.35*e.r)*mix(.55,1.12,frente);
  r+=pow(uColor,vec3(1.5))*.16*smoothstep(.25,.9,h)*(1.-e.r); // luz que atraviesa el líquido
  r+=vec3(1.,.985,.96)*(max(0.,e.g-.03)*.85+max(0.,e.b-.14)*.62+pow(1.-frente,4.)*.03);
  r=pow(clamp(r,0.,1.),vec3(1./2.2));
  float cubre=a*mix(.86,1.,smoothstep(.2,.6,h));
  float so=som*(1.-cubre);
  vec3 cs=vec3(.16,.07,.04);
  o=vec4(r*cubre+cs*so,cubre+so)*uA; gl_FragDepth=0.; }`;

// ── Toppings: piezas 3D repetidas ──
export const vPieza = `${cab}${camara}${bolaT}
in vec3 aP; in vec3 aN; in vec3 aC; in vec4 iP; in vec4 iR; in vec4 iC; // iP: x,y,z,tamaño · iR: giro · iC: tinte, alfa
uniform float uZ; out vec3 vN; out vec3 vC; out float vA;
vec3 gira(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ vec3 p=gira(iR,aP)*iP.w; vN=gira(iR,aN); vC=aC*iC.rgb; vA=iC.a;
  gl_Position=proyecta(deforma(vec2(iP.x+p.x,iP.y-p.y)),uZ+iP.z+p.z); }`;
export const fPieza = `${cab}
in vec3 vN; in vec3 vC; in float vA; out vec4 o; uniform sampler2D uEsfera; uniform float uBrillo;
void main(){ vec3 n=normalize(vN); vec3 e=texture(uEsfera,vec2(.5+n.x*.47,.5-n.y*.47)).rgb; e*=e;
  vec3 c=pow(vC,vec3(2.2)); vec3 r=c*(.20+1.55*e.r)+c*c*.14;
  r+=vec3(1.,.98,.95)*(e.b*.30*uBrillo+e.g*.55*uBrillo*uBrillo);
  o=vec4(pow(clamp(r,0.,1.),vec3(1./2.2))*vA,vA); }`;
export const vMancha = `${cab}${camara}${bolaT}
in vec2 aP; in vec4 iP; in vec4 iR; in vec4 iC; out vec2 vQ; out vec2 vL; out float vF; // iR: x,y de apoyo, altura
void main(){ float h=clamp(iR.z/260.,0.,1.); vQ=aP*2.-1.; vF=iC.a*(1.-h)*(1.-h); float r=iP.w*(1.45+h*1.6);
  vL=iR.xy+vec2(.22,.42)*iP.w+vQ*r; gl_Position=proyecta(deforma(vL),0.); }`;
export const fMancha = `${cab}
in vec2 vQ; in vec2 vL; in float vF; out vec4 o; uniform sampler2D uForma;
void main(){ vec2 b=(vL+vec2(670.,1096.))/vec2(1340.,1114.); if(b.y<0.||b.y>1.) discard;
  float a=texture(uForma,vec2(b.x,b.y*.5)).r*vF*.5*smoothstep(1.,.2,length(vQ)); o=vec4(vec3(.17,.08,.05)*a,a); gl_FragDepth=0.; }`;
