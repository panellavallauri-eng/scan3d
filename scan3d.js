/* Plugin <scan-3d>: foto dalla fotocamera -> rilievo 3D -> STL. Richiede three.js r128. */
class Scan3D extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const r = this.attachShadow({ mode: 'open' });
    r.innerHTML = `<style>
      :host{display:block;font-family:system-ui,sans-serif;max-width:640px;margin:auto}
      canvas{width:100%;aspect-ratio:1;background:#16324f;touch-action:none;display:block}
      label,button{display:inline-block;margin:8px 8px 0 0;padding:12px 16px;border:0;border-radius:6px;background:#f2b134;color:#16324f;font:600 16px system-ui;cursor:pointer}
      button:disabled{opacity:.4} input[type=file]{position:absolute;opacity:0;width:1px}
      .r{display:block;background:none;padding:8px 0;color:inherit;font-weight:400}
      .r input{width:100%}</style>
      <canvas></canvas>
      <button id="live">Avvia livecam</button>
      <label>Scatta una foto<input id="cam" type="file" accept="image/*" capture="environment"></label>
      <label>Scegli dalla galleria<input id="gal" type="file" accept="image/*"></label>
      <button id="stl" disabled>Scarica STL</button>
      <label class="r">Altezza del rilievo<input id="h" type="range" min="2" max="30" value="12"></label>
      <label class="r"><input id="inv" type="checkbox" style="width:auto"> Le zone scure sono più alte</label>
      <p id="msg">Scatta una foto per creare il modello. Trascina per ruotarlo.</p>`;
    this.$ = s => r.querySelector(s);
    const canvas = this.$('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 1, 1000);
    this.camera.position.z = 170;
    const light = new THREE.DirectionalLight(0xffffff, 0.8);
    light.position.set(-1, 1, 1);
    this.scene.add(light, new THREE.AmbientLight(0xffffff, 0.45));
    let last = null;
    canvas.onpointerdown = e => { last = e; canvas.setPointerCapture(e.pointerId); };
    canvas.onpointerup = canvas.onpointercancel = () => last = null;
    canvas.onpointermove = e => {
      if (!last || !this.mesh) return;
      this.mesh.rotation.y += (e.clientX - last.clientX) * 0.01;
      this.mesh.rotation.x += (e.clientY - last.clientY) * 0.01;
      last = e; this.draw();
    };
    for (const id of ['#cam', '#gal']) this.$(id).onchange = e => this.load(e.target.files[0]);
    this.$('#h').oninput = this.$('#inv').onchange = () => this.img && this.build();
    this.$('#live').onclick = () => this.stream ? this.stop() : this.start();
    this.$('#stl').onclick = () => this.download();
    new ResizeObserver(() => this.draw()).observe(canvas);
  }
  draw() {
    const w = this.$('canvas').clientWidth;
    if (!w) return;
    this.renderer.setSize(w, w, false);
    this.renderer.render(this.scene, this.camera);
  }
  async start() {
    const btn = this.$('#live');
    btn.disabled = true;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.srcObject = this.stream;
      await v.play();
      const frame = document.createElement('canvas');
      btn.textContent = 'Blocca il modello';
      this.timer = setInterval(() => {
        if (!v.videoWidth) return;
        frame.width = v.videoWidth; frame.height = v.videoHeight;
        frame.getContext('2d').drawImage(v, 0, 0);
        this.img = frame; this.build();
      }, 250);
    } catch (e) {
      this.stop();
      this.$('#msg').textContent = 'Fotocamera non disponibile. Apri la pagina in HTTPS e consenti l\u2019accesso.';
    }
    btn.disabled = false;
  }
  stop() {
    clearInterval(this.timer);
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.$('#live').textContent = 'Avvia livecam';
  }
  disconnectedCallback() { this.stop(); }
  load(file) {
    if (!file) return;
    this.stop();
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { this.img = img; this.build(); URL.revokeObjectURL(url); };
    img.onerror = () => this.$('#msg').textContent = 'Immagine non leggibile. Prova con un JPG o PNG.';
    img.src = url;
  }
  build() {
    const k = (this.stream ? 120 : 200) / Math.max(this.img.width, this.img.height);
    const w = Math.max(2, Math.round(this.img.width * k)), h = Math.max(2, Math.round(this.img.height * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(this.img, 0, 0, w, h);
    const px = x.getImageData(0, 0, w, h).data;
    const depth = +this.$('#h').value, inv = this.$('#inv').checked, s = 100 / Math.max(w, h);
    const pos = [], col = [], idx = [], n = w * h;
    for (const top of [true, false])
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const p = (j * w + i) * 4;
        let l = (0.299 * px[p] + 0.587 * px[p+1] + 0.114 * px[p+2]) / 255;
        if (inv) l = 1 - l;
        pos.push((i - (w-1)/2) * s, ((h-1)/2 - j) * s, top ? l * depth : -2);
        col.push(px[p]/255, px[p+1]/255, px[p+2]/255);
      }
    const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c);
    for (let j = 0; j < h-1; j++) for (let i = 0; i < w-1; i++) {
      const a = j*w + i;
      quad(a, a+w, a+1, a+w+1);
      quad(a+n, a+1+n, a+w+n, a+w+1+n);
    }
    // pareti laterali, per un solido chiuso
    const wall = (a, b) => quad(a, b, a+n, b+n);
    for (let i = 0; i < w-1; i++) { wall(i, i+1); wall((h-1)*w+i+1, (h-1)*w+i); }
    for (let j = 0; j < h-1; j++) { wall((j+1)*w, j*w); wall(j*w+w-1, (j+1)*w+w-1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const rot = this.mesh ? this.mesh.rotation.clone() : new THREE.Euler(-0.5, 0.3, 0);
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.mesh.rotation.copy(rot); this.scene.add(this.mesh); this.draw();
    this.$('#stl').disabled = false;
    this.$('#msg').textContent = 'Modello pronto. Trascina per ruotarlo.';
  }
  download() {
    const g = this.mesh.geometry, p = g.attributes.position, ix = g.index.array;
    const count = ix.length / 3, v = new DataView(new ArrayBuffer(84 + count * 50));
    v.setUint32(80, count, true);
    const t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let f = 0; f < count; f++) {
      t.forEach((q, k) => q.fromBufferAttribute(p, ix[f*3+k]));
      const norm = new THREE.Triangle(...t).getNormal(new THREE.Vector3());
      [norm, ...t].forEach((q, k) => [q.x, q.y, q.z].forEach((val, m) => v.setFloat32(84 + f*50 + k*12 + m*4, val, true)));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([v.buffer], { type: 'model/stl' }));
    a.download = 'scansione.stl'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}
customElements.define('scan-3d', Scan3D);
