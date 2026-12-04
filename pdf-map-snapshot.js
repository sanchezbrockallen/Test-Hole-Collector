(function () {
  let preparedPdfFile = null;
  let preparedPdfUrl = "";

  function byId(id) {
    return document.getElementById(id);
  }

  function safeFilePartLocal(value) {
    return String(value || "test-hole-project")
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "test-hole-project";
  }

  function pdfFileNameLocal() {
    const project = typeof state !== "undefined" && state.project ? state.project : {};
    const raw = project.projectFileName || project.projectNumber || project.projectName || "test-hole-project";
    return `${safeFilePartLocal(raw)}${typeof activeReportPage !== "undefined" && activeReportPage === "project-report" ? "-project-report" : "-"+safeFilePartLocal((typeof selectedHole === "function" && selectedHole()?.holeName)||"test-hole")}.pdf`;
  }

  function setPdfButtonsLocal(disabled, text) {
    ["pdfBtn", "sharePdfBtn", "sharePdfActionBtn", "printBtn", "emailPdfBtn"].forEach((id) => {
      const button = byId(id);
      if (!button) return;
      if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
      button.disabled = disabled;
      button.textContent = disabled && text ? text : button.dataset.originalText;
    });
  }

  function updateShareReadyState(isReady) {
    ["sharePdfBtn", "sharePdfActionBtn"].forEach((id) => {
      const button = byId(id);
      if (!button) return;
      if (!button.dataset.originalText) button.dataset.originalText = button.textContent;
      button.textContent = isReady ? "Tap to Share PDF" : button.dataset.originalText;
      button.classList.toggle("primary", isReady || id === "sharePdfBtn");
    });
  }

  function markerAnchorInMap(marker, mapBounds) {
    const pinLayer = byId("pinLayer");
    if (!marker || !pinLayer) return null;

    const leftPct = Number.parseFloat(marker.style.left);
    const topPct = Number.parseFloat(marker.style.top);
    const pinRect = pinLayer.getBoundingClientRect();
    if (Number.isFinite(leftPct) && Number.isFinite(topPct) && pinRect.width && pinRect.height) {
      return {
        x: (pinRect.left - mapBounds.left) + ((leftPct / 100) * pinRect.width),
        y: (pinRect.top - mapBounds.top) + ((topPct / 100) * pinRect.height),
      };
    }

    const markerRect = marker.getBoundingClientRect();
    return {
      x: markerRect.left - mapBounds.left,
      y: markerRect.top - mapBounds.top,
    };
  }

  function selectedMapHole() {
    if (typeof selectedHole === "function") return selectedHole();
    if (typeof state !== "undefined" && state && Array.isArray(state.holes)) {
      return state.holes.find((hole) => hole.id === state.selectedId) || state.holes[0] || null;
    }
    return null;
  }

  function numericValue(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(String(value).replace(/,/g, ""));
    return Number.isFinite(number) ? number : null;
  }

  function markerZoomLocal(mapZoom) {
    return Math.max(0.75, Math.min(2.25, 0.75 + ((mapZoom || 1) - 1) * 0.5625));
  }

  function pipeColorValueLocal(pipe) {
    const raw = String((pipe && pipe.pipeColor) || "").trim();
    const lower = raw.toLowerCase();
    const colorMap = {
      blue: "#0066cc",
      water: "#0066cc",
      red: "#ff0000",
      electric: "#ff0000",
      green: "#00a651",
      sewer: "#00a651",
      storm: "#00a651",
      yellow: "#f6c400",
      gas: "#f6c400",
      orange: "#ff8800",
      telecom: "#ff8800",
      purple: "#8a2be2",
      reclaimed: "#8a2be2",
      black: "#000000",
      white: "#ffffff",
      gray: "#808080",
      grey: "#808080",
      brown: "#9c4f2f",
    };

    if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
    return colorMap[lower] || "#9c4f2f";
  }

  function normalizeBearing(value) {
    const number = numericValue(value);
    if (number === null) return null;
    return ((number % 360) + 360) % 360;
  }

  function pipeDisplayDistance(value, fallback) {
    const distance = numericValue(value);
    return distance === null || distance <= 0 ? fallback : distance;
  }

  function loadCanvasImage(source) {
    const src = source && (source.currentSrc || source.src || source.getAttribute("src"));
    if (!src) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const image = new Image();
      if (!src.startsWith("data:")) image.crossOrigin = "anonymous";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Map image could not be drawn for the PDF."));
      image.src = src;
    });
  }

  function drawPipe(ctx, pipe, anchor, markerZoom) {
    const bearing = normalizeBearing(pipe && pipe.pipeBearing);
    if (bearing === null) return;

    const start = pipeDisplayDistance(pipe.pipeStartDistance, 95);
    const end = pipeDisplayDistance(pipe.pipeEndDistance, 95);
    const radians = bearing * Math.PI / 180;
    const dx = Math.sin(radians);
    const dy = -Math.cos(radians);

    ctx.save();
    ctx.strokeStyle = pipeColorValueLocal(pipe);
    ctx.lineWidth = Math.max(3, 4 * markerZoom);
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(anchor.x - dx * start, anchor.y - dy * start);
    ctx.lineTo(anchor.x + dx * end, anchor.y + dy * end);
    ctx.stroke();
    ctx.restore();
  }

  function drawCrosshair(ctx, anchor, markerZoom) {
    const radius = 10.56 * markerZoom;
    const arm = 17.28 * markerZoom;

    ctx.save();
    ctx.strokeStyle = "#1f4f47";
    ctx.lineWidth = Math.max(2, 2.4 * markerZoom);
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, radius, 0, Math.PI * 2);
    ctx.moveTo(anchor.x - arm, anchor.y);
    ctx.lineTo(anchor.x + arm, anchor.y);
    ctx.moveTo(anchor.x, anchor.y - arm);
    ctx.lineTo(anchor.x, anchor.y + arm);
    ctx.stroke();
    ctx.restore();
  }

  function wrapWords(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";

    words.forEach((word) => {
      const next = current ? `${current} ${word}` : word;
      if (current && ctx.measureText(next).width > maxWidth) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    });

    if (current) lines.push(current);
    return lines.length ? lines : [""];
  }

  function roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }

  function drawLabel(ctx, hole, anchor, markerZoom, canvasWidth) {
    const title = String((hole && hole.holeName) || "TH");
    const utility = String((hole && (hole.utilityType || hole.holeName)) || "TH");
    const labelX = anchor.x + 22 * markerZoom;
    const labelY = anchor.y - 17 * markerZoom;
    const paddingX = 4 * markerZoom;
    const paddingY = 2 * markerZoom;
    const maxTextWidth = Math.max(52 * markerZoom, Math.min(95 * markerZoom, canvasWidth - labelX - paddingX * 2 - 4));
    const titleFont = `800 ${6.5 * markerZoom}px Arial, Helvetica, sans-serif`;
    const utilityFont = `800 ${7.5 * markerZoom}px Arial, Helvetica, sans-serif`;

    ctx.save();
    ctx.font = utilityFont;
    const utilityLines = wrapWords(ctx, utility, maxTextWidth);
    ctx.font = titleFont;
    const titleWidth = ctx.measureText(title).width;
    ctx.font = utilityFont;
    const utilityWidth = Math.max(...utilityLines.map((line) => ctx.measureText(line).width));
    const labelWidth = Math.max(22 * markerZoom, titleWidth, utilityWidth) + paddingX * 2;
    const titleHeight = 8 * markerZoom;
    const lineHeight = 9.5 * markerZoom;
    const labelHeight = paddingY * 2 + titleHeight + utilityLines.length * lineHeight;

    ctx.fillStyle = "#1f4f47";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.5, 2 * markerZoom);
    roundedRect(ctx, labelX, labelY, labelWidth, labelHeight, 2.5 * markerZoom);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "top";
    ctx.font = titleFont;
    ctx.fillText(title, labelX + paddingX, labelY + paddingY);
    ctx.font = utilityFont;
    utilityLines.forEach((line, index) => {
      ctx.fillText(line, labelX + paddingX, labelY + paddingY + titleHeight + index * lineHeight);
    });
    ctx.restore();
  }

  function addVisibleCrosshair(stage, mapBounds, anchor) {
    const marker = document.querySelector("#pinLayer .th-marker.selected") || document.querySelector("#pinLayer .th-marker");
    const markerAnchor = anchor || markerAnchorInMap(marker, mapBounds);
    if (!marker || !markerAnchor) return;

    const markerClone = document.createElement("span");
    markerClone.className = "th-marker selected";
    markerClone.style.position = "absolute";
    markerClone.style.left = `${markerAnchor.x}px`;
    markerClone.style.top = `${markerAnchor.y}px`;
    markerClone.style.width = "0";
    markerClone.style.height = "0";
    markerClone.style.overflow = "visible";
    markerClone.style.zIndex = "20";
    markerClone.style.setProperty("--marker-zoom", marker.style.getPropertyValue("--marker-zoom") || "1");

    marker.childNodes.forEach((child) => markerClone.appendChild(child.cloneNode(true)));

    stage.appendChild(markerClone);
  }

  async function captureVisibleMap() {
    const mapCanvas = byId("mapCanvas");
    if (!mapCanvas || !mapCanvas.classList.contains("has-image")) return "";

    const bounds = mapCanvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return "";
    const hole = selectedMapHole();
    const zoom = (hole && hole.mapZoom) || (typeof state !== "undefined" && state.mapZoom) || 1;
    const imageBounds = byId("mapImage").getBoundingClientRect();
    const contentWidth = imageBounds.width;
    const contentHeight = imageBounds.height;
    const imageLeft = imageBounds.left - bounds.left;
    const imageTop = imageBounds.top - bounds.top;
    const scrollLeft = -imageLeft;
    const scrollTop = -imageTop;
    const marker = document.querySelector("#pinLayer .th-marker.selected") || document.querySelector("#pinLayer .th-marker");
    const markerAnchor = markerAnchorInMap(marker, bounds);
    const scale = 3.125; // 300 DPI at 96 CSS pixels per inch.
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(bounds.width * scale);
    canvas.height = Math.ceil(bounds.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.scale(scale, scale);
    ctx.fillStyle = getComputedStyle(mapCanvas).backgroundColor || "#ffffff";
    ctx.fillRect(0, 0, bounds.width, bounds.height);

    try {
      for (const id of ["mapImage", "mapLabelImage"]) {
        const source = byId(id);
        if (!source || !source.getAttribute("src") || getComputedStyle(source).display === "none") continue;
        const image = await loadCanvasImage(source);
        if (image) ctx.drawImage(image, -scrollLeft, -scrollTop, contentWidth, contentHeight);
      }

      if (markerAnchor) {
        const markerZoom = markerZoomLocal(zoom);
        (hole.pipes || []).forEach((pipe) => drawPipe(ctx, pipe, markerAnchor, markerZoom));
        drawCrosshair(ctx, markerAnchor, markerZoom);
        drawLabel(ctx, hole, markerAnchor, markerZoom, bounds.width);
      }

      return canvas.toDataURL("image/png");
    } catch (error) {
      const stage = document.createElement("div");
      stage.style.position = "fixed";
      stage.style.left = "-10000px";
      stage.style.top = "0";
      stage.style.width = `${Math.ceil(bounds.width)}px`;
      stage.style.height = `${Math.ceil(bounds.height)}px`;
      stage.style.overflow = "hidden";
      stage.style.background = getComputedStyle(mapCanvas).backgroundColor || "#ffffff";

      ["mapImage", "mapLabelImage"].forEach((id) => {
        const source = byId(id);
        if (!source) return;
        if (source.tagName === "IMG" && !source.getAttribute("src")) return;
        if (source.tagName === "IMG" && getComputedStyle(source).display === "none") return;

        const clone = source.cloneNode(true);
        clone.removeAttribute("id");
        clone.style.position = "absolute";
        clone.style.left = `${-scrollLeft}px`;
        clone.style.top = `${-scrollTop}px`;
        clone.style.width = `${contentWidth}px`;
        clone.style.height = `${contentHeight}px`;
        clone.style.right = "auto";
        clone.style.bottom = "auto";
        clone.style.display = "block";
        clone.style.transform = "none";
        clone.style.transformOrigin = "0 0";
        clone.style.pointerEvents = "none";
        if (clone.tagName === "IMG") clone.style.objectFit = "contain";
        stage.appendChild(clone);
      });

      addVisibleCrosshair(stage, bounds, markerAnchor);
      document.body.appendChild(stage);

      try {
        const fallbackCanvas = await window.html2canvas(stage, {
          backgroundColor: "#ffffff",
          scale,
          useCORS: true,
          allowTaint: true,
          logging: false,
          removeContainer: true,
          width: Math.ceil(bounds.width),
          height: Math.ceil(bounds.height),
          windowWidth: Math.ceil(bounds.width),
          windowHeight: Math.ceil(bounds.height),
          scrollX: 0,
          scrollY: 0,
        });
        return fallbackCanvas.toDataURL("image/png");
      } finally {
        stage.remove();
      }
    }
  }

  function applyMapSnapshot(snapshotUrl) {
    if (!snapshotUrl) return;
    [byId("reportPreview"), byId("printReport")].forEach((root) => {
      if (!root) return;
      root.querySelectorAll(".report-map").forEach((map) => {
        map.innerHTML = `<img src="${snapshotUrl}" alt="Visible aerial map" style="display:block;width:100%;height:100%;object-fit:contain;background:#fff;">`;
      });
    });
  }

  async function renderReportWithVisibleMap() {
    if (typeof activeReportPage !== "undefined" && activeReportPage === "project-report" && typeof ensureProjectAddressMap === "function") await ensureProjectAddressMap();
    if (typeof renderReport === "function") renderReport();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (typeof activeReportPage !== "undefined" && activeReportPage === "project-report") return;
    await Promise.all(Array.from(document.querySelectorAll('#reportPreview img, #printReport img')).map(image => {
      if (!image.getAttribute('src') || image.complete && image.naturalWidth) return Promise.resolve();
      return image.decode().catch(() => { throw new Error('A report image could not load. Check your connection and try again.'); });
    }));
    // Lay out the original aerial at report dimensions. A phone viewport screenshot
    // has a different aspect ratio and throws away source pixels before PDF rendering.
    if (typeof layoutReportMaps === "function") layoutReportMaps();
  }

  async function createPdfBlob(onProgress) {
    if (!window.html2canvas || !window.jspdf || !window.jspdf.jsPDF) {
      throw new Error("PDF tools did not load. Check your connection and try again.");
    }

    await renderReportWithVisibleMap();

    const preview = byId("reportPreview");
    const printReport = byId("printReport");
    const sourceSheets = preview ? Array.from(preview.querySelectorAll(".sheet")) : [];
    const fallbackSheets = printReport ? Array.from(printReport.children).filter((element) => element.classList.contains("sheet")) : [];
    const sheets = sourceSheets.length ? sourceSheets : fallbackSheets;
    const stage = document.createElement("div");
    stage.className = "pdf-render-stage";
    document.body.appendChild(stage);

    try {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: "portrait", unit: "in", format: "letter", compress: true });
      // Letter at 300 DPI: 2550 x 3300 pixels, including on iPhone.
      // Render one page at a time to bound canvas memory on mobile devices.
      const captureScale = 300 / 96;
      if (document.fonts && document.fonts.ready) await document.fonts.ready;

      for (let index = 0; index < sheets.length; index += 1) {
        if (onProgress) onProgress(index + 1, sheets.length);
        stage.replaceChildren(sheets[index].cloneNode(true));
        await new Promise((resolve) => requestAnimationFrame(resolve));

        const sheet = stage.firstElementChild;
        await Promise.all(Array.from(sheet.querySelectorAll("img")).map(image => {
          if (!image.getAttribute("src")) return Promise.resolve();
          if (image.complete) return image.naturalWidth ? Promise.resolve() : Promise.reject(new Error("A report image could not load. Check the map or photos."));
          return new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = () => reject(new Error("A report image could not load. Check the map or photos."));
            setTimeout(() => { if (!image.complete) reject(new Error("A report image timed out. Check your connection.")); }, 15000);
          });
        }));
        if (typeof layoutReportMaps === "function") layoutReportMaps(stage);
        const bounds = sheet.getBoundingClientRect();
        const canvas = await window.html2canvas(sheet, {
          backgroundColor: "#ffffff",
          // html2canvas does not implement object-fit. Background sizing preserves
          // photo crops and logo proportions in the isolated PDF clone.
          onclone: (doc) => {
            doc.querySelectorAll('.pdf-render-stage img').forEach(image => {
              const style=doc.defaultView.getComputedStyle(image);
              if(!['contain','cover'].includes(style.objectFit)||!image.src)return;
              const box=doc.createElement('div');
              box.style.cssText=Array.from(style).map(key=>`${key}:${style.getPropertyValue(key)}`).join(';');
              box.style.backgroundImage=`url("${image.src}")`;
              box.style.backgroundSize=style.objectFit;
              box.style.backgroundPosition=style.objectPosition;
              box.style.backgroundRepeat='no-repeat';
              image.replaceWith(box);
            });
          },
          scale: captureScale,
          useCORS: true,
          allowTaint: true,
          logging: false,
          removeContainer: true,
          width: Math.ceil(bounds.width),
          height: Math.ceil(bounds.height),
          windowWidth: Math.ceil(bounds.width),
          scrollX: 0,
          scrollY: 0,
        });

        if (index > 0) pdf.addPage("letter", "portrait");
        // Lossless encoding prevents JPEG halos around type and thin linework.
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 8.5, 11, undefined, "FAST");
        canvas.width = 0;
        canvas.height = 0;
      }

      return pdf.output("blob");
    } finally {
      stage.remove();
    }
  }

  function exportDialog() {
    let dialog = byId("pdfExportDialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "pdfExportDialog";
    dialog.className = "pdf-export-dialog";
    dialog.setAttribute("aria-labelledby", "pdfExportTitle");
    dialog.innerHTML = `<button type="button" class="pdf-export-close" aria-label="Close PDF export">Close</button>
      <h2 id="pdfExportTitle">Export PDF</h2>
      <p id="pdfExportStatus" role="status" aria-live="polite">Creating your PDF...</p>
      <div class="pdf-export-actions" hidden>
        <button type="button" id="nativeSharePdfBtn" class="primary">Share / Save to Files</button>
        <a id="downloadPreparedPdf" download>Download PDF</a>
        <a id="openPreparedPdf" target="_blank" rel="noopener">Open PDF</a>
      </div>`;
    document.body.appendChild(dialog);
    dialog.querySelector(".pdf-export-close").addEventListener("click", () => dialog.close());
    byId("nativeSharePdfBtn").addEventListener("click", async () => {
      // This click is separate from rendering so iPhone file sharing retains user activation.
      if (!preparedPdfFile) return;
      const status = byId("pdfExportStatus");
      try {
        await navigator.share({ title: preparedPdfFile.name, files: [preparedPdfFile] });
        status.textContent = "PDF ready. You can share or download it again.";
      } catch (error) {
        status.textContent = error.name === "AbortError"
          ? "PDF ready. Choose Share / Save to Files or Download PDF."
          : "Sharing is unavailable here. Choose Download PDF or Open PDF instead.";
      }
    });
    return dialog;
  }

  async function showPdfExport(downloadImmediately = false, email = false) {
    const dialog = exportDialog();
    if (!dialog.open) dialog.showModal();
    const status = byId("pdfExportStatus");
    const actions = dialog.querySelector(".pdf-export-actions");
    actions.hidden = true;
    preparedPdfFile = null;
    const oldUrl = preparedPdfUrl;
    preparedPdfUrl = "";
    if (oldUrl) setTimeout(() => URL.revokeObjectURL(oldUrl), 60000);
    status.textContent = "Creating your PDF...";
    setPdfButtonsLocal(true, "Creating PDF...");
    try {
      const filename = pdfFileNameLocal();
      const blob = await createPdfBlob((page, total) => {
        status.textContent = `Creating page ${page} of ${total}...`;
      });
      preparedPdfFile = new File([blob], filename, { type: "application/pdf" });
      preparedPdfUrl = URL.createObjectURL(blob);
      const download = byId("downloadPreparedPdf");
      download.href = preparedPdfUrl;
      download.download = filename;
      byId("openPreparedPdf").href = preparedPdfUrl;
      const canShare = Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [preparedPdfFile] }));
      byId("nativeSharePdfBtn").hidden = !canShare;
      status.textContent = email && canShare
        ? `${filename} is ready. Tap Share / Save to Files and choose your email app.`
        : `${filename} is ready. Download it${canShare ? ", or choose Share / Save to Files" : ""}.`;
      actions.hidden = false;
      if (downloadImmediately) download.click();
    } catch (error) {
      status.textContent = `PDF could not be created: ${error.message}`;
    } finally {
      setPdfButtonsLocal(false);
    }
  }

  async function printWithMapSnapshot() {
    setPdfButtonsLocal(true, "Preparing Print...");

    try {
      await renderReportWithVisibleMap();
      await new Promise((resolve) => setTimeout(resolve, 120));
      window.print();
    } catch (error) {
      alert(`Print preparation failed: ${error.message}`);
    } finally {
      setPdfButtonsLocal(false);
    }
  }

  function installPdfMapSnapshot() {
    if (document.documentElement.dataset.pdfMapSnapshotBound) return;
    document.documentElement.dataset.pdfMapSnapshotBound = "true";

    document.addEventListener("click", (event) => {
      const button = event.target.closest("#sharePdfBtn, #sharePdfActionBtn, #pdfBtn, #printBtn, #emailPdfBtn");
      if (!button) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      if (button.id === "printBtn") {
        printWithMapSnapshot();
        return;
      }

      showPdfExport(button.id === "pdfBtn", button.id === "emailPdfBtn");
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installPdfMapSnapshot);
  } else {
    installPdfMapSnapshot();
  }
}());
