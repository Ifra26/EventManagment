import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { CertificateRecord, CertificateTemplate, Event, IdCardTemplate, Participant } from '../types';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#4f46e5').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [79, 70, 229];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

async function drawIdCardOnDoc(
  doc: jsPDF,
  participant: Participant,
  event: Event,
  template: IdCardTemplate,
  logoDataUrl: string | null
) {
  const W = 90;
  const H = 135;
  const [pr, pg, pb] = hexToRgb(template.primary_color);
  const [sr, sg, sb] = hexToRgb(template.secondary_color);
  const [cr, cg, cb] = hexToRgb(participant.category_color || template.primary_color);

  // Background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, W, H, 'F');

  if (template.layout === 'classic') {
    doc.setFillColor(pr, pg, pb);
    doc.rect(0, 0, W, 32, 'F');
    doc.setFillColor(sr, sg, sb);
    doc.rect(0, 32, W, 3, 'F');
  } else if (template.layout === 'badge') {
    doc.setFillColor(sr, sg, sb);
    doc.rect(0, 0, W, H, 'F');
    doc.setFillColor(pr, pg, pb);
    doc.rect(0, 0, W, 28, 'F');
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(5, 34, W - 10, H - 46, 4, 4, 'F');
  } else if (template.layout === 'minimal') {
    doc.setDrawColor(pr, pg, pb);
    doc.setLineWidth(1.5);
    doc.rect(3, 3, W - 6, H - 6, 'S');
    doc.setFillColor(pr, pg, pb);
    doc.rect(3, 3, W - 6, 6, 'F');
  } else {
    // Modern
    doc.setFillColor(pr, pg, pb);
    doc.rect(0, 0, W, 36, 'F');
    doc.setFillColor(sr, sg, sb);
    doc.triangle(0, 36, W, 26, W, 36, 'F');
  }

  // Event Header
  const headerTextDark = template.layout === 'minimal';
  doc.setTextColor(headerTextDark ? 15 : 255, headerTextDark ? 23 : 255, headerTextDark ? 42 : 255);
  if (logoDataUrl && template.layout !== 'minimal') {
    try {
      doc.addImage(logoDataUrl, 'PNG', 7, 6, 12, 12);
    } catch {
      // ignore invalid image format
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const evtLines = doc.splitTextToSize(event.name.toUpperCase(), logoDataUrl ? 62 : 76);
  doc.text(evtLines.slice(0, 2), logoDataUrl && template.layout !== 'minimal' ? 22 : W / 2, template.layout === 'minimal' ? 16 : 12, {
    align: logoDataUrl && template.layout !== 'minimal' ? 'left' : 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.text(`${event.start_date} • ${event.venue}`.slice(0, 48), W / 2, template.layout === 'minimal' ? 25 : 26, {
    align: 'center',
  });

  // Photo or Initials Avatar
  let yCursor = 42;
  if (template.show_photo) {
    const avatarData = participant.avatar_url ? await loadImageAsDataUrl(participant.avatar_url) : null;
    if (avatarData) {
      try {
        doc.addImage(avatarData, 'JPEG', W / 2 - 13, yCursor, 26, 26);
      } catch {
        // fallback circle
        doc.setFillColor(241, 245, 249);
        doc.circle(W / 2, yCursor + 13, 13, 'F');
      }
    } else {
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(pr, pg, pb);
      doc.setLineWidth(0.6);
      doc.circle(W / 2, yCursor + 13, 13, 'FD');
      const initials = participant.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      doc.setTextColor(pr, pg, pb);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(initials, W / 2, yCursor + 15.5, { align: 'center' });
    }
    yCursor += 32;
  } else {
    yCursor += 6;
  }

  // Participant Name
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  const nameLines = doc.splitTextToSize(participant.full_name, W - 14);
  doc.text(nameLines.slice(0, 2), W / 2, yCursor, { align: 'center' });
  yCursor += nameLines.slice(0, 2).length * 5.2 + 1;

  if (template.show_designation && participant.designation) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(participant.designation.slice(0, 40), W / 2, yCursor, { align: 'center' });
    yCursor += 4.5;
  }

  if (template.show_org && participant.organization) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(participant.organization.slice(0, 42), W / 2, yCursor, { align: 'center' });
    yCursor += 5.5;
  }

  // Category Pill
  if (template.show_category) {
    const catLabel = (participant.category_name || 'PARTICIPANT').toUpperCase();
    const pillW = Math.min(64, Math.max(30, catLabel.length * 2.4 + 10));
    doc.setFillColor(cr, cg, cb);
    doc.roundedRect(W / 2 - pillW / 2, yCursor, pillW, 6.5, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(catLabel, W / 2, yCursor + 4.4, { align: 'center' });
    yCursor += 10;
  }

  // QR Code & Code
  if (template.show_qr) {
    const qrUrl = await QRCode.toDataURL(
      JSON.stringify({ qr_token: participant.qr_token, participant_code: participant.participant_code }),
      { width: 220, margin: 1 }
    );
    const qrY = Math.max(yCursor, 92);
    doc.addImage(qrUrl, 'PNG', W / 2 - 12, qrY, 24, 24);
    doc.setTextColor(71, 85, 105);
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.text(participant.participant_code, W / 2, qrY + 27.5, { align: 'center' });
  }

  // Footer
  doc.setFillColor(pr, pg, pb);
  doc.rect(0, H - 8, W, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.text((template.custom_footer || 'Verified by XEGVA — Every Event. One Experience.').slice(0, 56), W / 2, H - 3, { align: 'center' });
}

export async function downloadIdCardsPdf(
  participants: Participant[],
  event: Event,
  template: IdCardTemplate,
  filename: string
) {
  const logoData = event.logo_url ? await loadImageAsDataUrl(event.logo_url) : null;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [90, 135] });

  for (let i = 0; i < participants.length; i++) {
    if (i > 0) doc.addPage([90, 135], 'portrait');
    await drawIdCardOnDoc(doc, participants[i], event, template, logoData);
  }
  doc.save(filename);
}

export async function downloadIdCardsZip(
  participants: Participant[],
  event: Event,
  template: IdCardTemplate,
  zipFilename: string
) {
  const logoData = event.logo_url ? await loadImageAsDataUrl(event.logo_url) : null;
  const zip = new JSZip();

  for (const p of participants) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [90, 135] });
    await drawIdCardOnDoc(doc, p, event, template, logoData);
    const blob = doc.output('blob');
    const safeName = p.full_name.replace(/[^a-zA-Z0-9_-]/g, '_');
    zip.file(`${p.participant_code}-${safeName}.pdf`, blob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, zipFilename);
}

// --- CERTIFICATES ---
async function drawCertificateOnDoc(
  doc: jsPDF,
  cert: CertificateRecord,
  event: Event,
  template: CertificateTemplate,
  logoData: string | null,
  signatureData: string | null
) {
  const W = 297;
  const H = 210;
  const [pr, pg, pb] = hexToRgb(template.primary_color);
  const [ar, ag, ab] = hexToRgb(template.accent_color);
  const isDark = template.layout === 'tech_dark';

  // Background
  if (isDark) {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, W, H, 'F');
  } else {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, W, H, 'F');
  }

  // Borders by layout
  if (template.layout === 'classic_gold' || template.layout === 'academic_crest') {
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(2.4);
    doc.rect(10, 10, W - 20, H - 20, 'S');
    doc.setDrawColor(pr, pg, pb);
    doc.setLineWidth(0.7);
    doc.rect(14, 14, W - 28, H - 28, 'S');
    // Corner accents
    doc.setFillColor(ar, ag, ab);
    doc.rect(10, 10, 14, 4, 'F');
    doc.rect(W - 24, 10, 14, 4, 'F');
    doc.rect(10, H - 14, 14, 4, 'F');
    doc.rect(W - 24, H - 14, 14, 4, 'F');
  } else if (template.layout === 'modern_minimal') {
    doc.setFillColor(pr, pg, pb);
    doc.rect(0, 0, 14, H, 'F');
    doc.setFillColor(ar, ag, ab);
    doc.rect(14, 0, 3, H, 'F');
  } else {
    // tech_dark
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(1.2);
    doc.rect(10, 10, W - 20, H - 20, 'S');
  }

  // Logo + Event Name
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', W / 2 - 11, 20, 22, 22);
    } catch {
      // ignore
    }
  }

  doc.setTextColor(isDark ? 148 : 100, isDark ? 163 : 116, isDark ? 184 : 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(event.name.toUpperCase(), W / 2, logoData ? 48 : 30, { align: 'center' });

  // Title
  doc.setTextColor(isDark ? 255 : pr, isDark ? 255 : pg, isDark ? 255 : pb);
  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.text(template.title_text || `Certificate of ${cert.cert_type}`, W / 2, logoData ? 64 : 52, { align: 'center' });

  // Subtitle
  doc.setTextColor(ar, ag, ab);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(template.subtitle_text || 'This certificate is proudly presented to', W / 2, logoData ? 76 : 66, {
    align: 'center',
  });

  // Recipient Name
  doc.setTextColor(isDark ? 255 : 15, isDark ? 255 : 23, isDark ? 255 : 42);
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(34);
  doc.text(cert.recipient_name, W / 2, logoData ? 98 : 90, { align: 'center' });

  // Divider line under name
  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.8);
  doc.line(W / 2 - 65, logoData ? 103 : 95, W / 2 + 65, logoData ? 103 : 95);

  // Body Text
  const eventDateText =
    event.end_date && event.end_date !== event.start_date
      ? `${event.start_date} to ${event.end_date}`
      : event.start_date;

  const rawBody = cert.custom_text || template.body_template;
  const resolvedBody = rawBody
    .replace(/\{event_name\}/gi, event.name)
    .replace(/\{event_date\}/gi, eventDateText)
    .replace(/\{event_venue\}/gi, event.venue)
    .replace(/\{participant_name\}/gi, cert.recipient_name)
    .replace(/\{participant_category\}/gi, cert.category_name || cert.cert_type);

  doc.setTextColor(isDark ? 203 : 51, isDark ? 213 : 65, isDark ? 225 : 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12.5);
  const bodyLines = doc.splitTextToSize(resolvedBody, 210);
  doc.text(bodyLines, W / 2, logoData ? 116 : 110, { align: 'center' });

  // Footer Grid: Date | QR Verification | Signatory
  const footerY = 166;

  // Date
  doc.setDrawColor(isDark ? 71 : 203, isDark ? 85 : 213, isDark ? 105 : 225);
  doc.line(32, footerY, 88, footerY);
  doc.setTextColor(isDark ? 226 : 30, isDark ? 232 : 41, isDark ? 240 : 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(cert.issued_date, 60, footerY - 3, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Date of Issue', 60, footerY + 5.5, { align: 'center' });

  // QR Verification
  const verifyUrl = `${window.location.origin}/verify/${cert.certificate_code}`;
  const qrData = await QRCode.toDataURL(verifyUrl, { width: 220, margin: 1 });
  doc.addImage(qrData, 'PNG', W / 2 - 13, footerY - 22, 26, 26);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(isDark ? 203 : 71, isDark ? 213 : 85, isDark ? 225 : 105);
  doc.text(`ID: ${cert.certificate_code}`, W / 2, footerY + 8, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Issued & Verified via XEGVA Platform', W / 2, H - 17, { align: 'center' });

  // Signatory
  if (signatureData) {
    try {
      doc.addImage(signatureData, 'PNG', W - 82, footerY - 19, 44, 16);
    } catch {
      // ignore
    }
  }
  doc.setDrawColor(isDark ? 71 : 203, isDark ? 85 : 213, isDark ? 105 : 225);
  doc.line(W - 88, footerY, W - 32, footerY);
  doc.setTextColor(isDark ? 226 : 30, isDark ? 232 : 41, isDark ? 240 : 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(template.signatory_name || event.organizer_name || 'Event Organizer', W - 60, footerY + 5.5, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(template.signatory_title || 'Authorized Signatory', W - 60, footerY + 10.5, { align: 'center' });
}

export async function downloadCertificatesPdf(
  certs: CertificateRecord[],
  event: Event,
  template: CertificateTemplate,
  filename: string
) {
  const logoData = event.logo_url ? await loadImageAsDataUrl(event.logo_url) : null;
  const sigData = template.signature_url ? await loadImageAsDataUrl(template.signature_url) : null;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  for (let i = 0; i < certs.length; i++) {
    if (i > 0) doc.addPage('a4', 'landscape');
    await drawCertificateOnDoc(doc, certs[i], event, template, logoData, sigData);
  }
  doc.save(filename);
}

export async function downloadCertificatesZip(
  certs: CertificateRecord[],
  event: Event,
  template: CertificateTemplate,
  zipFilename: string
) {
  const logoData = event.logo_url ? await loadImageAsDataUrl(event.logo_url) : null;
  const sigData = template.signature_url ? await loadImageAsDataUrl(template.signature_url) : null;
  const zip = new JSZip();

  for (const c of certs) {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    await drawCertificateOnDoc(doc, c, event, template, logoData, sigData);
    const blob = doc.output('blob');
    const safeName = c.recipient_name.replace(/[^a-zA-Z0-9_-]/g, '_');
    zip.file(`${c.certificate_code}-${safeName}.pdf`, blob);
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, zipFilename);
}
