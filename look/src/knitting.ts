// Breipatronen voor truien, mantels en kousen: het paard en de Martinitoren van Groningen, sterren en strepen.
// Eigen tekeningen, steek voor steek; een # is een steek in de tweede kleur.
const HORSE = ['............##....', '...........####...', '..........######..', '.........####.##..', '#.......#####.....', '##.##########.....', '#.###########.....', '#.############....', '#.##########.##...', '..###....###..##..', '..##.#....##......', '.##..#....##......', '.#...##...##......', '.##...#...###.....'];
const TOWER = ['....#....', '....#....', '...###...', '...#.#...', '..#####..', '...#.#...', '..#####..', '..##.##..', '..##.##..', '.#######.', '.##.#.##.', '.##.#.##.', '.##.#.##.', '#########', '###...###', '###...###'];
const STAR = ['.#...#...#.', '..#..#..#..', '...#.#.#...', '....###....', '.#########.', '....###....', '...#.#.#...', '..#..#..#..', '.#...#...#.'];
const chart = (name: string, rows: string[]) => `const int ${name}[${rows.length}]=int[${rows.length}](${[...rows].reverse().map((r) => [...r].reduce((a, c, i) => a + (c === '#' ? 1 << i : 0), 0)).join(',')});
int ${name}At(ivec2 c,int per){ int x=((c.x%per)+per)%per; return c.y<0||c.y>=${rows.length}||x>=${rows[0].length}?0:(${name}[c.y]>>x)&1; }`;

/** knitwear(motief, kleur, plek in rusthouding, normaal): motief volgt MOTIFS in character-body.ts. Ver weg vervaagt het patroon naar het gemiddelde. */
export const KNIT_GLSL = /* glsl */ `
${chart('HORSE', HORSE)}
${chart('TOWER', TOWER)}
${chart('STAR', STAR)}
float knitStitch(vec2 p){ float x=fract(p.x)-.5,y=fract(p.y+abs(x)*1.1)-.5,a=1.-smoothstep(.0,.5,abs(abs(x)-.24)*2.); return a*(1.-3.2*y*y); }
int knitBand(ivec2 c,int y){ int d=c.y-y; return d==0||d==3?2:d==1?(c.x&1):d==2?((c.x+1)&1):0; }
vec3 knitwear(int m,vec3 base,vec3 r,vec3 n){
  const float ST=.0105; vec2 d=vec2(abs(r.x)-.176,r.y-1.405); float s=dot(d,vec2(.5646,-.8253)),q=dot(d,vec2(.8253,.5646)); bool arm=r.y>.5&&abs(r.x)>.185&&abs(q)<.085&&s>.02;
  vec2 uv=arm?vec2(atan(r.z,q)*.052,s):abs(n.x)>.8?r.zy:r.xy; ivec2 c=ivec2(floor(uv/ST)); int w=0,k;
  if(m==1){ // één groot paard op borst en rug
    if(arm){ w=knitBand(c,38); if(c.y>=43||c.y<9) w=1; }
    else { w=c.y<83?1:knitBand(c,84); if(HORSEAt(ivec2(int(floor(uv.x/.0172))*(r.z>0.?1:-1)+9,int(floor(uv.y/.0172))-62),60)>0) w=1; if(c.y>=129) w=c.y>130||(c.x&1)==0?1:0; }
  } else if(m==2){ // rijen paarden
    if(arm){ w=knitBand(c,6); if(c.y>=12&&c.y<26) w=STARAt(ivec2(c.x+5,c.y-14),14); k=knitBand(c,30); if(k>0) w=k; if(c.y>=42) w=c.y%4<2?1:0; }
    else { w=c.y<84?1:knitBand(c,86); if(c.y>=91&&c.y<104) w=((c.x+c.y)&7)==0?1:0; k=knitBand(c,107); if(k>0) w=k; if(HORSEAt(ivec2(c.x+19,c.y-112),20)>0) w=1; k=knitBand(c,127); if(k>0) w=k; if(c.y>=131) w=c.y>132||((c.x+c.y)&1)==0?1:0; }
  } else if(m==3){ // Martinitorens langs de zoom
    if(arm){ w=knitBand(c,38); if(c.y>=43) w=1; }
    else { ivec2 e=ivec2(floor(atan(r.x,r.z)*.2/ST),c.y); w=c.y<57?1:knitBand(e,57); if(TOWERAt(ivec2(e.x,c.y-62),11)>0) w=1; k=knitBand(e,79); if(k>0) w=k; if(c.y>=136) w=c.y%4<2?1:0; }
  } else if(m==4){ // sterren
    if(arm){ w=STARAt(ivec2(c.x+5,c.y%14),13); if(c.y>=42) w=2; }
    else { w=STARAt(ivec2(c.x+5+((c.y/13)&1)*6,c.y%13),13); if(c.y<83) w=2; k=knitBand(c,83); if(k>0) w=k; }
  } else if(m==5) w=c.y%9<3?1:0;
  // Lichte wol krijgt stadsgroen, donkere wol wit met oker.
  bool light=dot(base,vec3(.21,.72,.07))>.3; vec3 A=light?vec3(.004,.102,.040):vec3(.76,.71,.57),B=light?vec3(.004,.102,.040):vec3(.62,.33,.045);
  float far=smoothstep(.5,1.4,length(fwidth(r))*.8/ST); vec3 near=w==1?A:w==2?B:base; base=mix(near,m==0?base:mix(base,A,m==1&&!arm&&c.y>=83&&c.y<129?w==1?.75:.1:w==0?.2:.7),far);
  vec2 z=uv/ST; float f=1.-smoothstep(.35,.9,length(fwidth(r))*.8/ST); return base*(.86+.28*vnoise(uv*90.))*(1.-(1.-knitStitch(z))*.3*f); }`;
