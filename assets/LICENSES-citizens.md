# Citizen Depth & Human Realism — Asset & Technique Licenses

All assets and techniques used in the citizens lane (`neptune/citizens-depth-on-20261230b`) are **CC0** or **MIT/BSD-compatible** and self-contained for offline and GitHub Pages builds.

| Component | Source / Reference | License | Usage in This Repo |
|---|---|---|---|
| Base close-up human mesh, morphs, clothes & hair (`assets/people/`) | MakeHuman Community | **CC0 1.0 Universal** | Already vendored in `assets/people/`; extended in `js/actors/human.js` and `js/actors/rig.js` with per-citizen unique facial/body variation, subsurface skin shading, and GPU ARKit-52 morph targets. |
| ARKit 52 blendshape taxonomy & Oculus 15-viseme speech mapping | Apple ARFaceAnchor taxonomy / Oculus LipSync 15-viseme inventory; phoneme timing & expression layering inspired by [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead) (Mika Suominen) | **MIT** (technique & viseme mapping adopted cleanly in original code; no heavy dependency bundled) | Implemented cleanly in `js/actors/face52.js` and wired into `js/game/voices.js` and `js/actors/anim.js`. |
| One Euro Filter | Géry Casiez, Nicolas Roussel, Daniel Vogel (CHI 2012) | **BSD-3-Clause** (algorithm implemented from paper in `js/actors/face52.js`) | Adaptive low-pass smoothing on all 52 ARKit facial channels so blinks & visemes stay snappy with zero jitter. |
| Motion-capture clip architecture & retargeting hook | Inspired by [ch-bas/rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs) (**MIT**) and [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) (**CC0**) | **MIT / CC0** (clean original clip blender, generic keyframed clips, and `SkeletonUtils.retargetClip` hook in `js/actors/mocap.js`) | Compact shared clip bank, crossfade blender, foot-locking, and damped spring body-physics/ragdoll reactions on the common 25-bone skeleton. |
| Psychological & Cognitive Models | Big Five / OCEAN (Costa & McCrae, 1992); OCC Appraisal Theory (Ortony, Clore & Collins, 1988); Self-Determination Theory (Deci & Ryan, 2000); Utility AI (Mark, 2009) | Academic / Public Scientific Models | Implemented deterministically in `js/game/citizen_mind.js`. |
| Three.js r170 | mrdoob / Three.js contributors | **MIT** | Core WebGL renderer and skeletal animation runtime already in repo. |
