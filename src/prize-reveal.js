import * as T from 'three';
import {disposePlush,makePlush} from '../content/prizes/plush/model.js';
import {plush} from '../content/prizes/plush/catalog.js';

export function createPrizeReveal(renderPortrait) {
  const dialog=document.querySelector('#prize-reveal');
  const heading=dialog.querySelector('#prize-title');
  const picture=dialog.querySelector('#prize-image');
  const save=dialog.querySelector('#prize-save');
  const share=dialog.querySelector('#prize-share');
  const message=dialog.querySelector('#prize-message');
  const queue=[];
  // The card is drawn straight into the dialog's canvas. Encoding it as a PNG took over
  // 100 ms on a phone, so that waits until the player saves or shares it.
  const cardContext=picture.getContext('2d');
  let imageUrl=null, file=null, fileName='', request=0, pending=null;

  function showNext() {
    if (dialog.open || queue.length===0) return;
    const prize=queue.shift();
    const design=plush[prize.kind];
    const name=design.names[prize.variant] ?? design.names[0];
    const last=name.charCodeAt(name.length-1);
    const objectMark=(last-0xac00)%28===0 ? '를' : '을';
    const title=name+objectMark+' 뽑았어요!';
    heading.textContent=(design.special ? '스페셜 · ' : '')+title;
    picture.setAttribute('aria-label',name+' 정면 이미지');
    fileName=name.replaceAll(' ','-')+'.png';
    message.textContent='';
    cardContext.clearRect(0,0,picture.width,picture.height);
    save.removeAttribute('href');
    save.setAttribute('aria-disabled','true');
    share.disabled=true;
    // The card borrows the game renderer and resizes it, which stalls a frame. Open the
    // dialog now and draw the card on the next frame, once it already covers the game.
    pending={prize,title,current:++request,wait:1};
    dialog.showModal();
  }

  function renderPending() {
    if (!pending || pending.wait-->0) return;
    const {prize,title,current}=pending;
    pending=null;
    if (current!==request || !dialog.open) return;
    drawCard(cardContext,prize,title,renderPortrait);
    save.removeAttribute('aria-disabled');
    share.disabled=false;
  }

  async function prizeFile() {
    if (file) return file;
    const current=request;
    const blob=await new Promise(resolve=>picture.toBlob(resolve,'image/png'));
    if (current!==request || !dialog.open) return null;
    if (!blob) {
      message.textContent='인형 이미지를 준비하지 못했어요.';
      return null;
    }
    file=new File([blob],fileName,{type:'image/png'});
    imageUrl=URL.createObjectURL(file);
    return file;
  }

  // The first click makes the file, then clicks the link again to download it.
  save.addEventListener('click',async event=>{
    if (save.hasAttribute('href')) return;
    event.preventDefault();
    if (save.getAttribute('aria-disabled')==='true' || !await prizeFile()) return;
    save.href=imageUrl;
    save.download=file.name;
    save.click();
  });

  async function sharePrize() {
    const file=await prizeFile();
    if (!file) return;
    const payload={files:[file],title:heading.textContent};
    try {
      if (navigator.share && navigator.canShare?.(payload)) {
        await navigator.share(payload);
        return;
      }
      if (navigator.share) {
        await navigator.share({title:heading.textContent,url:location.href});
        return;
      }
    } catch (error) {
      if (error.name==='AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(location.href);
      message.textContent='게임 링크를 복사했어요. 인형 이미지는 따로 저장할 수 있어요.';
    } catch {
      message.textContent='이 브라우저에서는 공유 메뉴를 열 수 없어요. 이미지 저장을 이용해 주세요.';
    }
  }
  share.addEventListener('click',sharePrize);
  dialog.addEventListener('close',()=>{
    request++;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl=file=null;
    save.removeAttribute('href');
    showNext();
    if (!dialog.open) {
      const drop=document.querySelector('#drop');
      (drop.disabled ? document.querySelector('#reset') : drop).focus({preventScroll:true});
    }
  });

  return {add(kind,variant){ queue.push({kind,variant}); }, showNext, renderPending, reset(){queue.length=0;}};
}

function drawCard(ctx,prize,title,renderPortrait) {
  const size=ctx.canvas.width;
  const background=ctx.createLinearGradient(0,0,size,size);
  background.addColorStop(0,'#fbf1ec');
  background.addColorStop(.61,'#fdf8f5');
  background.addColorStop(1,'#efd6d6');
  ctx.fillStyle=background;
  ctx.fillRect(0,0,size,size);
  ctx.fillStyle='#5a3340';
  ctx.strokeStyle='#cf9ea6';
  ctx.lineWidth=2;
  ctx.strokeRect(33,33,size-66,size-66);
  const halo=ctx.createRadialGradient(430,430,30,430,430,260);
  halo.addColorStop(0,'#fff');
  halo.addColorStop(1,'#ffffff00');
  ctx.fillStyle=halo;
  ctx.fillRect(0,145,size,520);
  ctx.save();
  ctx.translate(430,659);
  ctx.scale(1,.19);
  const shadow=ctx.createRadialGradient(0,0,20,0,0,235);
  shadow.addColorStop(0,'#7a4a5652');
  shadow.addColorStop(1,'#7a4a5600');
  ctx.fillStyle=shadow;
  ctx.fillRect(-235,-235,470,470);
  ctx.restore();
  renderPortrait(prize,(image,x,y,side)=>ctx.drawImage(image,x,y,side,side,96,96,668,668));
  ctx.textAlign='center';
  ctx.font='700 27px "Malgun Gothic", sans-serif';
  ctx.fillStyle='#a65c6c';
  ctx.fillText(plush[prize.kind].special ? 'glasscola · 스페셜' : 'glasscola',430,104);
  ctx.font='800 43px "Malgun Gothic", sans-serif';
  ctx.fillStyle='#4a2a35';
  ctx.fillText(title,430,766,720);
}

// Use the game's renderer to keep the same plush materials and lighting pipeline.
export function createPortraitRenderer(renderer,environment) {
  const scene=new T.Scene();
  scene.environment=environment;
  scene.environmentIntensity=.65;
  const camera=new T.PerspectiveCamera(31,1,.05,12);
  camera.position.set(.12,.27,2.74);
  camera.lookAt(0,.07,0);
  scene.add(new T.HemisphereLight(0xfff7ed,0xb49aa2,1.45));
  const key=new T.DirectionalLight(0xfff1dc,2.0);
  key.position.set(-2,3,4);
  const rim=new T.DirectionalLight(0xe4f2ff,1.15);
  rim.position.set(2,2,-2);
  scene.add(key,rim);
  const models=new Map(), bufferSize=new T.Vector2(), viewport=new T.Vector4(), scissor=new T.Vector4();
  const bounds=new T.Box3(),center=new T.Vector3(),dimensions=new T.Vector3();
  function model(kind,variant) {
    const id=kind+':'+variant;
    if (!models.has(id)) {
      if (models.size>=12) {
        const first=models.keys().next().value;
        disposePlush(models.get(first));
        models.delete(first);
      }
      models.set(id,makePlush(kind,variant,1.16));
    }
    return models.get(id);
  }
  const render=({kind,variant},useImage)=>{
    const mesh=model(kind,variant);
    scene.add(mesh);
    bounds.setFromObject(mesh).getCenter(center);
    bounds.getSize(dimensions);
    const distance=Math.max(dimensions.x,dimensions.y)*2.13+dimensions.z*.38;
    camera.position.set(center.x+.11,center.y+(plush[kind].shape==='turtle' ? distance*.36 : .18),center.z+distance);
    camera.lookAt(center);
    // Resizing the game canvas for the card and back took 110 to 160 ms on a Galaxy
    // Note 9. Draw the card into a square corner of the canvas as it is instead, and copy
    // that corner out before the game's own frame is drawn over it.
    renderer.getDrawingBufferSize(bufferSize);
    const side=Math.min(668,bufferSize.x,bufferSize.y), ratio=renderer.getPixelRatio();
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    const scissorTest=renderer.getScissorTest();
    const shadows=renderer.shadowMap.enabled;
    try {
      renderer.shadowMap.enabled=false;
      renderer.setViewport(0,0,side/ratio,side/ratio);
      renderer.setScissor(0,0,side/ratio,side/ratio);
      renderer.setScissorTest(true);
      renderer.clear();
      renderer.render(scene,camera);
      // WebGL counts rows from the bottom; the canvas image from the top.
      useImage(renderer.domElement,0,bufferSize.y-side,side);
    } finally {
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(scissorTest);
      renderer.shadowMap.enabled=shadows;
      scene.remove(mesh);
    }
  };
  // Compiling the card's full-quality fabric shaders took about 0.4 s on a slowed CPU the
  // first time a prize was won. Compile them ahead, in the background where the browser
  // supports parallel shader compilation, with the same shadow setting the card uses.
  render.prepare=prizes=>{
    const meshes=prizes.map(({kind,variant})=>model(kind,variant));
    scene.add(...meshes);
    const shadows=renderer.shadowMap.enabled;
    // The materials are gathered synchronously, so the models can leave the scene
    // right away and a card drawn meanwhile shows only its own prize.
    try {
      renderer.shadowMap.enabled=false;
      return renderer.compileAsync(scene,camera);
    } finally {
      renderer.shadowMap.enabled=shadows;
      scene.remove(...meshes);
    }
  };
  return render;
}
