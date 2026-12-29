/* © 2026 nkeikon. All rights reserved. Made with help from Claude. */
/* Backyard wind fish. Plain JavaScript, no build step. */
'use strict';

/* ===== Stations: to add one, add one line here. =====
   start: 'sock' shows a gray windsock until it has a reading, 'dot' shows a dot.
   side:  'left' puts the label on the left of the point (otherwise it goes right). */
const STATIONS = [
  { id: 'KCABETHE22', name: 'Station 22',       lat: 38.017, lon: -121.629, start: 'sock' },
  { id: 'KCABETHE36', name: 'Station 36',       lat: 38.013, lon: -121.634, start: 'sock', side: 'left' },
  { id: 'KCABETHE38', name: 'North Willow',     lat: 38.041, lon: -121.631, start: 'dot' },
  { id: 'KCABETHE35', name: 'Piper Rd',         lat: 38.030, lon: -121.622, start: 'dot' },
  { id: 'KCAOAKLE78', name: 'Sandmound',        lat: 37.997, lon: -121.625, start: 'dot' },
  { id: 'KCAOAKLE96', name: 'Hotel California', lat: 37.988, lon: -121.632, start: 'dot' },
];
const STATION_PAGE = 'https://www.wunderground.com/dashboard/pws/';

/* ===== Settings ===== */
// The last few readings, newest first. ("/latest" sometimes sends a blank copy of a
// reading that the list has in full, so the page reads the list instead.)
const BYRON_URL = 'https://api.weather.gov/stations/KC83/observations?limit=6';
const BYRON_EVERY = 5 * 60 * 1000;
const BYRON_SPOT = { name: 'Byron Airport', lat: 37.8276, lon: -121.6244 };   // from api.weather.gov/stations/KC83
const MAPLIBRE = 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.21.0/dist/maplibre-gl.mjs';
const STREET = 'https://tiles.openfreemap.org/styles/liberty';
const SATELLITE = {
  version: 8,
  sources: { usgs: {
    type: 'raster', tileSize: 256, maxzoom: 16,
    tiles: ['https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'USDA, USGS The National Map: Orthoimagery',
  } },
  layers: [{ id: 'usgs', type: 'raster', source: 'usgs' }],
};
const EXAMPLE_MPH = 7;
const OPEN_ZOOM_IN = 2;     // open this many zoom levels closer than "all six stations fit"
const OLD_MS = 2 * 60 * 60 * 1000;
// Finds a city and its wind, anywhere in the world. Free for sites that don't earn money; the page must name it.
const CITY_URL = 'https://geocoding-api.open-meteo.com/v1/search?count=20&language=en&format=json&name=';
const WIND_URL = 'https://api.open-meteo.com/v1/forecast?current=wind_speed_10m,wind_gusts_10m,wind_direction_10m&wind_speed_unit=mph';
const CITY_ZOOM = 10.5;     // how close the map goes to a city
const MAX_CITIES = 20;      // most cities to keep; after that the oldest one goes
const CITY_EVERY = 15 * 60 * 1000;
const MAX_PLACES = 6;       // most cities to list when several share a name

/* ===== From the approved animation (Appendix A), plus storm effects that match the messages: roof, shutters, tree, debris, a puppy at the windows, and Eggy the cat ===== */
// Everyday names for the Beaufort levels, so kids can follow them
const names=[[1,'Calm'],[4,'Very light breeze'],[8,'Light breeze'],[13,'Gentle breeze'],[19,'Medium breeze'],[25,'Windy'],[32,'Very windy'],[39,'Strong wind'],[47,'Very strong wind'],[55,'Dangerous wind'],[64,'Storm'],[74,'Violent storm'],[96,'Category 1 hurricane'],[111,'Category 2 hurricane'],[130,'Category 3 hurricane'],[157,'Category 4 hurricane'],[1e9,'Category 5 hurricane']];
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)),cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ramp=(st,w)=>{let i=0;while(i<st.length-2&&w>st[i+1][0])i++;const[a,c]=st[i],[b,d]=st[i+1],t=cl((w-a)/(b-a)),x=hex(c),y=hex(d);return'rgb('+x.map((v,k)=>Math.round(v+(y[k]-v)*t))+')'};
const TOP=[[18,'#74c4ee'],[45,'#8ba3b1'],[74,'#7b8fa0'],[110,'#506173'],[160,'#1a2332']],LOW=[[18,'#cdeefa'],[45,'#c5d1d6'],[74,'#b0bcc3'],[110,'#84929c'],[160,'#465261']],SEA=[[18,'#3f9fc9'],[45,'#4e8799'],[74,'#3f697b'],[160,'#25414f']],FAR=[[18,'#6bbbdc'],[45,'#77a5b3'],[74,'#5d8493'],[160,'#3a5866']];

function scene(g,W,H,w,ph){
 const s=H/430;g.save();g.translate(W-600*s,H-430*s);g.scale(s,s);
 const x0=600-W/s,y0=430-H/s;
 const F=(c,d)=>{g.fillStyle=c;g.fill(new Path2D(d))},S=(c,l,d)=>{g.strokeStyle=c;g.lineWidth=l;g.lineCap=g.lineJoin='round';g.stroke(new Path2D(d))},O=(c,x,y,r)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
 const sky=g.createLinearGradient(0,y0,0,330);sky.addColorStop(0,ramp(TOP,w));sky.addColorStop(1,ramp(LOW,w));g.fillStyle=sky;g.fillRect(x0,y0,W/s,H/s);
 const gray=cl((w-30)/90),n=3+Math.round(gray*3);
 for(let i=0;i<n;i++){const x=((530+i*233+ph*(7+i*2))%(900-x0))+x0-150,y=72+i*53%95,k=1+gray*.7,c=`rgba(${255-gray*165},${255-gray*150},${255-gray*135},${.75})`;g.fillStyle=c;g.beginPath();[[-30,8,22],[0,0,30],[32,8,22]].forEach(q=>{g.moveTo(x+q[0]*k+q[2]*k,y+q[1]);g.arc(x+q[0]*k,y+q[1],q[2]*k,0,7)});g.fill()}
 F(ramp([[18,'#8cc77a'],[74,'#6f9070'],[160,'#40584c']],w),`M${Math.min(0,x0)} 314 L0 316 Q90 302 200 312 T420 308 T600 312 V340 H${Math.min(0,x0)}Z`);
 g.fillStyle=ramp(FAR,w);g.fillRect(x0,326,600-x0,104);
 // water: same level always, only the waves grow
 const A=w<1?0:Math.min(20,.5+w*.13);
 const row=(y,k,a,c,i)=>{g.fillStyle=c;g.beginPath();g.moveTo(x0-5,435);for(let x=x0-5;x<=605;x+=5)g.lineTo(x,y-a*((Math.exp(Math.sin(x*k-ph*(1.1+i*.12)+i*2))-.37)/2.35-.35));g.lineTo(605,435);g.fill();g.fillStyle=`rgba(255,255,255,${.2-i*.065})`;g.fill();
  const f=cl((w-12)/16);for(let m=-3+Math.floor(x0*k/6.283);m<14;m++){const x=(ph*(1.1+i*.12)-i*2+Math.PI/2+2*Math.PI*(m+Math.floor(-ph*(1.1+i*.12)/6.283)))/k;if(x<x0-20||x>620)continue;
   if(f>0){const l=(7+a*1.3)*f;S(`rgba(255,255,255,${.35+.6*f})`,1.5+a*.17,`M${x-l} ${y-a*.42+a*.35} Q${x-l*.2} ${y-a*.8} ${x+l*.7} ${y-a*.4}`)}
   else if(w>=1)S('rgba(213,240,250,.9)',2.5,`M${x-20} ${y+7} q10 -5 20 0 t20 0`);
   if(w>73)for(let d=0;d<3;d++)O('rgba(255,255,255,.7)',x+8+d*9,y-a*.8-3-d*3,1.6)}};
 const sea=ramp(SEA,w);if(x0>46)fishing(g,x0,w,ph);row(345,.075,A*.55,sea,0);row(364,.058,A*.8,sea,1);if(x0<=46)fishing(g,x0,w,ph);row(386,.046,A,sea,2);
 F(ramp([[18,'#3d8545'],[160,'#1f4a31']],w),'M140 396 C180 366 232 354 300 354 H600 V408 C470 414 250 412 140 396Z');F(ramp([[18,'#56a555'],[74,'#4a8a50'],[160,'#2f603c']],w),'M146 391 C184 364 234 354 300 354 H600 V398 C470 404 252 403 146 391Z');
 row(416,.042,Math.min(A,9),sea,3);
 // house
 F('rgba(0,0,0,.14)','M352 370 H532 L570 384 H384Z');F('#fff3dc','M352 266h180v104h-180z');F('#e6cfa9','M492 266h40v104h-40z');roof(F,S,w);F('#1d5d80','M428 310h34v60h-34z');O('#ffd23f',455,341,3);
 const win='M372 294h34v32h-34zM482 294h34v32h-34z';F(w>=47?'#ffdc73':'#8ccbea',win);S('#fff',3,'M389 294v32M499 294v32');dog(g,win,w,ph);S('#fff',3,win);shutters(F,S,w);
 blow(x0,w,ph);litter(g,true);
 // palm: the big branches swing from 25 mph, and the whole trunk from 32
 const b=cl(w/160),j=Math.sin(ph*2.1)*(1+b*5)*cl(w/8)+Math.sin(ph*1.05)*12*cl((w-30)/2),swing=1+cl(w/40)*4+8*cl((w-23)/2),tx=266+b*62+j,ty=258+b*50;
 S('#9a6a3c',11,`M258 376 Q${254+b*4} ${318-b*4} ${tx} ${ty}`);
 for(let i=1;i<6;i++){const t=i/6,x=(1-t)**2*258+2*t*(1-t)*(254+b*4)+t*t*tx,y=(1-t)**2*376+2*t*(1-t)*(318-b*4)+t*t*ty;S('#75482c',2.5,`M${x-5} ${y} l10 1`)}
 const c=cl(w/90)*.9;[[158,0],[22,0],[118,0],[62,0],[-158,1],[-24,1],[-68,1]].forEach(([d,h],i)=>{const q=(d+(((i-3)*15+4)-d)*c+Math.sin(ph*(3.2-1.6*cl((w-23)/2))+i*(1.3-.9*cl((w-23)/2)))*swing*cl(w/4))*Math.PI/180,l=56,ex=Math.cos(q)*l,ey=Math.sin(q)*l+15*(1-c),mx=Math.cos(q)*l*.5,my=Math.sin(q)*l*.5-13*(1-c),nx=-Math.sin(q)*8,ny=Math.cos(q)*8;
  F(h?'#46a35a':'#2f8545',`M${tx} ${ty} Q${mx+nx+tx} ${my+ny+ty} ${tx+ex} ${ty+ey} Q${mx-nx+tx} ${my-ny+ty} ${tx} ${ty}Z`)});O('#5f8a3a',tx,ty+1,4);
 tree(g,S,O,w,ph);
 S(w>70?'#a9b8c3':'#536977',5,'M388 212 V42');O('#ffd23f',388,38,6);
 litter(g,false);
 eggy(g,w,ph);
 debris(g,x0,w,ph);
 const dim=cl((w-60)/100)*.3;if(dim){g.fillStyle=`rgba(18,28,44,${dim})`;g.fillRect(x0,y0,W/s,H/s)}
 dogNote(g,F,O,w);
 fish(g,402,84,160,27,w,ph);
 if(w>14&&w<74){const k=Math.min(14,w/5|0);for(let i=0;i<k;i++){const l=22+w*.6,x=((i*173+ph*(70+i%4*18))%(600-x0+l))+x0-l;S('rgba(255,255,255,.55)',2,`M${x} ${30+i*61%270} h${l}`)}}
 if(w>=74){const k=30+(w-74)*.8|0;let d='';for(let i=0;i<k;i++){const x=((i*97+ph*60)%(680-x0))+x0-40,y=(i*61+ph*26)%440-10;d+=`M${x} ${y}l${20+w*.09} ${11-w*.03}`}S('rgba(215,230,240,.5)',1.6,d)}
 g.restore();
}
// A little fishing boat: a river otter fishes from it below 13 mph, then pulls in the line and heads home until it calms down.
// On wide screens it is on the open water at the left; on phones, on the water to the right of the house.
const boat={ph:0,out:null,face:0};
function fishing(g,x0,w,ph){
 const wide=x0<=46,d=ph-boat.ph,sec=Math.min(.1,Math.abs(d)/(.5+Math.min(w,110)*.1)),B=boat,home=w>=13;
 B.ph=ph;
 const far=wide?Math.max(150,92-x0+60):95; // how far it goes to be off the screen
 if(B.out==null||d===0&&!moving())B.out=home?far:0;
 let going=0;
 if(d!==0){const to=home?far:0;if(B.out!==to){going=Math.sign(to-B.out);const v=(home?48:30)*(wide?1:.75)*sec;B.out=Math.abs(to-B.out)<=v?to:B.out+going*v}}
 B.out=Math.min(B.out,far);if(B.out>=far)return;
 const side=wide?-1:1,k=wide?1.12:.72,X=(wide?92:571)+side*B.out,Y=(wide?383:344)+Math.sin(ph*1.3)*(.4+Math.min(w,30)*.11);
 // it turns around smoothly when it changes direction
 const want=going?side*going:side;B.face=!B.face||d===0?want:cl(B.face+want*sec*4,-1,1);
 const face=B.face,fishingNow=!going&&!home;
 const O=(c,x,y,r)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()},P=(c,p)=>{g.fillStyle=c;g.fill(new Path2D(p))},L=(c,l,p)=>{g.strokeStyle=c;g.lineWidth=l;g.lineCap=g.lineJoin='round';g.stroke(new Path2D(p))};
 // smoke, white like steam: straight up when calm, leaning from 1 mph, thin by 12
 const show=1-cl((w-4)/8),lean=1.35*(1-Math.exp(-Math.max(0,w-.4)/4)),sx=X-18*face*k,sy=Y-36*k;
 if(show)for(const[c,e]of[['150,180,198',.9],['255,255,255',0]])for(let i=0;i<9;i++){const t=(ph*.16+i/9)%1,l=t*(wide?58:44);O(`rgba(${c},${(e?.4:.95)*show*Math.min(1,t*8)*(1-t*t)})`,sx+Math.sin(lean)*l+Math.sin(t*7+i)*1.4*t,sy-Math.cos(lean)*l,(1.8+t*4.2)*(wide?1:.8)+e)}
 g.save();g.translate(X,Y);g.scale(k*face,k);g.rotate(Math.sin(ph*1.1)*Math.min(.07,.004+w*.004));
 // plain toy-block shapes: a smokestack, a cabin and a hull
 P('#7f8b93','M-21 -35h6v12h-6z');P('#fffaf0','M-27 -25H-6V-8H-27z');P('#5fb0d8','M-21.5 -20.5h10v7h-10z');
 // a river otter: a long body, a wide flat head, a pale throat, and a thick tail over the side
 const E=(c,x,y,a,b)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill()},K='#241a14',FUR='#7d5335',PALE='#e2c9a4';
 const otter=draw=>{g.save();g.translate(13,2);g.scale(1.3,1.3);draw();g.restore()};
 otter(()=>{
  P(FUR,'M-6 -7Q-6.6 -14 -5 -21Q-4.4 -25 0 -25H2Q6 -25 6.4 -21Q7.6 -14 6.6 -7z');P(PALE,'M-1.8 -7Q-2.6 -15 -2 -22H5Q5.6 -15 4.6 -7z');
  E(FUR,-4.7,-29.8,1.35,1.2);E(FUR,6.9,-29.8,1.35,1.2);P(FUR,'M-5.8 -26.6Q-5.8 -31.6 1.1 -31.6Q8 -31.6 8 -26.6Q8 -22.4 1.1 -22.4Q-5.8 -22.4 -5.8 -26.6z');
  E(PALE,1.1,-24.9,5.2,2.9);E(K,1.1,-26.9,1.75,1.05);E(K,-2.5,-28.2,.8,.85);E(K,4.7,-28.2,.8,.85);
  L(K,.5,'M1.1 -26V-25M-1.2 -24.5Q.2 -23.6 1.1 -24.9Q2 -23.6 3.4 -24.5');L('#5a3b25',.35,'M-1.8 -25.6l-4.6 -.7M-1.8 -24.9l-4.2 .8M4 -25.6l4.6 -.7M4 -24.9l4.2 .8');
  L(FUR,2.6,'M3 -14.5L6 -12.6');
  if(fishingNow){const n=Math.sin(ph*1.4)*.7;L('#6b4528',1.2,`M4.4 -12.4L16 ${-25+n}`);L('rgba(60,80,95,.75)',.6,`M16 ${-25+n}Q18.4 -12 18 2`);O('#e23b2e',18,1.2+n*.5,1.3)}
  else L('#6b4528',1.2,'M6 -10L11.5 -30');
 });
 // hull
 P('#d9483b','M-33 -9.5H33L27 6H-27z');
 otter(()=>P(FUR,'M-7 -10.5H-1.4Q-.8 -4 -4.4 0Q-7.4 3.2 -11.4 3Q-12.8 2.6 -11.6 1.6Q-7.6 -1 -7 -10.5z'));
 g.restore();
}
// Paper always comes out from behind the palm and leaves at the right; from 39 mph the leaves and twigs take over.
const PAPER=[['#fffdf6','M-8 -1.5L-5.5 -6.5L-1 -5L2.5 -8L7.5 -4.5L6.5 -.5L8.5 3L4 7.5L.5 6L-4.5 7.8L-7 4Z'],['#e4e1d6','M-1 -5L2.5 -8L3 -2.5L-1.5 0Z'],['#d3d0c5','M6.5 -.5L8.5 3L4 7.5L1.5 2.5Z'],['#efece2','M-8 -1.5L-1.5 0L-4 4L-7 4Z'],['#c9c6bb','M-4 4L1.5 2.5L.5 6L-4.5 7.8Z']];
const PALM=258,trash={ph:0,balls:[],dust:[],next:.4,puff:.2,n:0};
function blow(x0,w,ph){
 const d=ph-trash.ph,sec=Math.min(.1,Math.abs(d)/(.5+Math.min(w,110)*.1)),on=w>=13&&w<39,T=trash;
 T.ph=ph;
 const ball=(x,p)=>({x,y:387+T.n++%3*3,h:0,up:0,a:T.n*2,o:1,p,s:T.n*1.7,k:T.n%2?.84:.72}),puff=(x,t)=>({x,t,y:388+T.n++%3*4});
 if(d===0){ // paused, or a device set to less motion: one still ball and one puff
  if(!on)T.balls=[],T.dust=[];else if(!moving()&&!T.balls.length)T.balls=[ball(340,1)],T.dust=[puff(312,.45)];
 }else{
  if(on){
   if((T.next-=sec)<=0&&T.balls.length<2){T.balls.push(ball(PALM,0));T.next=4+Math.random()*4}
   if((T.puff-=sec)<=0){T.dust.push(puff(Math.max(165,x0)+Math.random()*(500-Math.max(165,x0)),0));T.puff=.5+Math.random()*.8}
  }else T.next=.4;
  T.balls=T.balls.filter(b=>{
   // the wind pushes in gusts: a quick roll, then almost a stop, then off again
   b.s+=sec;const gust=.5+.5*Math.sin(b.s*2.1)*Math.cos(b.s*.8),v=w<8?w*4:(30+w*3)*(.3+1.3*gust*gust);
   if(b.p<1){b.p=Math.min(1,b.p+sec/.9);b.x=PALM+b.p*32;b.a+=sec*4.5;return true}
   b.x+=v*sec;b.a+=v*sec/(b.h>0?14:6.5);
   b.up-=260*sec;b.h+=b.up*sec;if(b.h<=0){b.h=0;b.up=b.up<-45?-b.up*.35:0;if(!b.up&&w>=13&&gust>.6&&Math.random()<sec*1.6)b.up=40+Math.random()*(20+w)}
   if(w<8)b.o-=sec*.6;
   return b.x<625&&b.o>0});
  T.dust=T.dust.filter(q=>{q.t+=sec/1.9;q.x+=(30+w*2.6)*sec;return q.t<1});
 }
}
// Drawn in two passes: paper still behind the palm first, then dust and the rest in front
function litter(g,back){
 if(!back)for(const q of trash.dust){const o=Math.sin(Math.PI*q.t),r=5+q.t*9;
  for(const[i,X,Y,R]of[[0,0,0,1],[1,-r*1.1,2,.75],[2,r,1.5,.7]]){g.fillStyle=`rgba(226,202,152,${.38*o})`;g.beginPath();g.ellipse(q.x+X,q.y-q.t*9+Y,r*1.35*R,r*.62*R,0,0,7);g.fill()}
  g.fillStyle=`rgba(196,164,108,${.8*o})`;for(let i=0;i<5;i++){g.beginPath();g.arc(q.x-14+i*8+q.t*i*3,q.y-3-(i*7%11)*(.4+q.t),1.1,0,7);g.fill()}}
 for(const b of trash.balls){if(back!==b.p<1)continue;g.save();g.globalAlpha=b.o;
  // small enough at first to hide behind the trunk, then a bit bigger as it rolls closer
  const y=b.p<1?368+(b.y-368)*b.p-7*Math.sin(Math.PI*b.p):b.y-b.h,k=.58+(b.k-.58)*b.p;
  if(b.p>=1){g.fillStyle=`rgba(0,0,0,${.18*(1-cl(b.h/40))})`;g.beginPath();g.ellipse(b.x,b.y+5.5,6,1.6,0,0,7);g.fill()}
  g.translate(b.x,y);g.rotate(b.a);g.scale(k,k);
  for(const[c,q]of PAPER){g.fillStyle=g.strokeStyle=c;g.lineWidth=.5;const o=new Path2D(q);g.fill(o);g.stroke(o)}
  g.restore()}
}
// Roof damage follows the messages: one bare patch at 47, two at 64, more at 74, a hole at 111, much of the right side gone at 130. The left stays: it holds the pole.
function roof(F,S,w){
 const gone=w>=130;
 if(gone){S('#c79a63',5,'M430 209 H496 L545 270 M462 209 L484 270 M480 209 L515 270');S('#a87c49',4,'M440 240 H520')}
 F('#a93a2b',gone?'M337 271 L388 206 H452 L446 220 L459 229 L452 244 L468 252 L463 271Z':'M337 271 L388 206 H496 L547 271Z');
 F('#c94f3c',gone?'M337 271 L388 206 H444 L439 221 L451 230 L444 245 L459 253 L455 271Z':'M337 271 L388 206 H451 L464 271Z');
 if(w>=47)F('#dcb982','M405 222h18v7h-8v7h-14v-7h4z');
 if(w>=64)F('#dcb982','M374 248h14v7h10v7h-24z');
 if(w>=74&&!gone)F('#dcb982','M470 216h16v7h8v7h-18v-7h-6zM508 250h12v7h8v7h-24v-7h4z');
 if(w>=96)F('#dcb982','M424 246h12v7h7v7h-19z'+(gone?'':'M476 250h13v7h6v7h-19z'));
 if(w>=111&&!gone){F('#35241f','M467 221 L486 215 L499 224 L510 240 L500 251 L483 247 L472 250 L475 235Z');S('#c79a63',3.5,'M481 219 L489 246 M494 223 L503 245')}
}
// Wooden shutters: open beside the windows, swinging closed between 70 and 74 mph
function shutters(F,S,w){
 const k=cl((w-70)/4),wd=-14+33*k;
 for(const x of[370,480]){
  for(const [h,d] of[[x,1],[x+38,-1]]){const e=h+wd*d,l=Math.min(h,e),m=Math.abs(wd);if(m<1)continue;
   F('#b06f38',`M${l} 291h${m}v38h${-m}z`);let q='';for(let y=297;y<327;y+=6)q+=`M${l+m*.2} ${y}h${m*.6}`;S('#7d4a22',2,q);S('#7d4a22',1.5,`M${l} 291h${m}v38h${-m}z`)}
  if(k===1){S('#5d3718',2.5,`M${x+19} 291v38`);S('#e3b574',4,`M${x+5} 310h28`)}
 }
}
// A small white dog at the windows: sits when calm, trots from 13 mph, runs from 39, barks from 47, ducks away as the shutters close
const pup={x:null,ph:0,face:1};
function dog(g,win,w,ph){
 if(w>=74){pup.x=null;return}
 const at=w<13||Math.floor((ph-2)/(w>=47?14:6))%2===0?389:499,d=ph-pup.ph;
 // Walk toward the chosen window. When paused or just back, be there already.
 if(pup.x==null||d===0)pup.x=at;else pup.x+=Math.max(-32*Math.abs(d),Math.min(32*Math.abs(d),at-pup.x));
 pup.ph=ph;
 const go=Math.sign(at-pup.x),side=go||w>=47,open=!go&&w>=47?cl(Math.sin(ph*1.6-1.6)*2.5):0;
 if(go)pup.face=go;
 const O=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,7);g.fill()},ink='#2b2320';
 // One white for the whole puppy. A thin edge in the window color keeps it clear of the white window bar.
 const fluff=f=>{g.fillStyle=w>=47?'#ffdc73':'#8ccbea';f(1.6);g.fillStyle='#fff';f(0)};
 const head=o=>{O(0,-1,10.6+o);for(let i=0;i<18;i++)O(10*Math.cos(i*.349),10*Math.sin(i*.349)-1,1.9+o)};
 // Small ears at eye level, so the lower face stays round. They lift in strong wind. A faint line shows them on the white fur.
 const up=cl((w-36)/6),ear=(k,x,y,o,edge)=>{g.save();g.translate(x,y);g.rotate(-k*(.2+up*.75));g.beginPath();g.ellipse(0,3.4,2.9+o,4.6+o,0,edge?edge[0]:0,edge?edge[1]:7);
  if(edge){g.strokeStyle='#bcc7ce';g.lineWidth=1.1;g.lineCap='round';g.stroke()}else g.fill();g.restore()};
 g.save();g.clip(new Path2D(win));
 g.translate(pup.x,313.5+cl((w-70)/2.5)*32+(go?-Math.abs(Math.sin(ph*2.4))*3:Math.sin(ph*.9)*.3));g.scale(.88,.88);
 if(side){
  g.scale(pup.face,1);g.translate(-2,0);
  const tip=-open*.3;
  fluff(o=>{O(-2,15,6.5+o);g.save();g.rotate(tip);head(o);O(9.6,1,3.5+o);O(8.2-open*.6,3+open*3.6,2.6+o);g.restore()});
  g.rotate(tip);ear(-1,-2.6,-5.5,0,[-.9,4.04]);g.fillStyle=ink;
  if(open>.1){g.beginPath();g.ellipse(9.8,4.5,2.6,2*open,.35,0,7);g.fill()}
  O(12.6,-.4,1.8);O(5.6,-2,1.5);
 }else{
  fluff(o=>{O(0,15,6.5+o);head(o);for(const k of[-1,1])ear(k,k*10,-7,o)});
  ear(-1,-10,-7,0,[-1.5,1.9]);ear(1,10,-7,0,[1.25,4.65]);
  g.fillStyle=ink;O(-3.3,-.8,1.5);O(3.3,-.8,1.5);O(0,2.4,1.8);
 }
 g.restore();
}
// A note on the door once the shutters are closed, so nobody worries about the dog
function dogNote(g,F,O,w){
 if(w<74)return;
 g.save();g.textAlign='center';g.textBaseline='middle';g.translate(445,329);g.rotate(-.05);F('rgba(0,0,0,.2)','M-27 -17h56v38h-56z');F('#fffdf2','M-28 -19h56v38h-56z');F('#f2c14e','M-9 -23h18v7h-18z');
 g.fillStyle='#12293d';g.font='800 13px Nunito,system-ui,sans-serif';g.fillText('Dog is',-6,-6);g.fillText('safe!',-6,9);
 O('#b83a12',19,5,4);[[13.5,0],[17,-3.5],[21.5,-3.5],[24.8,0]].forEach(q=>O('#b83a12',...q,1.7));g.restore();
}
// A small tree that sways, then falls over at storm strength
function tree(g,S,O,w,ph){
 // leaves rustle from 4 mph, the tree sways from 19, and falls at 55
 const fall=cl(w-54),a=fall*1.5+(1-fall)*(cl(w/60)*.35+Math.sin(ph*2)*(.02*cl((w-8)/8)+.12*cl((w-17)/2)));
 g.save();g.translate(318,377);
 if(fall>.5)S('#75482c',3,'M-2 0 l-9 -9 M-2 0 l-12 -1 M-2 0 l-8 6');
 g.rotate(a);S('#8a5a34',6,'M0 0 V-34');S('#8a5a34',3,'M0 -20 L9 -32');
 const r=i=>Math.sin(ph*5+i*2.1)*1.3*cl((w-3)/2);
 O('#3c8f4b',-9+r(0),-42+r(1),13);O('#3c8f4b',10+r(2),-42+r(3),13);O('#4ba65b',r(4),-54+r(5),15);O('#4ba65b',r(6),-40+r(7),11);
 if(w>=3)for(let i=0;i<5;i++)S('#2f7d40',1.8,`M${-13+i*6+r(i)*1.6} ${-46-i%2*9+r(i+2)*1.6}q3 -4 6 0`);g.restore();
}
// Eggy the black cat: asleep by the palm with no wind, strolls in light wind, runs off to the right from 13 mph and comes back when it calms
const egg={x:null,ph:0,face:1,wait:0,i:0},BED=247,STROLL=[455,330,400,BED];
function eggy(g,w,ph){
 const d=ph-egg.ph,sec=Math.min(.1,Math.abs(d)/(.5+Math.min(w,110)*.1)),OFF=640; // seconds since the last frame
 egg.ph=ph;
 let to=w>=13?OFF:w<1?BED:STROLL[egg.i];
 if(egg.x==null||d===0&&(w>=13||w<1||egg.x>560))egg.x=w>=13?OFF:BED;
 if(w>=13)egg.wait=0;
 const asleep=w<1&&egg.x===BED;
 if(asleep){egg.wait=1.2;egg.i=0}
 let go=0;
 if(d!==0&&!asleep){
  if(egg.wait>0)egg.wait-=sec;
  else if(egg.x!==to){go=Math.sign(to-egg.x);egg.face=go;const v=(w>=13?170:egg.x>520||w<1?60:24)*sec;egg.x=Math.abs(to-egg.x)<=v?to:egg.x+go*v}
  else if(w<13){egg.wait=2.5;egg.i=(egg.i+1)%STROLL.length}
 }
 if(egg.x>=OFF)return;
 const C='#111',E=(c,x,y,a,b,r=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,r,0,7);g.fill()},L=(c,l,p)=>{g.strokeStyle=c;g.lineWidth=l;g.lineCap=g.lineJoin='round';g.stroke(new Path2D(p))},P=p=>{g.fillStyle=C;g.fill(new Path2D(p))};
 g.save();g.translate(egg.x,391);
 if(asleep){
  const b=1+Math.sin(ph*2.6)*.035;
  g.save();g.scale(1,b);E(C,1.5,-7.6,12,8.2);g.restore();
  E(C,-8,-5.4,5.8,5.2);P('M-13 -7.5L-13.2 -13.4L-8.8 -10zM-7.6 -10.2L-4 -13.6L-3 -8z');
  L('#4d4a52',1.1,'M-11.2 -5.2q1.2 1.2 2.4 0M-7 -5.2q1.2 1.2 2.4 0');
  L(C,3.4,'M12.6 -5.5Q12.5 0 1 -.6');L('#4d4a52',1.1,'M11 -7.5Q9.5 -2.6 .5 -2.7');
 }else if(go){
  const run=w>=13,t=egg.x/(run?7:4.2),k=run?5.5:3.4;
  g.scale(egg.face,1);g.translate(0,run?-Math.abs(Math.sin(t))*2.2:0);
  [[-8,0],[-5.5,3.1],[5.5,3.1],[8,0]].forEach(([x,o])=>{const q=Math.sin(t+o)*k;L(C,2.7,`M${x} -7L${x+q*.4} -3.6L${x+q} ${-Math.max(0,Math.cos(t+o))*1.6-.8}`)});
  L(C,2.8,run?'M-9 -10Q-16 -13 -22 -11':`M-9 -10Q-17 -11 -15.5 ${-19+Math.sin(t*.5)}`);
  E(C,0,-9.6,11,4.9);E(C,11,-15,5.4,5);P('M6.4 -16.5L6.6 -23L11 -19.4zM11 -19.4L15 -22.8L15.8 -16.4z');
  E('#ffd23f',13.2,-15.4,1.2,1.5);E(C,13.5,-15.4,.45,1.1);
 }else{
  // The same sitting cat as on the "Eggy's Island" label
  g.scale(.86,.86);g.translate(-16,-29.5);
  L(C,3,'M22.5 27c6 0 7.5-6.5 3.5-10');E(C,16,22.5,8,7);P('M10.6 9.5L10.8 2.6L15 7.2zM21.4 9.5L21.2 2.6L17 7.2z');E(C,16,12.2,6.6,6.6);
  for(const x of[13.4,18.6]){E('#ffd23f',x,12,1.5,1.9);E(C,x,12,.5,1.4)}
  g.fillStyle='#f08da0';g.fill(new Path2D('M15.2 14.6h1.6l-.8.9z'));
 }
 g.restore();
}
// Leaves and twigs blow past from 39 mph, roof shingles from 47
function debris(g,x0,w,ph){
 if(w<39)return;
 const W=660-x0,put=(x,y,r,c,d)=>{g.save();g.translate(x,y);g.rotate(r);g.fillStyle=c;g.fill(new Path2D(d));g.restore()};
 const n=Math.min(14,5+(w-39)*.12|0);
 for(let i=0;i<n;i++){const x=(i*.618%1*W+ph*(46+i%4*9))%W+x0-30,y=150+i*83%215+Math.sin(ph*2+i*2)*9;
  put(x,y,ph*2.2+i,i%3?(i%2?'#3c8f4b':'#6aa84f'):'#75482c',i%3?'M-7 0Q0 -6 7 0Q0 6 -7 0Z':'M-9 -1.3H9V1.3H3L6 7L3.5 7.5L0 1.3H-9Z')}
 if(w<47)return;
 const m=Math.min(7,3+(w-47)*.05|0);
 for(let i=0;i<m;i++){const t=(ph*.16+i*.381)%1;put(455+t*190,212-Math.sin(t*2.6)*(22+i*7)+t*26+i*5,ph*2.6+i*1.7,i%2?'#c94f3c':'#a93a2b','M-6 -4H6V4H-6Z')}
}
function fish(g,x0,y0,L,H,w,ph){
 const N=44,X=[x0],Y=[y0],An=[],droop=1.4*Math.exp(-((w/7)**1.1)),amp=w<1?.02:(.1+.36*cl(w/18))*(1-.5*cl(w/150)),wv=5.2+3*cl(w/120),toss=Math.sin(ph*1.3)*.07*cl(w/40);
 for(let i=0;i<=N;i++){const t=i/N,a=droop+toss+Math.sin(t*wv-ph*2.4)*amp*Math.min(1,t*2.2);An.push(a);X.push(X[i]+Math.cos(a)*L/N);Y.push(Y[i]+Math.sin(a)*L/N)}
 const full=.62+.38*cl(w/9),P=(u,v)=>{const q=cl(u)*N,k=Math.min(N,q|0),f=q-k,a=An[k],m=v*H*(u<.06?1:full);return[X[k]+(X[k+1]-X[k])*f-Math.sin(a)*m,Y[k]+(Y[k+1]-Y[k])*f+Math.cos(a)*m]};
 const h=u=>u<.4?.8+.2*Math.sin(u/.4*Math.PI/2):u<.8?1-.64*(.5-.5*Math.cos((u-.4)/.4*Math.PI)):.36+.62*((u-.8)/.2)**1.2;
 const line=p=>{g.beginPath();p.forEach(q=>g.lineTo(...P(...q)))},U=[...Array(41)].map((_,i)=>i/40),B=U.filter(u=>u<=.8);
 const f=(c,p)=>{line(p);g.fillStyle=c;g.fill()},st=(c,l,p)=>{line(p);g.strokeStyle=c;g.lineWidth=l;g.lineCap='round';g.stroke()};
 g.strokeStyle='#536977';g.lineWidth=1.5;g.beginPath();[-.8,.8].forEach(v=>{g.moveTo(388,y0-8);g.lineTo(...P(0,v))});g.stroke();
 f('#f26a21',[...U.map(u=>[u,-h(u)]),[.9,0],...[...U].reverse().map(u=>[u,h(u)])]);
 f('#fff6e6',[...B.map(u=>[u,h(u)*.5]),...[...B].reverse().map(u=>[u,h(u)])]);
 f('#b83a12',[[.34,.62],[.44,.7],[.53,1.35],[.42,1.2]]);
 [.32,.41,.5,.59,.68].forEach((u,k)=>(k%2?[-.62,-.12]:[-.8,-.35,.1]).forEach(v=>st('rgba(255,255,255,.85)',2,[...Array(7)].map((_,j)=>{const t=Math.PI*(-.5+j/6);return[u+.045*Math.cos(t),(v+.24*Math.sin(t))*h(u)]}))));
 st('#b83a12',3.6,[...Array(9)].map((_,j)=>{const t=Math.PI*(-.5+j/8);return[.2+.05*Math.cos(t),.9*Math.sin(t)*h(.22)]}));
 [-1,-.55,.55,1].forEach(v=>st('#b83a12',2.2,[[.83,v*.3],[.95,v*.72]]));
 const e=P(.115,-.25);[['#fff',.27],['#12293d',.14]].forEach(([c,r])=>{g.fillStyle=c;g.beginPath();g.arc(e[0],e[1],H*r,0,7);g.fill()});
 g.save();g.translate(x0,y0);g.rotate(An[0]);g.beginPath();g.ellipse(0,0,H*.2,H*.82,0,0,7);g.fillStyle='#b83a12';g.fill();g.strokeStyle='#fff';g.lineWidth=3.2;g.stroke();g.restore();
}

/* ===== A short phrase for each wind level, in the same order as names =====
   These say what the wind does, never what to do. Below 74 mph they follow the Beaufort scale
   (weather.gov/mfl/beaufort); hurricane damage follows the National Hurricane Center's scale. */
const phrases = [
  'Smoke rises straight up.', 'Smoke drifts a little.', 'Leaves rustle.', 'Flags flutter.',
  'Dust and paper blow.', 'Small trees sway.', 'Big branches move.', 'Whole trees move.',
  'Twigs snap off trees.', 'Roof shingles blow off.', 'Trees fall over.', 'Damage everywhere.',
  'Roofs get damaged.', 'Trees block the roads.', 'Roofs can tear open.', 'Whole roofs can blow off.', 'The strongest hurricanes of all.',
];
// What to do in real wind this strong. Wind speed alone can't say "stay" or "leave" (flooding matters too), so point to local officials.
const safety = r => r >= 74 ? 'In a real hurricane, listen to local officials. If they say leave, leave right away. If not, stay inside, away from windows.'
  : r >= 39 ? 'In real wind this strong, go inside and stay away from windows.' : '';
// Steady wind can be mild while the gusts are dangerous. 58 mph is the National Weather Service's level for a severe thunderstorm.
const GUST_DANGER = 58;
const gustSafety = c => (c && !isOld(c.t) && c.gust >= GUST_DANGER ? 'In gusts this strong, go inside and stay away from windows.' : '');

const dogWords = r => r >= 74 ? 'The shutters are closed. A note on the door says: Dog is safe!' : r >= 47 ? 'A small white dog barks at the window.'
  : r >= 13 ? 'A small white dog runs from window to window.' : 'A small white dog looks out of the window.';

const catWords = r => r < 1 ? ' Eggy the black cat sleeps by the palm tree.' : r < 13 ? ' Eggy the black cat strolls on the grass.' : '';

/* ===== Helpers ===== */
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const byId = Object.fromEntries(STATIONS.map(s => [s.id, s]));
const level = v => names.findIndex(n => v < n[0]);
const windWords = v => { const i = level(v); return names[i][1] + '. ' + phrases[i]; };
const isOld = t => Date.now() - t > OLD_MS;
const compass = deg => POINTS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];

/* ===== mph or km/h =====
   Every speed is kept in mph and only shown in km/h. People can tap the unit to switch;
   until they do, the device's time zone decides: mph in the U.S. and U.K., km/h everywhere else. */
const KM = 1.609344;
const MPH_ZONES = /^(US\/.+|America\/(New_York|Detroit|Chicago|Menominee|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Louisville|Indianapolis|Fort_Wayne|Shiprock|Kentucky\/.+|Indiana\/.+|North_Dakota\/.+|Puerto_Rico|St_Thomas)|Pacific\/(Honolulu|Guam|Saipan|Pago_Pago)|Europe\/(London|Belfast|Jersey|Guernsey|Isle_of_Man))$/;
function startsInKm() {
  let zone = '';
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* go by language */ }
  if (!zone || /^(Etc\/)?(UTC|GMT)$/.test(zone)) return !/-US$/i.test(navigator.language || '');   // some browsers hide the time zone
  return !MPH_ZONES.test(zone);
}
let km = false;             // set from what the page remembers, below
const unit = () => (km ? 'km/h' : 'mph');
const num = mph => Math.round(km ? mph * KM : mph);
const speed = mph => num(mph) + '\u00a0' + unit();
const okMph = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 200;

// Time he typed something, on this device. Adds the date if it was another day.
function when(t) {
  const d = new Date(t), now = new Date();
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === now.toDateString() ? time
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + time;
}

/* ===== Visitor counts: only that something was used, never what was typed ===== */
function count(event, data) { try { if (window.umami) window.umami.track(event, data); } catch (e) { /* blocked: keep going */ } }

/* ===== What the page remembers (this device only; works without it) ===== */
const store = (() => {
  const KEY = 'windfish.v1';
  const read = () => { try { const m = JSON.parse(localStorage.getItem(KEY)); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } };
  let mem = read();
  return {
    get: k => mem[k],
    // Reads again first, so two open tabs don't undo each other's changes.
    set(k, v) { mem = { ...mem, ...read(), [k]: v }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* storage off: keep going */ } },
  };
})();

km = typeof store.get('km') === 'boolean' ? store.get('km') : startsInKm();

// how: 'city' (looked up), 'seen' (tapped what they see), 'spins' or 'mph' (typed in)
let my = (m => (m && okMph(m.mph) && Number.isFinite(m.t) && ['city', 'seen', 'spins', 'mph'].includes(m.how)) ? m : null)(store.get('my'));

/* Cities that were looked up, oldest first, kept on this device until they are removed:
   { id, name, label, area, lat, lon, us, mph, gust, from, t }. "mine" is the id of the one the fish is flying in. */
const okCity = c => !!c && ['id', 'name', 'label', 'area'].every(k => typeof c[k] === 'string') && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180
  && okMph(c.mph) && Number.isFinite(c.t) && (c.gust == null || okMph(c.gust)) && (c.from == null || Number.isFinite(c.from));
const cities = (Array.isArray(store.get('cities')) ? store.get('cities') : []).filter(okCity).slice(-MAX_CITIES);
const saveCities = () => store.set('cities', cities);
const myCity = () => (my && my.how === 'city' && cities.find(c => c.id === store.get('mine'))) || null;
const cityName = c => (cities.some(o => o !== c && o.name === c.name) ? c.label : c.name);
let near = myCity() || cities[cities.length - 1] || null;      // the city in the blue strip
let away = !!near && store.get('away') === true;               // the map shows the cities instead of the island
const entries = {};
{
  const saved = store.get('stations') || {};
  for (const s of STATIONS) {
    const e = saved[s.id];
    if (e && okMph(e.mph) && Number.isFinite(e.t) && (e.dir == null || (Number.isInteger(e.dir) && e.dir >= 0 && e.dir < 16))) {
      entries[s.id] = { mph: e.mph, dir: e.dir == null ? null : e.dir, t: e.t };
    }
  }
}
const saveEntries = () => store.set('stations', entries);

/* ===== The fish scene ===== */
let play = null;          // slider value while "just trying it out"
let running = true;       // Pause button
let target = EXAMPLE_MPH, w = EXAMPLE_MPH, ph = 2, last = 0;
const moving = () => running && !reduce.matches;
const fit = c => { const d = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; c.width = W * d; c.height = H * d; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [g, W, H]; };
let live = null;
const paint = () => { if (live && live[1]) scene(...live, w, ph); };

function render() {
  const v = play != null ? play : my ? my.mph : EXAMPLE_MPH;
  const r = Math.round(v), words = windWords(r);
  $('mph').textContent = num(v);
  $('mph').parentNode.classList.toggle('long', num(v) > 99);
  $('unitname').textContent = unit();
  $('unit').setAttribute('aria-label', `${unit()}. Switch to ${km ? 'mph' : 'km/h'}`);
  $('about').hidden = !(play == null && my && my.how === 'spins');
  $('name').textContent = words;
  $('tag').textContent = play != null ? 'Simulated wind' : my ? myTag() : 'Demo wind';
  $('back').hidden = play == null;
  $('note').hidden = r < 157;
  const tip = safety(r) || (play == null ? gustSafety(myCity()) : '');
  if ($('advice').textContent !== tip) $('advice').textContent = tip;
  $('read').classList.toggle('d', r >= 55);
  const slider = $('try');
  slider.value = Math.min(160, r);
  slider.setAttribute('aria-valuetext', `${speed(v)}, ${names[level(r)][1]}`);
  $('live').setAttribute('aria-label', `Koi windsock on a pole by a house, in ${speed(v)} wind. ${words} ${dogWords(r)}${catWords(r)}${r < 13 ? ' A river otter fishes from a small boat.' : ''}`);
  target = r;               // the same rounded mph as the words, so the picture always matches them
  if (!moving()) { w = target; paint(); }
}

function myTag() {
  const c = myCity();
  if (c && !isOld(c.t)) return 'Estimate near ' + c.name;
  return (my.how === 'city' ? 'Estimated wind' : my.how === 'seen' ? 'What I saw' : 'My wind') + ', ' + when(my.t);
}

$('try').addEventListener('input', e => { play = +e.target.value; render(); });
$('back').addEventListener('click', () => { play = null; render(); $('try').focus(); });
$('stop').addEventListener('click', () => {
  running = !running;
  $('stop').textContent = running ? 'Pause' : 'Play';
  if (!running) { w = target; paint(); drawAllSocks(); paintByron(); }
});
const motionPref = () => { $('stop').hidden = reduce.matches; if (reduce.matches) { w = target; paint(); bw = bTarget(); paintByron(); drawAllSocks(); } };
reduce.addEventListener ? reduce.addEventListener('change', motionPref) : reduce.addListener(motionPref);

/* ===== "My wind" form ===== */
const FIELDS = {
  spins:  { el: 'spins',  min: 0, max: 2000, whole: true, empty: 'Type how many spins you counted in one minute.', bad: 'Spins should be a whole number from 0 to 2000, like 118.' },
  inches: { el: 'inches', min: 1, max: 24,   empty: 'Type how far it is from the middle to a cup, in inches.', bad: 'Middle to cup should be a number of inches from 1 to 24, like 4.' },
  cm:     { el: 'inches', min: 2.5, max: 61, empty: 'Type how far it is from the middle to a cup, in centimeters.', bad: 'Middle to cup should be a number of centimeters from 3 to 60, like 10.' },
  mph:    { el: 'mymph',  min: 0, max: 200,  empty: 'Type the wind speed in mph.', bad: 'The wind speed should be a number from 0 to 200 mph, like 12.' },
  kmh:    { el: 'mymph',  min: 0, max: 321,  empty: 'Type the wind speed in km/h.', bad: 'The wind speed should be a number from 0 to 321 km/h, like 20.' },
  emph:   { el: 'emph',   min: 0, max: 200,  empty: 'Type the wind speed in mph.', bad: 'The wind speed should be a number from 0 to 200 mph, like 12.' },
};
function readField(f) {
  const el = $(f.el), s = el.value.trim().replace(',', '.');
  if (!s) return { el, err: f.empty };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return { el, err: f.bad };
  const v = +s;
  if (v < f.min || v > f.max || (f.whole && v % 1)) return { el, err: f.bad };
  return { el, v };
}
function showErr(box, el, msg) { box.textContent = msg; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } }
function clearErr(box, ids) { box.textContent = ''; ids.forEach(id => $(id).removeAttribute('aria-invalid')); }
const clearMyErr = () => clearErr($('myerr'), ['city', 'spins', 'inches', 'mymph']);

// Things to see outside, one for each of the first eight wind levels, with a speed from the middle of that level.
const CLUES = [
  [0,  'M9 28V18h14v10M16 14c-3-2 3-4 0-6s2-4 0-6'],
  [2,  'M4 28V18h12v10M10 14c1-4 5-2 7-5s5-1 7-4 3-1 5-2'],
  [6,  'M6 26C4 12 14 5 27 5c0 13-7 23-21 21zM6 26 18 14'],
  [10, 'M6 29V4M6 6c5-4 9 3 20-1v12c-11 4-15-3-20 1'],
  [16, 'M13 6l12 3-3 12-12-3zM3 13h4M2 19h5M5 26h16M25 26h2'],
  [22, 'M10 29c0-6 1-9 5-13M12 16c-3-6 4-13 10-10 7 0 8 9 2 11-4 3-9 2-12-1zM3 9h5M2 14h5'],
  [28, 'M4 27C13 26 20 20 28 7M14 24c1-6-1-10-5-13M21 17c3 2 6 2 9 1M2 7h7M2 12h4'],
  [35, 'M9 30c0-6 2-10 6-14M14 30c0-5 1-8 4-12M12 18c-6-3-5-10 1-11 2-6 11-6 13-1 5 1 6 8 1 10-2 4-11 5-15 2zM1 8h6M1 14h5M1 20h6M4 30h15'],
];

let result = null;        // { how, text() }: the answer under the form. text() runs again when the unit changes.
let cups = false;         // "Type it in" is asking for cup spins
let options = [];         // cities that share the name that was looked up
let asking = false;       // the list of those cities is open
let added = null;         // id of the city this lookup put on the map, so "Not your city?" can swap it
let lookup = 0;           // goes up with every new answer, so a slow lookup can't replace a newer one
const howNow = () => $('myform').querySelector('input[name=how]:checked').value;

function showMine() {
  const how = howNow(), mine = result && result.how === how;
  $('p-city').hidden = $('n-city').hidden = how !== 'city';
  $('p-seen').hidden = how !== 'seen';
  $('p-type').hidden = $('n-type').hidden = how !== 'type';
  $('f-mph').hidden = $('typehint').hidden = cups;
  $('f-spins').hidden = $('f-inches').hidden = !cups;
  $('cups').textContent = cups ? 'I know the speed' : 'I counted cup spins';
  $('l-mph').textContent = 'Wind speed, ' + unit();
  $('mymph').placeholder = km ? 'like 20' : 'like 12';
  $('l-inches').textContent = 'Middle to cup, ' + (km ? 'cm' : 'inches');
  $('myres').textContent = mine ? result.text() : '';
  // Someone who looked outside can check their guess against the city they looked up.
  const check = mine && how === 'seen' && near && !isOld(near.t);
  $('mycheck').hidden = !check;
  $('mycheck').textContent = check ? `The estimate near ${cityName(near)} is ${speed(near.mph)}. How close were you?` : '';
  $('places').hidden = !(how === 'city' && asking);
  $('notmine').hidden = !(how === 'city' && mine && !asking && options.length > 1);
  [...$('clues').children].forEach((b, i) => b.setAttribute('aria-pressed', String(!!my && my.how === 'seen' && my.clue === i)));
}
$('myform').querySelectorAll('input[name=how]').forEach(r => r.addEventListener('change', () => { clearMyErr(); showMine(); }));
$('cups').addEventListener('click', () => { cups = !cups; clearMyErr(); showMine(); $(cups ? 'spins' : 'mymph').focus(); });

// Every way of finding the wind ends here.
function fly(m, how, text) {
  lookup++;
  busy(false);
  my = { ...m, t: Date.now() };
  store.set('my', my);
  result = { how, text };
  foundWind();
  count('Fly the fish', { how: my.how });     // which way was used, never the city or the number
  play = null;
  render();
  showMine();
  renderBars();
}

/* Look outside */
CLUES.forEach(([mph, d], i) => {
  const b = document.createElement('button'); b.type = 'button';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', d); svg.append(p);
  const s = document.createElement('span'); s.textContent = phrases[i].replace('.', '');
  b.append(svg, s);
  b.addEventListener('click', () => fly({ mph, how: 'seen', clue: i }, 'seen', () => `${names[i][1]}: about ${speed(mph)}.`));
  $('clues').append(b);
});

/* Look it up: city name → place → wind there now */
function busy(on) { $('find').disabled = on; $('find').textContent = on ? 'Looking…' : 'Find my wind'; }
async function getJson(url) {
  const ac = new AbortController(), stop = setTimeout(() => ac.abort(), 15000);
  try {
    const res = await fetch(url, { signal: ac.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(stop); }
}
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// The cities to offer, biggest first. U.S. and Canadian ones show the state or province, others the country.
function pickPlaces(found, typed) {
  let list = found.filter(p => p && p.name && Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
  const keep = f => { const some = list.filter(f); if (some.length) list = some; };
  keep(p => /^PPL/.test(p.feature_code || ''));          // towns, not airports or lakes
  const want = plain(typed.split(',')[0]);
  keep(p => plain(p.name) === want);                      // the exact name, when there is one
  list.sort((a, b) => (b.population || 0) - (a.population || 0));
  const country = p => { if (p.country) return p.country; try { return new Intl.DisplayNames('en', { type: 'region' }).of(p.country_code); } catch (e) { return p.admin1; } };
  const area = p => (['US', 'CA'].includes(p.country_code) && p.admin1) || country(p);
  const short = p => [p.name, area(p)].filter(Boolean).join(', ');
  const long = p => [p.name, p.admin2, p.admin1, p.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const seen = new Set();
  return list.map(p => ({ name: p.name, lat: p.latitude, lon: p.longitude, people: p.population || 0, area: area(p) || '', us: p.country_code === 'US',
    label: list.filter(q => short(q) === short(p)).length > 1 ? long(p) : short(p) }))
    .filter(p => !seen.has(p.label) && seen.add(p.label)).slice(0, MAX_PLACES);
}
// One city, or one far bigger than the rest: no need to ask.
const clearPick = list => list.length === 1 || list[0].people >= 10 * Math.max(1, list[1].people);

const NO_WIND = () => navigator.onLine ? "Couldn't get the wind right now. Try again in a minute." : 'No internet right now. Try again when you\'re back online.';
function lookupFailed(id, msg, el) { if (id !== lookup) return; busy(false); showErr($('myerr'), el, msg); }

async function findCity() {
  const typed = $('city').value.trim(), id = ++lookup;
  options = []; asking = false; result = null; added = null;
  showMine();
  if (!typed) return lookupFailed(id, 'Type the name of your city, like Toronto.', $('city'));
  if (/\d/.test(typed)) return lookupFailed(id, 'Type the name of your city, not a zip or postal code.', $('city'));
  busy(true);
  let found;
  try { found = (await getJson(CITY_URL + encodeURIComponent(typed))).results || []; }
  catch (e) { return lookupFailed(id, NO_WIND()); }
  if (id !== lookup) return;
  const list = pickPlaces(found, typed);
  if (!list.length) {
    return lookupFailed(id, /[^\u0000-\u024f\u1e00-\u1eff\u2000-\u206f]/.test(typed) ? 'Type your city in English letters, like Tokyo.'
      : "Couldn't find that city. Check the spelling, or try a bigger town nearby.", $('city'));
  }
  options = list;
  if (clearPick(list)) return flyCity(list[0]);
  busy(false);
  askWhich();
}
function askWhich() {
  asking = true;
  result = { how: 'city', text: () => 'Which one is yours?' };
  const box = $('places'); box.textContent = '';
  options.forEach(p => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = p.label;
    b.addEventListener('click', () => flyCity(p));
    box.append(b);
  });
  showMine();
}
$('notmine').addEventListener('click', () => { askWhich(); $('places').firstChild.focus(); });

// Wind for one or more places, in the same order.
async function getWind(places) {
  const r = await getJson(`${WIND_URL}&latitude=${places.map(p => p.lat).join()}&longitude=${places.map(p => p.lon).join()}`);
  return (Array.isArray(r) ? r : [r]).map(x => {
    const c = (x && x.current) || {}, mph = c.wind_speed_10m;
    return okMph(mph) ? { mph, gust: okMph(c.wind_gusts_10m) ? c.wind_gusts_10m : null,
      from: Number.isFinite(c.wind_direction_10m) && Math.round(mph) > 0 ? c.wind_direction_10m : null, t: Date.now() } : null;
  });
}
const gusts = c => (c.gust != null && num(c.gust) > num(c.mph) ? `, with gusts to ${speed(c.gust)}.` : '.');

async function flyCity(p) {
  const id = ++lookup, held = $('places').contains(document.activeElement);
  clearMyErr();
  busy(true);
  let wind;
  try { wind = (await getWind([p]))[0]; if (!wind) throw new Error('no wind'); }
  catch (e) { return lookupFailed(id, NO_WIND()); }
  if (id !== lookup) return;
  const key = p.lat + ',' + p.lon;
  if (added && added !== key) cities.splice(cities.findIndex(c => c.id === added), 1);     // the wrong city, picked a moment ago
  let c = cities.find(o => o.id === key);
  if (!c) {
    c = { id: key, name: p.name, label: p.label, area: p.area, lat: p.lat, lon: p.lon, us: p.us };
    cities.push(c);
    if (cities.length > MAX_CITIES) cities.shift();
    added = key;
  } else if (added !== key) added = null;
  Object.assign(c, wind);
  near = c;
  saveCities();
  asking = false;
  store.set('mine', c.id);
  fly({ mph: c.mph, how: 'city' }, 'city', () => `Near ${c.label}: about ${speed(c.mph)}` + gusts(c));
  showCities('new');
  if (held) $('find').focus();
}

// Newer wind for every city, all in one request.
let refreshing = false;
async function refreshCities() {
  if (refreshing || !cities.length || document.visibilityState !== 'visible' || cities.every(c => Date.now() - c.t < CITY_EVERY)) return;
  refreshing = true;
  const asked = [...cities];
  try {
    const winds = await getWind(asked);
    asked.forEach((c, i) => { if (winds[i]) Object.assign(c, winds[i]); });
    saveCities();
    const c = myCity();
    if (c) { my = { ...my, mph: c.mph, t: c.t }; store.set('my', my); render(); showMine(); }
    if (away) showByron();
    renderBars();
  } catch (e) { /* keep the last wind; it fades when it gets old */ }
  refreshing = false;
}
document.addEventListener('visibilitychange', refreshCities);

function clearCities() {
  cities.length = 0;
  added = near = null;
  saveCities();
  render();
  showMine();
  backToIsland();
  $('cmp-h').focus({ preventScroll: true });
}
$('clearcities').addEventListener('click', clearCities);

function removeCity(c) {
  const i = cities.indexOf(c); if (i < 0) return;
  cities.splice(i, 1);
  if (added === c.id) added = null;
  saveCities();
  if (near === c) near = myCity() || cities[cities.length - 1] || null;
  render();
  showMine();
  if (!near) backToIsland(); else { drawTowns(); showByron(); renderBars(); }
  $('cmp-h').focus({ preventScroll: true });
}

/* Type it in, and "Find my wind" */
$('myform').addEventListener('submit', e => {
  e.preventDefault();
  const box = $('myerr'), how = howNow();
  clearMyErr();
  if (how === 'city') return $('find').disabled ? undefined : findCity();
  if (how !== 'type') return;
  result = null; showMine();
  if (!cups) {
    const c = readField(km ? FIELDS.kmh : FIELDS.mph);
    if (c.err) return showErr(box, c.el, c.err);
    const mph = km ? c.v / KM : c.v;
    return fly({ mph, how: 'mph' }, 'type', () => `Flying the fish at ${speed(mph)}.`);
  }
  const a = readField(FIELDS.spins), b = readField(km ? FIELDS.cm : FIELDS.inches);
  if (a.err) return showErr(box, a.el, a.err);
  if (b.err) return showErr(box, b.el, b.err);
  const inches = km ? b.v / 2.54 : b.v;
  store.set('inches', inches);
  const mph = a.v * inches * 2 * Math.PI * 60 / 63360 * 2.5;
  if (mph > 200) return showErr(box, a.el, `That works out to about ${speed(mph)}, faster than this page can show. Try counting again.`);
  fly({ mph, how: 'spins', spins: a.v, inches }, 'type', () => `${a.v} spins at ${km ? +(inches * 2.54).toFixed(1) + ' cm' : +inches.toFixed(1) + ' inches'} is about ${speed(mph)}.`);
});

/* Tap the unit to switch the whole page. Numbers already typed are changed to match. */
$('unit').addEventListener('click', () => {
  km = !km;
  store.set('km', km);
  const convert = (id, k) => { const v = $(id).value.trim().replace(',', '.'); if (v && Number.isFinite(+v)) $(id).value = +(km ? v * k : v / k).toFixed(1); };
  convert('mymph', KM); convert('inches', 2.54);
  clearMyErr();
  showMine();
  render();
  renderBars();
  showByron();
  STATIONS.forEach(s => drawStation(s.id));
  $('emsg').textContent = '';
  count('Switch units', { unit: unit() });
});

function restoreForm() {
  const inches = store.get('inches'), saved = typeof inches === 'number' && inches >= 1 && inches <= 24;
  $('inches').value = saved ? +(km ? inches * 2.54 : inches).toFixed(1) : km ? 10 : 4;
  if (my) {
    $('myform').querySelector(`input[name=how][value=${my.how === 'city' || my.how === 'seen' ? my.how : 'type'}]`).checked = true;
    cups = my.how === 'spins';
    if (cups && Number.isFinite(my.spins)) $('spins').value = my.spins;
    if (my.how === 'mph') $('mymph').value = +(km ? my.mph * KM : my.mph).toFixed(1);
  }
  showMine();
}

/* ===== A name for the title, kept only in this device's browser ===== */
function showName() {
  const n = store.get('name'), name = typeof n === 'string' ? n.trim().slice(0, 16) : '';
  const title = name ? `${name}'s backyard wind fish` : 'Backyard wind fish';
  $('read').querySelector('h1').textContent = title;
  document.title = title;
  $('kid').value = name;
  $('noname').hidden = !name;
}
$('nameform').addEventListener('submit', e => {
  e.preventDefault();
  store.set('name', $('kid').value.trim().slice(0, 16) || null);
  if (!help.name) shown('name');          // no need to ask again
  showName();
  $('whose').open = false;
});
$('noname').addEventListener('click', () => { store.set('name', null); showName(); $('kid').focus(); });

/* ===== First-visit help =====
   1. A card under the title asks for a name. 2. After Save or Not now, a hand slides the wind up to a hurricane and back down.
   3. When the hand is done or a tap stops it, or after they move the slider: "Now try your city!" It fades away by itself, or at a tap.
   Each one shows once; "Show me how to use this" plays them again. */
const HINT_MS = 10000, FADE_MS = 500;     // how long the city hint stays, and its fade (same as .bub.bye in style.css)
const HAND_TOP = 90, HAND_MS = 9000;      // how high the hand slides, and how long it takes
let help = store.get('help');             // what was already shown: { hand, city, name }
if (!help || typeof help !== 'object') {
  const known = !!(my || cities.length || store.get('name') || Object.keys(entries).length);   // they already know the page
  help = { hand: known, city: known, name: known };
  if (known) store.set('help', help);
}
const shown = k => { help[k] = true; store.set('help', help); };
const inView = e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; };
const glide = () => (reduce.matches ? 'auto' : 'smooth');
let handRun = 0;                          // goes up by one to stop the hand, or a card that is about to open
let handOn = false;

function placeHand() {
  const s = $('try'), r = s.getBoundingClientRect();
  $('hand').style.transform = `translate(${r.left + scrollX + 9 + s.value / 160 * (r.width - 18) - 23.5}px, ${r.top + scrollY + r.height / 2 - 3}px)`;
}
function stopHand(keep) {
  handRun++;
  if (!handOn) return;
  handOn = false;
  $('hand').classList.remove('on');
  document.body.classList.remove('showing');
  if (!keep) play = null;
  render();
}
function startHand(delay = 1300) {
  if (help.hand || reduce.matches) return;
  const run = ++handRun;
  let start = 0;
  const wait = () => {
    if (run !== handRun || reduce.matches) return;
    if (document.hidden || !inView($('try'))) return setTimeout(wait, 100);
    shown('hand');
    handOn = true;
    document.body.classList.add('showing');
    placeHand();
    $('hand').classList.add('on');
    setTimeout(() => requestAnimationFrame(slide), 350);   // once the hand has faded in
  };
  const slide = now => {
    if (run !== handRun) return;
    start = start || now;
    const t = (now - start) / HAND_MS;
    if (t >= 1) { stopHand(); return cityHintSoon(); }
    const u = t < .5 ? t / .5 : t < .62 ? 1 : 1 - (t - .62) / .38, from = my ? my.mph : EXAMPLE_MPH;
    play = from + (HAND_TOP - from) * u * u * (3 - 2 * u);
    render(); placeHand();
    requestAnimationFrame(slide);
  };
  setTimeout(wait, delay);
}
// Any touch or key stops the hand. Using something else on the page also closes the card or cancels what was about to start; scrolling doesn't.
let stoppedHand = false;                  // this press stopped the hand: the city hint comes when they let go
const touched = e => {
  if ($('namecard').contains(e.target) || (e.type === 'keydown' && /^(Tab|Shift)$/.test(e.key) && !handOn)) return;
  if (handOn || (e.target.closest && e.target.closest('input, button, select, a, summary, .mapbox'))) {
    if (!$('namecard').hidden) closeCard();
    if (handOn && e.target !== $('city')) { if (e.type === 'keydown') cityHintSoon(); else stoppedHand = true; }
    stopHand(e.target === $('try'));
  }
};
addEventListener('pointerdown', touched, true);
addEventListener('keydown', touched, true);
$('try').addEventListener('input', () => { stopHand(true); if (!help.hand) shown('hand'); });

let hintTimers = [];                      // the hint about to open, and the fades
let hintWaiting = false;                  // the hint is open, but the city box has not been on the screen yet
const later = (f, ms) => hintTimers.push(setTimeout(f, ms));
function hideCityHint() {
  hintTimers.forEach(clearTimeout);
  hintTimers = [];
  hintWaiting = false;
  for (const id of ['cityhint', 'tocity']) { $(id).hidden = true; $(id).classList.remove('bye'); }
  $('city').classList.remove('glow', 'last');
}
function fadeOut(id) {
  $(id).classList.add('bye');
  later(() => { $(id).hidden = true; }, FADE_MS);
}
function cityBoxSeen() {                  // the bubble's time starts once the city box is on the screen
  if (!hintWaiting || !inView($('city'))) return;
  hintWaiting = false;
  $('tocity').hidden = true;
  later(() => { fadeOut('cityhint'); $('city').classList.add('last'); }, HINT_MS);
}
function showCityHint() {
  if (help.city || howNow() !== 'city') return;
  hideCityHint();
  shown('city');
  $('cityhint').hidden = false;
  $('city').classList.add('glow');
  hintWaiting = true;
  cityBoxSeen();
  if (!hintWaiting) return;
  $('tocity').hidden = false;
  later(() => fadeOut('tocity'), HINT_MS);
}
const cityHintSoon = () => { if (!help.city) later(showCityHint, 50); };   // as the hand fades away
$('try').addEventListener('change', cityHintSoon);
// A tap anywhere closes the hint. A finger that scrolls ends in pointercancel, so scrolling down to the city box doesn't.
const hintOnScreen = () => !$('tocity').hidden || (!$('cityhint').hidden && !hintWaiting);
let hintPress = false;                    // the hint was already showing when this press began
addEventListener('pointerdown', e => { hintPress = hintOnScreen() && !$('tocity').contains(e.target); }, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
  if (stoppedHand) cityHintSoon();
  else if (hintPress && (type === 'pointerup' || e.target === $('try'))) hideCityHint();
  stoppedHand = hintPress = false;
}, true);
for (const type of ['scroll', 'resize']) addEventListener(type, cityBoxSeen, { passive: true });
$('city').addEventListener('animationiteration', () => { if ($('city').classList.contains('last')) $('city').classList.remove('glow', 'last'); });   // end the glow between pulses
$('tocity').addEventListener('click', () => { $('tocity').hidden = true; $('myform').scrollIntoView({ block: 'start', behavior: glide() }); $('city').focus({ preventScroll: true }); });
$('city').addEventListener('input', hideCityHint);
$('myform').addEventListener('change', e => { if (e.target.name === 'how') hideCityHint(); });

let replay = false;                       // "Show me how to use this" was tapped
function startHelp(focus) {
  if (help.name) return startHand();
  const run = ++handRun;
  const open = () => {
    if (run !== handRun) return;
    if (document.hidden || !inView($('read').querySelector('h1'))) return setTimeout(open, 400);
    shown('name');
    $('kid2').value = $('kid').value;
    $('namecard').hidden = false;
    if (focus) $('kid2').focus({ preventScroll: true });
  };
  setTimeout(open, 900);
}
function closeCard() {
  const h = $('read').querySelector('h1');
  if ($('namecard').contains(document.activeElement)) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  $('namecard').hidden = true;
}
function afterCard() {                    // Save, Not now, or a tap on the picture: on to the hand
  closeCard();
  if (reduce.matches) { if (replay) showCityHint(); return; }
  if (help.hand) return;
  $('try').scrollIntoView({ block: 'nearest', behavior: glide() });
  startHand(50);                          // right as the card closes
}
$('notnow').addEventListener('click', afterCard);
$('live').addEventListener('click', () => { if (!$('namecard').hidden) afterCard(); });
$('namecard').addEventListener('keydown', e => { if (e.key === 'Escape') afterCard(); });
$('namecard').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('kid2').value.trim().slice(0, 16), h = $('read').querySelector('h1');
  if (!name) return $('kid2').focus();
  store.set('name', name);
  showName();
  afterCard();
  h.classList.remove('new'); void h.offsetWidth; h.classList.add('new');
});
function foundWind() {                    // they found their own way, so these are no longer needed
  hideCityHint();
  if (!help.hand) shown('hand');
  if (my.how === 'city' && !help.city) shown('city');
}
$('showme').addEventListener('click', e => {
  replay = true;
  help = { hand: false, city: false, name: false };
  hideCityHint();
  $('namecard').hidden = true;
  $('myform').querySelector('input[name=how][value=city]').checked = true;
  clearMyErr(); showMine();
  play = null; render();
  scrollTo({ top: 0, behavior: glide() });
  startHelp(e.detail === 0);              // opened with the keyboard: start in the name box
});

/* ===== Map windsocks ===== */
// A tapered tube of five bands. The wide end sits on (0,0). "from" is degrees
// the wind comes from; the tube points downwind (from + 180). Weak wind makes it
// shorter and droop toward the ground (screen down, since north is always up).
const SOCK_ON = { len: 84, w0: 11, w1: 5.5, a: '#f26a21', b: '#ffffff', edge: '#12293d' };
const SOCK_OFF = { len: 44, w0: 8, w1: 4, a: '#9aa6ae', b: '#dfe5e9', edge: '#5b6a75' };
function sockShape(mph, from, t, look) {
  const st = 1 - Math.exp(-mph / 8);
  const len = look === SOCK_OFF ? look.len : look.len * (0.45 + 0.55 * st);
  const down = Math.PI / 2;
  const dirA = from == null ? down : ((from + 180) % 360 - 90) * Math.PI / 180;
  const droop = 1 - st, N = 10;
  const amp = mph > 0 ? 0.05 + 0.2 * droop : 0, speed = 2 + 9 * st;
  // Sag toward the ground, but never more than 60 degrees, so the direction always reads right.
  const MAX_SAG = Math.PI / 3;
  const turn = (a, b, k) => { const d = ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; return a + (from == null ? d : Math.max(-MAX_SAG, Math.min(MAX_SAG, d))) * k; };
  const pts = [[0, 0]], ang = [];
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N;
    const a = turn(dirA, down, Math.pow(droop, 1.5 - u)) + Math.sin(t * speed - u * 5) * amp * u;
    ang.push(a);
    const p = pts[i];
    pts.push([p[0] + Math.cos(a) * len / N, p[1] + Math.sin(a) * len / N]);
  }
  const L = [], R = [];
  pts.forEach((p, i) => {
    const a = i === 0 ? ang[0] : i === N ? ang[N - 1] : (ang[i - 1] + ang[i]) / 2;
    const hw = look.w0 + (look.w1 - look.w0) * i / N, nx = -Math.sin(a) * hw, ny = Math.cos(a) * hw;
    L.push([p[0] + nx, p[1] + ny]); R.push([p[0] - nx, p[1] - ny]);
  });
  const xs = [...L, ...R].map(p => p[0]), ys = [...L, ...R].map(p => p[1]);
  const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const f = q => q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  const bands = [];
  for (let b = 0; b < 5; b++) bands.push('M' + f([...L.slice(b * 2, b * 2 + 3), ...R.slice(b * 2, b * 2 + 3).reverse()]) + 'Z');
  return { bands, edge: 'M' + f([...L, ...R.reverse()]) + 'Z', box };
}

/* ===== The map ===== */
let ML = null, map = null, sockT = 0;
const marks = {};
let sel = null;
const coarse = matchMedia('(pointer: coarse)').matches;
const bounds = () => {
  const la = STATIONS.map(s => s.lat), lo = STATIONS.map(s => s.lon);
  return [[Math.min(...lo), Math.min(...la)], [Math.max(...lo), Math.max(...la)]];
};
// Room around the stations for the map's buttons and the labels. On narrow screens the
// island sits left of center, because most labels (and readings) stick out to the right.
const pad = () => {
  const W = $('map').clientWidth || 400;
  // Wide maps: the stations sit in the middle, clear of the buttons, so little room is needed above and below.
  return W >= 600 ? { top: 36, bottom: 36, left: 140, right: 110 }
    : { top: 84, bottom: 76, left: 140, right: Math.max(110, W - 140 - 60) };
};
const SVGNS = 'http://www.w3.org/2000/svg';

function makeMarkerEl(s, onTap = () => tapStation(s.id)) {
  const el = document.createElement('div');
  el.className = 'st';
  el.dataset.pos = s.side === 'left' ? 'l' : 'r';
  const hit = document.createElement('button');
  hit.type = 'button'; hit.className = 'hit';
  const lab = document.createElement('span'); lab.className = 'lab'; lab.setAttribute('aria-hidden', 'true');
  hit.append(lab);
  hit.addEventListener('click', e => { e.stopPropagation(); onTap(); });
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '-100 -100 200 200'); svg.setAttribute('aria-hidden', 'true');
  const g = document.createElementNS(SVGNS, 'g'); g.setAttribute('class', 'sock');
  const parts = [];
  for (let i = 0; i < 6; i++) { const p = document.createElementNS(SVGNS, 'path'); g.append(p); parts.push(p); }
  parts[5].setAttribute('fill', 'none'); parts[5].setAttribute('stroke-width', '1.5'); parts[5].setAttribute('stroke-linejoin', 'round');
  const pt = document.createElementNS(SVGNS, 'circle');
  svg.append(g, pt);
  el.append(hit, svg);
  return { el, hit, lab, g, parts, pt, phase: Math.random() * 6 };
}

function drawSock(id) {
  const m = marks[id]; if (!m) return;
  const s = byId[id], e = entries[id];
  paintSock(m, e ? { mph: e.mph, from: e.dir == null ? null : e.dir * 22.5 } : null, s.start === 'dot');
}
// r = { mph, from } or null. With no reading: a dot if dot is true, else a gray limp windsock.
function paintSock(m, r, dot) {
  if (!r && dot) {
    m.g.style.display = 'none';
    Object.entries({ r: 7, fill: '#12293d', stroke: '#ffffff', 'stroke-width': 3 }).forEach(([k, v]) => m.pt.setAttribute(k, v));
    return;
  }
  const look = r ? SOCK_ON : SOCK_OFF;
  const sh = r ? sockShape(r.mph, r.from, m.phase + sockT, look) : sockShape(0, null, 0, look);
  m.g.style.display = '';
  sh.bands.forEach((d, i) => { m.parts[i].setAttribute('d', d); m.parts[i].setAttribute('fill', i % 2 ? look.b : look.a); });
  m.parts[5].setAttribute('d', sh.edge); m.parts[5].setAttribute('stroke', look.edge);
  Object.entries({ r: 5, fill: '#ffffff', stroke: '#12293d', 'stroke-width': 3 }).forEach(([k, v]) => m.pt.setAttribute(k, v));
}
const drawAllSocks = () => { STATIONS.forEach(s => drawSock(s.id)); if (byronMark) paintSock(byronMark, byronReading(), false); cities.forEach(c => { const v = towns.get(c.id); if (v) paintSock(v.m, c, false); }); };

function speedDir(e) {
  const r = Math.round(e.mph);
  return r === 0 ? `0 ${unit()}, calm` : speed(e.mph) + (e.dir != null ? ` from ${POINTS[e.dir]}` : '');
}
const stationLine = e => speedDir(e) + ' · ' + when(e.t);

function drawStation(id) {
  const s = byId[id], e = entries[id], m = marks[id];
  const line = e ? stationLine(e) : 'No reading yet';
  if (m) {
    m.lab.textContent = '';
    if (e || s.start === 'sock') {
      const b = document.createElement('b'); b.textContent = s.name;
      m.lab.append(b, document.createElement('br'), e ? speedDir(e) : line);
      if (e) { const t = document.createElement('small'); t.textContent = when(e.t); m.lab.append(document.createElement('br'), t); }
    } else m.lab.textContent = s.name;
    m.el.classList.toggle('old', !!e && isOld(e.t));
    m.el.classList.toggle('sel', sel === id);
    m.hit.setAttribute('aria-label', `${s.name}: ${e ? line : 'no reading yet'}. Add its wind.`);
    drawSock(id);
    schedulePlace();
  }
  const fb = document.querySelector(`#stlist [data-id="${id}"]`);
  if (fb) fb.textContent = e ? `${s.name}: ${line}` : s.name;
}

/* Label placement: each label tries six spots around its point and takes the one
   that stays clear of other labels, windsocks, the map's buttons and the map edge. */
const SPOTS_R = ['r', 'ru', 'rd', 'l', 'lu', 'ld'], SPOTS_L = ['l', 'lu', 'ld', 'r', 'ru', 'rd'];
let placeQueued = false;
function schedulePlace() {
  if (placeQueued || !map) return;
  placeQueued = true;
  requestAnimationFrame(() => { placeQueued = false; placeLabels(); });
}
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
// r = { mph, from } or null, like paintSock
function sockBox(r, dot, p) {
  if (!r && dot) return { x: p.x - 9, y: p.y - 9, w: 18, h: 18 };
  const b = (r ? sockShape(r.mph, r.from, 0, SOCK_ON) : sockShape(0, null, 0, SOCK_OFF)).box;
  return { x: p.x + b.x0 - 4, y: p.y + b.y0 - 4, w: b.x1 - b.x0 + 8, h: b.y1 - b.y0 + 8 };
}
function placeLabels() {
  const mb = $('mapbox').getBoundingClientRect(), W = mb.width, H = mb.height;
  const rel = el => { const r = el.getBoundingClientRect(); return { x: r.left - mb.left, y: r.top - mb.top, w: r.width, h: r.height }; };
  const ui = ['.mtitle', '.seg', '.zoom', '.home', '.maplibregl-ctrl-attrib', '#mapmsg']
    .map(q => $('mapbox').querySelector(q)).filter(el => el && el.offsetParent).map(rel);
  // The point's own place on screen: a city can sit on the next copy of the world.
  const spot = m => { const r = m.hit.getBoundingClientRect(); return { x: r.left + r.width / 2 - mb.left, y: r.top + r.height / 2 - mb.top }; };
  const list = away ? cities.filter(c => towns.has(c.id)).map(c => ({ m: towns.get(c.id).m, r: c, left: c.from > 180 && c.from < 360 }))
    : STATIONS.filter(s => marks[s.id]).map(s => { const e = entries[s.id]; return { m: marks[s.id], r: e ? { mph: e.mph, from: e.dir == null ? null : e.dir * 22.5 } : null, dot: s.start === 'dot', left: s.side === 'left' }; });
  list.forEach(o => { o.p = spot(o.m); });
  const socks = list.map(o => sockBox(o.r, o.dot, o.p));
  const placed = [];
  list.forEach(({ m, p, left }) => {
    const w = m.lab.offsetWidth, h = m.lab.offsetHeight;
    let best = null;
    (left ? SPOTS_L : SPOTS_R).forEach((pos, i) => {
      const r = { x: pos[0] === 'r' ? p.x + 14 : p.x - 14 - w, y: pos[1] === 'u' ? p.y - h - 14 : pos[1] === 'd' ? p.y + 14 : p.y - h / 2, w, h };
      let score = i * 0.5;                                   // gently prefer the usual spot
      placed.forEach(o => { score += overlap(r, o) * 4; });
      ui.forEach(o => { score += overlap(r, o) * 3; });
      socks.forEach(o => { score += overlap(r, o); });
      score += (w * h - overlap(r, { x: 0, y: 0, w: W, h: H })) * 2;   // off the map edge
      if (!best || score < best.score) best = { pos, score, r };
    });
    if (m.el.dataset.pos !== best.pos) m.el.dataset.pos = best.pos;
    placed.push(best.r);
  });
}

function buildFallbackList() {
  const box = $('stlist'); box.textContent = '';
  STATIONS.forEach(s => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.id = s.id;
    b.addEventListener('click', () => tapStation(s.id));
    box.append(b); drawStation(s.id);
  });
}

function mapFailed() {
  buildFallbackList();
  $('mapfail').hidden = false;
}
$('mapretry').addEventListener('click', () => { $('mapfail').hidden = true; startMap(); });

function showMapMsg(text) { const m = $('mapmsg'); m.textContent = text || ''; m.hidden = !text; schedulePlace(); }

async function startMap() {
  if (map) return;
  try {
    ML = ML || await import(MAPLIBRE);
    map = new ML.Map({
      container: 'map', style: STREET,
      bounds: bounds(), fitBoundsOptions: { padding: pad() },
      minZoom: 8, maxZoom: 18, maxPitch: 0,
      dragRotate: false, pitchWithRotate: false, touchPitch: false,
      cooperativeGestures: coarse,        // touch: two fingers move the map, one finger scrolls the page
      attributionControl: { compact: false },
    });
  } catch (err) { map = null; mapFailed(); return; }
  islandView(false);
  map.touchZoomRotate.disableRotation();
  if (map.keyboard && map.keyboard.disableRotation) map.keyboard.disableRotation();
  map.on('move', schedulePlace);
  map.on('idle', schedulePlace);
  map.on('resize', schedulePlace);
  if (document.fonts) document.fonts.ready.then(schedulePlace);
  map.on('error', () => { if (!navigator.onLine) showMapMsg("No internet right now. The map may stay blank until you're back online."); });
  STATIONS.forEach(s => {
    const m = makeMarkerEl(s);
    m.marker = new ML.Marker({ element: m.el, anchor: 'center' }).setLngLat([s.lon, s.lat]).addTo(map);
    // The button inside carries the name; keep the wrapper out of the tab order.
    ['tabindex', 'role', 'aria-label'].forEach(a => m.el.removeAttribute(a));
    marks[s.id] = m;
    drawStation(s.id);
  });
  addByronPin();
  if (away) showCities(cities.length > 1 ? 'all' : 'near');
}

/* Byron Airport on the map: the same windsock as the stations, flying with Byron's
   reading (gray and limp when there is none). Tapping it jumps to the Byron strip. */
let byronMark = null;
const byronReading = () => {
  const d = byron.data;
  return d && d.mph != null ? { mph: d.mph, from: Math.round(d.mph) > 0 ? d.dir : null } : null;
};
function goToStrip() {
  $('byron').scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' });
  $('byron').focus({ preventScroll: true });
}
function addByronPin() {
  const m = makeMarkerEl({ id: 'KC83' }, goToStrip);
  new ML.Marker({ element: m.el, anchor: 'center' }).setLngLat([BYRON_SPOT.lon, BYRON_SPOT.lat]).addTo(map);
  ['tabindex', 'role', 'aria-label'].forEach(a => m.el.removeAttribute(a));
  byronMark = m;
  drawByronPin();
}
function drawByronPin() {
  const m = byronMark; if (!m) return;
  const d = byron.data, r = byronReading();
  const line = r ? speed(r.mph) + (r.from != null ? ` from ${compass(r.from)}` : '')
    : d ? 'No wind reading right now' : byron.error ? "Couldn't load the wind" : 'Getting the wind…';
  const b = document.createElement('b'); b.textContent = BYRON_SPOT.name;
  m.lab.textContent = ''; m.lab.append(b, document.createElement('br'), line);
  if (r && d.t) { const t = document.createElement('small'); t.textContent = laWhen(d.t); m.lab.append(document.createElement('br'), t); }
  m.el.classList.toggle('old', !!(r && d.t && isOld(d.t)));
  m.hit.setAttribute('aria-label', `${BYRON_SPOT.name}: ${line}. Go to Byron's wind.`);
  paintSock(m, r, false);
}

/* The cities map: a windsock for every city that was looked up. The title and strip follow the city in "near". */
const towns = new Map();      // city id → { m, pin }
function drawTown(c) {
  const { m } = towns.get(c.id), line = speed(c.mph) + (c.from != null ? ` from ${compass(c.from)}` : '');
  const b = document.createElement('b'); b.textContent = cityName(c);
  m.lab.textContent = ''; m.lab.append(b, document.createElement('br'), 'about ' + line);
  m.el.classList.toggle('old', isOld(c.t));
  m.el.classList.toggle('sel', c === near && cities.length > 1);
  m.hit.setAttribute('aria-label', `${cityName(c)}: about ${line}. Show its wind.`);
  paintSock(m, c, false);
}
function drawTowns() {
  const show = map && away ? cities : [];
  towns.forEach((v, id) => { if (!show.some(c => c.id === id)) { v.pin.remove(); towns.delete(id); } });
  show.forEach(c => {
    if (!towns.has(c.id)) {
      const m = makeMarkerEl({ id: c.id }, () => { near = c; showByron(); renderBars(); if ($('mycheck').textContent) showMine(); goToStrip(); });
      m.el.classList.add('town');
      const pin = new ML.Marker({ element: m.el, anchor: 'center' }).setLngLat([c.lon, c.lat]).addTo(map);
      ['tabindex', 'role', 'aria-label'].forEach(a => m.el.removeAttribute(a));
      towns.set(c.id, { m, pin });
    }
    drawTown(c);
  });
  schedulePlace();
}
function showTitles() {
  $('mapbox').classList.toggle('away', away);
  $('mapname').textContent = away ? cityName(near) : "Eggy's Island";
  $('mapsub').textContent = away ? (cityName(near) === near.name ? near.area : '') : 'Tap a station to add its wind';
  $('mapcat').toggleAttribute('hidden', away);
  $('mappane').setAttribute('aria-label', away ? 'Map of my cities' : "Weather stations on Eggy's Island");
  // The satellite photos only cover the U.S.
  const photos = !away || cities.every(c => c.us);
  $('seg').hidden = !photos;
  if (!photos && $('bSat').getAttribute('aria-pressed') === 'true') setBase(false);
  $('cities').hidden = !(away ? cities.length > 1 : cities.length);
  $('cities').textContent = away ? 'See all cities' : 'My cities';
}
// view: 'new' lands above the city and zooms in, 'near' goes straight there, 'all' fits every city.
function showCities(view) {
  away = true;
  store.set('away', true);
  if (sel) { const old = sel; sel = null; $('entry').hidden = true; drawStation(old); }
  if (map) {
    map.stop();
    map.setMinZoom(0);
    const at = [near.lon, near.lat];
    if (view === 'all' && cities.length > 1) {
      const v = map.cameraForBounds(allCities(), { padding: { top: 100, bottom: 150, left: 90, right: 115 }, maxZoom: CITY_ZOOM });
      if (v) map.jumpTo(v);
    } else if (view === 'new' && !reduce.matches) {
      map.jumpTo({ center: at, zoom: CITY_ZOOM - 1.5 }); map.easeTo({ center: at, zoom: CITY_ZOOM, duration: 1200 });
    } else map.jumpTo({ center: at, zoom: CITY_ZOOM });
  }
  showByron();
  renderBars();
}
// The smallest box around every city, going across the Pacific when that is shorter.
function allCities() {
  const lons = cities.map(c => c.lon).sort((a, b) => a - b), n = lons.length;
  let gap = lons[0] + 360 - lons[n - 1], west = lons[0], east = lons[n - 1];
  for (let i = 1; i < n; i++) if (lons[i] - lons[i - 1] > gap) { gap = lons[i] - lons[i - 1]; west = lons[i]; east = lons[i - 1] + 360; }
  const lats = cities.map(c => c.lat);
  return [[west, Math.min(...lats)], [east, Math.max(...lats)]];
}
$('cities').addEventListener('click', () => showCities('all'));
function backToIsland() {
  if (!away) return islandView(!reduce.matches);
  away = false;
  store.set('away', false);
  if (map) { map.stop(); islandView(false); map.setMinZoom(8); }
  showByron();
  renderBars();
}

function setBase(sat) {
  $('bMap').setAttribute('aria-pressed', String(!sat));
  $('bSat').setAttribute('aria-pressed', String(sat));
  if (map) map.setStyle(sat ? SATELLITE : STREET, { diff: false });
}
$('bMap').addEventListener('click', () => setBase(false));
$('bSat').addEventListener('click', () => setBase(true));
$('zin').addEventListener('click', () => map && map.zoomIn({ animate: !reduce.matches }));
$('zout').addEventListener('click', () => map && map.zoomOut({ animate: !reduce.matches }));
// The opening view: centered on the middle of the stations, OPEN_ZOOM_IN levels closer
// than the zoom where all six fit. "Back to island" returns here.
function islandView(animate) {
  if (!map) return;
  const b = bounds(), fitAll = map.cameraForBounds(b, { padding: pad() });
  const v = { center: [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2], zoom: Math.min(18, (fitAll ? fitAll.zoom : 13) + OPEN_ZOOM_IN) };
  if (animate) map.easeTo(v); else map.jumpTo(v);
}
$('home').addEventListener('click', backToIsland);

/* ===== Entry row for one station ===== */
POINTS.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = p; $('edir').append(o); });

function tapStation(id) {
  openEntry(id);
  count('Station tap', { station: byId[id].name });
}

function openEntry(id) {
  const s = byId[id]; if (!s) return;
  if (away) backToIsland();
  const prev = sel; sel = id;
  if (prev && prev !== id) drawStation(prev);
  drawStation(id);
  $('entry').hidden = false;
  $('ename').textContent = s.name;
  $('elink').href = STATION_PAGE + encodeURIComponent(s.id);
  const e = entries[id];
  $('emph').value = e ? +e.mph.toFixed(1) : '';
  $('edir').value = e && e.dir != null ? String(e.dir) : '';
  clearErr($('eerr'), ['emph', 'edir']);
  $('emsg').textContent = '';
  $('entry').scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' });
  $('ename').focus({ preventScroll: true });
}

$('entry').addEventListener('submit', ev => {
  ev.preventDefault();
  if (!sel) return;
  const box = $('eerr');
  clearErr(box, ['emph', 'edir']);
  $('emsg').textContent = '';
  const r = readField(FIELDS.emph);
  if (r.err) return showErr(box, r.el, r.err);
  const d = $('edir').value === '' ? null : +$('edir').value;
  if (Math.round(r.v) > 0 && d == null) return showErr(box, $('edir'), 'Pick the direction the wind is coming from.');
  entries[sel] = { mph: r.v, dir: Math.round(r.v) > 0 ? d : null, t: Date.now() };
  saveEntries();
  drawStation(sel);
  renderBars();
  $('emsg').textContent = `${byId[sel].name}: ${stationLine(entries[sel])}`;
});

$('eclear').addEventListener('click', () => {
  if (!sel) return;
  delete entries[sel];
  saveEntries();
  $('emph').value = ''; $('edir').value = '';
  clearErr($('eerr'), ['emph', 'edir']);
  drawStation(sel);
  renderBars();
  $('emsg').textContent = `${byId[sel].name} cleared.`;
});

/* ===== Byron Airport (KC83) ===== */
const UNITS = { 'wmoUnit:km_h-1': 0.621371, 'wmoUnit:m_s-1': 2.236936, 'wmoUnit:kn': 1.150779, 'wmoUnit:kt': 1.150779, 'wmoUnit:mi_h-1': 1 };
function toMph(q) {
  if (!q || typeof q.value !== 'number' || !Number.isFinite(q.value)) return null;
  const k = UNITS[q.unitCode];
  return k ? q.value * k : null;      // an unknown unit is treated as no reading, never guessed
}
const byron = { data: null, error: '', loading: false, last: 0, timer: 0 };
const LA = 'America/Los_Angeles';
const laDay = t => new Date(t).toLocaleDateString('en-US', { timeZone: LA, month: 'short', day: 'numeric' });
function laWhen(t) {
  const time = new Date(t).toLocaleTimeString('en-US', { timeZone: LA, hour: 'numeric', minute: '2-digit' });
  return laDay(t) === laDay(Date.now()) ? time : laDay(t) + ', ' + time;
}
function age(t) {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 120) return m + ' minutes';
  const h = Math.floor(m / 60);
  return h < 48 ? h + ' hours' : Math.floor(h / 24) + ' days';
}

async function loadByron() {
  if (byron.loading) return;
  byron.loading = true;
  clearTimeout(byron.timer);
  const ac = new AbortController(), stop = setTimeout(() => ac.abort(), 15000);
  try {
    const res = await fetch(BYRON_URL, { headers: { Accept: 'application/geo+json' }, signal: ac.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const obs = ((await res.json()).features || []).map(f => f.properties || {})
      .filter(o => Number.isFinite(Date.parse(o.timestamp)))
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    // Newest reading that has a speed; if none do, the newest one (shown as "No wind reading").
    const p = obs.find(o => toMph(o.windSpeed) != null) || obs[0] || {};
    const t = Date.parse(p.timestamp);
    const dir = p.windDirection && typeof p.windDirection.value === 'number' && Number.isFinite(p.windDirection.value) ? p.windDirection.value : null;
    byron.data = { mph: toMph(p.windSpeed), dir, t: Number.isFinite(t) ? t : null };
    byron.error = '';
  } catch (e) {
    byron.error = navigator.onLine ? 'failed' : 'offline';
  } finally {
    clearTimeout(stop);
    byron.loading = false;
    byron.last = Date.now();
    showByron();
    renderBars();
    scheduleByron();
  }
}
function scheduleByron() {
  clearTimeout(byron.timer);
  if (document.visibilityState === 'visible') byron.timer = setTimeout(loadByron, Math.max(0, BYRON_EVERY - (Date.now() - byron.last)));
}
document.addEventListener('visibilitychange', scheduleByron);
$('bretry').addEventListener('click', () => { $('btitle').textContent = 'Byron Airport: getting the wind…'; loadByron(); });

// A city's wind in the same strip, while the map is on the cities.
function showCity() {
  const title = `${cityName(near)}: ${speed(near.mph)}` + (near.from != null ? ` from ${compass(near.from)}` : '');
  const sub = `Estimate from Open-Meteo at ${when(near.t)}` + gusts(near);
  if ($('btitle').textContent !== title) $('btitle').textContent = title;
  if ($('bsub').textContent !== sub) $('bsub').textContent = sub;
  $('bretry').hidden = true;
  $('byron').classList.toggle('old', isOld(near.t));
  $('bfish').hidden = false;
  $('bfish').setAttribute('aria-label', `Small koi flying in ${near.name}'s ${speed(near.mph)} wind`);
  if (!moving()) { bw = bTarget(); paintByron(); }
}
function showByron() {
  drawByronPin();
  showTitles();
  drawTowns();
  if (away) return showCity();
  const south = km ? '21\u00a0km south' : '13 miles south';
  const d = byron.data;
  let title, sub;
  const reading = d && d.mph != null;
  if (!d) {
    if (byron.error) { title = "Byron Airport: couldn't load the wind"; sub = byron.error === 'offline' ? "No internet right now. Try again when you're back online." : 'Check the internet, then try again.'; }
    else { title = 'Byron Airport: getting the wind…'; sub = `Loads by itself, ${south}.`; }
  } else {
    const r = reading ? Math.round(d.mph) : null;
    title = !reading ? 'Byron Airport: No wind reading right now'
      : `Byron Airport: ${speed(d.mph)}` + (r > 0 && d.dir != null ? ` from ${compass(d.dir)}` : '');
    if (!d.t) sub = `Loads by itself, ${south}.`;
    else if (!reading) sub = `Last report ${laWhen(d.t)}, ${south}.`;
    else if (isOld(d.t)) sub = `Measured ${age(d.t)} ago, at ${laWhen(d.t)}. ${south}.`;
    else sub = `Loads by itself. Measured ${laWhen(d.t)}, ${south}.`;
    if (byron.error) sub += byron.error === 'offline' ? ' No internet right now.' : " Couldn't get a newer reading.";
  }
  if ($('btitle').textContent !== title) $('btitle').textContent = title;
  if ($('bsub').textContent !== sub) $('bsub').textContent = sub;
  $('bretry').hidden = !byron.error;
  $('byron').classList.toggle('old', !!(reading && d.t && isOld(d.t)));
  const c = $('bfish');
  c.hidden = !reading;
  c.setAttribute('aria-label', reading ? `Small koi flying in Byron's ${speed(d.mph)} wind` : 'No Byron koi without a reading');
  if (!moving()) { bw = bTarget(); paintByron(); }
}

// Small koi: the same fish() as the house, scaled down, with a little pole.
let bw = 0, bph = 1, bctx = null;
const stripWind = () => (away ? near : byronReading());
const bTarget = () => { const r = stripWind(); return r ? r.mph : 0; };
function fitByron() { bctx = fit($('bfish')); }
function paintByron() {
  if (!bctx || !stripWind()) return;
  const [g, W, H] = bctx, d = Math.min(2, devicePixelRatio || 1), s = 0.38, ox = 12, oy = 12;
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  g.setTransform(d * s, 0, 0, d * s, d * (ox - 388 * s), d * (oy - 84 * s));   // (388,84) → (ox,oy)
  g.strokeStyle = '#dfe9ef'; g.lineWidth = 5; g.beginPath(); g.moveTo(388, 72); g.lineTo(388, 84 + (H - oy) / s); g.stroke();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(388, 68, 6, 0, 7); g.fill();
  fish(g, 402, 84, 160, 27, bw, bph);
}

/* ===== Compare the wind ===== */
function renderBars() {
  const rows = [];
  // from: degrees the wind comes from, or null (his own wind has no direction)
  // On the cities map, compare the cities; the island's stations come back with the island.
  const home = away ? myCity() : null;
  if (my && !home) rows.push({ name: my.how === 'seen' ? 'What I saw' : 'My wind', mph: my.mph, from: null, cls: 'mine', about: my.how !== 'mph' });
  if (away) cities.forEach(c => rows.push({ name: cityName(c), mph: c.mph, from: c.from, cls: (c === home ? 'mine' : '') + (isOld(c.t) ? ' old' : ''), about: true, city: c }));
  if (!away && byron.data && byron.data.mph != null) rows.push({ name: 'Byron', mph: byron.data.mph, from: byron.data.dir, cls: byron.data.t && isOld(byron.data.t) ? 'old' : '' });
  if (!away) STATIONS.forEach(s => { const e = entries[s.id]; if (e) rows.push({ name: s.name, mph: e.mph, from: e.dir == null ? null : e.dir * 22.5, cls: isOld(e.t) ? 'old' : '' }); });
  const top = Math.max(20, ...rows.map(r => r.mph));
  const ul = $('bars'), held = ul.contains(document.activeElement) ? document.activeElement.dataset.id : null; ul.textContent = '';
  rows.forEach(r => {
    const li = document.createElement('li'); li.className = r.cls;
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.name;
    const tr = document.createElement('span'); tr.className = 'track'; tr.setAttribute('aria-hidden', 'true');
    const fl = document.createElement('span'); fl.className = 'fill'; fl.style.width = (r.mph / top * 100).toFixed(1) + '%';
    tr.append(fl);
    const v = document.createElement('span'); v.className = 'v';
    const mph = Math.round(r.mph), dir = mph > 0 && r.from != null;
    if (dir) {
      // Arrow shows where the wind blows to, the same way the map windsocks point.
      const a = document.createElementNS(SVGNS, 'svg');
      a.setAttribute('class', 'arr'); a.setAttribute('viewBox', '-8 -8 16 16'); a.setAttribute('aria-hidden', 'true');
      a.innerHTML = '<path d="M-6 0H5M1-4.5L5.5 0 1 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
      a.style.transform = `rotate(${(r.from + 90) % 360}deg)`;
      v.append(a);
    }
    v.append((r.about ? 'about ' : '') + speed(r.mph) + (dir ? ' from ' + compass(r.from) : ''));
    if (r.city) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.dataset.id = r.city.id;
      x.setAttribute('aria-label', 'Remove ' + r.name);
      x.addEventListener('click', () => removeCity(r.city));
      v.append(x);
    }
    li.append(nm, tr, v); ul.append(li);
    if (r.city && r.city.id === held) v.lastChild.focus();
  });
  $('clearcities').hidden = !(away && cities.length > 1);      // one city has its own ×
  $('cmpnote').textContent = away ? 'Look up another city to add it here.' : rows.length ? 'Fill in a station to add it here.' : 'Fly the fish or fill in a station to compare.';
}

/* ===== Online / offline ===== */
addEventListener('offline', () => {
  showMapMsg("No internet right now. The map may stay blank until you're back online.");
  byron.error = 'offline'; showByron();
});
addEventListener('online', () => {
  showMapMsg('');
  if (!map) { $('mapfail').hidden = true; startMap(); }
  loadByron();
});

/* ===== Animation: one loop for the house fish, Byron koi and map windsocks ===== */
function tick(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (moving()) {
    w += (target - w) * Math.min(1, dt * 3);
    if (Math.abs(target - w) < 0.01) w = target;     // land exactly on it, or effects that start at this speed never do
    ph += dt * (0.5 + Math.min(w, 110) * 0.1); paint();
    if (stripWind()) { const bt = bTarget(); bw += (bt - bw) * Math.min(1, dt * 3); bph += dt * (0.5 + Math.min(bw, 110) * 0.1); paintByron(); }
    sockT += dt;
    STATIONS.forEach(s => { const e = entries[s.id]; if (e && e.mph > 0) drawSock(s.id); });
    const br = byronMark && byronReading();
    if (br && br.mph > 0) paintSock(byronMark, br, false);
    towns.forEach((v, id) => { const c = cities.find(o => o.id === id); if (c && c.mph > 0) paintSock(v.m, c, false); });
  }
  requestAnimationFrame(tick);
}

// Refresh "old" fading, dates and Byron's age once a minute.
setInterval(() => { STATIONS.forEach(s => drawStation(s.id)); renderBars(); showByron(); if (play == null) render(); refreshCities(); }, 60000);

/* ===== Start ===== */
live = fit($('live'));
fitByron();
new ResizeObserver(() => { live = fit($('live')); paint(); }).observe($('live'));
restoreForm();
showName();
motionPref();
render();
renderBars();
showByron();
startMap();
loadByron();
refreshCities();
startHelp();
requestAnimationFrame(tick);
