// What this device can afford, decided once at start.
// ?software, ?lite and ?full force a profile for testing; ?hz=90 sets the physics rate.
const params = new URLSearchParams(location.search);

// A browser with graphics acceleration turned off draws WebGL on the CPU
// (WARP, SwiftShader, llvmpipe). There every pixel costs, so the game drops
// antialiasing and shadows and renders fewer pixels.
function detectSoftware() {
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

export const softwareRendering = detectSoftware();

// Phones and tablets, and browsers without graphics acceleration, get the lighter settings.
export const lite = params.has('lite') || softwareRendering ||
  (!params.has('full') && matchMedia('(pointer: coarse)').matches);

// The physics steps at 120 Hz everywhere. A phone spends about 40% of each frame in it,
// but at 60 Hz the claw lifted prizes and then lost them: 0 wins in 64 test rounds
// against 5 at 120 Hz. ?hz= is kept for testing other rates.
export const physicsRate = Number(params.get('hz')) || 120;
