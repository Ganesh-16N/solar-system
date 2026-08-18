/**
 * Adaptive quality / dynamic resolution for 60 FPS target.
 */

export class QualityManager {
  constructor(renderer, post, camera) {
    this.renderer = renderer;
    this.post = post;
    this.camera = camera;
    this.tier = 'high'; // high | medium | low
    this._fpsSamples = [];
    this._sampleTimer = 0;
    this._basePR = Math.min(window.devicePixelRatio || 1, 2);
    this.targetFps = 55;
  }

  update(dt, cameraDistance) {
    this._sampleTimer += dt;
    // FPS estimated externally — we use frame dt
    const fps = dt > 0 ? 1 / dt : 60;
    this._fpsSamples.push(fps);
    if (this._fpsSamples.length > 45) this._fpsSamples.shift();

    if (this._sampleTimer < 1.2) return;
    this._sampleTimer = 0;

    const avg = this._fpsSamples.reduce((a, b) => a + b, 0) / this._fpsSamples.length;

    // Distance-based quality bias (far views need fewer pixels)
    let desired = 'high';
    if (avg < 40 || cameraDistance > 5_000_000) desired = 'low';
    else if (avg < 52 || cameraDistance > 200_000) desired = 'medium';

    if (desired !== this.tier) {
      this.tier = desired;
      this._apply(desired);
    }
  }

  _apply(tier) {
    let pr = this._basePR;
    if (tier === 'medium') pr = Math.min(this._basePR, 1.25);
    if (tier === 'low') pr = Math.min(this._basePR, 1.0);

    this.renderer.setPixelRatio(pr);
    this.post?.setPixelRatio?.(pr);

    // Soften bloom cost at distance
    if (this.post?.bloomPass) {
      if (tier === 'low') {
        this.post.bloomPass.strength = 0.35;
      } else if (tier === 'medium') {
        this.post.bloomPass.strength = 0.45;
      } else {
        this.post.bloomPass.strength = 0.55;
      }
    }
  }
}
