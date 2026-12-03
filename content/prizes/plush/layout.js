import {clawScale,machine} from '../../machines/bridge-box.js';
import {plush} from './catalog.js';

const columns=8, rows=5;
const xStep=.455, zStep=.486;
const inset={x:-1.59,z:-.972};
const ordinary=Object.keys(plush).filter(kind=>!plush[kind].special);
const specials=Object.keys(plush).filter(kind=>plush[kind].special);

const cells=[];
for(let row=0;row<rows;row++){
  for(let col=0;col<columns;col++){
    const x=inset.x+col*xStep, z=inset.z+row*zStep;
    const safeX=x>machine.chute.edgeX+.24;
    const safeZ=z<machine.chute.edgeZ-.21;
    if (safeX || safeZ) cells.push([x,z,(row+col)%2]);
  }
}
export const maximumPrizeCount=cells.length+20;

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
  const topCells=shuffled(upperCells,random).slice(0,count(16,20));
  const deck=shuffled(ordinary,random);
  const upper= [
    ...shuffled(specials,random).slice(0,random()<.29 ? 2 : 1),
    ...Array.from({length:topCells.length},()=>randomKind(ordinary))
  ].slice(0,topCells.length);
  const lower= [...deck,...Array.from({length:baseCells.length},()=>randomKind(ordinary))].slice(0,baseCells.length);

  function makePrize([x,z,batch],kind,layer) {
    const design=plush[kind];
    const variant=count(0,design.colors.length-1);
    const heading=layer ? count(0,3)*Math.PI/2 : (random()<.50 ? Math.PI : 0);
    const long=design.ears==='long' && kind!=='fawn';
    const bulk = long ? .97 : ['teddy','hamster','turtle','lion'].includes(kind) ? 1.035 : 1;
    const size=clawScale*bulk*(.81+random()*.195+(design.special ? .065 : 0));
    const castX=x+jitter(layer ? .095 : .060);
    const castZ=z+jitter(layer ? .091 : .060);
    const safelyBehind=x<=machine.chute.edgeX+.24;
    return {
      kind,variant,size,layer,batch,
      position:[safelyBehind ? castX : Math.max(castX,machine.chute.edgeX+.235),
        safelyBehind ? Math.min(castZ,machine.chute.edgeZ-.22) : castZ],
      yaw:heading+jitter(layer ? .76 : .52),
      tilt:jitter(layer ? .82 : .49),
      lift:clawScale*(layer ? .43+random()*.12 : (batch ? .18 : 0)+random()*.045)
    };
  }
  const floor=baseCells.map((cell,i)=>makePrize(cell,lower[i],0));
  const topKinds=shuffled(upper,random);
  const top=topCells.map((cell,i)=>makePrize(cell,topKinds[i],1));
  return {floor,top};
}
