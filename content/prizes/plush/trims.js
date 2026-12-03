import * as T from 'three';

const fleecePatches = new Map();
const woolMark = new T.MeshStandardMaterial({color:0x514352,roughness:1});
const goldThread = new T.MeshStandardMaterial({color:0xeebc68,roughness:.64,metalness:.09});
const darkCloth = new T.MeshStandardMaterial({color:0x3e4349,roughness:1});
const goldThreadLine = new T.LineBasicMaterial({color:0xffe0aa});

function tuftOutline(radius,points=5) {
  const edge=new T.Shape();
  for(let i=0;i<points*2;i++){
    const angle=Math.PI*.5+i*Math.PI/points;
    const r=i%2 ? radius*.46 : radius;
    const x=Math.cos(angle)*r, y=Math.sin(angle)*r;
    if(i)edge.lineTo(x,y);
    else edge.moveTo(x,y);
  }
  edge.closePath();
  return edge;
}

function star(radius) {
  if(!fleecePatches.has(radius)) {
    const shape=tuftOutline(radius);
    fleecePatches.set(radius,new T.ShapeGeometry(shape,4));
  }
  const stitch=new T.Mesh(fleecePatches.get(radius),goldThread);
  const border=new T.LineLoop(new T.BufferGeometry().setFromPoints(tuftOutline(radius*.84).getPoints(10)),goldThreadLine);
  border.position.z=.0017;
  border.userData.ownedGeometry=true;
  stitch.add(border);
  return stitch;
}

export function detailsFor(kind,design,colors,add) {
  const detail = design.decoration;
  const cloth=(material,at,size,index=1,roll=0)=>add(index,material,at,size,roll);
  const nose=(at,size)=>add(1,woolMark,at,size);
  const warm = 0xe6a24d;
  const earTuck = [[-1,4],[1,7]];
  if (detail==='fox' || detail==='raccoon' || detail==='otter') {
    const x=detail==='fox' ? .135 : .154;
    const tail=cloth(colors.fur,[.186,-.343,-.125],[.085,detail==='otter' ? .164 : .153,.097],0,.92);
    for(const offset of detail==='raccoon' ? [-.087,-.031,.031,.087] : [.075]){
      cloth(detail==='raccoon' ? darkCloth : colors.bib,[tail.position.x+offset*.77,tail.position.y-offset*.6,-.124],
        [.045,.078,.088],0,-.60);
    }
    if (detail==='fox') {
      for(const sign of [-1,1]) cloth(colors.bib,[sign*x,.170,.143],[.115,.052,.048],1,-sign*.28);
    }
    if (detail==='otter') {
      cloth(colors.bib,[.047,-.153,.207],[.075,.065,.025],0,.17);
      for(let i=0;i<3;i++)cloth(colors.ribbon,[-.007+i*.039,-.153,.233],[.003,.040,.003],0,(i-1)*.24);
    }
  }
  if (detail==='panda' || detail==='raccoon') {
    for(const sign of [-1,1]) cloth(darkCloth,[sign*.094,.253,.155],
      [detail==='panda' ? .070 : .090,detail==='panda' ? .073 : .045,.024],1,-sign*.21);
  }
  if(detail==='panda' || detail==='penguin' || detail==='captain') {
    for(const [sign,i] of [[-1,2],[1,5]]) cloth(colors.inner,[sign*.293,-.107,.044],[.075,.100,.090],i,sign*.64);
  }
  if (detail==='koala') nose([0,.218,.183],[.060,.083,.037]);
  if (detail==='fawn') {
    for(const [sign,i] of earTuck){
      cloth(colors.ribbon,[sign*.098,.463,-.022],[.024,.104,.029],i,sign*.24);
      for(const [dx,dy] of [[.071,.326],[.131,.356],[.157,.290]])cloth(colors.bib,[sign*dx,dy,.15],[.018,.015,.009]);
    }
  }
  if (detail==='hamster' || detail==='puppy') {
    for(const sign of [-1,1]) {
      const x=sign*(detail==='hamster' ? .135 : .110);
      cloth(detail==='puppy' && sign<0 ? colors.inner : colors.bib,[x,.176,.146],[.102,.069,.051],1,sign*.13);
    }
  }
  if (detail==='lamb' || detail==='lion') {
    const n=detail==='lamb' ? 7 : 10;
    for(let i=0;i<n;i++){
      const a=detail==='lamb' ? .12+i*2.88/(n-1) : i*2*Math.PI/n;
      cloth(detail==='lamb' ? colors.fur : colors.inner,[Math.cos(a)*.221,.237+Math.sin(a)*.186,.030],
        [.063,.071,.123],1,a);
    }
  }
  if (['penguin','captain','duck','owl'].includes(detail)) {
    const bird = detail!=='owl';
    cloth(bird && detail!=='duck' ? colors.bib : colors.inner,[0,.244,.159],
      [detail==='duck' ? .123 : .169,.117,.034]);
    if(detail==='owl') {
      for(const sign of [-1,1]) cloth(colors.bib,[sign*.096,.262,.171],[.093,.097,.033]);
    }
    const bill = detail==='duck' ? [.114,.046,.069] : detail==='owl' ? [.039,.069,.041] : [.085,.029,.049];
    cloth(warm,[0,.184,.199],bill);
    if (bird) for(const [sign,i] of [[-1,3],[1,6]])cloth(warm,[sign*.153,-.348,.109],[.108,.072,.102],i,sign*.13);
  }
  if (detail==='frog') {
    for(const [sign,i] of earTuck){
      cloth(colors.bib,[sign*.151,.434,.028],[.061,.061,.027],i);
      cloth(woolMark,[sign*.151,.434,.053],[.026,.035,.010],i);
      cloth(colors.ribbon,[sign*.150,.188,.151],[.047,.025,.018]);
    }
  }
  if (detail==='axolotl' || detail==='dragon') {
    for(const [sign,i] of earTuck){
      for(let n=0;n<(detail==='dragon' ? 2 : 3);n++){
        cloth(colors.inner,[sign*(.222+.023*n),.320+.043*n,-.037],[.090,.031,.043],i,sign*(.13+n*.29));
      }
      cloth(colors.ribbon,[sign*.115,.453,-.066],[.035,.080,.038],i,-sign*.22);
    }
  }
  if(detail==='turtle') {
    cloth(colors.inner,[0,-.132,-.147],[.267,.239,.124],0);
    for(const [x,y] of [[0,0],[.137,0],[-.137,0],[.07,.12],[-.07,.12],[.07,-.12],[-.07,-.12]]) {
      cloth(colors.ribbon,[x,y-.132,-.237+Math.hypot(x,y)*.23],[.076,.068,.028],0,.02);
    }
  }
  if(detail==='shark') {
    cloth(colors.inner,[0,-.122,-.157],[.076,.122,.101],0,.12);
    cloth(colors.inner,[.064,-.411,-.038],[.129,.063,.073],0,-.66);
    for(const sign of [-1,1]) for(let i=0;i<3;i++){
      cloth(colors.inner,[sign*(.16+i*.022),.15,.120-i*.018],[.004,.043,.010],1,-sign*.2);
    }
  }
  if(detail==='dragon') {
    for(const [sign,i] of [[-1,2],[1,5]]) {
      cloth(colors.ribbon,[sign*.251,-.098,-.080],[.117,.124,.055],i,sign*.49);
      cloth(colors.inner,[sign*.283,-.091,-.111],[.091,.088,.035],i,sign*.56);
    }
  }
  if(design.special) {
    for(const [x,y,r] of [[0,-.14,.070],[-.077,-.223,.025],[.084,-.190,.028]]) {
      const emblem=star(r);
      emblem.position.set(x,y,.197);
      emblem.rotation.z=x*2.4;
      add(0,emblem);
    }
    if(detail==='moon') {
      cloth(goldThread,[.084,.302,.159],[.037,.061,.026],1,.52);
      cloth(colors.fur,[.095,.318,.178],[.033,.048,.015],1,.50);
    }
    if(detail==='captain') {
      cloth(colors.inner,[0,.440,-.008],[.183,.062,.144],1,-.13);
      cloth(colors.ribbon,[0,.403,.090],[.183,.020,.099],1,-.13);
      const insignia=star(.034);
      insignia.position.set(.021,.427,.14);
      add(1,insignia);
    }
  }
}
