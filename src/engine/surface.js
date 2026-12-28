import { MeshPhysicalMaterial } from 'three'

// Keep the frost attached to the moving plate. Use its physical dimensions so
// long ledger bridges and thin fan blades have the same grain size.
export function brushedMetal() {
  const material = new MeshPhysicalMaterial({
    transparent: true, premultipliedAlpha: true, depthWrite: false,
    roughness: .285, metalness: .88, clearcoat: .61, clearcoatRoughness: .115,
    reflectivity: .81, anisotropy: .48, anisotropyRotation: .12
  })
  material.onBeforeCompile = shader => {
    const varyings = 'varying vec3 platePoint, millPoint;\nvarying float sweep;\n'
    shader.vertexShader = 'attribute float ledgerLight;\n' + varyings + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      sweep = ledgerLight;
      platePoint = position;
      millPoint = position * vec3(length(instanceMatrix[0].xyz),
        length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    `)
    shader.fragmentShader = varyings + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec3 p = abs(platePoint);
        float edge = max(min(p.x, p.y), min(max(p.x, p.y), p.z));
        float lip = smoothstep(0.453 - min(fwidth(edge) * 0.38, 0.042), 0.49, edge);
        vec3 grain = millPoint * 61.0;
        vec3 cell = fract(floor(grain) * vec3(0.37, 0.53, 0.71));
        float dust = fract(dot(cell, cell.yzx + 13.1) * 17.0) - 0.5;
        dust *= 1.0 - smoothstep(0.7, 2.2, length(fwidth(grain)));
        // Fade each milling frequency independently before it can alias on distant fins.
        float tool = dot(millPoint, vec3(1.7, 74.0, 51.0));
        float footprint = fwidth(tool);
        float brush = sin(tool + 0.6 * sin(tool * 0.37)) * (1.0 - smoothstep(0.9, 3.0, footprint));
        brush += 0.52 * sin(tool * 3.7) * (1.0 - smoothstep(0.24, 0.8, footprint));
        float shoulder = smoothstep(0.34, 0.455, edge) * (1.0 - lip);
        roughnessFactor = mix(roughnessFactor, 0.165, lip) + dust * 0.052 + brush * 0.029;
        diffuseColor.rgb *= 1.0 + dust * 0.05 + brush * 0.036 - 0.30 * shoulder;
      `)
      .replace('#include <opaque_fragment>', `
        // Reflect the bright panels and dark flags of a strip-lit studio.
        vec3 ray = reflect(vec3(0.0, 0.0, -1.0), normal);
        float h = ray.y + 0.33 * ray.x + 0.055 * vViewPosition.x + 0.012 * brush;
        float crossLight = ray.x - 0.24 * ray.y + 0.063 * vViewPosition.y;
        float blur = 0.38 * roughnessFactor + min(0.16, 0.45 * fwidth(h));
        float key = 1.0 - smoothstep(0.12, 0.28 + blur, abs(h - 0.43));
        float strip = 1.0 - smoothstep(0.01, 0.046 + blur, abs(h + 0.36));
        float blade = 1.0 - smoothstep(0.018, 0.07 + blur, abs(crossLight - 0.62));
        float flag = smoothstep(-0.2, 0.21, h);
        float cut = 1.0 - smoothstep(0.012, 0.09 + blur, abs(h - 0.08));
        vec3 studio = mix(vec3(0.095, 0.12, 0.16), vec3(0.48, 0.51, 0.55), flag)
                    + vec3(1.23, 1.17, 1.06) * key + vec3(0.83, 0.92, 1.02) * strip
                    + vec3(0.68, 0.72, 0.76) * blade;
        float grazing = 1.0 - clamp(abs(normal.z), 0.0, 1.0);
        float rim = grazing * grazing;
        float glint = max(max(key * key * 0.5, strip), blade * 0.78);
        float coat = max(lip, max(rim, glint * 0.78));
        // Thin silver on the flats, a dense reflective coating along the bevel.
        diffuseColor.a = mix(0.43 + 0.16 * grazing + 0.07 * flag + 0.08 * shoulder, 0.98, coat);
        float silver = smoothstep(0.05, 0.55, diffuseColor.g);
        outgoingLight += studio * mix(diffuseColor.rgb * metalnessFactor, vec3(0.21 + 0.60 * silver), rim)
                       + vec3(0.83, 0.90, 1.0) * (0.08 * rim + 0.16 * glint
                         + lip * (0.15 + 0.42 * key + 0.26 * strip));
        outgoingLight *= (1.0 - 0.33 * cut - 0.16 * shoulder) * (1.0 + 0.026 * brush);
        outgoingLight += vec3(0.94, 0.97, 1.0) * lip * (0.045 + 0.35 * blade);
        vec3 excess = max(outgoingLight - 0.68, 0.0);
        outgoingLight = min(outgoingLight, 0.68) + excess / (1.0 + 3.2 * excess);
        // Add the ledger reflection after compression without darkening the translucent flats.
        if (sweep > 0.0) {
          float band = smoothstep(0.0, 0.82, sweep);
          float streak = smoothstep(0.76, 1.0, sweep + 0.12 * ray.x - 0.26 * platePoint.x);
          vec3 silverLight = mix(vec3(0.34, 0.71, 1.0), vec3(1.0), max(streak, lip));
          outgoingLight += (1.0 - outgoingLight) * silverLight * band * (0.78 + 0.22 * max(glint, streak));
          diffuseColor.a = mix(diffuseColor.a, 1.0, band * streak);
        }
        #include <opaque_fragment>
      `)
  }
  return material
}
