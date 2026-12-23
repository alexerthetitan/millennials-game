// M-062: three's TRAANode (r187, MIT) for a player's own view, with one change: last frame's picture is read with a Catmull-Rom
// filter instead of a bilinear one. Whoever breathes moves by parts of a pixel all the time, and thirty bilinear readings in a row
// wash the cloth and the face out: small on the TV's tiles, plain to see at arm's length. `setup` is the original's.
import { Vector2 } from 'three/webgpu';
import { context, convertToTexture, float, Fn, ivec2, max, mix, OnAfterRenderPipeline, OnBeforeRenderPipeline, texture, uv, vec2, vec4, velocity } from 'three/tsl';
import TRAANode from 'three/examples/jsm/tsl/display/TRAANode.js';
// @ts-expect-error No typings for this one.
import { clipAABB, flickerReduction, sampleCurrentDepth, samplePreviousDepth } from 'three/examples/jsm/tsl/utils/TAAUtils.js';

type AnyNode = any;
const fn = Fn as AnyNode, _size = new Vector2();

/** The 4x4 filter in nine bilinear taps. Its negative lobes keep the edges; the caller clips what they overshoot. */
const catmullRom = (from: AnyNode, uvThen: AnyNode, size: AnyNode): AnyNode => fn(([at]: AnyNode[]) => {
  const place = at.mul(size).toVar(), centre = place.sub(.5).floor().add(.5).toVar(), f = place.sub(centre).toVar();
  const w0 = f.mul(f.mul(float(1).sub(f.mul(.5))).sub(.5)), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toVar();
  const w2 = f.mul(f.mul(float(2).sub(f.mul(1.5))).add(.5)).toVar(), w3 = f.mul(f).mul(f.mul(.5).sub(.5)), w12 = w1.add(w2).toVar();
  const taps = [[centre.sub(1).div(size).toVar(), w0.toVar()], [centre.add(w2.div(w12)).div(size).toVar(), w12], [centre.add(2).div(size).toVar(), w3.toVar()]];
  let sum: AnyNode = vec4(0);
  for (const [px, wx] of taps) for (const [py, wy] of taps) sum = sum.add(from.sample(vec2(px.x, py.y)).mul(wx.x.mul(wy.y)));
  return sum.max(0);
})(uvThen);

class SharpTRAANode extends (TRAANode as AnyNode) {
  setup(builder: AnyNode) {
    this.depthNode.build(builder);
    this.velocityNode.build(builder);
    this.beautyNode.build(builder);
    if (builder.renderPipeline && !builder.context.renderPipelineState.viewOffsetOwner) {
      builder.context.renderPipelineState.viewOffsetOwner = this;
      OnBeforeRenderPipeline(() => {
        const size = builder.renderer.getDrawingBufferSize(_size);
        this.setViewOffset(size.width, size.height);
      });
      OnAfterRenderPipeline(() => {
        this.clearViewOffset();
      });
    }
    this._historyRenderTarget.depthTexture.format = this.depthNode.value.format;
    this._historyRenderTarget.depthTexture.type = this.depthNode.value.type;
    if (builder.context.velocity !== undefined) {
      this._velocityNode = builder.context.velocity;
    } else {
      this._velocityNode = velocity;
    }
    // Performs variance clipping.
    // See: https://developer.download.nvidia.com/gameworks/events/GDC2016/msalvi_temporal_supersampling.pdf
    const varianceClipping = fn(([positionTexel, currentColor, historyColor, gamma]: AnyNode[]) => {
      const offsets = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
        [1, 0],
        [0, -1],
        [0, 1],
        [-1, 0]
      ];
      const moment1 = currentColor.toVar();
      const moment2 = currentColor.pow2().toVar();
      for (const [x, y] of offsets) {
        // Use max() to prevent NaN values from propagating.
        const neighbor = this.beautyNode.offset(ivec2(x, y)).load(positionTexel).max(0);
        moment1.addAssign(neighbor);
        moment2.addAssign(neighbor.pow2());
      }
      const N = float(offsets.length + 1);
      const mean = moment1.div(N);
      const variance = moment2.div(N).sub(mean.pow2()).max(0).sqrt().mul(gamma);
      const minColor = mean.sub(variance);
      const maxColor = mean.add(variance);
      return clipAABB(mean.clamp(minColor, maxColor), historyColor, minColor, maxColor);
    });
    // Returns the amount of subpixel (expressed within [0, 1]) in the velocity.
    const subpixelCorrection = fn(([velocityUV, textureSize]: AnyNode[]) => {
      const velocityTexel = velocityUV.mul(textureSize);
      const phase = velocityTexel.fract().abs();
      const weight: AnyNode = max(phase, phase.oneMinus());
      return weight.x.mul(weight.y).oneMinus().div(0.75);
    }, { velocityUV: 'vec2', textureSize: 'ivec2', return: 'float' });
    const historyNode: AnyNode = texture(this._historyRenderTarget.texture);
    const resolve = fn(() => {
      const uvNode = uv();
      const textureSize = this.beautyNode.size(); // Assumes all the buffers share the same size.
      const positionTexel = uvNode.mul(textureSize);
      // sample the closest and farthest depths in the current buffer
      const currentDepth = sampleCurrentDepth(this.depthNode, positionTexel, this._cameraNearFar);
      const closestDepth = currentDepth.get('closestDepth');
      const closestPositionTexel = currentDepth.get('closestPositionTexel');
      const farthestDepth = currentDepth.get('farthestDepth');
      // convert the NDC offset to UV offset
      const offsetUV = this.velocityNode.load(closestPositionTexel).xy.mul(vec2(0.5, -0.5));
      // sample the previous depth
      const historyUV = uvNode.sub(offsetUV);
      const previousDepth = samplePreviousDepth(this._previousDepthNode, historyUV, this._previousCameraProjectionMatrixInverse, this._previousCameraWorldMatrix, this._cameraWorldMatrixInverse, this._cameraNearFar, this.camera);
      // history is considered valid when the UV is in range and there's no disocclusion except on edges
      const isValidUV = historyUV.greaterThanEqual(0).all().and(historyUV.lessThanEqual(1).all());
      const isEdge = farthestDepth.sub(closestDepth).greaterThan(this.edgeDepthDiff);
      const isDisocclusion = closestDepth.sub(previousDepth).greaterThan(this.depthThreshold);
      const hasValidHistory = isValidUV.and(isEdge.or(isDisocclusion.not()));
      // sample the current and previous colors
      const currentColor = this.beautyNode.sample(uvNode);
      const historyColor = catmullRom(historyNode, historyUV, vec2(textureSize));
      // increase the weight towards the current frame under motion
      const motionFactor = uvNode.sub(historyUV).mul(textureSize).length().div(this.maxVelocityLength).saturate();
      const currentWeight = float(0.05).toVar(); // A minimum weight
      if (this.useSubpixelCorrection) {
        // Increase the minimum weight towards the current frame when the velocity is more subpixel.
        currentWeight.addAssign(subpixelCorrection(offsetUV, textureSize).mul(0.25));
      }
      currentWeight.assign(hasValidHistory.select(currentWeight.add(motionFactor).saturate(), 1));
      // Perform neighborhood clipping/clamping. We use variance clipping here.
      const varianceGamma = mix(0.5, 1, motionFactor.oneMinus().pow2()); // Reasonable gamma range is [0.75, 2]
      const clippedHistoryColor = varianceClipping(positionTexel, currentColor, historyColor, varianceGamma);
      // flicker reduction based on luminance weighing
      const output = flickerReduction(currentColor, clippedHistoryColor, currentWeight);
      return output;
    });
    // materials
    this._resolveMaterial.contextNode = context(builder.getSharedContext());
    this._resolveMaterial.colorNode = resolve();
    return this._textureNode;
  }
}

export const sharpTraa = (beauty: AnyNode, depth: AnyNode, motion: AnyNode, camera: AnyNode): AnyNode => new (SharpTRAANode as AnyNode)(convertToTexture(beauty), depth, motion, camera);
