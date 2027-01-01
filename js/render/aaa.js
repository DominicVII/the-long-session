// AAA real-time rendering upgrades for WebGL2 (GTX 1660 Super target, tier-gated):
// 1) Interleaved Gradient Noise (IGN) Vogel-Disk PCSS (contact-hardening soft shadows on High/Ultra)
//    - Precomputed Vogel-disk tap offsets + single mat2 rotation per pixel (1 cos/sin instead of 16)
//    - Lit AND full-umbra early-out before filter pass
//    - High: 6 blocker + 8 filter taps; Ultra: 8 blocker + 12 filter taps; Low/Medium: unchanged PCFSoft
// 2) Hillaire-inspired Depth-Aware Aerial Perspective & Height Mist post-pass
//    - Single pre-multiplied uInvViewProj + CPU-computed uMinDepth foreground cull (skips <48 m & sky)
// 3) Shared tier-driven uniforms for sky, foliage SSS, and water detail.
import * as THREE from 'three';

export const aaaUniforms = {
  uSunDir:     { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
  uSunCol:     { value: new THREE.Color(1.0, 0.96, 0.9) },
  uZen:        { value: new THREE.Color(0x285eb2) },
  uHor:        { value: new THREE.Color(0xb4cde2) },
  uIndoor:     { value: 0 },
  uCloud:      { value: 0 },
  uNight:      { value: 0 },
  uFogDensity: { value: 0.00006 },
  uFoliageSSS: { value: 0 },
  uWaterDetail:{ value: 0 },
  uSkyTier:    { value: 0 },
};

let _pcssPatched = false;
export function patchPCSS(THREE_NS = THREE) {
  if (_pcssPatched) return;
  const src = THREE_NS.ShaderChunk?.shadowmap_pars_fragment;
  if (!src || !src.includes('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )')) return;

  const target = `		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );`;

  if (!src.includes(target)) {
    console.warn('AAA PCSS: shadowmap_pars_fragment pattern mismatch, keeping default PCFSoft');
    return;
  }

  const replacement = `		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			if ( shadowRadius > 1.05 ) {
				// IGN-rotated precomputed Vogel-Disk PCSS with lit + full-umbra early-out
				// High (shadowRadius < 3.0): 6 blocker + 8 filter taps; Ultra (>= 3.0): 8 blocker + 12 filter taps
				float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
				float ang0 = ign * 6.2831853;
				float cs = cos( ang0 ), sn = sin( ang0 );
				mat2 rot = mat2( cs, -sn, sn, cs );
				bool isUltra = shadowRadius >= 3.0;
				float blockerSum = 0.0;
				float blockers = 0.0;
				vec2 searchR = texelSize * shadowRadius * 2.0;
				float zBias = shadowCoord.z - 0.0004;
				// 6 base Vogel-disk blocker taps (precomputed)
				vec2 b0 = rot * vec2( 0.2887, 0.0000 ) * searchR;
				vec2 b1 = rot * vec2( -0.3687, 0.3377 ) * searchR;
				vec2 b2 = rot * vec2( 0.0566, -0.6430 ) * searchR;
				vec2 b3 = rot * vec2( 0.5621, 0.5171 ) * searchR;
				vec2 b4 = rot * vec2( -0.8482, -0.1753 ) * searchR;
				vec2 b5 = rot * vec2( 0.6540, -0.7001 ) * searchR;
				float d0 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b0 ) ); if ( d0 < zBias ) { blockerSum += d0; blockers += 1.0; }
				float d1 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b1 ) ); if ( d1 < zBias ) { blockerSum += d1; blockers += 1.0; }
				float d2 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b2 ) ); if ( d2 < zBias ) { blockerSum += d2; blockers += 1.0; }
				float d3 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b3 ) ); if ( d3 < zBias ) { blockerSum += d3; blockers += 1.0; }
				float d4 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b4 ) ); if ( d4 < zBias ) { blockerSum += d4; blockers += 1.0; }
				float d5 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b5 ) ); if ( d5 < zBias ) { blockerSum += d5; blockers += 1.0; }
				float maxBlockers = 6.0;
				if ( isUltra ) {
					vec2 b6 = rot * vec2( -0.1095, 0.9031 ) * searchR;
					vec2 b7 = rot * vec2( -0.6061, -0.7310 ) * searchR;
					float d6 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b6 ) ); if ( d6 < zBias ) { blockerSum += d6; blockers += 1.0; }
					float d7 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + b7 ) ); if ( d7 < zBias ) { blockerSum += d7; blockers += 1.0; }
					maxBlockers = 8.0;
				}
				if ( blockers < 0.5 ) {
					shadow = 1.0;
				} else if ( blockers > maxBlockers - 0.5 ) {
					// Full-umbra early-out: every blocker tap occluded
					shadow = 0.0;
				} else {
					float avgBlocker = blockerSum / blockers;
					float penumbra = clamp( ( shadowCoord.z - avgBlocker ) * 48.0, 0.30, 1.0 ) * shadowRadius;
					vec2 filterR = texelSize * penumbra * 1.45;
					float acc = 0.0;
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( 0.2500, 0.0000 ) ) * filterR, shadowCoord.z );
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( -0.3193, 0.2925 ) ) * filterR, shadowCoord.z );
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( 0.0490, -0.5568 ) ) * filterR, shadowCoord.z );
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( 0.4868, 0.4478 ) ) * filterR, shadowCoord.z );
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( -0.7346, -0.1518 ) ) * filterR, shadowCoord.z );
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( 0.5664, -0.6063 ) ) * filterR, shadowCoord.z );
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( -0.0998, 0.8962 ) ) * filterR, shadowCoord.z );
					acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( -0.5799, -0.7754 ) ) * filterR, shadowCoord.z );
					if ( isUltra ) {
						acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( 0.8588, 0.1456 ) ) * filterR, shadowCoord.z );
						acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( -0.6742, 0.6254 ) ) * filterR, shadowCoord.z );
						acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( 0.1818, -0.9410 ) ) * filterR, shadowCoord.z );
						acc += texture2DCompare( shadowMap, shadowCoord.xy + ( rot * vec2( 0.5582, 0.8054 ) ) * filterR, shadowCoord.z );
						shadow = acc * ( 1.0 / 12.0 );
					} else {
						shadow = acc * 0.125;
					}
				}
			} else {
				float dx = texelSize.x;
				float dy = texelSize.y;
				vec2 uv = shadowCoord.xy;
				vec2 f = fract( uv * shadowMapSize + 0.5 );
				uv -= f * texelSize;
				shadow = (
					texture2DCompare( shadowMap, uv, shadowCoord.z ) +
					texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
					texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
					texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
					mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
						 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
						 f.x ) +
					mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
						 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
						 f.x ) +
					mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
						 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
						 f.y ) +
					mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
						 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
						 f.y ) +
					mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
							  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
							  f.x ),
						 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
							  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
							  f.x ),
						 f.y )
				) * ( 1.0 / 9.0 );
			}`;

  THREE_NS.ShaderChunk.shadowmap_pars_fragment = src.replace(target, replacement);
  _pcssPatched = true;
}

// Hillaire-inspired Depth-Aware Aerial Perspective (HDR linear space, before Bloom/OutputPass)
// Single uInvViewProj matrix + CPU-computed uMinDepth early-out skips sky AND <48 m foreground pixels.
export const AerialPerspectiveShader = {
  uniforms: {
    tDiffuse:     { value: null },
    tDepth:       { value: null },
    uInvViewProj: { value: new THREE.Matrix4() },
    uCamPos:      { value: new THREE.Vector3() },
    uMinDepth:    { value: 0.99 },
    uSunDir:      aaaUniforms.uSunDir,
    uSunCol:      aaaUniforms.uSunCol,
    uZen:         aaaUniforms.uZen,
    uHor:         aaaUniforms.uHor,
    uIndoor:      aaaUniforms.uIndoor,
    uCloud:       aaaUniforms.uCloud,
    uNight:       aaaUniforms.uNight,
    uFogDensity:  aaaUniforms.uFogDensity,
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform mat4 uInvViewProj;
    uniform vec3 uCamPos;
    uniform float uMinDepth;
    uniform vec3 uSunDir, uSunCol, uZen, uHor;
    uniform float uIndoor, uCloud, uNight, uFogDensity;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIndoor > 0.96) { gl_FragColor = base; return; }
      float d = texture2D(tDepth, vUv).r;
      // Early-out sky dome (depth ~1.0) AND foreground (<48 m) before any matrix multiply
      if (d >= 0.99985 || d < uMinDepth) { gl_FragColor = base; return; }

      vec4 clip = vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
      vec4 worldH = uInvViewProj * clip;
      vec3 worldPos = worldH.xyz / max(worldH.w, 1e-5);
      vec3 ray = worldPos - uCamPos;
      float dist = length(ray);
      if (dist < 48.0 || dist > 2500.0) { gl_FragColor = base; return; }
      vec3 dir = ray / dist;

      // Exponential height-density aerial perspective (clear air past 48 m, preserves crisp foreground contrast)
      float avgH = max(0.0, 0.5 * (uCamPos.y + worldPos.y));
      float hScale = exp(-avgH * 0.014);
      float ext = (0.00018 + uFogDensity * 0.35) * hScale;
      float T = exp(-(dist - 48.0) * ext);
      float scat = clamp(1.0 - T, 0.0, 0.36) * (1.0 - uIndoor);

      // Fast Henyey-Greenstein Mie forward scattering (sqrt instead of pow 1.5)
      float cosTheta = clamp(dot(dir, uSunDir), -1.0, 1.0);
      float g = 0.72;
      float denom = max(1.0 + g * g - 2.0 * g * cosTheta, 0.015);
      float miePhase = (1.0 - g * g) / (4.0 * 3.14159265 * denom * sqrt(denom));
      float sunVis = (1.0 - uCloud * 0.85) * (1.0 - uNight) * smoothstep(-0.04, 0.14, uSunDir.y);

      vec3 rayleighCol = mix(uHor, uZen, clamp(dir.y * 0.9 + 0.25, 0.0, 0.7)) * 0.78;
      vec3 inScatter = rayleighCol * mix(0.75, 1.0, 1.0 - uNight * 0.45) + uSunCol * clamp(miePhase * 0.14, 0.0, 0.28) * sunVis;

      // Subtle low-altitude river/valley mist tint near water level only at distance
      float lowMist = smoothstep(8.0, -2.0, worldPos.y) * smoothstep(90.0, 380.0, dist) * 0.10 * (1.0 - uIndoor);
      vec3 col = mix(base.rgb, inScatter, clamp(scat + lowMist, 0.0, 0.38));
      gl_FragColor = vec4(col, base.a);
    }
  `,
};
