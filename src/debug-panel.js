// Frame timing readout, shown only with ?debug in the address.
// Physics and draw times are main-thread CPU time; GPU work shows up as a longer frame interval.
// Totals are also exposed as globalThis.__arcadeDebug for automated measurement.
export function createDebugPanel() {
  const panel = document.createElement('pre');
  panel.className = 'debug-panel';
  Object.assign(panel.style,{position:'fixed',left:'6px',top:'6px',zIndex:50,margin:0,padding:'6px 8px',
    font:'11px/1.35 ui-monospace,Consolas,monospace',color:'#d9ffd9',background:'#000a',borderRadius:'6px',pointerEvents:'none',whiteSpace:'pre'});
  document.body.append(panel);
  const fresh = () => ({frames:0,frameMs:0,physicsMs:0,drawMs:0,steps:0,capped:0,over33:0,maxFrameMs:0,calls:0,shadows:0,awake:0});
  const totals = Object.assign(fresh(),{resolutionLog:[]});
  globalThis.__arcadeDebug = totals;
  let recent = fresh(), shownAt = performance.now(), lastResolution = null;
  function add(target,frameMs,physicsMs,drawMs,steps,capped,stats) {
    target.frames++;
    target.frameMs += frameMs;
    target.physicsMs += physicsMs;
    target.drawMs += drawMs;
    target.steps += steps;
    if (capped) target.capped++;
    if (frameMs>33.4) target.over33++;
    target.maxFrameMs = Math.max(target.maxFrameMs,frameMs);
    target.calls += stats.calls;
    if (stats.shadow) target.shadows++;
    target.awake += stats.awake;
  }
  return {
    totals,
    record(frameMs,physicsMs,drawMs,steps,capped,resolution,stats) {
      if (!(frameMs>0 && frameMs<1000)) return;
      const now = performance.now();
      if (resolution!==lastResolution) {
        totals.resolutionLog.push([Math.round(now/100)/10,+resolution.toFixed(3)]);
        lastResolution = resolution;
      }
      add(totals,frameMs,physicsMs,drawMs,steps,capped,stats);
      add(recent,frameMs,physicsMs,drawMs,steps,capped,stats);
      if (now-shownAt<500) return;
      const w = recent, n = w.frames || 1;
      const heap = performance.memory ? (performance.memory.usedJSHeapSize/1048576).toFixed(1)+' MB' : 'n/a';
      panel.textContent =
        'fps      '+(1000*n/w.frameMs).toFixed(0)+'\n'+
        'frame    '+(w.frameMs/n).toFixed(1)+' ms  max '+w.maxFrameMs.toFixed(0)+'\n'+
        'physics  '+(w.physicsMs/n).toFixed(2)+' ms  '+(w.steps/n).toFixed(1)+' steps\n'+
        'draw cpu '+(w.drawMs/n).toFixed(2)+' ms  '+Math.round(w.calls/n)+' calls\n'+
        'shadow   '+w.shadows+'/'+w.frames+' frames\n'+
        'awake    '+(w.awake/n).toFixed(0)+' prizes\n'+
        'slow>33  '+w.over33+'  capped '+w.capped+'\n'+
        'res      '+resolution.toFixed(2)+'  heap '+heap;
      recent = fresh();
      shownAt = now;
    }
  };
}
