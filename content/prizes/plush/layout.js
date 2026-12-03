import {cabinetScale,clawScale,enclosure,machine} from '../../machines/bridge-box.js';
import {plush,plushBounds,plushPose,zooKinds} from './catalog.js';

const columns=9, rows=6;
const xStep=.3975, zStep=.3888;
const inset={x:-1.59,z:-.972};
const upperMin=24, upperMax=28;
const ordinary=zooKinds.filter(kind=>!plush[kind].special);
const specials=zooKinds.filter(kind=>plush[kind].special);

const cells=[];
for(let row=0;row<rows;row++){
  for(let col=0;col<columns;col++){
    const x=inset.x+col*xStep, z=inset.z+row*zStep;
    const safeX=x>machine.chute.edgeX+.24;
    const safeZ=z<machine.chute.edgeZ-.21;
    if (safeX || safeZ) cells.push([x,z,(row+col)%2]);
  }
}
export const maximumPrizeCount=cells.length+upperMax;

function shuffled(items,random) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

export function createPrizeLayout(random=Math.random) {
  const count= (min,max)=>min+Math.floor(random()*(max-min+1));
  const jitter = width=>(random()*2-1)*width;
  const randomKind = kinds=>kinds[Math.floor(random()*kinds.length)];
  const baseCells=shuffled(cells,random).slice(0,cells.length-count(0,2));
  const upperCells=baseCells.filter(([x,z])=>x>machine.chute.edgeX+.58 || z<machine.chute.edgeZ-.52);
  const deck=shuffled(ordinary,random);
  const topCount=count(upperMin,upperMax);

  function makePrize([x,z,batch],kind,layer) {
    const design=plush[kind];
    const variant=count(0,design.colors.length-1);
    const heading=layer ? count(0,3)*Math.PI/2 : (random()<.50 ? Math.PI : 0);
    const size=clawScale*(design.shape ? .76+random()*.16 : .81+random()*.195);
    const castX=x+jitter(layer ? .095 : .060);
    const castZ=z+jitter(layer ? .091 : .060);
    const safelyBehind=x<=machine.chute.edgeX+.24;
    return {
      kind,variant,size,layer,batch,
      position:[safelyBehind ? castX : Math.max(castX,machine.chute.edgeX+.235),
        safelyBehind ? Math.min(castZ,machine.chute.edgeZ-.22) : castZ],
      yaw:heading+jitter(layer ? .76 : .52),
      tilt:jitter(design.special ? .39 : layer ? .65 : .43),
      lift:clawScale*(layer ? .46+random()*.13+(design.special ? .13 : 0) : (batch ? .16 : 0)+random()*.035)
    };
  }

  function insideCabinet(prize) {
    const [x,z]=prize.position;
    const {min,max}=plushBounds(prize.kind,plushPose(prize.kind,prize.yaw,prize.tilt),prize.size/cabinetScale);
    if(x+min.x < -enclosure.sideX+.045 || x+max.x > enclosure.sideX-.045 ||
      z+min.z < enclosure.backZ+.045 || z+max.z > enclosure.frontZ-.045) return false;
    return x+min.x > machine.chute.edgeX+.045 || z+max.z < machine.chute.edgeZ-.045;
  }

  function family(prize) {
    const color=plush[prize.kind].colors[prize.variant].fur;
    const r=color>>16,g=(color>>8)&255,b=color&255;
    return b>=r*.94 && b>g*.91 ? 'cool' : g>r*1.02 ? 'green' : 'warm';
  }
  function fill(cell,kind,layer,previous) {
    const kinds=kind ? [kind,kind,kind] : [randomKind(ordinary),randomKind(ordinary),randomKind(ordinary)];
    const candidates=kinds.map(k=>makePrize(cell,k,layer));
    const [x,z]=cell;
    const nearby=previous.filter(p=>Math.hypot(p.position[0]-x,p.position[1]-z)<.61);
    const ranked=candidates.map(prize=>{
      const tone=family(prize);
      const cost=(insideCabinet(prize) ? 0 : 12)+nearby.reduce((sum,q)=>sum+(q.kind===prize.kind ? 3 : family(q)===tone ? 1 : 0),0);
      return {prize,cost};
    });
    return ranked.sort((a,b)=>a.cost-b.cost)[0].prize;
  }

  const floor=[];
  baseCells.forEach((cell,i)=>floor.push(fill(cell,deck[i],0,floor)));
  const top=[], used=new Set();
  const order=shuffled(upperCells,random);
  for(const kind of shuffled(specials,random).slice(0,random()<.29 ? 2 : 1)) {
    for(const cell of order) {
      if(used.has(cell) || Math.abs(cell[0])>1.18 || cell[1]<-.61 || cell[1]>.70 ||
        top.some(prize=>Math.hypot(prize.position[0]-cell[0],prize.position[1]-cell[1])<.67)) continue;
      const candidate=fill(cell,kind,1,top);
      if(!insideCabinet(candidate)) continue;
      used.add(cell);
      top.push(candidate);
      break;
    }
  }
  for(const cell of order) {
    if(top.length>=topCount) break;
    if(!used.has(cell)) top.push(fill(cell,null,1,top));
  }
  return {floor,top};
}
