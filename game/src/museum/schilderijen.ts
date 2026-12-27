// Paintings that move. The scene is worked out per brush stroke instead of per pixel, so it stays paint.
import * as THREE from 'three';
import { paintings } from './plan';
import { random } from './textures';

const TILE = 2.6;
/** A sheet of brush strokes that repeats every TILE metres. Every stroke knows its own middle (red, green); blue is the relief of the hairs. */
function strokes(): THREE.CanvasTexture {
  const s = 1024, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d')!, r = random(77); g.fillStyle = 'rgb(128,128,120)'; g.fillRect(0, 0, s, s);
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < (layer ? 7000 : 4600); i++) {
    const x = r() * s, y = r() * s, l = (layer ? 13 : 24) * (0.6 + r()), w = (layer ? 1.7 : 3.2) * (0.7 + r() * 0.7), t = 6.2832 / s, a = Math.sin(x * t + 1) * 0.5 + Math.cos(y * t) * 0.6 + (r() - 0.5) * 0.9, dx = Math.cos(a), dy = Math.sin(a), q = 0.25 * l * (r() - 0.5), e = 0.8 + r() * 0.3, tones = [-2, -1, 0, 1, 2].map((h) => Math.round(70 + r() * 150 + (h === -2 ? -50 : h === 2 ? 35 : 0)));
    for (const X of x < 50 ? [x, x + s] : x > s - 50 ? [x, x - s] : [x]) for (const Y of y < 50 ? [y, y + s] : y > s - 50 ? [y, y - s] : [y]) for (let h = -2; h <= 2; h++) { g.strokeStyle = `rgb(${Math.round((x / s) * 255)},${Math.round((1 - y / s) * 255)},${tones[h + 2]})`; g.lineWidth = w * 1.25; const ox = -dy * h * w, oy = dx * h * w; g.beginPath(); g.moveTo(X - dx * l + ox, Y - dy * l + oy); g.quadraticCurveTo(X + ox - dy * q, Y + oy + dx * q, X + dx * l * e + ox, Y + dy * l + oy); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

const FRAG = /* glsl */ `
uniform sampler2D uBrush; uniform float uTime,uLive,uAspect,uLight,uTile; uniform vec2 uSize; varying vec2 vUv;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float wave(vec2 p){ return vn(p)*.6+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.1; }
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
float box(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h; return max(d.x,d.y); }
float tri(vec2 p,vec2 c,float w,float h){ p-=c; return max(abs(p.x)/w+p.y/h-1.,-p.y/h); }
vec3 pick(float t,vec3 a,vec3 b,vec3 c,vec3 d){ t=clamp(t,0.,1.)*3.; return t<1.?mix(a,b,t):t<2.?mix(b,c,t-1.):mix(c,d,t-2.); }

float person(vec2 p,float k,float up){
  // Someone who dances, one unit high; up lifts the arms.
  float s=sin(k),c=cos(k); vec2 hip=vec2(.05*s,.46),neck=vec2(.02*s,.80); float d=seg(p,hip,neck)-.085; d=min(d,seg(p,hip,vec2(.12+.05*c,.24))-.05); d=min(d,seg(p,vec2(.12+.05*c,.24),vec2(.10,.0))-.04); d=min(d,seg(p,hip,vec2(-.10+.05*c,.24))-.05); d=min(d,seg(p,vec2(-.10+.05*c,.24),vec2(-.12,.0+.05*max(s,0.)))-.04);
  vec2 e=vec2(.20,.80+.16*up*s),f=vec2(-.20,.80-.16*up*s); d=min(d,seg(p,neck-vec2(0.,.03),e)-.035); d=min(d,seg(p,e,e+vec2(.05*c,.18*up+.05*s-.10*(1.-up)))-.03); d=min(d,seg(p,neck-vec2(0.,.03),f)-.035); d=min(d,seg(p,f,f+vec2(.05*c,.18*up-.05*s-.10*(1.-up)))-.03); return min(d,length(p-neck-vec2(.01*s,.13))-.075); }

vec3 brixton(vec2 p,float t){
  float hor=.20; float n=wave(vec2(p.x*1.4-t*.04,p.y*2.6)); vec3 c=pick(p.y*1.05+(n-.5)*.7,vec3(.52,.44,.66),vec3(.26,.32,.62),vec3(.10,.16,.44),vec3(.04,.06,.24)); vec2 m=p-vec2(.34,.80); float md=length(m); c+=vec3(.45,.40,.22)*exp(-md*8.); if(md<.065) c=vec3(1.,.95,.74);
  for(int i=0;i<16;i++){ float k=float(i); vec2 s=vec2(h1(k)*uAspect,.60+.38*h1(k+20.)); if(length(p-s)<.006+.004*sin(t*3.+k*4.)) c=vec3(1.,.95,.75); }
  // A terrace that runs away down the hill, with a chimney on every wall.
  float w=.305,i=floor(p.x/w),f=fract(p.x/w),base=hor+.018*i,top=base+.40; vec3 brick=pick(h1(i*1.7+2.),vec3(.50,.20,.16),vec3(.62,.30,.20),vec3(.42,.18,.22),vec3(.56,.36,.26)); float roof=top+.09-.17*max(0.,abs(f-.5)-.32); 
  if(abs(f-.02)<.09||abs(f-1.02)<.09){ if(p.y<top+.20&&p.y>top) c=brick*.8; if(p.y<top+.235&&p.y>top+.20&&fract(f*18.)<.5) c=vec3(.75,.42,.26); }
  if(p.y<roof) c=vec3(.88,.91,.99)-.16*step(.5,fract(p.y*40.))*step(top+.02,roof-.01); if(p.y<top){ c=brick*(.82+.3*vn(vec2(p.x*30.,p.y*60.))); float mine=step(abs(i-2.),.1);
    for(int k=0;k<2;k++){ float x=k==0?.29:.71; vec2 q=vec2((f-x)*w,p.y-base-.29); if(abs(q.x)<.040&&abs(q.y)<.062) c=vec3(.95,.93,.88); if(abs(q.x)<.031&&abs(q.y)<.052){ float on=k==1?mine:step(.72,h1(i*3.+float(k))); c=on>.5?vec3(1.,.82,.36):vec3(.10,.14,.32); if(on>.5&&k==1&&mine>.5){ float r=length(q-vec2(.006*sin(t*2.),-.022)); if(r<.015||(abs(q.x-.006*sin(t*2.))<.022&&q.y<-.034)) c=vec3(.18,.08,.12); } } if(abs(q.x)<.002&&abs(q.y)<.055) c=vec3(.95,.93,.88); }
    vec2 q=vec2((f-.30)*w,p.y-base-.10); if(abs(q.x)<.058&&abs(q.y)<.075) c=vec3(.95,.93,.88); if(abs(q.x)<.050&&abs(q.y)<.066) c=h1(i*5.+1.)>.45?vec3(1.,.74,.34):vec3(.12,.16,.32); if(abs(abs(q.x)-.018)<.002&&abs(q.y)<.07) c=vec3(.95,.93,.88); q=vec2((f-.74)*w,p.y-base-.085); if(abs(q.x)<.036&&q.y<.075) c=vec3(.95,.93,.88); if(abs(q.x)<.029&&q.y<.066) c=pick(h1(i+8.),vec3(.10,.32,.28),vec3(.62,.14,.14),vec3(.14,.22,.46),vec3(.85,.62,.20)); }
  if(p.y<base){ float y=(base-p.y)/base; c=pick(wave(vec2(p.x*3.,y*6.))*1.2-.1,vec3(.34,.38,.62),vec3(.58,.62,.82),vec3(.82,.86,.96),vec3(.97,.97,1.)); }
  vec2 l=p-vec2(1.30,.06); if(l.y>0.&&l.y<.42&&abs(l.x)<.007) c=vec3(.08,.08,.14); float g=length(l-vec2(0.,.45)); c+=vec3(.75,.48,.16)*exp(-g*9.)*(.9+.1*sin(t*9.)); if(g<.026) c=vec3(1.,.93,.65);
  // Snow, and a radio song that rises out of the lit window like a comet.
  float a=fract(t*.10); vec2 k0=vec2(2.71*w,base+.31),k1=vec2(uAspect+.1,1.05); vec2 h=mix(k0,k1,a)+vec2(0.,.16*sin(a*3.14159)); for(int k=0;k<7;k++){ float b=max(0.,a-.022*float(k)); vec2 q=mix(k0,k1,b)+vec2(0.,.16*sin(b*3.14159)); if(length(p-q)<.017*(1.-float(k)/8.)*smoothstep(0.,.1,a)) c=k==0?vec3(1.,.97,.8):vec3(1.,.66,.26); }
  for(int k=0;k<2;k++){ float z=10.+float(k)*7.; vec2 q=p*z+vec2(sin(t*.5+float(k)+p.y*3.)*.5,t*(.8+.3*float(k))); vec2 j=floor(q); if(length(fract(q)-.25-.5*vec2(h2(j),h2(j+9.)))<.08&&h2(j*1.3)>.55) c=vec3(.97,.98,1.); } return c; }

vec3 adrift(vec2 p,float t){
  float n=wave(p*2.2+vec2(t*.02,0.)); vec3 c=pick(n*1.1-.1,vec3(.02,.03,.12),vec3(.05,.07,.26),vec3(.14,.10,.36),vec3(.34,.16,.44)); vec2 g=floor(p*26.); if(h2(g)>.955&&length(fract(p*26.)-.5)<.30+.12*sin(t*2.+h2(g+4.)*20.)) c=vec3(1.,.96,.82);
  vec2 e=p-vec2(1.55,-1.72); float r=length(e); c+=vec3(.12,.36,.75)*exp(-max(0.,r-2.08)*13.); if(r<2.08){ float a=atan(e.x,e.y)*2.1-t*.035; float d=r*2.3; float l=wave(vec2(a*2.2,d*2.2)); float cl=wave(vec2(a*3.4+t*.05,d*5.+2.)); c=pick(l*1.5-.3,vec3(.05,.20,.50),vec3(.10,.40,.70),vec3(.26,.52,.34),vec3(.74,.66,.38)); c=mix(c,vec3(.97,.98,1.),smoothstep(.52,.62,cl)); c*=.35+.75*smoothstep(1.55,2.05,r); c=mix(c,vec3(.55,.82,1.),smoothstep(2.02,2.08,r)*.7); }
  vec2 mo=p-vec2(.44,.72); if(length(mo)<.125){ c=vec3(.86,.84,.78)-.26*step(.56,wave(mo*13.+4.)); c*=.45+.7*smoothstep(-.14,.12,mo.x+mo.y*.6); }
  // The capsule, a line, and someone who has let go.
  vec2 s=p-vec2(2.08,.70+.008*sin(t*.5)); float a=-.35; s=mat2(cos(a),sin(a),-sin(a),cos(a))*s; vec2 at=vec2(1.27+.05*sin(t*.23),.56+.05*sin(t*.31+1.)); vec2 q=p-at; for(int i=0;i<18;i++){ float k=float(i)/18.; vec2 b=mix(vec2(1.95,.65),at,k)+vec2(0.,-.13*sin(k*3.1416)+.02*sin(k*14.+t*.8)); if(length(p-b)<.0085) c=vec3(.93,.90,.82); }
  if(box(s,vec2(0.,0.),vec2(.105,.075))<0.) c=mix(vec3(.45,.46,.56),vec3(.95,.93,.88),smoothstep(-.075,.06,s.y)); if(abs(fract(s.x*14.)-.5)<.08&&box(s,vec2(0.),vec2(.105,.075))<0.) c*=.75; if(s.x<-.10&&s.x>-.20&&abs(s.y)<.075-.55*(-s.x-.10)) c=mix(vec3(.62,.30,.14),vec3(.98,.70,.30),smoothstep(-.05,.05,s.y)); if(length(s-vec2(-.05,.02))<.022) c=vec3(1.,.90,.50); if(s.x>.10&&s.x<.15&&abs(s.y)<.03+.6*(s.x-.10)) c=vec3(.34,.34,.44); for(int k=0;k<2;k++){ float y=k==0?.135:-.135; if(box(s,vec2(.02,y),vec2(.045,.055))<0.) c=mix(vec3(.10,.18,.52),vec3(.30,.50,.90),step(.5,fract(s.y*40.))); }
  float w=.5*sin(t*.27)+t*.10; q=mat2(cos(w),sin(w),-sin(w),cos(w))*q/.30; float d=seg(q,vec2(0.,-.10),vec2(0.,.22))-.17; vec3 suit=vec3(.95,.93,.88); if(seg(q,vec2(-.12,-.05),vec2(-.12,.24))<.13) c=vec3(.62,.63,.70); float sw=.08*sin(t*.9); d=min(d,seg(q,vec2(.05,-.20),vec2(.16+sw,-.48))-.085); d=min(d,seg(q,vec2(.16+sw,-.48),vec2(.05+sw,-.74))-.075); d=min(d,seg(q,vec2(-.04,-.20),vec2(-.10-sw,-.52))-.085); d=min(d,seg(q,vec2(-.10-sw,-.52),vec2(-.24-sw,-.74))-.075); d=min(d,seg(q,vec2(.06,.26),vec2(.36,.36+sw))-.07); d=min(d,seg(q,vec2(.36,.36+sw),vec2(.56,.56+sw*2.))-.06); d=min(d,seg(q,vec2(-.04,.26),vec2(-.32,.10-sw))-.07); d=min(d,seg(q,vec2(-.32,.10-sw),vec2(-.52,.22-sw))-.06);
  if(d<0.) c=suit*(.62+.45*smoothstep(-.5,.5,q.x+q.y)); if(d<0.&&abs(q.y-.02)<.03) c=vec3(.90,.32,.14); float he=length(q-vec2(.02,.52)); if(he<.20) c=suit*(.7+.3*smoothstep(-.2,.2,q.y-.52)); if(length((q-vec2(.07,.52))*vec2(1.,1.1))<.14) c=mix(vec3(.80,.42,.10),vec3(1.,.90,.52),smoothstep(-.10,.12,q.x+q.y-.55)); return c; }

vec3 visitor(vec2 p,float t){
  float n=wave(vec2(p.x*1.6+t*.06,p.y*2.4-t*.03)); vec3 c=pick(p.y*.9+(n-.45)*.8,vec3(.95,.36,.20),vec3(.72,.12,.34),vec3(.32,.08,.42),vec3(.10,.04,.26)); vec2 o=vec2(uAspect*.5,.74+.018*sin(t*1.1)); vec2 q=p-o; float sway=.05*sin(t*.5); q=mat2(cos(sway),sin(sway),-sin(sway),cos(sway))*q;
  for(int i=0;i<5;i++){ float k=float(i)-2.; float a=k*.33+.10*sin(t*.7+k*2.); vec2 b=vec2(-q.y,q.x); float w=abs(b.y-b.x*tan(a)); if(b.x>0.&&w<.02+b.x*.085) c=mix(c,k==0.?vec3(1.,.95,.70):pick(fract(k*.29+.4),vec3(1.,.74,.24),vec3(.25,.82,.78),vec3(1.,.42,.56),vec3(.98,.88,.52)),.58*(1.-b.x*.55)); }
  // The ship: a saucer with lamps that run around.
  if(length((q-vec2(0.,.035))*vec2(1.,1.15))<.115&&q.y>.02) c=mix(vec3(.16,.60,.66),vec3(.80,.98,.92),smoothstep(-.1,.1,q.x+q.y)); float sa=length(q*vec2(1.,3.7)); if(sa<.36) c=mix(vec3(.34,.28,.48),vec3(.96,.92,.98),smoothstep(-.07,.07,q.y+q.x*.1)); if(sa<.36&&abs(q.y+.012)<.020){ float l=fract(q.x*11.+t*.8); c=l<.5?vec3(1.,.86,.30):vec3(.86,.24,.20); }
  float fl=.25; vec2 m=p-vec2(uAspect*.5,fl); if(p.y<fl+.03&&abs(m.x)<.46) c=mix(vec3(.24,.05,.16),vec3(.98,.70,.36),smoothstep(.40,.0,abs(m.x))*.8); if(length(m*vec2(1.,5.)-vec2(0.,.17))<.17) c=vec3(1.,.95,.72);
  // Whoever has just stepped out has five points and no face.
  float s=.105+.007*sin(t*3.); vec2 v=m-vec2(0.,.165+.012*abs(sin(t*3.))); float a=atan(v.x,v.y)+.12*sin(t*1.5),k5=1.25664; a=abs(mod(a+k5*.5,k5)-k5*.5); float r=length(v)*(cos(a)+sin(a)*1.38); if(r<s) c=mix(vec3(1.,.66,.16),vec3(1.,.96,.66),step(v.x*.8,v.y)); if(abs(m.x-.135)<.004&&m.y>.03&&m.y<.20) c=vec3(.10,.04,.12); if(length(m-vec2(.13,.205))<.012) c=vec3(.10,.04,.12);
  for(int i=0;i<34;i++){ float k=float(i),row=floor(k/17.),x=(mod(k,17.)+.5*row)/16.5*uAspect; float y=.115-.075*row+.022*h1(k)+.022*abs(sin(t*3.+k*1.7)); vec2 b=p-vec2(x,y); vec3 dark=mix(vec3(.16,.05,.20),vec3(.06,.02,.12),row); if(length(b*vec2(1.,.9))<.036||(b.y<-.02&&abs(b.x)<.062-.2*max(0.,b.y+.07))) c=dark; if(h1(k+3.)>.35){ float dx=.05*(h1(k+9.)>.5?1.:-1.); if(seg(b,vec2(dx,-.05),vec2(dx*1.15,.085+.02*sin(t*3.+k)))<.012) c=dark; } } return c; }

vec3 berlin(vec2 p,float t){
  float hor=.24; float n=wave(vec2(p.x*1.3+t*.05,p.y*3.)); vec3 c=pick(p.y*1.0+(n-.5)*.9,vec3(.86,.62,.44),vec3(.50,.46,.60),vec3(.20,.26,.46),vec3(.08,.10,.24));
  // The television tower and the blocks on the other side.
  vec2 v=p-vec2(1.13,hor); if(abs(v.x)<.012*(1.-v.y*.9)&&v.y>0.&&v.y<.52) c=vec3(.36,.38,.50); if(length(v-vec2(0.,.52))<.036) c=mix(vec3(.40,.42,.54),vec3(.96,.88,.74),step(0.,v.x+v.y-.52)); if(abs(v.x)<.0045&&v.y>.52&&v.y<.70) c=fract(v.y*24.)<.5?vec3(.85,.20,.16):vec3(.95,.92,.88);
  float i=floor(p.x*6.2),f=fract(p.x*6.2),h=hor+.13+.15*h1(i+4.); if(p.y<h&&p.y>hor){ c=pick(h1(i*2.3),vec3(.24,.22,.34),vec3(.36,.30,.36),vec3(.18,.22,.34),vec3(.42,.34,.32)); vec2 w=fract(vec2(f*5.,(p.y-hor)*26.)); if(w.x>.25&&w.x<.75&&w.y>.3&&w.y<.75) c=h2(vec2(i*5.+floor(f*5.),floor((p.y-hor)*26.)+floor(t*.2)*0.))>.62?vec3(1.,.82,.42):vec3(.11,.12,.22); }
  // A watchtower whose light sweeps over the empty strip.
  vec2 q=p-vec2(.36,hor); if(abs(q.x)<.020&&q.y>0.&&q.y<.30) c=vec3(.28,.28,.36); if(box(q,vec2(0.,.33),vec2(.055,.042))<0.) c=q.y>.315&&q.y<.355?vec3(1.,.90,.55):vec3(.22,.22,.30); vec2 b=p-vec2(.36,hor+.335); float a=-.35-.55*(.5+.5*sin(t*.45)); vec2 d=vec2(cos(a),sin(a)); float l=dot(b,d); if(l>.05&&abs(dot(b,vec2(-d.y,d.x)))<.015+l*.09) c=mix(c,vec3(1.,.95,.72),.55*(1.-l*.55));
  // The Wall, with paint on this side.
  float top=hor+.015; if(p.y<top+.014&&p.y>top-.012) c=vec3(.80,.79,.77); if(p.y<=top-.012&&p.y>.07){ c=mix(vec3(.72,.70,.68),vec3(.56,.55,.56),vn(vec2(p.x*9.,p.y*12.))); if(fract(p.x*3.2)<.018) c*=.7; vec2 g=vec2(p.x,p.y); for(int k=0;k<7;k++){ float z=float(k); vec2 o=g-vec2(.12+z*.23,.145+.03*h1(z)); vec3 paint=pick(h1(z*3.1+1.),vec3(.90,.18,.16),vec3(.10,.52,.68),vec3(.98,.74,.10),vec3(.24,.62,.34)); float r=length(o*vec2(1.,1.3)); float show=smoothstep(z*.9,z*.9+1.2,mod(t,26.)); if(k%3==0?abs(r-.042)<.012:k%3==1?(abs(o.y-.03*sin(o.x*60.))<.011&&abs(o.x)<.085):max(abs(o.x)+abs(o.y),0.)<.055) c=mix(c,paint,show); } }
  if(p.y<=.07) c=pick(wave(vec2(p.x*4.,p.y*20.))*1.2-.1,vec3(.16,.14,.24),vec3(.34,.28,.38),vec3(.62,.46,.44),vec3(.94,.76,.52));
  // The elevated train comes past in front.
  float y0=.50; if(abs(p.y-y0)<.012) c=vec3(.12,.20,.20); if(p.y<y0&&p.y>.03&&abs(fract(p.x*1.9+.2)-.5)<.018) c=vec3(.12,.20,.20); if(p.y<y0&&p.y>y0-.05){ float k=abs(fract(p.x*1.9+.2)-.5); if(k<.018+(.05-(y0-p.y))*0.+(p.y-y0+.05)*1.2&&k>(p.y-y0+.05)*1.2-.01) c=vec3(.12,.20,.20); } float tr=p.x-(mod(t*.28,3.6)-1.2); if(tr>0.&&tr<.95&&p.y>y0+.012&&p.y<y0+.125){ c=vec3(.96,.72,.10); float k=fract(tr*8.4); if(p.y>y0+.055&&p.y<y0+.100&&k>.16&&k<.84) c=vec3(1.,.95,.76)-.6*vec3(.8,.9,.7)*step(length(vec2((k-.5)*.12,p.y-y0-.062)),.022)*step(.4,h1(floor(tr*8.4))); if(fract(tr*2.1)<.012) c=vec3(.2,.15,.1); } return c; }

vec3 dancing(vec2 p,float t){
  float hor=.40; vec2 o=vec2(uAspect*.5,.76); float n=wave(vec2(p.x*2.,p.y*3.+t*.04)); vec3 c=pick(p.y*.8+(n-.5)*.6,vec3(.18,.24,.62),vec3(.10,.16,.48),vec3(.08,.08,.34),vec3(.05,.04,.20)); 
  for(int i=0;i<9;i++){ float a=float(i)*.698+t*.22; vec2 q=p-o; float l=length(q),d=abs(atan(sin(atan(q.y,q.x)-a),cos(atan(q.y,q.x)-a))); if(d<.075) c=mix(c,pick(h1(float(i)*3.3),vec3(1.,.62,.24),vec3(1.,.40,.50),vec3(.36,.84,.84),vec3(1.,.90,.60)),.42*smoothstep(1.2,.1,l)); }
  if(p.y<hor){ float z=.16/(hor-p.y+.045); vec2 g=vec2((p.x-uAspect*.5)*z*4.2,z*5.); vec2 i=floor(g); float b=h2(i+floor(t*1.6)*3.); c=pick(b,vec3(.90,.22,.30),vec3(1.,.70,.22),vec3(.20,.60,.72),vec3(.98,.92,.74)); c=mix(vec3(.16,.10,.34),c,.25+.75*step(.42,h2(i*1.7+floor(t*1.6)))); vec2 e=abs(fract(g)-.5); if(max(e.x,e.y)>.46) c=vec3(.10,.06,.24); c*=.62+.5*(hor-p.y)/hor; }
  for(int i=0;i<22;i++){ float a=float(i)*2.4+t*.35,r=.30+.75*h1(float(i)); vec2 q=p-o-vec2(cos(a)*r,sin(a)*r*.7); if(length(q*vec2(1.,1.4))<.019) c=mix(c,vec3(1.,.97,.86),.8); }
  if(abs(p.x-o.x)<.003&&p.y>o.y) c=vec3(.7); vec2 q=p-o; float r=length(q); if(r<.150){ float la=floor(asin(q.y/.151)*7.),lo=floor((asin(clamp(q.x/sqrt(max(1e-4,.0228-q.y*q.y)),-1.,1.))+t*.35)*6.); float b=h2(vec2(lo,la)); c=pick(b,vec3(.30,.36,.62),vec3(.62,.70,.88),vec3(.96,.96,1.),vec3(1.,.82,.56)); c*=.55+.6*smoothstep(-.15,.12,q.x+q.y); } c+=vec3(.5,.5,.6)*exp(-max(0.,r-.15)*16.)*.35;
  for(int i=0;i<9;i++){ float k=float(i),dep=mod(k*.41,1.); float sc=.26+.30*dep,y=.30-.27*dep,x=(k+.5)/9.*uAspect+.03*sin(t*.8+k*2.); vec2 b=(p-vec2(x,y))/sc; if(abs(b.x)>.45||b.y<-.1||b.y>1.2) continue; float d=person(b,t*3.2+k*1.9,step(.35,h1(k+2.))); if(d<0.){ c=pick(h1(k*4.7),vec3(.94,.30,.22),vec3(.98,.74,.26),vec3(.18,.62,.62),vec3(.96,.92,.84)); if(b.y>.86) c=vec3(.30,.14,.14); else if(b.y<.45) c*=.55; c*=.72+.5*step(0.,b.x*sin(k)+.02); } } return c; }

vec3 darkSun(vec2 p,float t){
  vec2 q=p-vec2(uAspect*.5,.745); float r=length(q),a=atan(q.y,q.x); float s=wave(vec2(a*1.6+log(r+.12)*3.2-t*.16,r*5.)); vec3 c=pick(s*1.35-.2,vec3(.03,.04,.16),vec3(.07,.12,.34),vec3(.16,.26,.52),vec3(.62,.46,.42)); float ray=.5+.5*vn(vec2(a*7.+3.,t*.25)); c+=vec3(1.,.72,.36)*exp(-max(0.,r-.12)*(15.-6.*ray))*.80; if(r<.125) c=vec3(1.,.95,.80); if(r<.117) c=vec3(.03,.02,.06);
  float y=p.y/.66; float w=y>1.05?0.:p.y<.27?.092:p.y<.38?.078:p.y<.455?.058:p.y<.505?.035:p.y<.53?.043:max(0.,.018*(1.-(p.y-.53)/.09)); float x=p.x-uAspect*.5; if(abs(x)<w){ float l=1.-abs(x)/w; c=mix(vec3(.10,.09,.22),vec3(.34,.26,.36),l*.6+.2*vn(p*vec2(30.,60.))); if(abs(x)>w*.86) c=vec3(1.,.72,.42); float wx=abs(abs(x)-w*.46); float fl=p.y<.27?fract((p.y-.07)/.20):p.y<.38?fract((p.y-.28)/.10):0.; if(wx<w*.17&&fl>.16&&fl<.80&&p.y>.09) c=vec3(.05,.04,.14); if(p.y>.455&&p.y<.505&&wx<w*.3) c=vec3(1.,.80,.46); }
  for(int i=0;i<3;i++){ float h=i==0?.27:i==1?.38:.455,z=i==0?.103:i==1?.088:.068; if(abs(p.y-h)<.006&&abs(x)<z) c=vec3(.95,.93,1.); }
  float roof=.13+.07*abs(sin(p.x*13.))+.03*h1(floor(p.x*8.)); if(p.y<roof){ c=vec3(.72,.76,.92); if(p.y<roof-.03){ c=pick(h1(floor(p.x*8.)+4.),vec3(.20,.10,.18),vec3(.12,.12,.26),vec3(.28,.16,.18),vec3(.16,.12,.24)); if(h2(floor(p*vec2(26.,22.)))>.50) c=vec3(1.,.78,.36); } }
  for(int l=0;l<3;l++){ float k=float(l),z=9.+k*6.; vec2 g=p*z+vec2(sin(t*.6+k+p.y*3.)*.6,t*(.8+.3*k)); vec2 i=floor(g); vec2 o=vec2(h2(i+k),h2(i+k+9.))*.6+.2; if(length(fract(g)-o)<.07+.03*k&&h2(i*1.3)>.62&&r>.13) c=mix(c,vec3(.96,.96,1.),.85); } return c; }

void main(){
  vec2 m0=vUv*uSize,q=m0/uTile; vec3 b=texture2D(uBrush,q).rgb; vec2 o=b.rg-fract(q); o-=floor(o+.5); float px=max(fwidth(q.x),fwidth(q.y))*1024.; o*=step(abs(o.x)+abs(o.y),.09)*(1.-smoothstep(1.6,3.2,px)); vec2 p=(m0+o*uTile)/uSize.y; float t=uTime;
  vec3 c=SCENE(p,t);
  // Every stroke a slightly different mix from the palette, and light over the ridges of the paint.
  float m=h2(floor(b.rg*255.)); c*=.86+.28*m; c+=(vec3(h1(m*7.),h1(m*13.),h1(m*19.))-.5)*.10; vec2 e=vec2(dFdx(b.b),dFdy(b.b)); c*=.80+.42*b.b; float rl=clamp(1.-(e.x*.5-e.y)*1.1,.72,1.3); c*=rl;
  float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g)*vec3(1.04,1.,.92),c,.62+.38*uLive); c=max(c,0.); c=c*c*uLight*(.80+.25*uLive); float ed=smoothstep(0.,.02,min(min(vUv.x,1.-vUv.x)*uAspect,min(vUv.y,1.-vUv.y))); gl_FragColor=vec4(c*mix(.55,1.,ed),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SCENES = ['brixton', 'adrift', 'visitor', 'berlin', 'dancing', 'darkSun'];

export class LivingPaintings {
  readonly object = new THREE.Group();
  private readonly brush = strokes(); private readonly list: { mesh: THREE.Mesh; u: Record<string, THREE.IUniform>; live: number }[] = [];
  constructor() {
    this.object.name = 'levende schilderijen';
    for (const p of paintings) {
      const u = { uBrush: { value: this.brush }, uTime: { value: 6 + p.scene * 3 }, uLive: { value: 0 }, uAspect: { value: p.w / p.h }, uTile: { value: TILE }, uSize: { value: new THREE.Vector2(p.w, p.h) }, uLight: { value: 1.25 } };
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.ShaderMaterial({ defines: { SCENE: SCENES[p.scene] }, uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: FRAG }));
      m.position.set(p.x + p.nx * 0.06, 2.15, p.z + p.nz * 0.06); m.rotation.y = Math.atan2(p.nx, p.nz); this.object.add(m); this.list.push({ mesh: m, u, live: 0 });
    }
  }
  /** How awake each painting is, 0..1: it lives while the player is near and stops when they leave. */
  update(dt: number, p: THREE.Vector3, awake = false) {
    paintings.forEach((q, i) => {
      const s = (p.x - q.x) * q.nz + (p.z - q.z) * -q.nx, front = (p.x - q.x) * q.nx + (p.z - q.z) * q.nz, d = Math.hypot(Math.max(0, Math.abs(s) - q.w / 2), front), want = awake ? 1 : THREE.MathUtils.smoothstep(8.4 - d, 0, 3.6), o = this.list[i];
      o.live += (want - o.live) * (awake ? 1 : Math.min(1, dt * 1.6)); o.u.uLive.value = o.live; o.u.uTime.value += dt * o.live * 1.15;
    });
  }
  dispose() { for (const o of this.list) { o.mesh.geometry.dispose(); (o.mesh.material as THREE.Material).dispose(); } this.brush.dispose(); }
}
