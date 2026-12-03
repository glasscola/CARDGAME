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
  let imageUrl=null, file=null, request=0;

  function showNext() {
    if (dialog.open || queue.length===0) return;
    const prize=queue.shift();
    const design=plush[prize.kind];
    const name=design.names[prize.variant] ?? design.names[0];
    const last=name.charCodeAt(name.length-1);
    const objectMark=(last-0xac00)%28===0 ? '를' : '을';
    const title=name+objectMark+' 뽑았어요!';
    heading.textContent=(design.special ? '스페셜 · ' : '')+title;
    picture.alt=name+' 정면 이미지';
    message.textContent='';
    picture.removeAttribute('src');
    save.removeAttribute('href');
    save.setAttribute('aria-disabled','true');
    share.disabled=true;
    const current=++request;
    dialog.showModal();
    const card=createCard(prize,title,renderPortrait);
    card.toBlob(blob=>{
      if (current!==request || !dialog.open) return;
      if (!blob) {
        message.textContent='인형 이미지를 준비하지 못했어요.';
        return;
      }
      file=new File([blob],name.replaceAll(' ','-')+'.png',{type:'image/png'});
      imageUrl=URL.createObjectURL(file);
      picture.src=imageUrl;
      save.href=imageUrl;
      save.download=file.name;
      save.removeAttribute('aria-disabled');
      share.disabled=false;
    },'image/png');
  }

  async function sharePrize() {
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
    picture.removeAttribute('src');
    showNext();
    if (!dialog.open) {
      const drop=document.querySelector('#drop');
      (drop.disabled ? document.querySelector('#reset') : drop).focus({preventScroll:true});
    }
  });

  return {add(kind,variant){ queue.push({kind,variant}); }, showNext, reset(){queue.length=0;}};
}

function createCard(prize,title,renderPortrait) {
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  const size=canvas.width=canvas.height=860;
  const background=ctx.createLinearGradient(0,0,size,size);
  background.addColorStop(0,'#e8f5ff');
  background.addColorStop(.61,'#f8fcff');
  background.addColorStop(1,'#cce1ee');
  ctx.fillStyle=background;
  ctx.fillRect(0,0,size,size);
  ctx.fillStyle='#1f4965';
  ctx.strokeStyle='#5082a4';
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
  shadow.addColorStop(0,'#577c9a52');
  shadow.addColorStop(1,'#577c9a00');
  ctx.fillStyle=shadow;
  ctx.fillRect(-235,-235,470,470);
  ctx.restore();
  renderPortrait(prize,image=>ctx.drawImage(image,96,96,668,668));
  ctx.textAlign='center';
  ctx.font='700 27px "Malgun Gothic", sans-serif';
  ctx.fillStyle='#27546f';
  ctx.fillText(plush[prize.kind].special ? 'CRANE STATION · 스페셜' : 'CRANE STATION',430,104);
  ctx.font='800 43px "Malgun Gothic", sans-serif';
  ctx.fillStyle='#16384d';
  ctx.fillText(title,430,766,720);
  return canvas;
}

// Use the game's renderer to keep the same plush materials and lighting pipeline.
export function createPortraitRenderer(renderer,environment) {
  const scene=new T.Scene();
  scene.environment=environment;
  scene.environmentIntensity=.65;
  const camera=new T.PerspectiveCamera(31,1,.05,12);
  camera.position.set(.12,.27,2.74);
  camera.lookAt(0,.07,0);
  scene.add(new T.HemisphereLight(0xfff7ed,0x8ca6c0,1.45));
  const key=new T.DirectionalLight(0xfff1dc,2.0);
  key.position.set(-2,3,4);
  const rim=new T.DirectionalLight(0xe4f2ff,1.15);
  rim.position.set(2,2,-2);
  scene.add(key,rim);
  const models=new Map(), rendererSize=new T.Vector2();
  const bounds=new T.Box3(),center=new T.Vector3(),dimensions=new T.Vector3();
  return ({kind,variant},useImage)=>{
    const id=kind+':'+variant;
    if (!models.has(id)) {
      if (models.size>=12) {
        const first=models.keys().next().value;
        disposePlush(models.get(first));
        models.delete(first);
      }
      models.set(id,makePlush(kind,variant,1.16));
    }
    const mesh=models.get(id);
    scene.add(mesh);
    bounds.setFromObject(mesh).getCenter(center);
    bounds.getSize(dimensions);
    const distance=Math.max(dimensions.x,dimensions.y)*2.13+dimensions.z*.38;
    camera.position.set(center.x+.11,center.y+(plush[kind].shape==='turtle' ? distance*.36 : .18),center.z+distance);
    camera.lookAt(center);
    renderer.getSize(rendererSize);
    const ratio=renderer.getPixelRatio();
    const shadows=renderer.shadowMap.enabled;
    try {
      renderer.shadowMap.enabled=false;
      renderer.setPixelRatio(1);
      renderer.setSize(668,668,false);
      renderer.render(scene,camera);
      useImage(renderer.domElement);
    } finally {
      renderer.setPixelRatio(ratio);
      renderer.setSize(rendererSize.x,rendererSize.y,false);
      renderer.shadowMap.enabled=shadows;
      scene.remove(mesh);
    }
  };
}
