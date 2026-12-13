// A browser with graphics acceleration turned off draws WebGL on the CPU
// (WARP, SwiftShader, llvmpipe). There every pixel costs, so the game drops
// antialiasing and shadows and renders fewer pixels. ?full forces the GPU path.
function detect() {
  const params = new URLSearchParams(location.search);
  if (params.has('software')) return true;
  if (params.has('full')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|warp|basic render|llvmpipe|softpipe|software/i.test(name);
  } catch {
    return false;
  }
}

export const softwareRendering = detect();
