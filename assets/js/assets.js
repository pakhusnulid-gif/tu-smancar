/* TU SMANCAR — aset tanda tangan/stempel dan ekspor surat PDF/JPG.
 *
 * Penghapusan latar putih berjalan penuh di browser memakai canvas:
 * piksel yang nyaris putih dibuat transparan dengan tepi dihaluskan,
 * sehingga foto/scan tanda tangan atau stempel di kertas putih dapat
 * dipakai tanpa harus menyiapkan PNG transparan terlebih dahulu.
 *
 * Ekspor merender pratinjau A4 yang sama persis ke canvas memakai
 * html2canvas yang dibundel lokal (tetap jalan offline), lalu:
 * - JPG: gambar A4 sekitar 192 dpi berlatar putih.
 * - PDF: berkas PDF langsung berisi gambar halaman A4 tersebut
 *   (satu halaman untuk surat biasa; lampiran panjang dipotong
 *   menjadi halaman berikutnya).
 */
(function () {
  'use strict';

  /* ---------- util gambar ---------- */
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gambar tidak dapat dibaca. Gunakan berkas PNG atau JPG.'));
      img.src = src;
    });
  }
  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Berkas gambar gagal dibaca.'));
      reader.readAsDataURL(file);
    });
  }
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /* Kecilkan gambar bila terlalu besar agar unggahan dan localStorage ringan. */
  function drawScaled(img, maxSide) {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    return canvas;
  }

  /* Periksa apakah gambar sudah mempunyai piksel transparan berarti. */
  function hasTransparency(canvas) {
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let transparent = 0;
    const total = canvas.width * canvas.height;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 250) transparent++;
    }
    return transparent > total / 400;
  }

  /* Potong tepi transparan berlebih agar tanda tangan/stempel rapat. */
  function trimCanvas(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 12) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return canvas;
    const pad = 6;
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
    const out = document.createElement('canvas');
    out.width = maxX - minX + 1;
    out.height = maxY - minY + 1;
    out.getContext('2d').drawImage(canvas, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  /* Hapus latar putih/terang: makin dekat ke putih, makin transparan.
   * threshold = batas kecerahan (0-255) yang dianggap latar; feather
   * melembutkan tepi tinta agar tidak bergerigi atau berhalo putih. */
  function removeWhiteBackground(sourceCanvas, threshold) {
    const w = sourceCanvas.width, h = sourceCanvas.height;
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d');
    ctx.drawImage(sourceCanvas, 0, 0);
    const imageData = ctx.getImageData(0, 0, w, h);
    const d = imageData.data;
    const feather = 42;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      // Kecerahan terendah antar kanal: tinta berwarna (stempel biru)
      // tetap pekat, kertas putih menjadi transparan.
      const minChannel = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const whiteness = Math.max(minChannel, lum - 18);
      let alpha;
      if (whiteness >= threshold) alpha = 0;
      else if (whiteness <= threshold - feather) alpha = 255;
      else alpha = Math.round(255 * (threshold - whiteness) / feather);
      // Un-premultiply kasar: gelapkan warna tepi agar halo putih hilang.
      if (alpha > 0 && alpha < 255) {
        const k = alpha / 255;
        d[i] = Math.max(0, Math.min(255, (r - 255 * (1 - k)) / k));
        d[i + 1] = Math.max(0, Math.min(255, (g - 255 * (1 - k)) / k));
        d[i + 2] = Math.max(0, Math.min(255, (b - 255 * (1 - k)) / k));
      }
      d[i + 3] = Math.min(d[i + 3], alpha);
    }
    ctx.putImageData(imageData, 0, 0);
    return trimCanvas(out);
  }

  /* Siapkan gambar unggahan: hasil asli dan hasil latar dihapus. */
  async function prepareUpload(file) {
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      throw new Error('Berkas harus berupa gambar PNG atau JPG.');
    }
    if (file.size > 8 * 1024 * 1024) {
      throw new Error('Ukuran gambar melebihi 8 MB. Kecilkan dulu gambarnya.');
    }
    const dataUrl = await fileToDataUrl(file);
    const img = await loadImage(dataUrl);
    const base = drawScaled(img, 1200);
    const alreadyTransparent = hasTransparency(base);
    return {
      alreadyTransparent,
      originalDataUrl: trimCanvas(base).toDataURL('image/png'),
      process(threshold) {
        return removeWhiteBackground(base, threshold).toDataURL('image/png');
      }
    };
  }

  /* ---------- ekspor surat ---------- */
  /* Gaya A4 mandiri untuk render ekspor, meniru .a4 di app.css. */
  const EXPORT_CSS = [
    '*{box-sizing:border-box}',
    '.a4{background:#fff;color:#111;width:794px;margin:0;padding:60px 68px 60px 76px;',
    'font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.4}',
    '.a4 p{margin:0 0 10px;text-align:justify}',
    '.kop{display:flex;gap:14px;align-items:center}',
    '.kop-with-logo{display:grid;grid-template-columns:65px minmax(0,1fr) 65px;gap:10px}',
    '.kop-logo{width:65px;height:auto;flex:0 0 auto}',
    '.kop-spacer{width:65px}',
    '.kop-text{flex:1;text-align:center;min-width:0}',
    '.kop-line{font-size:19px;line-height:1.2}',
    '.kop-line:nth-child(2){font-size:20px}',
    '.kop-strong{font-weight:bold;font-size:20px}',
    '.kop-small{font-size:14px;line-height:1.3}',
    '.letter-date-line{text-align:right;margin-bottom:8px}',
    '.spd-meta{text-align:right;margin:2px 0 12px;line-height:1.45}',
    '.identity-table{border-collapse:collapse;margin:6px 0 12px 14px;width:calc(100% - 14px)}',
    '.identity-table td{padding:2.5px 7px 2.5px 0;vertical-align:top;line-height:1.4}',
    '.identity-table td:first-child{width:37%}',
    '.identity-table td:nth-child(2){width:14px}',
    '.spd-table{width:100%;border-collapse:collapse;margin:10px 0 14px;font-size:14.5px;line-height:1.35}',
    '.spd-table td{border:1px solid #333;padding:4px 7px;vertical-align:top}',
    '.spd-col-no{width:34px}.spd-col-label{width:43%}',
    '.spd-no{text-align:center}',
    '.spd-label{overflow-wrap:break-word}',
    '.spd-label.spd-sub{padding-left:18px}',
    '.spd-value{overflow-wrap:break-word}',
    '.spd-follower-head{display:grid;grid-template-columns:1.1fr .9fr 1fr;gap:5px;font-size:.92em;font-weight:bold;border-bottom:1px solid #999;padding-bottom:3px;margin-bottom:3px}',
    '.kop-rule{border-bottom:3px double #111;margin:8px 0 16px}',
    '.letter-title{text-align:center;font-weight:bold;font-size:17px;line-height:1.3;text-decoration:underline;text-underline-offset:4px;margin:14px 0 12px}',
    '.a4 .letter-number{text-align:center;margin-bottom:16px;font-family:inherit;font-size:16px;color:#111}',
    '.letter-meta{border-collapse:collapse;margin-bottom:14px;width:100%}',
    '.letter-meta td{padding:1px 6px 1px 0;vertical-align:top}',
    '.letter-meta .meta-date{text-align:right;white-space:nowrap}',
    '.letter-recipient{margin-bottom:14px}',
    '.letter-recipient .indent{margin-left:28px}',
    '.event-table{border-collapse:collapse;margin:8px 0 12px 28px}',
    '.event-table td{padding:1px 8px 1px 0;vertical-align:top}',
    '.ket-list{margin:0;padding-left:18px}',
    '.sign-row{display:flex;justify-content:flex-end;margin-top:22px}',
    '.sign-row.sign-two{justify-content:space-between;gap:24px}',
    '.sign-block{min-width:230px;position:relative}',
    '.sign-space{height:74px}',
    '.sign-visual{position:relative;height:92px}',
    '.sign-img{position:absolute;left:6px;bottom:2px;max-height:92px}',
    '.stamp-img{position:absolute;left:-26px;bottom:0;max-height:96px;opacity:.92}',
    '.sign-preview-note{font-size:11px;font-style:italic;color:#666;margin-top:2px}',
    '.sign-name{font-weight:bold;text-decoration:underline}',
    '.a4-spd{padding:42px 57px 34px 64px;font-size:13.6px;line-height:1.32}',
    '.a4-spd .kop-line{font-size:17px}.a4-spd .kop-line:nth-child(2){font-size:19px}',
    '.a4-spd .kop-strong{font-size:19px}.a4-spd .kop-small{font-size:13px}',
    '.a4-spd .kop-rule{margin:6px 0 10px}.a4-spd .spd-meta{margin-bottom:8px;line-height:1.35}',
    '.a4-spd .letter-title{font-size:16.5px;margin:10px 0 9px}',
    '.a4-spd .spd-table{font-size:13.3px;line-height:1.3;margin:8px 0 10px}',
    '.a4-spd .spd-table td{padding:3.2px 6px}',
    '.a4-spd .identity-table{margin-bottom:8px}.a4-spd .identity-table td{padding:1.8px 7px 1.8px 0;line-height:1.32}',
    '.a4-spd p{margin-bottom:7px}.a4-spd .sign-row{margin-top:12px}',
    '.a4-spd .sign-space{height:44px}.a4-spd .sign-visual{height:68px}',
    '.a4-spd .sign-img{max-height:68px}.a4-spd .stamp-img{max-height:72px}',
    '.a4-spd{padding:0}',
    '.sppd-page{padding:24px 49px 18px 57px;min-height:1118px;box-sizing:border-box}',
    '.sppd-page-2{padding-top:24px}',
    '.sppd-meta-table{border-collapse:collapse;margin:10px 0 8px auto;min-width:43%}',
    '.sppd-meta-table td{padding:1px 5px 1px 0;vertical-align:top}',
    '.sppd-meta-table td:first-child{width:92px}.sppd-meta-table td:nth-child(2){width:14px}',
    '.sppd-main-table,.sppd-approval-table{margin:0;font-size:13.3px;line-height:1.28}',
    '.sppd-main-table td,.sppd-approval-table td{border-color:#111;padding:3.5px 6px}',
    '.sppd-subline{display:grid;grid-template-columns:18px 1fr;gap:2px}',
    '.sppd-issued{margin:8px 0 0 auto;width:43%}',
    '.sppd-kv{display:grid;grid-template-columns:minmax(92px,1fr) 14px 1.25fr;gap:2px}',
    '.sppd-issued-date{border-bottom:1px solid #111;padding-bottom:1px}',
    '.sppd-kpa{margin-top:14px}.sppd-kpa-name{font-weight:bold}',
    '.sppd-sign-space{height:42px}',
    '.sppd-approval-table td{height:70px}',
    '.sppd-approval-table tr:nth-child(6) td{height:86px}',
    '.sppd-approval-table tr:nth-child(7) td,.spd-approval-table tr:nth-child(8) td{height:auto}',
    '.sppd-approval-table .sppd-kv{grid-template-columns:minmax(86px,42%) 12px 1fr}',
    '.sppd-cell-sign{margin-top:10px}',
    '.a4-laporan{padding:68px 60px 53px 68px;font-size:14.7px;line-height:1.35}',
    '.laporan-title{text-align:center;font-weight:bold;font-size:17px;margin:8px 0 28px}',
    '.laporan-table{width:100%;border-collapse:collapse}',
    '.laporan-table td{padding:5px 4px 7px;vertical-align:top}',
    '.laporan-value{border-bottom:2px dotted #555}',
    '.laporan-sign{margin:28px 0 0 auto;width:43%}',
    '.laporan-sign-space{height:72px}',
    '.lampiran-page{margin-top:34px;border-top:1px dashed #999;padding-top:18px}',
    '.lampiran-label{font-weight:bold;margin-bottom:12px}',
    '.participants-table{width:100%;border-collapse:collapse;margin:12px 0}',
    '.participants-table th,.participants-table td{border:1px solid #333;padding:6px 9px;text-align:left;font-size:15px}',
    '.participants-table th{background:#eee;text-align:center}'
  ].join('');

  let logoDataUrlCache = null;
  async function logoDataUrl() {
    if (logoDataUrlCache) return logoDataUrlCache;
    try {
      const res = await fetch('assets/logo-provinsi-jatim.svg');
      if (!res.ok) return null;
      const text = await res.text();
      // logo-provinsi-jatim.svg membungkus PNG lambang provinsi dari
      // template Admin TU; ambil PNG-nya agar html2canvas
      // dapat merendernya (SVG sebagai <img> sering dilewati html2canvas).
      const match = text.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/);
      logoDataUrlCache = match ? match[0] : await blobToDataUrl(new Blob([text], { type: 'image/svg+xml' }));
      return logoDataUrlCache;
    } catch (e) {
      return null;
    }
  }

  /* html2canvas dibundel lokal (assets/js/vendor) dan dimuat malas saat
   * ekspor pertama, agar ekspor tetap jalan offline dan canvas tidak
   * tercemar seperti pada SVG foreignObject. */
  let html2canvasPromise = null;
  function loadHtml2Canvas() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (!html2canvasPromise) {
      html2canvasPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'assets/js/vendor/html2canvas.min.js';
        script.onload = () => resolve(window.html2canvas);
        script.onerror = () => {
          html2canvasPromise = null;
          reject(new Error('Modul ekspor gagal dimuat. Gunakan tombol Cetak untuk menyimpan PDF lewat dialog cetak.'));
        };
        document.head.appendChild(script);
      });
    }
    return html2canvasPromise;
  }

  /* Render pratinjau surat menjadi canvas resolusi tinggi. */
  async function renderLetterCanvas(letter, store, opts) {
    const html2canvas = await loadHtml2Canvas();
    const html = window.TU_LETTER.previewHTML(letter, store, opts);
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:-10000px;top:0;width:794px;background:#fff;';
    holder.innerHTML = '<style>' + EXPORT_CSS + '</style>' + html;
    document.body.appendChild(holder);
    try {
      const logo = await logoDataUrl();
      const imgs = Array.from(holder.querySelectorAll('img'));
      await Promise.all(imgs.map(async (img) => {
        if (img.classList.contains('kop-logo') && logo) img.src = logo;
        if (!img.complete) {
          await new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        }
      }));
      const article = holder.querySelector('.a4');
      // scale 2 dari lebar 794px = 1588px, sekitar 192 dpi untuk A4.
      return await html2canvas(article, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        width: 794,
        windowWidth: 1200
      });
    } finally {
      holder.remove();
    }
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Ekspor gagal dibuat. Coba lagi atau gunakan tombol Cetak.'));
      }, type, quality);
    });
  }

  async function exportJpg(letter, store, opts) {
    const canvas = await renderLetterCanvas(letter, store, opts);
    return canvasToBlob(canvas, 'image/jpeg', 0.92);
  }

  /* PDF mandiri: gambar JPEG halaman A4 disematkan apa adanya. */
  async function exportPdf(letter, store, opts) {
    const canvas = await renderLetterCanvas(letter, store, opts);
    const pageW = 595.28, pageH = 841.89; // A4 dalam pt
    const sliceH = Math.floor(canvas.width * pageH / pageW);
    const pages = [];
    for (let y = 0; y < canvas.height; y += sliceH) {
      const h = Math.min(sliceH, canvas.height - y);
      const page = document.createElement('canvas');
      page.width = canvas.width;
      page.height = sliceH;
      const ctx = page.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, page.width, page.height);
      ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      const blob = await canvasToBlob(page, 'image/jpeg', 0.9);
      pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: page.width, h: page.height });
    }

    const enc = new TextEncoder();
    const chunks = [];
    const offsets = [];
    let length = 0;
    const push = (data) => {
      const bytes = typeof data === 'string' ? enc.encode(data) : data;
      chunks.push(bytes);
      length += bytes.length;
    };
    const obj = (num, body) => {
      offsets[num] = length;
      push(num + ' 0 obj\n');
      if (typeof body === 'function') body();
      else push(body);
      push('\nendobj\n');
    };

    push('%PDF-1.4\n');
    const pageObjNums = pages.map((_, i) => 3 + i * 3);
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids ['
      + pageObjNums.map((n) => n + ' 0 R').join(' ')
      + '] /Count ' + pages.length + ' >>');
    pages.forEach((page, i) => {
      const pageNum = pageObjNums[i];
      const contentNum = pageNum + 1;
      const imageNum = pageNum + 2;
      obj(pageNum, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '
        + pageW + ' ' + pageH + '] /Resources << /XObject << /Im0 '
        + imageNum + ' 0 R >> >> /Contents ' + contentNum + ' 0 R >>');
      const content = 'q ' + pageW + ' 0 0 ' + pageH + ' 0 0 cm /Im0 Do Q';
      obj(contentNum, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
      obj(imageNum, () => {
        push('<< /Type /XObject /Subtype /Image /Width ' + page.w
          + ' /Height ' + page.h + ' /ColorSpace /DeviceRGB'
          + ' /BitsPerComponent 8 /Filter /DCTDecode /Length '
          + page.bytes.length + ' >>\nstream\n');
        push(page.bytes);
        push('\nendstream');
      });
    });
    const xrefAt = length;
    const total = 3 + pages.length * 3;
    push('xref\n0 ' + total + '\n0000000000 65535 f \n');
    for (let n = 1; n < total; n++) {
      push(String(offsets[n]).padStart(10, '0') + ' 00000 n \n');
    }
    push('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n'
      + xrefAt + '\n%%EOF');
    return new Blob(chunks, { type: 'application/pdf' });
  }

  function exportFileName(letter, ext) {
    const base = (letter.number_full || 'draft-surat')
      + ' - ' + (letter.subject || 'Surat');
    return base.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() + '.' + ext;
  }

  window.TU_ASSETS = { prepareUpload, exportJpg, exportPdf, exportFileName };
})();
