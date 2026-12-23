// The knot is drawn with real code: reserve() from HappyShop's ReservationService.java.
// The still picture stays in place without WebGL 2 and when reduced motion is on.
(() => {
    const frame = document.querySelector('.sculpture');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const code = `
public ReservationResult reserve(String username,String storeId,List<Product>products,Duration lifetime){if(
username==null||username.isBlank()||products==null||products.isEmpty()){return new ReservationResult(false,n
ull,null,List.of(),"Your trolley is empty.");}if(lifetime==null||lifetime.isNegative()||lifetime.isZero()){r
eturn new ReservationResult(false,null,null,List.of(),"Reservation time must be positive.");}try{releaseExpi
red();String reservationId=UUID.randomUUID().toString();LocalDateTime expiresAt=LocalDateTime.now().plus(lif
etime);ArrayList<Product>unavailable=new ArrayList<>();try(Connection connection=DriverManager.getConnection
(dbUrl)){connection.setAutoCommit(false);try(PreparedStatement decrement=connection.prepareStatement("UPDAT
E ProductTable SET inStock=inStock-?WHERE productID=?AND inStock>=?");PreparedStatement currentStock=connect
ion.prepareStatement("SELECT inStock FROM ProductTable WHERE productID=?");PreparedStatement decrementAtStor
e=connection.prepareStatement("UPDATE StoreStock SET inStock=inStock-?WHERE storeId=?AND productId=?AND inSt
ock>=?");PreparedStatement currentStoreStock=connection.prepareStatement("SELECT inStock FROM StoreStock WHE
RE storeId=?AND productId=?");PreparedStatement insert=connection.prepareStatement("INSERT INTO ReservationI
tem(reservationId,username,productId,quantity,expiresAt,"+"reservationStatus,storeId)VALUES(?,?,?,?,?,'ACTIV
E',?)")){for(Product product:products){int quantity=product.getOrderedQuantity();if(quantity<1){product.setS
tockQuantity(0);unavailable.add(product);continue;}boolean available;if(storeId==null){decrement.setInt(1,qu
antity);decrement.setString(2,product.getProductId());decrement.setInt(3,quantity);available=decrement.execu
teUpdate()==1;if(!available){currentStock.setString(1,product.getProductId());try(ResultSet result=currentSt
ock.executeQuery()){product.setStockQuantity(result.next()?result.getInt(1):0);}}}else{decrementAtStore.setI
nt(1,quantity);decrementAtStore.setString(2,storeId);decrementAtStore.setString(3,product.getProductId());de
crementAtStore.setInt(4,quantity);available=decrementAtStore.executeUpdate()==1;if(available){decrement.setI
nt(1,quantity);decrement.setString(2,product.getProductId());decrement.setInt(3,quantity);available=decremen
t.executeUpdate()==1;}if(!available){currentStoreStock.setString(1,storeId);currentStoreStock.setString(2,pr
oduct.getProductId());try(ResultSet result=currentStoreStock.executeQuery()){product.setStockQuantity(result
.next()?result.getInt(1):0);}}}if(!available){unavailable.add(product);continue;}insert.setString(1,reservat
ionId);insert.setString(2,username);insert.setString(3,product.getProductId());insert.setInt(4,quantity);ins
ert.setTimestamp(5,Timestamp.valueOf(expiresAt));insert.setString(6,storeId);insert.executeUpdate();}if(!una
vailable.isEmpty()){connection.rollback();return new ReservationResult(false,null,null,unavailable,"Stock ch
anged;no reservation was made.");}connection.commit();return new ReservationResult(true,reservationId,expire
sAt,List.of(),"Stock reserved.");}catch(SQLException e){connection.rollback();throw e;}}}catch(SQLExceptio
n e){return new ReservationResult(false,null,null,List.of(),"Could not reserve stock:"+e.getMessage());}}`.replaceAll('\n', '');

    let knot;
    let animation = 0;
    let onScreen = false;
    let lastFrame = 0, elapsed = 0;
    let targetX = 0, targetY = 0, x = 0, y = 0;

    function animate(time) {
        animation = requestAnimationFrame(animate);
        // The slow turn needs only thirty frames a second. Follow the pointer at full speed.
        const following = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.002;
        if (lastFrame && !following && time - lastFrame < 30) return;
        const step = lastFrame ? Math.min(time - lastFrame, 60) : 16;
        lastFrame = time;
        elapsed += step / 1000;
        const ease = 1 - Math.pow(0.88, step / 16);
        x += (targetX - x) * ease;
        y += (targetY - y) * ease;
        const turn = x + Math.sin(elapsed * 0.45) * 0.3;
        const tilt = y + Math.sin(elapsed * 0.33) * 0.16;
        frame.style.setProperty('--orbit-turn', (turn * 24).toFixed(2) + 'deg');
        frame.style.setProperty('--orbit-lift', (tilt * 24).toFixed(2) + 'px');
        knot.rotate(turn, tilt);
        frame.classList.add('interactive');
    }

    function start() {
        if (animation || motion.matches || !onScreen) return;
        if (knot === undefined) {
            knot = createKnot();
            if (knot) frame.append(canvas);
        }
        if (!knot) return;
        lastFrame = 0;
        animation = requestAnimationFrame(animate);
    }

    function pause() {
        cancelAnimationFrame(animation);
        animation = 0;
    }

    function showStill() {
        pause();
        x = y = targetX = targetY = elapsed = 0;
        frame.classList.remove('interactive');
        frame.style.removeProperty('--orbit-turn');
        frame.style.removeProperty('--orbit-lift');
    }

    frame.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch') return;
        const rect = frame.getBoundingClientRect();
        targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.65;
        targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.56;
    });
    frame.addEventListener('pointerleave', () => { targetX = targetY = 0; });
    canvas.addEventListener('webglcontextlost', () => {
        knot = null;
        showStill();
    });
    motion.addEventListener('change', () => motion.matches ? showStill() : start());
    new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        onScreen ? start() : pause();
    }).observe(frame);
    const fit = () => { if (knot) knot.resize(); };
    new ResizeObserver(fit).observe(frame);
    window.addEventListener('resize', fit);

    function createKnot() {
        const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
        if (!gl) return null;

        // A closed trefoil path, with circular cross sections in its local frame.
        const rings = 300;
        const sides = 56;
        const strand = 0.6;
        const gap = 0.18;
        const tube = compile(`#version 300 es
        uniform vec2 rotation;
        uniform float widen;
        out vec3 normal;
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
            vec3 point = rotate(path(t) + (${strand} + widen)*radial);
            normal = rotate(radial);
            depth = point.z;
            gl_Position = vec4(point.xy / 3.9, -point.z / 6.0, 1);
        }`, `#version 300 es
        precision highp float;
        in vec3 normal;
        in float depth;
        uniform float widen;
        uniform bool body;
        out vec4 color;

        float strip(float value, float center, float spread) {
            float d = (value - center) / spread;
            return exp(-d*d);
        }
        void main() {
            vec3 n = normalize(normal);
            vec3 r = reflect(vec3(0,0,-1), n);
            float shine = strip(r.y - 0.25*r.x, 0.62, 0.24) * (0.85 - 0.32*r.x)
                        + 0.47*strip(r.x + 0.4*r.y, 0.78, 0.16)
                        + 0.6*strip(r.y + 0.4*r.x,-0.7,0.12)*(0.55 - 0.46*r.x);
            float gloss = 0.88*strip(r.y - 0.26*r.x,0.67,0.1)
                        + 1.1*strip(r.x - 0.08*r.y,-0.79,0.1)*(0.4 + 0.5*r.y);
            float light = 0.34 + 0.17*n.y - 0.1*n.x + 0.72*shine
                        + 0.5*pow(max(0.0, shine*0.6 + gloss*0.75), 2.0);
            // Darker sides and darker far strands show which one passes in front.
            light *= mix(0.14, 1.0, smoothstep(0.1, 0.74, abs(n.z))) * clamp(0.84 + 0.2*depth, 0.42, 1.16);
            if (widen > 0.0) color = vec4(0);
            else if (body) color = vec4(vec3(0.012,0.024,0.047) + light*vec3(0.13,0.26,0.46), 1);
            else color = vec4(vec3(light*0.5), 1);
        }`);

        // One light value for each letter keeps every letter whole.
        const lettering = compile(`#version 300 es
        void main() {
            gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1);
        }`, `#version 300 es
        precision highp float;
        precision highp int;
        precision highp usampler2D;
        uniform sampler2D shape;
        uniform sampler2D letters;
        uniform usampler2D page;
        uniform ivec2 letterSize;
        out vec4 color;
        void main() {
            ivec2 grid = textureSize(page, 0);
            ivec2 pixel = ivec2(gl_FragCoord.xy);
            pixel.y = grid.y*letterSize.y - 1 - pixel.y;
            ivec2 place = pixel / letterSize;
            vec4 light = texelFetch(shape, ivec2(place.x, grid.y - 1 - place.y), 2);
            int letter = int(texelFetch(page, place, 0).r);
            ivec2 corner = ivec2(letter % 16, letter / 16) * letterSize;
            float ink = texelFetch(letters, corner + pixel - place*letterSize, 0).a * smoothstep(0.4, 0.8, light.a);
            float glow = 2.0*light.r / max(light.a, 0.01);
            vec3 text = mix(vec3(0.05,0.12,0.24), vec3(0.42,0.65,0.95), smoothstep(0.0, 0.62, glow));
            text = mix(text, vec3(0.97,0.98,1), smoothstep(0.5, 1.1, glow));
            color = vec4(text, 1) * ink;
        }`);
        if (!tube || !lettering) return null;

        function compile(vertex, fragment) {
            const program = gl.createProgram();
            for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, source);
                gl.compileShader(shader);
                gl.attachShader(program, shader);
                gl.deleteShader(shader);
            }
            gl.linkProgram(program);
            if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
            gl.deleteProgram(program);
            return null;
        }

        const indices = new Uint16Array(rings * sides * 6);
        let offset = 0;
        for (let i = 0; i < rings; i++) {
            for (let j = 0; j < sides; j++) {
                const a = i * (sides + 1) + j;
                const b = a + sides + 1;
                indices.set([a, b+1, b, a, a+1, b+1], offset);
                offset += 6;
            }
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        gl.enable(gl.CULL_FACE);
        gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

        const uniform = (program, name) => gl.getUniformLocation(program, name);
        const rotation = uniform(tube, 'rotation');
        const widen = uniform(tube, 'widen');
        const body = uniform(tube, 'body');
        const letterSize = uniform(lettering, 'letterSize');
        gl.useProgram(lettering);
        gl.uniform1i(uniform(lettering, 'shape'), 0);
        gl.uniform1i(uniform(lettering, 'letters'), 1);
        gl.uniform1i(uniform(lettering, 'page'), 2);

        const small = gl.createFramebuffer();
        const smallDepth = gl.createRenderbuffer();
        const textures = [];
        let columns, rows, fitted;
        let horizontal = 0, vertical = 0;

        function addTexture(unit) {
            gl.deleteTexture(textures[unit]);
            textures[unit] = gl.createTexture();
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.NEAREST : gl.NEAREST_MIPMAP_NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        }

        function resize() {
            const ratio = Math.min(3, window.devicePixelRatio || 1);
            const size = frame.clientWidth;
            if (!size || fitted === size + '/' + ratio) return;
            fitted = size + '/' + ratio;

            // Whole pixels for every letter keep the code sharp.
            const width = Math.round((size < 420 ? 4.9 : 5.7) * ratio);
            const height = Math.round(width * 1.72);
            columns = Math.floor(size * ratio / width);
            rows = Math.floor(size * ratio / height);
            canvas.width = columns * width;
            canvas.height = rows * height;
            canvas.style.width = canvas.width / ratio + 'px';
            canvas.style.height = canvas.height / ratio + 'px';

            // A small picture of the knot, with sixteen samples behind each letter.
            addTexture(0);
            gl.texStorage2D(gl.TEXTURE_2D, 3, gl.RGBA8, columns * 4, rows * 4);
            gl.bindFramebuffer(gl.FRAMEBUFFER, small);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[0], 0);
            gl.bindRenderbuffer(gl.RENDERBUFFER, smallDepth);
            gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, columns * 4, rows * 4);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, smallDepth);

            const sheet = document.createElement('canvas');
            sheet.width = width * 16;
            sheet.height = height * 8;
            const pen = sheet.getContext('2d');
            pen.font = `600 ${height * 0.92}px ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace`;
            pen.textAlign = 'center';
            pen.textBaseline = 'middle';
            for (let i = 33; i < 127; i++) {
                pen.fillText(String.fromCharCode(i), (i % 16 + 0.5) * width, (Math.floor(i / 16) + 0.54) * height, width);
            }
            addTexture(1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);

            const page = Uint8Array.from({ length: columns * rows }, (_, i) => code.charCodeAt(i % code.length));
            addTexture(2);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, columns, rows, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, page);

            gl.useProgram(lettering);
            gl.uniform2i(letterSize, width, height);
            draw();
        }

        function drawTube(target, width, height) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, target);
            gl.viewport(0, 0, width, height);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniform1i(body, target ? 0 : 1);
            // The far side of a wider tube leaves a gap where one strand passes over another.
            gl.cullFace(gl.FRONT);
            gl.uniform1f(widen, gap);
            gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
            gl.cullFace(gl.BACK);
            gl.uniform1f(widen, 0);
            gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
        }

        function draw() {
            gl.disable(gl.BLEND);
            gl.enable(gl.DEPTH_TEST);
            gl.useProgram(tube);
            gl.uniform2f(rotation, horizontal, vertical);
            drawTube(small, columns * 4, rows * 4);
            gl.activeTexture(gl.TEXTURE0);
            gl.generateMipmap(gl.TEXTURE_2D);
            drawTube(null, canvas.width, canvas.height);

            gl.disable(gl.DEPTH_TEST);
            gl.enable(gl.BLEND);
            gl.useProgram(lettering);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        resize();
        return {
            resize,
            rotate(turn, tilt) {
                horizontal = turn;
                vertical = tilt;
                draw();
            }
        };
    }
})();
