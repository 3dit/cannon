
// Shell detonation visual effects: detonation flash, blast fireball, shockwave ring,
// sparks, geometric debris, and flash light.
// Triggered by:  new CATALOG.detonation(hitPos, hitNormal, impactVel, impactSpeed)

// Shared geometry instances — created once at module load, reused across all detonations.
// Avoids allocating 8 geometries per detonation spawn frame.
var _DEBRIS_GEOMS = [
    new THREE.BoxGeometry(0.22, 0.10, 0.07),
    new THREE.TetrahedronGeometry(0.16),
    new THREE.BoxGeometry(0.06, 0.24, 0.05),
    new THREE.BoxGeometry(0.14, 0.14, 0.05)
];
var _BOULDER_GEOMS = [
    new THREE.BoxGeometry(1.2, 0.6, 0.4),
    new THREE.TetrahedronGeometry(0.9),
    new THREE.BoxGeometry(0.8, 1.4, 0.5),
    new THREE.BoxGeometry(1.0, 1.0, 0.7)
];

// Point-light pool — lights live in the scene permanently so r68 never needs to
// recompile shaders mid-game. Detonations claim/release entries; intensity=0 = idle.
var _lightPool = null;
var _POOL_SIZE  = 8;  // 4 simultaneous detonations × 2 lights each

function _acquireLight(scene) {
    if (!_lightPool) {
        _lightPool = [];
        for (var _i = 0; _i < _POOL_SIZE; _i++) {
            var _l = new THREE.PointLight(0xffffff, 0, 1);
            scene.add(_l);
            _lightPool.push({ light: _l, inUse: false });
        }
        // One-time traverse: bake the full pool count into every material's shader.
        scene.traverse(function (obj) { if (obj.material) obj.material.needsUpdate = true; });
    }
    for (var _j = 0; _j < _lightPool.length; _j++) {
        if (!_lightPool[_j].inUse) { _lightPool[_j].inUse = true; return _lightPool[_j].light; }
    }
    return null; // pool exhausted — skip this light gracefully
}

function _releaseLight(light) {
    if (!light || !_lightPool) return;
    light.intensity = 0;
    for (var _k = 0; _k < _lightPool.length; _k++) {
        if (_lightPool[_k].light === light) { _lightPool[_k].inUse = false; return; }
    }
}

CATALOG.detonation = function (hitPos, hitNormal, impactVel, impactSpeed) {

    CATALOG.Actor.call(this);
    var self = this;
    this.step = step;
    this.post = null;
    this.visualRefs = function () { return []; }; // manual cleanup

    var scene     = self.engine.scene;
    var t         = 0;
    var LIFETIME  = ENGINE.settings.detonLifetime;
    var cleanedUp = false;

    // Normalise inputs (accept CANNON.Vec3 or THREE.Vector3)
    var pos    = new THREE.Vector3(hitPos.x,    hitPos.y,    hitPos.z);
    var normal = new THREE.Vector3(hitNormal.x, hitNormal.y, hitNormal.z).normalize();
    // Pre-compute negated normalised impact direction once — reused for all momentum adds,
    // replacing 4 separate clone+normalize+negate chains in the original.
    var _impDir = new THREE.Vector3(impactVel.x, impactVel.y, impactVel.z).normalize().negate();

    // sScale: 0.2 → 1.0   (detonScaleRef ≈ typical muzzle velocity of this gun)
    var sScale = Math.min(1.0, Math.max(0.2, impactSpeed / ENGINE.settings.detonScaleRef));

    // Orthonormal tangent frame (for cone distributions)
    var axisU = new THREE.Vector3();
    var axisV = new THREE.Vector3();
    (function () {
        var ref = (Math.abs(normal.x) < 0.9) ? new THREE.Vector3(1, 0, 0)
                                              : new THREE.Vector3(0, 1, 0);
        axisU.crossVectors(ref, normal).normalize();
        axisV.crossVectors(normal, axisU).normalize();
    })();

    // Random unit vector inside a cone of halfAngleDeg around normal.
    // Inlined component math reduces from 3 clone() calls to 1 new Vector3 per sample.
    function coneSample(halfAngleDeg) {
        var ha  = halfAngleDeg * Math.PI / 180;
        var phi = Math.random() * Math.PI * 2;
        var th  = Math.random() * ha;
        var s   = Math.sin(th), c = Math.cos(th);
        var sc  = s * Math.cos(phi), ss = s * Math.sin(phi);
        return new THREE.Vector3(
            normal.x * c + axisU.x * sc + axisV.x * ss,
            normal.y * c + axisU.y * sc + axisV.y * ss,
            normal.z * c + axisU.z * sc + axisV.z * ss
        );
    }

    // Scratch objects for updateScreenFlash — allocated once per detonation instance,
    // reused every frame instead of creating 2 Matrix4s + 1 Vector3 each tick.
    var _sfInv  = new THREE.Matrix4();
    var _sfPVM  = new THREE.Matrix4();
    var _sfProj = new THREE.Vector3();

    // Shared GLSL snippets
    var VERT_VIEWNORMAL = [
        'varying vec3 vViewNormal;',
        'void main() {',
        '    vViewNormal = normalMatrix * normal;',
        '    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
    ].join('\n');


    // =========================================================
    // DETONATION FLASH — distance-scaled screen-space quad
    //
    // SHADING TRICK: the vertex shader bypasses model/view/projection and
    // writes NDC coordinates directly, placing the quad in screen space.
    // Two uniforms — screenCenter (NDC projected position) and screenScale
    // (inverse-distance scale) — make the flash cover most of the viewport
    // when close and shrink to a small bright spot when far away.
    // AdditiveBlending saturates nearby pixels without overexposing distant ones.
    // =========================================================
    var screenFlash = (function () {
        var DUR       = 0.22;
        var FLASH_REF = 15; // world units at which flash fills most of screen

        var vert = [
            'uniform vec2  screenCenter;',
            'uniform float screenScale;',
            'varying vec2  vUv;',
            'void main() {',
            '    vUv = uv;',
            '    vec2 pos = screenCenter + position.xy * screenScale;',
            '    gl_Position = vec4(pos, 0.0, 1.0);',
            '}'
        ].join('\n');

        // Close range: bright symmetric bloom.
        // Far range: thin spike pointing from the explosion toward screen centre,
        // giving a clear directional cue without flooding the screen.
        var frag = [
            'uniform float t;',
            'uniform float distFade;',
            'uniform float distRatio;',   // 0 = very close, 1 = very far
            'uniform vec2  toCenter;',    // normalised dir: explosion → screen centre
            'varying vec2  vUv;',
            'void main() {',
            '    vec2  c     = vUv - 0.5;',
            // Circular distance (close)
            '    float rCirc  = length(c) * 2.0;',
            // Directional spike (far): squeeze perpendicular to toCenter axis
            '    float along  = dot(c, toCenter);',
            '    vec2  cv     = c - toCenter * along;',
            '    float perp   = length(cv);',
            '    float sq     = mix(1.0, 8.0, distRatio);',
            '    float rSpike = sqrt(perp * perp * sq * sq + along * along) * 2.0;',
            '    float r      = mix(rCirc, rSpike, distRatio);',
            '    float radial = 1.0 - clamp(r, 0.0, 1.0);',
            '    float fade   = pow(max(0.0, 1.0 - t), mix(2.8, 4.5, distRatio));',
            '    float alpha  = fade * (0.22 + radial * 0.78) * 1.8 * distFade;',
            '    vec3  col    = mix(vec3(1.0, 0.80, 0.36), vec3(1.0, 1.0, 0.96), radial * (1.0 - t));',
            '    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));',
            '}'
        ].join('\n');

        var mat = new THREE.ShaderMaterial({
            uniforms: {
                t:            { type: 'f',  value: 0.0 },
                distFade:     { type: 'f',  value: 1.0 },
                distRatio:    { type: 'f',  value: 0.0 },
                screenCenter: { type: 'v2', value: new THREE.Vector2(0, 0) },
                screenScale:  { type: 'f',  value: 1.0 },
                toCenter:     { type: 'v2', value: new THREE.Vector2(0, 1) }
            },
            vertexShader:   vert,
            fragmentShader: frag,
            transparent:    true,
            blending:       THREE.AdditiveBlending,
            depthTest:      false,
            depthWrite:     false
        });

        var mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
        mesh.frustumCulled = false;
        mesh.renderOrder   = 999;
        mesh.visible       = false;
        scene.add(mesh);

        return { mesh: mesh, mat: mat, dur: DUR, lt: 0, ref: FLASH_REF };
    })();

    function updateScreenFlash(delta) {
        var f = screenFlash;
        f.lt += delta;
        if (f.lt > f.dur || !ENGINE.settings.screenFlashEnabled) { f.mesh.visible = false; return; }

        var camera = self.engine.viewManager.cameras[0];
        if (camera) {
            var camDist = camera.position.distanceTo(pos);
            camDist = Math.max(camDist, 5);

            var r     = f.ref / camDist;
            // Ensure distant flash is always at least faintly visible as a small spike
            var scale = Math.max(0.10, Math.min(1.2, r));
            var dFade = Math.min(1.0, r * r);

            // Reuse pre-allocated scratch objects — no Matrix4/Vector3 allocation per frame
            _sfInv.getInverse(camera.matrixWorld);
            _sfPVM.multiplyMatrices(camera.projectionMatrix, _sfInv);
            _sfProj.copy(pos).applyProjection(_sfPVM);
            var inFront = _sfProj.z <= 1.0;

            f.mesh.visible = inFront;
            if (inFront) {
                var sx = Math.max(-2, Math.min(2, _sfProj.x));
                var sy = Math.max(-2, Math.min(2, _sfProj.y));
                f.mat.uniforms.screenCenter.value.set(sx, sy);
                f.mat.uniforms.screenScale.value = scale;
                f.mat.uniforms.distFade.value    = dFade;

                // distRatio: 0 when very close (r >= 1), approaches 1 as distance grows
                f.mat.uniforms.distRatio.value = Math.max(0.0, Math.min(1.0, 1.0 - r));

                // Direction from explosion toward screen centre (0,0)
                var tcx = -sx, tcy = -sy;
                var tcLen = Math.sqrt(tcx * tcx + tcy * tcy);
                if (tcLen > 0.001) { tcx /= tcLen; tcy /= tcLen; } else { tcx = 0; tcy = 1; }
                f.mat.uniforms.toCenter.value.set(tcx, tcy);
            }
        }

        f.mat.uniforms.t.value = f.lt / f.dur;
    }


    // =========================================================
    // BLAST FIREBALL — slower, expanding glow sphere (sustained burn)
    // =========================================================
    var blastFlash = (function () {
        var DUR  = 0.48;
        var MAXR = (6.0 + sScale * 22.0) * ENGINE.settings.fireballMaxR;

        var frag = [
            'uniform float t;',
            'varying vec3 vViewNormal;',
            'void main() {',
            '    vec3  n      = normalize(vViewNormal);',
            '    float facing = max(0.0, n.z);',
            '    float ang    = atan(n.y, n.x);',
            '    float noise  = sin(ang * 5.3 + 0.4) * 0.10 + sin(ang * 8.7 - 0.8) * 0.06;',
            '    float r      = (1.0 - facing) + noise;',
            '    float alpha  = (1.0 - smoothstep(0.0, 1.05, r)) * pow(1.0 - t, 1.4) * 2.5;',
            '    vec3  coreC  = mix(vec3(1.0, 0.97, 0.82), vec3(1.0, 0.62, 0.08), t * 0.9);',
            '    vec3  midC   = mix(vec3(1.0, 0.42, 0.04), vec3(0.55, 0.08, 0.0), t * 1.3);',
            '    vec3  col    = mix(midC, coreC, pow(facing, 0.5));',
            '    gl_FragColor = vec4(col * 2.2, clamp(alpha, 0.0, 1.0));',
            '}'
        ].join('\n');

        var mat  = new THREE.ShaderMaterial({
            uniforms:       { t: { type: 'f', value: 0.0 } },
            vertexShader:   VERT_VIEWNORMAL,
            fragmentShader: frag,
            transparent:    true,
            blending:       THREE.AdditiveBlending,
            depthWrite:     false,
            side:           THREE.FrontSide
        });

        var mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), mat);
        mesh.position.copy(pos);
        mesh.scale.set(0.05, 0.05, 0.05);
        scene.add(mesh);

        return { mesh: mesh, mat: mat, dur: DUR, maxR: MAXR, lt: 0 };
    })();

    function updateBlastFlash(delta) {
        var f = blastFlash;
        f.lt += delta;
        if (f.lt > f.dur) { f.mesh.visible = false; return; }
        var p = f.lt / f.dur;
        var r = Math.max(0.05, f.maxR * p); // linear: grows steadily start to finish
        f.mesh.scale.set(r, r, r);
        f.mat.uniforms.t.value = p;
    }


    // =========================================================
    // SHOCKWAVE — fast-expanding ring disc, much bigger radius
    // =========================================================
    var shockwave = (function () {
        var DUR  = 0.50;
        var MAXR = (12 + sScale * 58) * 3 * ENGINE.settings.shockwaveMaxR;

        var vert = [
            'varying vec2 vUv;',
            'void main() {',
            '    vUv = uv;',
            '    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
            '}'
        ].join('\n');

        var frag = [
            'uniform float t;',
            'varying vec2 vUv;',
            'void main() {',
            '    vec2  p    = vUv * 2.0 - 1.0;',
            '    float dist = length(p);',
            '    float ringR = 0.04 + t * 0.96;',          // expands from 4 % to 100 %
            '    float width = mix(0.18, 0.018, t);',      // narrows fast as it races out
            '    float ring  = max(0.0, 1.0 - abs(dist - ringR) / width);',
            '    ring = ring * ring;',                      // sharpen the ring edge
            // Secondary fainter inner ring for depth
            '    float ringR2 = 0.02 + t * 0.70;',
            '    float ring2  = max(0.0, 1.0 - abs(dist - ringR2) / (width * 1.6));',
            '    ring2 = ring2 * ring2 * 0.35;',
            '    float cornerFade = 1.0 - smoothstep(0.88, 1.06, dist);',
            '    float alpha = (ring + ring2) * pow(1.0 - t, 2.5) * 3.2 * cornerFade;',
            '    vec3  col  = mix(vec3(1.0, 0.85, 0.30), vec3(0.60, 0.52, 0.44), t);',
            '    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));',
            '}'
        ].join('\n');

        var mat  = new THREE.ShaderMaterial({
            uniforms:       { t: { type: 'f', value: 0.0 } },
            vertexShader:   vert,
            fragmentShader: frag,
            transparent:    true,
            blending:       THREE.AdditiveBlending,
            depthWrite:     false,
            side:           THREE.DoubleSide
        });

        var geom = new THREE.PlaneGeometry(2, 2);
        var mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(
            pos.x + normal.x * 4,
            pos.y + normal.y * 4,
            pos.z + normal.z * 4
        );
        mesh.scale.set(MAXR, MAXR, MAXR);

        var defaultN = new THREE.Vector3(0, 0, 1);
        if (Math.abs(defaultN.dot(normal)) < 0.999) {
            mesh.quaternion.setFromUnitVectors(defaultN, normal);
        } else if (normal.z < 0) {
            mesh.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
        }

        scene.add(mesh);
        return { mesh: mesh, mat: mat, lt: 0 };
    })();

    function updateShockwave(delta) {
        var s   = shockwave;
        var dur = ENGINE.settings.shockwaveDur;
        s.lt += delta;
        if (s.lt > dur) { s.mesh.visible = false; return; }
        s.mat.uniforms.t.value = s.lt / dur;
    }


    // =========================================================
    // SPARKS — ballistic streak lines with vertex-colour fade
    // =========================================================
    var sparkSys = (function () {
        var NUM      = ENGINE.settings.sparkCount;
        var BASE_DUR = 0.5 + sScale * 0.35;

        var data = [];
        for (var i = 0; i < NUM; i++) {
            var dir = coneSample(90);
            // Inline the momentum add — avoids clone+normalize+negate per particle
            var momScale = 0.20;
            dir.x += _impDir.x * momScale;
            dir.y += _impDir.y * momScale;
            dir.z += _impDir.z * momScale;
            dir.normalize();
            var spd = (18 + sScale * 38 + Math.random() * 16) * ENGINE.settings.sparkSpeed;
            dir.multiplyScalar(spd);
            data.push({ vel: dir, dur: BASE_DUR * (0.45 + Math.random() * 0.55), age: 0 });
        }

        var positions = new Float32Array(NUM * 6);
        var colors    = new Float32Array(NUM * 6);
        var geo = new THREE.BufferGeometry();
        geo.addAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.addAttribute('color',    new THREE.BufferAttribute(colors, 3));

        var mat  = new THREE.LineBasicMaterial({
            vertexColors: THREE.VertexColors,
            blending:     THREE.AdditiveBlending,
            depthWrite:   false,
            transparent:  true
        });

        var line = new THREE.Line(geo, mat, THREE.LinePieces);
        scene.add(line);
        return { mesh: line, data: data, pos: positions, col: colors, geo: geo, mat: mat };
    })();

    function updateSparks(delta) {
        var sys = sparkSys;
        var G   = -9.8;
        var d   = sys.data, pos3 = sys.pos, col = sys.col;

        for (var i = 0; i < d.length; i++) {
            var s  = d[i];
            s.age += delta;
            var p  = Math.min(s.age / s.dur, 1.0);
            var tt = s.age;

            var hx = pos.x + s.vel.x * tt;
            var hy = pos.y + s.vel.y * tt;
            var hz = pos.z + s.vel.z * tt + 0.5 * G * tt * tt;

            var spd      = Math.sqrt(s.vel.x*s.vel.x + s.vel.y*s.vel.y + s.vel.z*s.vel.z);
            var trailLen = spd * 0.030 * (1.0 - p * 0.45);
            var inv      = (spd > 0.001) ? (1.0 / spd) : 0;
            var tx = hx - s.vel.x * inv * trailLen;
            var ty = hy - s.vel.y * inv * trailLen;
            var tz = hz - s.vel.z * inv * trailLen;

            var bi   = i * 6;
            pos3[bi]   = hx; pos3[bi+1] = hy; pos3[bi+2] = hz;
            pos3[bi+3] = tx; pos3[bi+4] = ty; pos3[bi+5] = tz;

            var fade = 1.0 - p;
            var cr = fade;
            var cg = fade * (p < 0.45 ? 1.0 : Math.max(0, 1.0 - (p - 0.45) * 1.8));
            var cb = fade * (p < 0.20 ? (1.0 - p * 3.5) : 0.0);
            col[bi]   = cr; col[bi+1] = cg; col[bi+2] = Math.max(0, cb);
            col[bi+3] = 0;  col[bi+4] = 0;  col[bi+5] = 0;
        }

        sys.geo.attributes.position.needsUpdate = true;
        sys.geo.attributes.color.needsUpdate    = true;
    }


    // =========================================================
    // DEBRIS — pieces: heavy chunks + shrapnel + boulders
    // All share ONE ShaderMaterial (single uniform update per frame)
    // Geometries are module-level singletons shared across detonations
    // angVel stored as plain {x,y,z} — avoids THREE.Vector3 overhead per piece
    // =========================================================
    var debrisList = (function () {
        var DEBRIS_BASE  = 2.0;
        var NUM_HEAVY    = ENGINE.settings.debrisHeavy;
        var NUM_SHRAP    = ENGINE.settings.debrisShrap;
        var NUM_BOULDERS = 5;

        var debrisVert = [
            'varying vec3 vViewNormal;',
            'void main() {',
            '    vViewNormal = normalMatrix * normal;',
            '    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
            '}'
        ].join('\n');

        var debrisFrag = [
            'uniform float age;',
            'varying vec3 vViewNormal;',
            'void main() {',
            '    float diff = max(0.28, dot(normalize(vViewNormal), normalize(vec3(0.6, 0.4, 1.0))));',
            '    vec3  hot  = vec3(1.0, 0.78, 0.18);',
            '    vec3  cool = vec3(0.22, 0.06, 0.01);',
            '    vec3  col  = mix(hot, cool, age * age) * diff;',
            '    float a    = 1.0 - smoothstep(0.60, 1.0, age);',
            '    gl_FragColor = vec4(col, a);',
            '}'
        ].join('\n');

        // Single shared material — age driven by overall detonation time
        var sharedMat = new THREE.ShaderMaterial({
            uniforms:       { age: { type: 'f', value: 0.0 } },
            vertexShader:   debrisVert,
            fragmentShader: debrisFrag,
            transparent:    true,
            depthWrite:     false
        });

        var pieces = [];

        // --- Heavy chunks: large, slow, wide spread ---
        for (var i = 0; i < NUM_HEAVY; i++) {
            var scl  = 1.0 + Math.random() * 2.2;
            var geom = _DEBRIS_GEOMS[Math.floor(Math.random() * _DEBRIS_GEOMS.length)];
            var mesh = new THREE.Mesh(geom, sharedMat);
            mesh.scale.set(scl, scl, scl);
            mesh.position.copy(pos);
            scene.add(mesh);

            var dir = coneSample(78);
            var momScale = 0.08 + Math.random() * 0.10;
            dir.x += _impDir.x * momScale;
            dir.y += _impDir.y * momScale;
            dir.z += _impDir.z * momScale;
            dir.normalize();
            var spd = (6 + Math.random() * 18) * (0.5 + sScale * 0.5) * 5;
            dir.multiplyScalar(spd);

            pieces.push({
                mesh: mesh, vel: dir,
                angVel: {
                    x: (Math.random() - 0.5) * 10,
                    y: (Math.random() - 0.5) * 10,
                    z: (Math.random() - 0.5) * 10
                },
                age: 0,
                lifetime: DEBRIS_BASE * (0.60 + Math.random() * 0.40)
            });
        }

        // --- Boulders: a few very large slow chunks that dominate the visual ---
        for (var b = 0; b < NUM_BOULDERS; b++) {
            var bscl  = 4.0 + Math.random() * 5.0;
            var bgeom = _BOULDER_GEOMS[Math.floor(Math.random() * _BOULDER_GEOMS.length)];
            var bmesh = new THREE.Mesh(bgeom, sharedMat);
            bmesh.scale.set(bscl, bscl, bscl);
            bmesh.position.copy(pos);
            scene.add(bmesh);

            var bdir = coneSample(55);
            var bmomScale = 0.05 + Math.random() * 0.08;
            bdir.x += _impDir.x * bmomScale;
            bdir.y += _impDir.y * bmomScale;
            bdir.z += _impDir.z * bmomScale;
            bdir.normalize();
            var bspd = (3 + Math.random() * 8) * (0.4 + sScale * 0.6) * 5;
            bdir.multiplyScalar(bspd);

            pieces.push({
                mesh: bmesh, vel: bdir,
                angVel: {
                    x: (Math.random() - 0.5) * 4,
                    y: (Math.random() - 0.5) * 4,
                    z: (Math.random() - 0.5) * 4
                },
                age: 0,
                lifetime: DEBRIS_BASE * (0.80 + Math.random() * 0.40)
            });
        }

        // --- Shrapnel: small, fast, wider spread ---
        for (var j = 0; j < NUM_SHRAP; j++) {
            var scl2  = 0.25 + Math.random() * 0.70;
            var geom2 = _DEBRIS_GEOMS[Math.floor(Math.random() * _DEBRIS_GEOMS.length)];
            var mesh2 = new THREE.Mesh(geom2, sharedMat);
            mesh2.scale.set(scl2, scl2, scl2);
            mesh2.position.copy(pos);
            scene.add(mesh2);

            var dir2 = coneSample(95);
            var momScale2 = 0.18 + Math.random() * 0.12;
            dir2.x += _impDir.x * momScale2;
            dir2.y += _impDir.y * momScale2;
            dir2.z += _impDir.z * momScale2;
            dir2.normalize();
            var spd2 = (20 + Math.random() * 45) * (0.6 + sScale * 0.4) * 5;
            dir2.multiplyScalar(spd2);

            pieces.push({
                mesh: mesh2, vel: dir2,
                angVel: {
                    x: (Math.random() - 0.5) * 22,
                    y: (Math.random() - 0.5) * 22,
                    z: (Math.random() - 0.5) * 22
                },
                age: 0,
                lifetime: DEBRIS_BASE * (0.35 + Math.random() * 0.50)
            });
        }

        return { pieces: pieces, mat: sharedMat, base: DEBRIS_BASE };
    })();

    function updateDebris(delta) {
        var G      = -9.8;
        var pieces = debrisList.pieces;
        // Advance shared material age based on total detonation time
        debrisList.mat.uniforms.age.value = Math.min(t / debrisList.base, 1.0);

        for (var i = 0; i < pieces.length; i++) {
            var d = pieces[i];
            d.age += delta;
            if (d.age >= d.lifetime) { d.mesh.visible = false; continue; }

            var tt = d.age;
            d.mesh.position.set(
                pos.x + d.vel.x * tt,
                pos.y + d.vel.y * tt,
                pos.z + d.vel.z * tt + 0.5 * G * tt * tt
            );
            d.mesh.rotation.x += d.angVel.x * delta;
            d.mesh.rotation.y += d.angVel.y * delta;
            d.mesh.rotation.z += d.angVel.z * delta;
        }
    }


    // =========================================================
    // FLASH LIGHT — very intense, brief point light (initial detonation crack)
    // =========================================================
    var flashLight = (function () {
        var light = _acquireLight(scene);
        if (light) {
            light.color.set(0xffffff);
            light.intensity = ENGINE.settings.flashPeak * sScale;
            light.distance  = 135 + sScale * 145;
            light.position.set(pos.x + normal.x * 2, pos.y + normal.y * 2, pos.z + normal.z * 2);
        }
        return { light: light, dur: 0.18 };
    })();

    // =========================================================
    // BLAST LIGHT — sustained omni that grows with shockwave then fades
    // =========================================================
    var blastLight = (function () {
        var swMaxR   = (12 + sScale * 58) * 3;
        var maxRange = swMaxR * 0.25;
        var light    = _acquireLight(scene);
        if (light) {
            light.color.set(0xff8020);
            light.intensity = ENGINE.settings.blastPeak * sScale;
            light.distance  = 1.0;
            light.position.set(pos.x + normal.x * 12, pos.y + normal.y * 12, pos.z + normal.z * 12);
        }
        return { light: light, maxRange: maxRange, growEnd: 0.22, dur: 0.70 };
    })();

    // =========================================================
    // CAMERA SHAKE — triggered when the shockwave ring reaches the camera
    // =========================================================
    var shakeParams = (function () {
        // Use the active view config's first camera — inactive cameras never get
        // their position updated by camTracking(), so cameras[0] is useless here.
        var viewCfg = self.engine.viewManager.currentViewConfig();
        if (!viewCfg || !viewCfg[0]) return null;
        var camera = viewCfg[0].camera;
        var SW_MAXR        = (12 + sScale * 58) * 3;  // shockwave visual radius
        var SW_DUR         = 0.50;
        var MAX_SHAKE_DIST = 600;                      // shake fades to zero here
        var camDist = camera.position.distanceTo(pos);
        if (camDist >= MAX_SHAKE_DIST) return null;
        var swSpeed    = SW_MAXR / SW_DUR;             // units per second
        // Beyond the visual shockwave the concussion still arrives, just later
        var delay      = Math.min(camDist / swSpeed, 0.8);
        var distFactor = Math.pow(1.0 - (camDist / MAX_SHAKE_DIST), 1.5); // steeper falloff
        var intensity  = sScale * distFactor * ENGINE.settings.shakeScale;
        var duration   = 0.4 + sScale * 0.9;
        return { delay: delay, intensity: intensity, duration: duration };
    })();
    var shakeTriggered = false;

    // =========================================================
    // BLAST IMPULSE — outward physics impulse, timed to shockwave ring arrival
    // Each body within shockwave range gets an impulse when the ring reaches it.
    // Magnitude falls off linearly from peak at the epicenter to zero at MAXR.
    // =========================================================
    var blastImpulseList = (function () {
        var SW_MAXR  = (12 + sScale * 58) * 3 * ENGINE.settings.shockwaveMaxR;
        var swSpeed  = SW_MAXR / ENGINE.settings.shockwaveDur;
        var peak     = ENGINE.settings.blastImpulse * sScale;
        var scheduled = [];
        var bodies   = self.engine.world.bodies;

        for (var _bi = 0; _bi < bodies.length; _bi++) {
            var _b = bodies[_bi];
            if (_b.mass === 0) continue;

            var _dx = _b.position.x - pos.x;
            var _dy = _b.position.y - pos.y;
            var _dz = _b.position.z - pos.z;
            var _dist = Math.sqrt(_dx * _dx + _dy * _dy + _dz * _dz);
            if (_dist < 0.01 || _dist > SW_MAXR) continue;

            var _falloff = 1.0 - (_dist / SW_MAXR);
            var _mag     = peak * _falloff;
            var _inv     = 1.0 / _dist;
            scheduled.push({
                body:    _b,
                applyAt: _dist / swSpeed,
                impulse: new CANNON.Vec3(_dx * _inv * _mag, _dy * _inv * _mag, _dz * _inv * _mag),
                applied: false
            });
        }
        return scheduled;
    })();

    function updateBlastImpulses() {
        for (var _ii = 0; _ii < blastImpulseList.length; _ii++) {
            var _entry = blastImpulseList[_ii];
            if (!_entry.applied && t >= _entry.applyAt) {
                _entry.applied = true;
                _entry.body.applyImpulse(_entry.impulse, _entry.body.position);
            }
        }
    }

    function updateLight() {
        if (flashLight.light) {
            if (t < flashLight.dur) {
                var p = t / flashLight.dur;
                flashLight.light.intensity = Math.pow(1.0 - p, 1.8) * ENGINE.settings.flashPeak * sScale;
                var g = 1.0  - p * 0.50;
                var b = 0.80 - p * 0.80;
                flashLight.light.color.setRGB(1.0, Math.max(0.35, g), Math.max(0.0, b));
            } else {
                flashLight.light.intensity = 0;
            }
        }

        if (blastLight.light) {
            var bl    = blastLight;
            var bt    = Math.min(t, bl.dur);
            var growP = Math.min(bt / bl.growEnd, 1.0);
            var fadeP = bt / bl.dur;
            bl.light.distance  = growP * bl.maxRange;
            bl.light.intensity = Math.pow(1.0 - fadeP, 1.8) * ENGINE.settings.blastPeak * sScale;
            bl.light.color.setRGB(1.0, Math.max(0.10, 0.60 - fadeP * 0.50), 0.0);
        }
    }


    // =========================================================
    // STEP
    // =========================================================
    function step(delta) {
        t += delta;
        updateScreenFlash(delta);
        updateBlastFlash(delta);
        updateShockwave(delta);
        updateSparks(delta);
        updateDebris(delta);
        updateLight();

        if (!shakeTriggered && shakeParams && t >= shakeParams.delay) {
            shakeTriggered = true;
            self.engine.triggerCameraShake(shakeParams.intensity, shakeParams.duration);
        }

        updateBlastImpulses();

        if (t >= LIFETIME && !cleanedUp) {
            cleanup();
        }
    }

    function cleanup() {
        cleanedUp = true;
        scene.remove(screenFlash.mesh);
        scene.remove(blastFlash.mesh);
        scene.remove(shockwave.mesh);
        scene.remove(sparkSys.mesh);
        _releaseLight(flashLight.light);
        _releaseLight(blastLight.light);
        var pieces = debrisList.pieces;
        for (var i = 0; i < pieces.length; i++) scene.remove(pieces[i].mesh);

        // Dispose per-detonation GPU resources — geometry/material buffers on the GPU
        // are not freed by scene.remove alone, causing VRAM to accumulate over time.
        // Note: _DEBRIS_GEOMS / _BOULDER_GEOMS are shared singletons — do NOT dispose them.
        screenFlash.mat.dispose(); screenFlash.mesh.geometry.dispose();
        blastFlash.mat.dispose();  blastFlash.mesh.geometry.dispose();
        shockwave.mat.dispose();   shockwave.mesh.geometry.dispose();
        sparkSys.mat.dispose();    sparkSys.geo.dispose();
        debrisList.mat.dispose();

        self.engine.removeFromSimulation(self);
    }

    ENGINE.subscribeToUpdate(self);
};

CATALOG.detonation.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.detonation.prototype.constructor = CATALOG.detonation;
