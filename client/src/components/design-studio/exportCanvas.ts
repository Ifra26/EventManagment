import { jsPDF } from 'jspdf';
import type { DesignElement, DesignPage } from '../../types';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function parseLinearGradient(css: string | undefined, w: number, h: number, ctx: CanvasRenderingContext2D): CanvasGradient | null {
  if (!css || !css.includes('linear-gradient')) return null;
  const colors = css.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g);
  if (!colors || colors.length < 2) return null;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  colors.forEach((col, i) => {
    grad.addColorStop(i / (colors.length - 1), col);
  });
  return grad;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawSvgMarkup(ctx: CanvasRenderingContext2D, el: DesignElement) {
  const w = el.width;
  const h = el.height;
  const col = el.fill || '#6254E8';
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.015);

  if (el.svgKey === 'circuit_corner') {
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.15);
    ctx.lineTo(w * 0.55, h * 0.15);
    ctx.lineTo(w * 0.72, h * 0.4);
    ctx.lineTo(w * 0.95, h * 0.4);
    ctx.moveTo(w * 0.25, h * 0.35);
    ctx.lineTo(w * 0.45, h * 0.35);
    ctx.lineTo(w * 0.65, h * 0.72);
    ctx.lineTo(w * 0.95, h * 0.72);
    ctx.stroke();
    [[0.1, 0.15], [0.55, 0.15], [0.95, 0.4], [0.25, 0.35], [0.95, 0.72]].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(w * px, h * py, Math.min(w, h) * 0.032, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (el.svgKey === 'floral_corner') {
    ctx.beginPath();
    ctx.arc(w * 0.28, h * 0.28, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.55, h * 0.18, Math.min(w, h) * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.18, h * 0.55, Math.min(w, h) * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.85);
    ctx.quadraticCurveTo(w * 0.15, h * 0.15, w * 0.85, h * 0.06);
    ctx.stroke();
  } else if (el.svgKey === 'confetti_cluster') {
    const palette = [col, '#EC4899', '#A855F7', '#38BDF8', '#FBBF24'];
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = palette[i % palette.length];
      const cx = ((i * 73) % 92 + 4) * (w / 100);
      const cy = ((i * 41) % 82 + 8) * (h / 100);
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, h * 0.032), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(cx, cy, Math.max(6, h * 0.06), Math.max(4, h * 0.025));
      }
    }
  } else if (el.svgKey === 'balloon_pair') {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(w * 0.36, h * 0.28, w * 0.26, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(w * 0.68, h * 0.38, w * 0.24, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, h * 0.5);
    ctx.quadraticCurveTo(w * 0.3, h * 0.72, w * 0.45, h * 0.96);
    ctx.moveTo(w * 0.68, h * 0.58);
    ctx.quadraticCurveTo(w * 0.72, h * 0.78, w * 0.55, h * 0.96);
    ctx.stroke();
  } else if (el.svgKey === 'laurel_crest') {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(3, w * 0.028);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.36, Math.PI * 0.15, Math.PI * 0.85, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.36, Math.PI * 1.15, Math.PI * 1.85, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.globalAlpha *= 0.6;
    ctx.fillRect(0, h * 0.2, w, h * 0.15);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.65);
    ctx.lineTo(w * 0.5, h * 0.1);
    ctx.lineTo(w, h * 0.65);
    ctx.stroke();
  }
}

export async function renderPageToCanvas(
  page: DesignPage,
  width: number,
  height: number,
  scale = 1,
  includeSafeMargin = false
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = page.backgroundColor || '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const grad = parseLinearGradient(page.backgroundGradient, width, height, ctx);
  if (grad) {
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (page.backgroundImage) {
    const bgImg = await loadImage(page.backgroundImage);
    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = page.backgroundOpacity ?? 1;
      const ratio = Math.max(width / bgImg.width, height / bgImg.height);
      const dw = bgImg.width * ratio;
      const dh = bgImg.height * ratio;
      ctx.drawImage(bgImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
    }
  }

  // Elements in layer order
  for (const el of page.elements) {
    if (el.hidden) continue;
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;

    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate(((el.rotation || 0) * Math.PI) / 180);
    ctx.translate(-el.width / 2, -el.height / 2);

    if (el.shadow) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.25)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
    }

    if (el.type === 'rect' || el.type === 'badge') {
      drawRoundedRect(ctx, 0, 0, el.width, el.height, el.borderRadius || 0);
      if (el.fill && el.fill !== 'transparent') {
        ctx.fillStyle = el.fill;
        ctx.fill();
      }
      if (el.stroke && (el.strokeWidth || 0) > 0 && el.type === 'rect') {
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth || 2;
        ctx.stroke();
      }
      if (el.type === 'badge' && el.text) {
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = el.stroke || '#FFFFFF';
        ctx.font = `${el.fontWeight || '700'} ${el.fontSize || 22}px ${el.fontFamily || 'Inter, sans-serif'}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(el.text, el.width / 2, el.height / 2);
      }
    } else if (el.type === 'circle') {
      ctx.beginPath();
      ctx.ellipse(el.width / 2, el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2);
      if (el.fill && el.fill !== 'transparent') {
        ctx.fillStyle = el.fill;
        ctx.fill();
      }
      if (el.stroke && (el.strokeWidth || 0) > 0) {
        ctx.strokeStyle = el.stroke;
        ctx.lineWidth = el.strokeWidth || 2;
        ctx.stroke();
      }
    } else if (el.type === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(el.width / 2, 0);
      ctx.lineTo(el.width, el.height);
      ctx.lineTo(0, el.height);
      ctx.closePath();
      ctx.fillStyle = el.fill || '#6254E8';
      ctx.fill();
    } else if (el.type === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(el.width / 2, 0);
      ctx.lineTo(el.width, el.height / 2);
      ctx.lineTo(el.width / 2, el.height);
      ctx.lineTo(0, el.height / 2);
      ctx.closePath();
      ctx.fillStyle = el.fill || '#6254E8';
      ctx.fill();
    } else if (el.type === 'star') {
      const spikes = 5;
      const outerR = Math.min(el.width, el.height) / 2;
      const innerR = outerR * 0.45;
      let rot = (Math.PI / 2) * 3;
      const scx = el.width / 2;
      const scy = el.height / 2;
      ctx.beginPath();
      ctx.moveTo(scx, scy - outerR);
      for (let i = 0; i < spikes; i++) {
        ctx.lineTo(scx + Math.cos(rot) * outerR, scy + Math.sin(rot) * outerR);
        rot += Math.PI / spikes;
        ctx.lineTo(scx + Math.cos(rot) * innerR, scy + Math.sin(rot) * innerR);
        rot += Math.PI / spikes;
      }
      ctx.closePath();
      ctx.fillStyle = el.fill || '#F59E0B';
      ctx.fill();
    } else if (el.type === 'line') {
      ctx.fillStyle = el.fill || '#6254E8';
      ctx.fillRect(0, el.height / 2 - (el.strokeWidth || 4) / 2, el.width, el.strokeWidth || 4);
    } else if (el.type === 'image' && el.src) {
      const img = await loadImage(el.src);
      if (img) {
        if (el.objectFit === 'contain') {
          const r = Math.min(el.width / img.width, el.height / img.height);
          const dw = img.width * r;
          const dh = img.height * r;
          ctx.drawImage(img, (el.width - dw) / 2, (el.height - dh) / 2, dw, dh);
        } else {
          ctx.drawImage(img, 0, 0, el.width, el.height);
        }
      }
    } else if (el.type === 'svg') {
      drawSvgMarkup(ctx, el);
    } else if (el.type === 'text') {
      const fontSize = el.fontSize || 40;
      const lineH = fontSize * (el.lineHeight || 1.25);
      ctx.fillStyle = el.fill || '#17172B';
      ctx.font = `${el.fontStyle || 'normal'} ${el.fontWeight || '700'} ${fontSize}px ${el.fontFamily || 'Inter, sans-serif'}`;
      ctx.textBaseline = 'top';
      const align = el.textAlign || 'center';
      ctx.textAlign = align;
      const xPos = align === 'center' ? el.width / 2 : align === 'right' ? el.width : 0;

      const paragraphs = (el.text || '').split('\n');
      let yCursor = 0;
      for (const para of paragraphs) {
        const words = para.split(' ');
        let line = '';
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > el.width && line) {
            ctx.fillText(line, xPos, yCursor);
            line = word;
            yCursor += lineH;
          } else {
            line = test;
          }
        }
        if (line) {
          ctx.fillText(line, xPos, yCursor);
          yCursor += lineH;
        }
      }
    }

    ctx.restore();
  }

  if (includeSafeMargin) {
    const m = Math.round(Math.min(width, height) * 0.045);
    ctx.save();
    ctx.strokeStyle = 'rgba(98, 84, 232, 0.5)';
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 2;
    ctx.strokeRect(m, m, width - m * 2, height - m * 2);
    ctx.restore();
  }

  return canvas;
}

export async function generateThumbnailDataUrl(page: DesignPage, width: number, height: number): Promise<string> {
  try {
    const maxDim = 320;
    const scale = Math.min(maxDim / width, maxDim / height, 0.5);
    const canvas = await renderPageToCanvas(page, width, height, scale, false);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return '';
  }
}

export async function exportDesignFile(
  pages: DesignPage[],
  activePageIndex: number,
  width: number,
  height: number,
  title: string,
  format: 'png' | 'jpg' | 'pdf',
  multiplier = 2,
  includeSafeMargin = false
) {
  const safeName = (title || 'xegva-design').replace(/[^a-zA-Z0-9_-]/g, '_');

  if (format === 'pdf') {
    const orientation = width >= height ? 'landscape' : 'portrait';
    const doc = new jsPDF({ orientation, unit: 'px', format: [width, height] });
    for (let i = 0; i < pages.length; i++) {
      if (i > 0) doc.addPage([width, height], orientation);
      const canvas = await renderPageToCanvas(pages[i], width, height, Math.min(multiplier, 2), includeSafeMargin);
      const imgData = canvas.toDataURL('image/png', 1.0);
      doc.addImage(imgData, 'PNG', 0, 0, width, height);
    }
    doc.save(`${safeName}.pdf`);
    return;
  }

  const page = pages[activePageIndex] || pages[0];
  const scale = Math.min(multiplier, 3600 / Math.max(width, height));
  const canvas = await renderPageToCanvas(page, width, height, Math.max(0.5, scale), includeSafeMargin);
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const url = canvas.toDataURL(mime, format === 'jpg' ? 0.92 : 1.0);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}-${multiplier}x.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
