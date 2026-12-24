// Draws the Abyss tab as a real Penpot file: the pit and its fissures, and the bone picker
// filled with the app's own answers from src/mechanics/abyss/bones.ts.
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { mechanic } from "../../src/mechanics/list.ts";
import { answer, benchFor, choices, goalNames, goalsOf, hint, lords, mods, oneBone, slotsOf, tileOf, tiles } from "../../src/mechanics/abyss/bones.ts";
import { boneArt, boneGlyphs } from "../../src/mechanics/abyss/glyphs.ts";
import { beside, fissures, marks, order, pit, pitInner, returns } from "../../src/mechanics/abyss/scene.ts";

const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",warn:"#e0a54a",ok:"#8fbf7a" };
const m = mechanic("abyss"), M = m.colour;
const p = penpot.createBuildContext();
const fill=(c,o=1)=>[{fillColor:c,fillOpacity:o}];
const stroke=(c,w=1,style="solid")=>[{strokeColor:c,strokeWidth:w,strokeStyle:style,strokeOpacity:1,strokeAlignment:"center"}];
const rect=(name,x,y,width,height,f,{r=0,s,sw=1,o=1,style}={})=>p.addRect({name,x,y,width,height,r1:r,r2:r,r3:r,r4:r,fills:f?fill(f,o):[],strokes:s?stroke(s,sw,style):[]});
const svg=(name,d,{f,fo=1,s,sw=1.5,style}={})=>p.addPath({name,content:d,fills:f?fill(f,fo):[],strokes:s?stroke(s,sw,style):[]});
const move=(d,x,y,k)=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,a,b)=>`${(x+a*k).toFixed(2)},${(y+b*k).toFixed(2)}`).replace(/ (?=[-\d])/g," ");
const art=(name,x,y,size,color,sw=1.5)=>{const g=boneGlyphs[name]??glyphs[name],k=size/32;p.addGroup({name:`Picture: ${name}`});svg("Fill",move(g.fill,x,y,k),{f:color,fo:.28});svg("Line",move(g.line,x,y,k),{s:color,sw});p.closeGroup();};
const lines=(t,w,size)=>{let n=1,l=0;for(const word of t.split(" ")){const ww=word.length*size*.5;if(l&&l+ww>w){n++;l=0;}l+=ww+size*.25;}return n;};
const text=(t,x,y,w,{size=14,color=C.text,weight=400,align="left",lh=1.35}={})=>{const n=lines(t,w,size),h=Math.ceil(size*lh*n);
  const a={fontId:"sourcesanspro",fontFamily:"sourcesanspro",fontVariantId:weight===400?"regular":"bold",fontWeight:String(weight),fontSize:String(size),fontStyle:"normal",lineHeight:String(lh),letterSpacing:"0",textDecoration:"none",textTransform:"none",textAlign:align,fills:fill(color)};
  p.addText({name:t.slice(0,40),x,y,width:w,height:h,growType:"fixed",content:{type:"root",children:[{type:"paragraph-set",children:[{type:"paragraph",...a,children:[{...a,text:t}]}]}]}});return h;};
const drawer=(x,y,w,h,title,help)=>{rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});if(title)text(title,x+16,y+14,w-32,{size:16,weight:700});if(help)text(help,x+16,y+38,w-32,{size:13,color:C.text2});};
const badge=(n,x,y)=>{rect("Step",x-11,y-11,22,22,C.wood4,{r:11,s:M,sw:1.5});text(String(n),x-11,y-8,22,{size:12,weight:700,align:"center"});};
const segment=(x,y,options,on)=>{const ws=options.map(o=>o.length*6.6+24),W=ws.reduce((a,b)=>a+b,4);rect("Choice",x,y,W,32,C.wood0,{r:5,s:C.grainS});let cx=x+2;options.forEach((o,i)=>{if(o===on)rect("Chosen",cx,y+2,ws[i],28,C.label,{r:4});text(o,cx,y+7,ws[i],{size:13,weight:o===on?700:400,color:o===on?C.ink:C.text2,align:"center"});cx+=ws[i];});return W;};

/* The pit: what dies beside a crack decides what climbs out */
function picture(x,y,w,narrow){
  const h=narrow?610:312,sw=narrow?w-32:400,k=sw/400;rect("Group",x,y,w,h,C.wood2,{r:8,s:C.grain});const sx=x+16,sy=y+14;
  fissures.forEach(d=>svg("Fissure",move(d,sx,sy,k),{f:M,fo:.55,s:M,sw:1}));svg("Pit",move(pit,sx,sy,k),{f:M,fo:.22,s:M,sw:1.6});svg("Pit, deep",move(pitInner,sx,sy,k),{f:C.wood0});
  beside.forEach(b=>art(b.glyph,sx+b.x*k,sy+b.y*k,34*k,C.text2));art("trove",sx+(marks[2][0]+14)*k,sy+(marks[2][1]-17)*k,32*k,M);marks.forEach(([a,b],i)=>badge(i+1,sx+a*k,sy+b*k));
  let oy=sy+210*k+6;const ow=narrow?sw:(sw)/3;order.forEach((o,i)=>{});
  const rx=narrow?x+16:x+16+400+28;let ry=narrow?oy+120:y+14;const rw=narrow?sw:w-400-60;
  if(narrow)order.forEach((o,i)=>{badge(i+1,x+27,oy+15+i*36);text(o.name,x+48,oy+6+i*36,70,{weight:700});text(o.text,x+104,oy+7+i*36,sw-90,{size:13,color:C.text2});});
  else order.forEach((o,i)=>{const cw=(w-32)/3;badge(i+1,x+27+i*cw,y+278);text(o.name,x+46+i*cw,y+260,cw-50,{weight:700});text(o.text,x+46+i*cw,y+279,cw-46,{size:12,color:C.text2});});
  text("Dies beside a crack",rx,ry,150,{size:12,weight:700,color:C.text2});text("Climbs out of the pit",rx+rw*.46,ry,190,{size:12,weight:700,color:C.text2});ry+=24;
  for(const r of returns){rect("Pair",rx,ry,rw,36,C.wood3,{r:5});art(r.glyph,rx+8,ry+6,24,C.text2);text(r.dies,rx+40,ry+9,rw*.4,{size:13});svg("Arrow",`M${rx+rw*.41},${ry+18}L${rx+rw*.41+12},${ry+18}M${rx+rw*.41+8},${ry+14}L${rx+rw*.41+12},${ry+18}L${rx+rw*.41+8},${ry+22}`,{s:C.text3});text(r.comes,rx+rw*.46+4,ry+9,rw*.53,{size:13,weight:r.good?700:400,color:r.good?C.text:C.text2});ry+=41;}
  return y+h;}
function stepsAndNumbers(x,y,w,narrow){const k=narrow?1:2,sw=(w-32-(k-1)*24)/k,hs=[];m.steps.forEach((s,i)=>{const r=Math.floor(i/k);hs[r]=Math.max(hs[r]??0,lines(s,sw-34,14)*19+10,32);});const h=46+hs.reduce((a,b)=>a+b,0)+8;drawer(x,y,w,h,"Do this");
  m.steps.forEach((s,i)=>{const r=Math.floor(i/k),cx=x+16+(i%k)*(sw+24),cy=y+46+hs.slice(0,r).reduce((a,b)=>a+b,0);rect("Step",cx,cy,22,22,C.wood4,{r:11});text(String(i+1),cx,cy+3,22,{size:12,weight:700,align:"center"});text(s,cx+34,cy+1,sw-34);});y+=h+16;
  const nh=narrow?16+m.numbers.length*38:76;rect("Group",x,y,w,nh,C.wood2,{r:8,s:C.grain});m.numbers.forEach(([a,b],i)=>{if(narrow){text(a,x+16,y+12+i*38,84,{size:18,weight:700});text(b,x+104,y+16+i*38,w-120,{size:13,color:C.text2});}else{const cw=(w-32)/3;text(a,x+16+i*cw,y+12,cw-8,{size:20,weight:700});text(b,x+16+i*cw,y+44,cw-12,{size:12,color:C.text2});}});return y+nh;}

/* The bone picker */
function tool(x,y,w,narrow,b,H){
  const tile=tileOf(b.tile),a=answer(b),slots=slotsOf(tile),top=y;drawer(x,y,w,H,"Bone picker","Say what you have and what you want. You get the bone and the Omens.");
  if(narrow){rect("Paste",x+16,y+66,w-32,32,C.wood0,{r:5,s:C.grainS});text("Or paste it (Ctrl+Alt+C in game)",x+28,y+73,w-60,{size:13,color:C.text3});y+=112;}
  else{rect("Paste",x+w-16-290,y+18,290,32,C.wood0,{r:5,s:C.grainS});text("Or paste it (Ctrl+Alt+C in game)",x+w-294,y+25,270,{size:13,color:C.text3});y+=70;}
  const n=narrow?5:13,g=6,tw=(w-32-(n-1)*g)/n,th=62;tiles.forEach((t,i)=>{const on=t.id===tile.id,tx=x+16+(i%n)*(tw+g),ty=y+Math.floor(i/n)*(th+g);rect("Item",tx,ty,tw,th,on?C.label:C.wood3,{r:5,s:on?C.edge:C.grainS});art(t.glyph,tx+tw/2-14,ty+8,28,on?C.ink:C.text2);text(t.name,tx,ty+41,tw,{size:12,weight:on?700:400,color:on?C.ink:C.text,align:"center"});});y+=Math.ceil(13/n)*(th+g)+12;
  /* Left: the item and its slots. Right: the wish. */
  const lw=narrow?w-32:400;let ly=y;const row=(name,yy)=>text(name,x+16,yy+7,76,{size:13,color:C.text2});
  const kind=b.defence||(tile.classes.length>1?b.cls:"");if(kind){row("Kind",ly);rect("Kind",x+96,ly,220,32,C.wood3,{r:5,s:C.grainS});text(kind,x+108,ly+6,180);svg("Chevron",`M${x+294},${ly+14}L${x+299},${ly+19}L${x+304},${ly+14}`,{s:C.text2});ly+=40;}
  if(!oneBone(tile)){row("Item level",ly);segment(x+96,ly,["Up to 64","65 or higher"],b.high?"65 or higher":"Up to 64");ly+=40;}
  for(const side of ["prefix","suffix"]){row(side==="prefix"?"Prefixes":"Suffixes",ly+3);const had=b[side]-(b.old===side?1:0),lands=a.lands.includes(side),lose=a.loses.includes(side);
    for(let i=0;i<slots;i++){const sx=x+96+i*58,taken=i<b[side],isNew=lands&&!lose&&i===had,old=b.old===side&&i===b[side]-1;rect(taken?"Slot, taken":"Slot, free",sx,ly,52,38,isNew?M:taken?C.wood4:C.wood0,{r:5,o:isNew?.2:1,s:lose&&taken?C.warn:isNew?M:C.grainS,sw:isNew||(lose&&taken)?1.6:1,style:isNew||!taken?"dashed":"solid"});if(isNew)art(boneArt[tile.bone],sx+13,ly+6,26,M);else if(taken&&!old)rect("Line",sx+13,ly+17,26,4,lose?C.warn:C.text3,{r:2});}
    text(lose?"one goes, at random":lands?(a.lands.length>1?"or here":"it lands here"):"",x+102+slots*58,ly+10,130,{size:12,color:lose?C.warn:C.text2});ly+=46;}
  row("Desecrated",ly);segment(x+96,ly,["Not yet","A prefix","A suffix"],b.old?`A ${b.old}`:"Not yet");ly+=44;
  const rx=narrow?x+16:x+16+lw+24,rw=narrow?lw:w-32-lw-24;let ry=narrow?ly:y;
  if(goalsOf(b).length>1){text("You want",rx,ry+7,80,{size:13,color:C.text2});segment(rx+72,ry,goalsOf(b).map(g=>goalNames[g]),goalNames[b.goal]);ry+=42;}
  if(b.goal==="any"){text("On side",rx,ry+7,70,{size:13,color:C.text2});segment(rx+72,ry,["Either","Prefix","Suffix"],b.side?b.side[0].toUpperCase()+b.side.slice(1):"Either");ry+=44;}
  if(b.goal==="any"&&hint(b))ry+=text(hint(b),rx,ry,rw,{size:13,color:C.text3})+8;
  if(b.mod!==null){const t=mods[b.mod];rect("Chosen modifier",rx,ry,rw,70,C.label,{r:5,s:C.edge});text((lords.find(l=>l.id===t.from)?.name??"Otherworldly")+" "+t.side,rx+12,ry+9,rw-100,{size:12,weight:700,color:C.ink2});text(t.text,rx+12,ry+28,rw-100,{size:13,weight:700,color:C.ink});rect("Change",rx+rw-80,ry+20,68,28,C.wood3,{r:5,s:C.grainS});text("Change",rx+rw-80,ry+25,68,{size:13,align:"center"});ry+=80;}
  let ey=Math.max(ly,ry);
  if(b.goal!=="any"&&b.mod===null){const groups=b.goal==="lord"?lords.map(l=>[l.name,choices(b).filter(i=>mods[i].from===l.id)]):[["Otherworldly",choices(b)]];
    let yy=narrow?ry:Math.max(ly,ry);const cols=narrow?1:groups.length,cw=(w-32-(cols-1)*10)/cols;let deep=yy;
    groups.forEach(([name,list],c)=>{const cx=x+16+(narrow?0:c*(cw+10));let cy=narrow?deep:yy;art("lord",cx,cy,18,M);text(name,cx+24,cy,cw,{size:13,weight:700});cy+=24;for(const i of list){const on=i===b.mod,mh=lines(mods[i].text,cw-46,12)*16+12;rect("Modifier",cx,cy,cw,mh,on?C.label:C.wood3,{r:4,s:on?C.edge:undefined});text(mods[i].side==="prefix"?"P":"S",cx+8,cy+6,14,{size:12,weight:700,color:on?C.ink2:C.text2});text(mods[i].text,cx+26,cy+6,cw-34,{size:12,color:on?C.ink:C.text,weight:on?700:400});cy+=mh+4;}deep=narrow?cy+8:Math.max(deep,cy);});ey=deep+8;}
  if(b.goal!=="any"&&b.mod===null){text("Tap the modifier you want.",x+16,ey+2,w-32,{weight:700,size:13});console.log("  tool needs",ey+30-top,"has",H);return top+H;}
  /* The recipe */
  y=ey+4;svg("Rule",`M${x+16},${y}L${x+w-16},${y}`,{s:C.grain});y+=14;
  const steps=[];if(a.light)steps.push(["light",a.light.name,a.light.why]);for(const o of a.omens)steps.push([o.id,o.name,o.why]);steps.push([boneArt[tile.bone],a.bone.name,a.bone.why,"bone"]);if(a.echoes)steps.push(["echoes",a.echoes.name,a.echoes.why,a.echoes.sure?"":"maybe"]);steps.push(["well","Well of Souls","Pick one of three"]);
  const cw=narrow?w-32:(w-32-(steps.length-1)*20)/steps.length;let cy=y;
  steps.forEach(([gl,name,why,how],i)=>{const cx=narrow?x+16:x+16+i*(cw+20),h=narrow?58:146,bone=how==="bone";rect(name,cx,cy,cw,h,bone?C.label:how==="maybe"?C.wood2:C.wood3,{r:6,s:bone?C.edge:how==="maybe"?C.grainS:undefined,style:how==="maybe"?"dashed":"solid"});
    const ink=bone?C.ink:C.text,sub=bone?C.ink2:C.text2;if(narrow){art(gl,cx+10,cy+13,32,bone?C.ink:M);text(name,cx+54,cy+9,cw-64,{weight:700,color:ink});text((how==="maybe"?"If you like. ":"")+why,cx+54,cy+30,cw-60,{size:12,color:sub});cy+=66;}
    else{art(gl,cx+cw/2-19,cy+12,38,bone?C.ink:M);const th=text(name,cx+6,cy+58,cw-12,{size:13,weight:700,color:ink,align:"center",lh:1.25});text((how==="maybe"?"If you like. ":"")+why,cx+6,cy+62+th,cw-12,{size:12,color:sub,align:"center",lh:1.25});if(i<steps.length-1)svg("Then",`M${cx+cw+7},${cy+66}L${cx+cw+13},${cy+72}L${cx+cw+7},${cy+78}`,{s:C.text3});}});
  y=narrow?cy+4:cy+158;if(a.certain){svg("Certain",`M${x+18},${y+9}L${x+23},${y+14}L${x+31},${y+4}`,{s:C.ok,sw:2});}y+=text(a.draw,x+16+(a.certain?24:0),y,w-50,{weight:700,size:13})+6;
  if(a.ancient)y+=text(`Precious item? ${a.ancient}: no modifier below level 40.`,x+16,y,w-32,{size:13,color:C.text2})+6;
  console.log("  tool needs",y+8-top,"has",H);return top+H;}

function page(name,X,Y,W,H,narrow,b,th){p.addBoard({name,x:X,y:Y,width:W,height:H,fills:fill(C.wood1)});let x=X+16,y=Y+56,w=W-32;
  if(narrow){rect("Top bar",X,Y,W,40,C.wood0);text("OpenExile",X+16,Y+11,200,{weight:700});}else{rect("Rail",X,Y,224,H,C.wood0);text("OpenExile",X+20,Y+14,180,{weight:700});rect("Open page",X+12,Y+84,200,32,C.label,{r:5});text("Mechanics",X+44,Y+91,150,{weight:700,color:C.ink});x=X+256;w=W-288;}
  rect("Ground",x,y,56,56,M,{r:10,o:.13});art("abyss",x+10,y+10,36,M);text(m.name,x+70,y+6,w-70,{size:20,weight:700,lh:1.2});text(m.line,x+70,y+32,w-70,{color:C.text2});y+=76;
  text("How it works",x+20,y,w,{size:16,weight:700});svg("Chevron",`M${x+2},${y+8}L${x+7},${y+13}L${x+12},${y+8}`,{s:C.text3});y+=32;
  y=picture(x,y,w,narrow)+16;y=stepsAndNumbers(x,y,w,narrow)+16;y=tool(x,y,w,narrow,b,th)+20;
  text("Patch and doubts",x,y,w,{size:13,weight:700,color:C.text2});y+=22;for(const d of ["Patch 1.0.1. From player guides, not yet checked in the game.",...m.doubts])y+=text(d,x,y,w,{size:13,color:C.text3})+4;
  console.log(name,"needs",y+24-Y,"has",H);p.closeBoard();}

const bench=(tile,change={},wish)=>{const b={...benchFor(tile,change),...change};if(wish)b.mod=choices(b).find(i=>wish.test(mods[i].text));return b;};
p.addFile({name:"OpenExile - Abyss bone picker"});for(const [n,c] of Object.entries(C))p.addLibraryColor({name:n,path:"OpenExile",color:c,opacity:1});
p.addPage({name:"Abyss"});
page("Wide - body armour, any modifier",0,0,1180,1482,false,bench("body",{suffix:3}),600);
page("Wide - ring, choosing a lord's modifier",1280,0,1180,1610,false,bench("ring",{goal:"lord",old:"suffix"}),728);
page("Wide - ring, chosen, desecrated before",2560,0,1180,1424,false,bench("ring",{goal:"lord",old:"suffix"},/Lightning and Chaos/),540);
page("Wide - full axe, certain",3840,0,1180,1460,false,bench("weapon",{cls:"One Hand Axes",goal:"lord",prefix:3,suffix:3},/Cold Resistance/),580);
page("Narrow - waystone",5120,0,480,2230,true,bench("waystone"),860);
p.closePage();p.closeFile();writeFileSync(process.argv[2],Buffer.from(await penpot.exportAsBytes(p)));
