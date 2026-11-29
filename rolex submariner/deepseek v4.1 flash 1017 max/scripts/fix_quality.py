"""Fix entrance timing, underwater tint strength and virtual-date lighting."""
from pathlib import Path

root = Path(r"C:\ARJUN\PROJECTS\watch")

# 1) entrance tween should complete in wall-clock time even at low frame rates
p = root / "src/ui/useScrollDriver.ts"
s = p.read_text(encoding="utf-8")
s = s.replace("gsap.registerPlugin(ScrollTrigger);", "gsap.registerPlugin(ScrollTrigger);\ngsap.ticker.lagSmoothing(0);")
p.write_text(s, encoding="utf-8")

# 2) debug seek completes the load entrance for deterministic captures
p = root / "src/debug/api.ts"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "    seek: (p) => {\n      seekToProgress(p, true);\n      return debugState()!;\n    },",
    "    seek: (p) => {\n      runtime.entrance = 1;\n      seekToProgress(p, true);\n      return debugState()!;\n    },",
)
p.write_text(s, encoding="utf-8")

# 3) softer underwater absorption on the watch
p = root / "src/three/shaderUniforms.ts"
s = p.read_text(encoding="utf-8")
old = """        if (submerged > 0.001) {
          float depth = clamp((uWaterLevel - vWPos.y) / 0.075, 0.0, 1.0);
          vec3 absorb = mix(vec3(0.62, 0.86, 0.94), vec3(0.10, 0.36, 0.52), depth);
          gl_FragColor.rgb *= mix(vec3(1.0), absorb, submerged);
          float caus = submarinerCaustic(vWPos.xz * 11.0 + vec2(uTime * 0.02, uTime * 0.014), uTime);
          gl_FragColor.rgb += caus * uCaustic * submerged * vec3(0.20, 0.38, 0.44);
          float fog = 1.0 - exp(-depth * 2.6);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.035, 0.16, 0.24), fog * submerged * 0.72);
        }"""
new = """        if (submerged > 0.001) {
          // gentle depth-dependent absorption; keep the product legible underwater
          float depth = clamp((uWaterLevel - vWPos.y) / 0.34, 0.0, 1.0);
          vec3 absorb = mix(vec3(0.74, 0.92, 1.0), vec3(0.36, 0.64, 0.78), depth);
          gl_FragColor.rgb *= mix(vec3(1.0), absorb, submerged * 0.62);
          float caus = submarinerCaustic(vWPos.xz * 11.0 + vec2(uTime * 0.02, uTime * 0.014), uTime);
          gl_FragColor.rgb += caus * uCaustic * submerged * vec3(0.18, 0.34, 0.4);
          float fog = 1.0 - exp(-depth * 1.7);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.04, 0.17, 0.25), fog * submerged * 0.4);
        }"""
assert old in s
s = s.replace(old, new)
p.write_text(s, encoding="utf-8")

# 4) virtual date image must respond to the scene exposure (not glow in the dark)
p = root / "src/three/watch/Dial.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "        uOpacity: { value: 1 },",
    "        uOpacity: { value: 1 },\n        uLight: { value: 1 },\n        uTint: { value: new import(\"three\").Color(\"#ffffff\") },",
)
s = s.replace(
    "        uniform float uOpacity;\n        void main() {",
    "        uniform float uOpacity;\n        uniform float uLight;\n        uniform vec3 uTint;\n        void main() {",
)
s = s.replace(
    "          gl_FragColor = vec4(col * vign, alpha * uOpacity);",
    "          gl_FragColor = vec4(col * uLight * uTint * vign, alpha * uOpacity);",
)
s = s.replace(
    "      virtualDateMaterial.uniforms.uDateRotation!.value = mech.dateAngle;",
    """      virtualDateMaterial.uniforms.uDateRotation!.value = mech.dateAngle;
      const env = frame.env;
      const light = Math.min(1.15, Math.max(0.045, env.keyIntensity * 0.35 + env.ambientIntensity * 1.6 + env.fillIntensity * 0.35));
      virtualDateMaterial.uniforms.uLight!.value = light;
      virtualDateMaterial.uniforms.uTint!.value.setRGB(
        1 - env.underwater * 0.55,
        1 - env.underwater * 0.3,
        1 - env.underwater * 0.12,
      );""",
)
p.write_text(s, encoding="utf-8")
print("entrance / water tint / date lighting patched")
