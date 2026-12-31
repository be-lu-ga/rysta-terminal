import { MeshPhysicalMaterial, ShaderMaterial } from 'three'

// One printed insert per file. The metal in front of it is the translucent cover.
export function archiveInsert() {
  return new ShaderMaterial({
    vertexShader: `
      attribute vec2 polyShape;
      varying vec2 board;
      varying vec3 pigment;
      void main() {
        board = position.xy * vec2(1.6, 1.0);
        pigment = instanceColor;
        // A fractured file no longer has a continuous substrate.
        vec3 p = polyShape.x > 0.0 ? vec3(0.0) : vec3(position.xy, 0.32);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 board;
      varying vec3 pigment;
      void main() {
        vec2 lens = board + vec2(0.167, 0.0);
        float r = length(lens);
        float aa = max(fwidth(r), 0.002);
        vec2 corner = abs(board) - vec2(0.70, 0.40);
        bool screw = length(corner) < 0.032;
        bool trace = board.x > 0.30 && board.x < 0.61 && abs(board.y) < 0.23
          && (board.y > 0.16 || abs(fract(board.y * 18.0) - 0.5) < 0.15);
        if (r > 0.32 && !screw && !trace) discard;
        float rim = smoothstep(0.016, 0.016 + aa, abs(r - 0.27));
        vec3 ink = mix(vec3(0.09, 0.12, 0.14), pigment, 0.34);
        vec3 crystal = pigment * (0.76 + 0.36 * lens.y - 0.55 * lens.x);
        vec3 rings = mix(pigment, ink, rim);
        rings += vec3(0.63) * (1.0 - smoothstep(0.0, aa + 0.012, abs(r - 0.216)));
        gl_FragColor = vec4(screw || trace ? ink : mix(crystal, rings, smoothstep(0.17, 0.17 + aa, r)), 1.0);
        #include <colorspace_fragment>
      }
    `
  })
}

export function planetSurface() {
  return new ShaderMaterial({
    vertexShader: `
      varying vec3 globe, facing;
      void main() {
        globe = normal;
        facing = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 globe, facing;
      void main() {
        // The cloud belts rotate with the planet; the sunlight stays on the upper left.
        vec3 p = normalize(globe), n = normalize(facing);
        float eddy = sin(7.0 * p.x + 4.0 * p.z + 2.0 * sin(8.0 * p.y - 3.0 * p.x));
        float lat = p.y + 0.032 * eddy + 0.009 * sin(p.z * 27.0 + p.x * 11.0 + eddy);
        float belt = 0.5 + 0.32 * sin(16.0 * lat + 1.6 * sin(6.0 * lat)) + 0.18 * sin(42.0 * lat);
        vec3 clouds = mix(vec3(0.28, 0.32, 0.48), vec3(0.94, 0.89, 0.79), belt);
        clouds += 0.06 * sin(91.0 * lat + eddy) * (1.0 - smoothstep(0.01, 0.04, fwidth(lat)));
        float sun = dot(n, normalize(vec3(-0.85, 0.58, 0.32)));
        float light = smoothstep(-0.19, 0.42, sun) * (0.33 + 0.8 * max(sun, 0.0));
        float rim = pow(1.0 - max(n.z, 0.0), 3.0);
        vec3 color = clouds * (0.055 + light) + vec3(0.29, 0.43, 0.74) * rim * (0.3 + light);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `
  })
}

// Keep the frost attached to the moving plate. Use its physical dimensions so
// long ledger bridges and thin fan blades have the same grain size.
export function brushedMetal(pointerLight, archiveFade) {
  const material = new MeshPhysicalMaterial({
    transparent: true, premultipliedAlpha: true, depthWrite: false,
    roughness: .285, metalness: .88, clearcoat: .61, clearcoatRoughness: .115,
    reflectivity: .81, anisotropy: .48, anisotropyRotation: .12
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.pointerLight = { value: pointerLight }
    shader.uniforms.archiveFade = archiveFade
    const varyings = `
      uniform vec3 pointerLight;
      varying vec3 platePoint, millPoint;
      varying vec4 cutEdge;
      varying vec2 toLight;
      varying float sweep, haze;
    `
    shader.vertexShader = varyings + `
      uniform float archiveFade;
      attribute float ledgerLight;
      attribute vec2 slopes;
      attribute vec4 fracture;
      attribute vec2 polyShape;

      vec2 corner(float i) {
        float phase = polyShape.y + i * 2.41;
        float angle = polyShape.y + 6.2831853 * i / polyShape.x + 0.16 * sin(phase);
        vec2 p = vec2(cos(angle), sin(angle)) * (0.59 + 0.07 * cos(phase * 1.7));
        p.x += dot(fracture.xz, p);
        return p;
      }
    ` + shader.vertexShader
      .replace('#include <beginnormal_vertex>', `
        #include <beginnormal_vertex>
        vec3 point = position;
        cutEdge = vec4(1.0);
        int sides = int(polyShape.x);
        if (sides > 0) {
          // Reuse the unindexed box's triangles: one base, two wall and one lid per edge.
          int i = gl_VertexID / 12;
          int face = gl_VertexID / 3 % 4;
          int v = gl_VertexID % 3;
          point = vec3(0.0);
          if (i < sides && (sides > 4 || face < 2)) {
            vec2 a = corner(float(i));
            vec2 b = corner(float((i + 1) % sides));
            float taper = sides <= 4 ? 0.0 : 0.56 + 0.19 * sin(polyShape.y);
            vec2 tip = (fracture.yw + 0.14 * slopes) * (1.0 - taper);
            if (face == 0 || face == 3) {
              bool lid = face == 3;
              vec2 p = v == 0 ? vec2(0.0) : (v == (lid ? 1 : 2) ? a : b);
              point = lid ? vec3(tip + taper * p, 0.5) : vec3(p, -0.5);
              objectNormal = vec3(0.0, 0.0, lid ? 1.0 : -1.0);
              cutEdge.x = v == 0 ? 0.5 : 0.0;
            } else {
              float u = float(face == 1 ? v != 0 : v == 1);
              float h = float(face == 1 ? v == 2 : v != 0);
              vec2 p = mix(a, b, u);
              point = vec3(mix(p, tip + taper * p, h), h - 0.5);
              objectNormal = normalize(cross(vec3(b - a, 0.0), vec3(tip + (taper - 1.0) * a, 1.0)));
              // Only true boundaries catch light, never a triangulation diagonal.
              cutEdge = sides <= 4 ? vec4(1.0 - u, u - h, h, 1.0) : vec4(u, 1.0 - u, h, 1.0 - h);
            }
          }
        }
      `)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        transformed = point;
        toLight = pointerLight.xy - (instanceMatrix * vec4(point, 1.0)).xy;
        sweep = ledgerLight;
        haze = archiveFade * smoothstep(-2.8, 4.0, -instanceMatrix[3].z);
        platePoint = sides > 0 ? vec3(0.0) : position;
        millPoint = transformed * vec3(length(instanceMatrix[0].xyz),
          length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      `)
    shader.fragmentShader = varyings + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        vec3 p = abs(platePoint);
        float edge = max(min(p.x, p.y), min(max(p.x, p.y), p.z));
        edge = max(edge, 0.5 - min(min(cutEdge.x, cutEdge.y), min(cutEdge.z, cutEdge.w)));
        float lip = smoothstep(0.453 - min(fwidth(edge) * 0.38, 0.042), 0.49, edge);
        vec3 grain = millPoint * 18.0;
        vec3 cell = fract(floor(grain) * vec3(0.37, 0.53, 0.71));
        float dust = fract(dot(cell, cell.yzx + 13.1) * 17.0) - 0.5;
        dust *= 1.0 - smoothstep(0.7, 2.2, length(fwidth(grain)));
        roughnessFactor = mix(roughnessFactor, 0.165, lip) + dust * 0.035;
        diffuseColor.rgb *= 1.0 + dust * 0.03;
      `)
      .replace('#include <opaque_fragment>', `
        // Use broad local-normal lighting; screen-space bands read as painted shadows.
        vec3 ray = reflect(vec3(0.0, 0.0, -1.0), normal);
        vec3 n = normalize(normal);
        float facing = clamp(dot(n, normalize(vec3(-0.42, 0.58, 0.7))), 0.0, 1.0);
        float side = clamp(dot(n, normalize(vec3(0.72, 0.18, 0.66))), 0.0, 1.0);
        vec3 studio = mix(vec3(0.13, 0.16, 0.19), vec3(0.46, 0.49, 0.52), facing)
                    + vec3(0.08, 0.10, 0.12) * side;
        float grazing = 1.0 - clamp(abs(normal.z), 0.0, 1.0);
        float rim = grazing * grazing;
        float glint = smoothstep(0.72, 0.98, max(facing, side * 0.82)) * (1.0 - roughnessFactor);
        float coat = max(lip, max(rim, glint * 0.68));
        // Thin silver on the flats, a dense reflective coating along the bevel.
        diffuseColor.a = mix(0.46 + 0.16 * grazing, 0.98, coat);
        float silver = smoothstep(0.05, 0.55, diffuseColor.g);
        outgoingLight += studio * mix(diffuseColor.rgb * metalnessFactor, vec3(0.21 + 0.60 * silver), rim)
                       + vec3(0.83, 0.90, 1.0) * (0.08 * rim + 0.16 * glint + lip * 0.22);
        outgoingLight += vec3(0.94, 0.97, 1.0) * lip * 0.18;
        // Two broad studio panels travel across the facets as their normals turn.
        float key = smoothstep(0.76, 0.995, dot(ray, normalize(vec3(0.68, 0.42, 0.6))));
        float fill = smoothstep(0.81, 0.99, dot(ray, normalize(vec3(-0.84, -0.24, 0.48))));
        outgoingLight += vec3(1.0, 0.99, 0.96) * (0.15 * key + 0.095 * fill) * (1.0 - roughnessFactor);
        vec3 excess = max(outgoingLight - 0.68, 0.0);
        outgoingLight = min(outgoingLight, 0.68) + excess / (1.0 + 3.2 * excess);
        // The pointer is a small softbox above the metal. Keep the coating's opacity intact.
        if (pointerLight.z > 0.0) {
          float falloff = 1.0 - smoothstep(0.0, 2.1, length(toLight));
          vec3 lamp = normalize(vec3(toLight, 1.15));
          float facet = max(0.0, dot(n, lamp));
          float shine = smoothstep(0.68, 1.0, dot(ray, lamp));
          float gain = 0.04 + 0.16 * facet + 0.24 * shine + lip * (0.21 + 0.22 * facet);
          outgoingLight += (1.0 - outgoingLight) * vec3(0.76, 0.9, 1.0) * gain * falloff * pointerLight.z;
        }
        // Add the ledger reflection after compression without darkening the translucent flats.
        if (sweep > 0.0) {
          float band = smoothstep(0.0, 0.82, sweep);
          float streak = smoothstep(0.76, 1.0, sweep + 0.12 * ray.x - 0.26 * platePoint.x);
          vec3 silverLight = mix(vec3(0.34, 0.71, 1.0), vec3(1.0), max(streak, lip));
          outgoingLight += (1.0 - outgoingLight) * silverLight * band * (0.78 + 0.22 * max(glint, streak));
          diffuseColor.a = mix(diffuseColor.a, 1.0, band * streak);
        }
        // A soft fill separates the archive's satin faces from the dark slots between them.
        outgoingLight += haze * (0.18 + 0.17 * abs(n.y)) * (1.0 - outgoingLight);
        diffuseColor.a *= 1.0 - haze * (1.0 - smoothstep(0.0, 0.82, sweep));
        #include <opaque_fragment>
      `)
  }
  return material
}
