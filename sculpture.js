// Draw only while the pointer moves. The still render is also the fallback.
(() => {
    const frame = document.querySelector('.sculpture');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    let draw;
    let animation;
    let targetX = 0, targetY = 0, x = 0, y = 0;

    function reset() {
        cancelAnimationFrame(animation);
        animation = 0;
        x = y = targetX = targetY = 0;
        frame.classList.remove('interactive');
        frame.style.removeProperty('--orbit-turn');
        frame.style.removeProperty('--orbit-lift');
    }

    function animate() {
        x += (targetX - x) * 0.14;
        y += (targetY - y) * 0.14;
        if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.001) {
            animation = requestAnimationFrame(animate);
        } else {
            animation = 0;
            if (!targetX && !targetY) return reset();
        }
        frame.style.setProperty('--orbit-turn', (x * 30).toFixed(2) + 'deg');
        frame.style.setProperty('--orbit-lift', (y * 28).toFixed(2) + 'px');
        draw(x, y);
    }

    function move(event) {
        if (motion.matches || event.pointerType === 'touch') return;
        if (!draw) {
            draw = createRenderer();
            if (!draw) {
                frame.removeEventListener('pointermove', move);
                return;
            }
            frame.append(canvas);
        }
        const rect = frame.getBoundingClientRect();
        targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.65;
        targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.56;
        frame.classList.add('interactive');
        if (!animation) animation = requestAnimationFrame(animate);
    }

    frame.addEventListener('pointermove', move);
    frame.addEventListener('pointerleave', () => {
        targetX = targetY = 0;
        if (draw && !animation && !motion.matches) animation = requestAnimationFrame(animate);
    });
    canvas.addEventListener('webglcontextlost', () => {
        reset();
        frame.removeEventListener('pointermove', move);
    });
    motion.addEventListener('change', reset);
    window.addEventListener('blur', reset);

    function createRenderer() {
        const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
        if (!gl) return null;

        // A closed trefoil path, with circular cross sections in its local frame.
        const rings = 400;
        const sides = 80;
        const vertex = `#version 300 es
        uniform vec2 rotation;
        out vec3 normal;
        out vec3 tangent;
        out float phase;
        out float depth;
        const float tau = 6.28318530718;

        mat2 turn(float angle) {
            float c = cos(angle), s = sin(angle);
            return mat2(c, s, -s, c);
        }
        vec3 path(float t) {
            vec3 p = vec3(sin(t) + 2.13*sin(2.0*t),
                          cos(t) - 2.13*cos(2.0*t), -1.18*sin(3.0*t));
            p.yz = turn(-0.52) * p.yz;
            p.xz = turn(0.16) * p.xz;
            p.xy = turn(-0.32) * p.xy;
            return p;
        }
        vec3 rotate(vec3 p) {
            p.xz = turn(rotation.x) * p.xz;
            p.yz = turn(rotation.y) * p.yz;
            return p;
        }
        void main() {
            float t = tau * float(gl_VertexID / ${sides + 1}) / ${rings}.0;
            float a = tau * float(gl_VertexID % ${sides + 1}) / ${sides}.0;
            vec3 direction = normalize(path(t+0.001) - path(t-0.001));
            vec3 u = normalize(cross(direction, vec3(0,0,1)));
            vec3 v = cross(direction,u);
            vec3 radial = cos(a)*u + sin(a)*v;
            vec3 point = rotate(path(t) + 0.73*radial);
            normal = rotate(radial);
            tangent = rotate(direction);
            phase = (a - 2.0*t - 0.24*sin(3.0*t)) * 54.0;
            depth = point.z;
            gl_Position = vec4(point.xy / 4.3, -point.z / 5.0, 1);
        }`;

        // The fine ribs change the reflection normal, with a smoother profile at grazing angles.
        const fragment = `#version 300 es
        precision highp float;
        in vec3 normal;
        in vec3 tangent;
        in float phase;
        in float depth;
        out vec4 color;

        float strip(float value, float center, float spread) {
            float d = (value - center) / spread;
            return exp(-d*d);
        }
        void main() {
            vec3 n = normalize(normal);
            float detail = 1.0 - smoothstep(1.0, 4.5, fwidth(phase));
            float angle = 0.42 * sin(phase) * detail;
            vec3 rib = cos(angle)*n + sin(angle)*normalize(cross(tangent,n));
            vec3 r = reflect(vec3(0,0,-1), rib);
            float shine = strip(r.y - 0.25*r.x, 0.62, 0.19) * (0.85 - 0.32*r.x)
                        + 0.47*strip(r.x + 0.4*r.y, 0.78, 0.12)
                        + 0.75*strip(r.y + 0.4*r.x,-0.7,0.065)*(0.55 - 0.46*r.x);
            float gloss = 0.88*strip(r.y - 0.26*r.x,0.67,0.065)
                        + 1.25*strip(r.x - 0.08*r.y,-0.79,0.07)*(0.4 + 0.5*r.y)
                        + 0.5*strip(r.x + 0.2*r.y,0.47,0.14)*max(0.0,-r.y);
            float rim = pow(max(0.0,1.0-abs(rib.z)),3.0);
            float gain = (0.83 + 0.12*depth)*(0.8 + 0.2*cos(phase)*detail);
            float base = (0.33 + 0.19*n.y - 0.11*n.x + 0.43*max(0.0,-r.z) + shine + 0.33*rim)*gain;
            float highlight = pow(max(0.0,shine*0.62 + gloss*0.79 + 0.23*rim),2.0)*gain;
            color = vec4((vec3(8,4,21) + base*vec3(119,81,255) + highlight*vec3(165,182,112))/255.0,1);
        }`;

        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
            gl.deleteShader(shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.deleteProgram(program);
            return null;
        }
        gl.useProgram(program);
        const rotation = gl.getUniformLocation(program, 'rotation');
        const indices = new Uint16Array(rings * sides * 6);
        let offset = 0;
        for (let i = 0; i < rings; i++) {
            for (let j = 0; j < sides; j++) {
                const a = i * (sides + 1) + j;
                const b = a + sides + 1;
                indices.set([a, b, b+1, a, b+1, a+1], offset);
                offset += 6;
            }
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        gl.enable(gl.DEPTH_TEST);
        const size = Math.min(1280, Math.ceil(frame.clientWidth * 2));
        canvas.width = canvas.height = size;
        gl.viewport(0, 0, size, size);
        return (horizontal, vertical) => {
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniform2f(rotation, horizontal, vertical);
            gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
        };
    }
})();
