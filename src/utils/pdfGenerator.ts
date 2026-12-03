import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DEFAULT_LOGO_PATH,
  DEFAULT_SIGNATURE_PATH,
  DEFAULT_STAMP_PATH,
} from '../constants/defaults';
import { CompanySettings, Quotation, QuotationServiceItem } from '../types/quotation';
import { formatDateDisplay, formatINR, numberToIndianWords } from './formatters';

// Furious Industrial Solutions Official Brand Palette
const SLATE_DEEP: [number, number, number] = [11, 41, 56]; // #0B2938
const TEAL: [number, number, number] = [12, 122, 130]; // #0C7A82
const ORANGE: [number, number, number] = [243, 123, 32]; // #F37B20
const SLATE_DARK: [number, number, number] = [30, 41, 59];
const SLATE_MUTED: [number, number, number] = [100, 116, 139];
const BORDER_LIGHT: [number, number, number] = [220, 228, 234];
const SURFACE_TINT: [number, number, number] = [243, 246, 248];
const WHITE: [number, number, number] = [255, 255, 255];

interface LoadedImage {
  dataUrl: string;
  width: number;
  height: number;
  format: 'PNG' | 'JPEG';
}

async function loadImageForPdf(url: string): Promise<LoadedImage | null> {
  if (!url) return null;
  try {
    return await new Promise<LoadedImage | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || 400;
          canvas.height = img.naturalHeight || 120;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          const dataUrl = canvas.toDataURL('image/png');
          resolve({
            dataUrl,
            width: canvas.width,
            height: canvas.height,
            format: 'PNG',
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  } catch {
    return null;
  }
}

export async function generateQuotationPdfDoc(
  quotation: Quotation,
  settings: CompanySettings
): Promise<jsPDF> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2; // 180mm
  const footerReserved = 16;
  const maxBodyY = pageHeight - footerReserved - 4; // 277mm

  const showSigStamp = settings.showSignatureAndStamp !== false;
  const [logoImage, signatureImage, stampImage] = await Promise.all([
    loadImageForPdf(settings.logoUrl || DEFAULT_LOGO_PATH),
    showSigStamp ? loadImageForPdf(DEFAULT_SIGNATURE_PATH) : Promise.resolve(null),
    showSigStamp ? loadImageForPdf(DEFAULT_STAMP_PATH) : Promise.resolve(null),
  ]);

  const drawSplitBrandStrip = (y: number, height: number) => {
    const tealW = pageWidth * 0.82;
    doc.setFillColor(...TEAL);
    doc.rect(0, y, tealW, height, 'F');
    doc.setFillColor(...ORANGE);
    doc.rect(tealW, y, pageWidth - tealW, height, 'F');
  };

  const drawContinuationHeader = (sectionLabel: string) => {
    drawSplitBrandStrip(0, 1.8);
    doc.setFillColor(...SLATE_DEEP);
    doc.rect(0, 1.8, pageWidth, 12.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...WHITE);
    doc.text(settings.companyName || 'FURIOUS INDUSTRIAL SOLUTIONS', marginX, 9.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(215, 226, 234);
    doc.text(
      `${sectionLabel}   |   ${quotation.quotationNumber}   |   ${formatDateDisplay(quotation.quotationDate)}`,
      pageWidth - marginX,
      9.2,
      { align: 'right' }
    );
  };

  // =========================================================================
  // PAGE 1: OFFICIAL FIS WHITE EXECUTIVE LETTERHEAD & CUSTOMER OVERVIEW
  // =========================================================================
  drawSplitBrandStrip(0, 3.2);

  const headerBottomY = 39;
  doc.setFillColor(...WHITE);
  doc.rect(0, 3.2, pageWidth, headerBottomY - 3.2, 'F');

  // Logo + Company Name + Subtitle + Tagline on crisp white letterhead
  let titleStartX = marginX;
  if (logoImage) {
    const maxLogoH = 19;
    const maxLogoW = 28;
    const ratio = logoImage.width / logoImage.height;
    let drawW = maxLogoH * ratio;
    let drawH = maxLogoH;
    if (drawW > maxLogoW) {
      drawW = maxLogoW;
      drawH = drawW / ratio;
    }
    doc.addImage(logoImage.dataUrl, logoImage.format, marginX, 11, drawW, drawH);
    titleStartX = marginX + drawW + 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...SLATE_DEEP);
  doc.text(settings.companyName || 'FURIOUS INDUSTRIAL SOLUTIONS', titleStartX, 17.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...TEAL);
  doc.text('Condition Monitoring & Rotating Equipment Reliability Services', titleStartX, 22.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(
    settings.tagline || 'Detect Early. Correct Precisely. Run reliably.',
    titleStartX,
    27.4
  );

  // Right-aligned Company Contact Information & GSTIN
  const contactLines: { text: string; highlight?: boolean }[] = [];
  if (settings.contactPerson) contactLines.push({ text: `Contact: ${settings.contactPerson}` });
  if (settings.phone) contactLines.push({ text: `Phone: ${settings.phone}` });
  if (settings.email) contactLines.push({ text: `Email: ${settings.email}` });
  if (settings.website) {
    contactLines.push({ text: `Web: ${settings.website.replace(/^https?:\/\//i, '')}` });
  }
  if (settings.gstin) contactLines.push({ text: `GSTIN: ${settings.gstin}`, highlight: true });

  let contactY = 11.5;
  contactLines.slice(0, 5).forEach((item) => {
    doc.setFont('helvetica', item.highlight ? 'bold' : 'normal');
    doc.setFontSize(7.8);
    if (item.highlight) {
      doc.setTextColor(...TEAL);
    } else {
      doc.setTextColor(...SLATE_DARK);
    }
    doc.text(item.text, pageWidth - marginX, contactY, { align: 'right' });
    contactY += 4.3;
  });

  if (settings.address) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...SLATE_MUTED);
    const addrLines = (doc.splitTextToSize(settings.address, 78) as string[]).slice(0, 2);
    addrLines.forEach((line, idx) => {
      doc.text(line, pageWidth - marginX, Math.max(contactY, 29.5) + idx * 3.4, { align: 'right' });
    });
  }

  // Crisp bottom border under letterhead
  doc.setDrawColor(...BORDER_LIGHT);
  doc.setLineWidth(0.4);
  doc.line(marginX, headerBottomY, pageWidth - marginX, headerBottomY);

  let cursorY = headerBottomY + 11;

  // Document Title & Quotation Metadata Strip
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...TEAL);
  doc.text('TECHNO-COMMERCIAL PROPOSAL', marginX, cursorY - 3);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...SLATE_DEEP);
  doc.text('QUOTATION', marginX, cursorY + 5);

  doc.setFillColor(...TEAL);
  doc.rect(marginX, cursorY + 7.5, 17, 1.4, 'F');
  doc.setFillColor(...ORANGE);
  doc.rect(marginX + 17, cursorY + 7.5, 8, 1.4, 'F');

  const metaBoxW = 104;
  const metaBoxX = pageWidth - marginX - metaBoxW;
  const metaBoxY = cursorY - 5.5;
  doc.setFillColor(...SURFACE_TINT);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.setLineWidth(0.35);
  doc.roundedRect(metaBoxX, metaBoxY, metaBoxW, 16, 1.5, 1.5, 'FD');

  const colW = metaBoxW / 3;
  const drawMetaCell = (label: string, val: string, index: number) => {
    const x = metaBoxX + index * colW + 3.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(label.toUpperCase(), x, metaBoxY + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...SLATE_DEEP);
    doc.text(val || '—', x, metaBoxY + 11.8);
  };

  drawMetaCell('Quotation No.', quotation.quotationNumber, 0);
  drawMetaCell('Quotation Date', formatDateDisplay(quotation.quotationDate), 1);
  drawMetaCell('Valid Until', formatDateDisplay(quotation.validUntil), 2);

  cursorY += 18;

  // Customer Information Card & Reference Details Card
  const customerBoxY = cursorY;
  const leftColW = 108;
  const rightColX = marginX + leftColW + 6;
  const rightColW = contentWidth - leftColW - 6;

  const cust = quotation.customer;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const addressLines = cust.address ? doc.splitTextToSize(cust.address, leftColW - 10) : [];
  const leftMetaLines: string[] = [];
  if (cust.contactPerson) {
    leftMetaLines.push(
      `Contact Person: ${cust.contactPerson}${cust.designation ? ` (${cust.designation})` : ''}`
    );
  }
  if (cust.phone) leftMetaLines.push(`Phone: ${cust.phone}`);
  if (cust.email) leftMetaLines.push(`Email: ${cust.email}`);
  const gstState = [
    cust.gstin ? `GSTIN: ${cust.gstin}` : '',
    cust.state ? `State: ${cust.state}` : '',
  ]
    .filter(Boolean)
    .join('   |   ');
  if (gstState) leftMetaLines.push(gstState);

  const proposalRows: [string, string][] = [
    ['Reference No.', quotation.referenceNumber || 'Direct Enquiry'],
    ['Prepared By', quotation.preparedBy || settings.contactPerson || 'Ajit Rangrao Patil'],
    ['Contact Phone', settings.phone || '—'],
    ['Currency', 'Indian Rupees (INR)'],
    ['Tax Regime', quotation.gstEnabled ? 'GST Applicable' : 'Without GST'],
    ['Total Services', `${quotation.services.length} Scope Item(s)`],
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.9);
  const wrappedProposalRows = proposalRows.map(([label, val]) => ({
    label,
    lines: (doc.splitTextToSize(val, rightColW - 31) as string[]).slice(0, 2),
  }));
  const measuredRightH =
    14 +
    wrappedProposalRows.reduce((sum, r) => sum + Math.max(1, r.lines.length) * 4.2 + 1, 0) +
    2;

  const measuredLeftH = 16 + addressLines.length * 4.2 + leftMetaLines.length * 4.8 + 4;
  const boxHeight = Math.max(40, measuredLeftH, measuredRightH);

  doc.setFillColor(...WHITE);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, customerBoxY, leftColW, boxHeight, 1.5, 1.5, 'FD');

  doc.setFillColor(...SURFACE_TINT);
  doc.roundedRect(rightColX, customerBoxY, rightColW, boxHeight, 1.5, 1.5, 'FD');

  // Left Box Content: Customer Information
  let ly = customerBoxY + 6.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...TEAL);
  doc.text('CUSTOMER INFORMATION', marginX + 5, ly);
  ly += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...SLATE_DEEP);
  const compLines = doc.splitTextToSize(cust.companyName || 'Valued Customer', leftColW - 10);
  doc.text(compLines[0], marginX + 5, ly);
  ly += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_DARK);
  addressLines.forEach((line: string) => {
    doc.text(line, marginX + 5, ly);
    ly += 4.2;
  });
  if (addressLines.length > 0) ly += 1.2;

  leftMetaLines.forEach((line) => {
    const wrapped = doc.splitTextToSize(line, leftColW - 10);
    wrapped.forEach((w: string) => {
      doc.text(w, marginX + 5, ly);
      ly += 4.5;
    });
  });

  // Right Box Content: Quotation & Reference Details
  let ry = customerBoxY + 6.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...TEAL);
  doc.text('REFERENCE & PROPOSAL DETAILS', rightColX + 5, ry);
  ry += 6;

  wrappedProposalRows.forEach(({ label, lines }) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.9);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(`${label}:`, rightColX + 5, ry);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    doc.setTextColor(...SLATE_DARK);
    lines.forEach((line, lIdx) => {
      doc.text(line, rightColX + 27, ry + lIdx * 4.0);
    });
    ry += Math.max(1, lines.length) * 4.0 + 1.1;
  });

  cursorY = customerBoxY + boxHeight + 8;

  // Subject Band
  const subjectText =
    (quotation.subject || 'Industrial Condition Monitoring & Reliability Services').trim();
  const subjectTextX = marginX + 25;
  const subjectMaxWidth = contentWidth - 30;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const subjectLines = doc.splitTextToSize(subjectText, subjectMaxWidth) as string[];
  const subjectLineH = 4.7;
  const subjectBoxH =
    subjectLines.length <= 1 ? 12 : Math.max(15, subjectLines.length * subjectLineH + 6.8);
  const subjectFirstLineY = subjectLines.length <= 1 ? cursorY + 7.2 : cursorY + 6.8;

  doc.setFillColor(...SURFACE_TINT);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(marginX, cursorY, contentWidth, subjectBoxH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEAL);
  doc.text('SUBJECT:', marginX + 5, subjectFirstLineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...SLATE_DEEP);
  subjectLines.forEach((line, idx) => {
    doc.text(line, subjectTextX, subjectFirstLineY + idx * subjectLineH);
  });

  cursorY += subjectBoxH + 10;

  // About Company Section on Page 1
  if (quotation.companyIntro && quotation.companyIntro.trim().length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...TEAL);
    doc.text(
      `ABOUT ${(settings.companyName || 'FURIOUS INDUSTRIAL SOLUTIONS').toUpperCase()}`,
      marginX,
      cursorY
    );

    doc.setDrawColor(...TEAL);
    doc.setLineWidth(0.9);
    doc.line(marginX, cursorY + 2, marginX + 20, cursorY + 2);
    doc.setDrawColor(...ORANGE);
    doc.setLineWidth(0.9);
    doc.line(marginX + 20, cursorY + 2, marginX + 28, cursorY + 2);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.3);
    doc.line(marginX + 28, cursorY + 2, pageWidth - marginX, cursorY + 2);
    cursorY += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...SLATE_DARK);
    const paragraphs = quotation.companyIntro
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    paragraphs.forEach((para) => {
      const wrapped = doc.splitTextToSize(para, contentWidth);
      if (cursorY + wrapped.length * 4.8 < maxBodyY - 34) {
        doc.text(wrapped, marginX, cursorY);
        cursorY += wrapped.length * 4.8 + 4;
      }
    });
  }

  // Proposal Structure Summary Box near bottom of Page 1
  const summaryStripY = Math.max(cursorY + 6, pageHeight - 60);
  if (summaryStripY + 34 < pageHeight - footerReserved) {
    doc.setFillColor(...SURFACE_TINT);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, summaryStripY, contentWidth, 32, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_DEEP);
    doc.text('PROPOSAL CONTENTS', marginX + 5, summaryStripY + 6.5);

    doc.setDrawColor(...TEAL);
    doc.setLineWidth(0.7);
    doc.line(marginX + 5, summaryStripY + 8.5, marginX + 26, summaryStripY + 8.5);
    doc.setDrawColor(...ORANGE);
    doc.setLineWidth(0.7);
    doc.line(marginX + 26, summaryStripY + 8.5, marginX + 35, summaryStripY + 8.5);

    const blocks = [
      { num: 'SECTION 01', title: 'Company & Client Overview', sub: 'Page 1 · Identification & Reference' },
      { num: 'SECTION 02', title: 'Technical Scope of Work', sub: 'Page 2 · Methodology & Deliverables' },
      { num: 'SECTION 03', title: 'Commercial Offer & Terms', sub: 'Final Page · Pricing, GST & Signatory' },
    ];
    const blockW = (contentWidth - 10) / 3;
    blocks.forEach((b, i) => {
      const bx = marginX + 5 + i * blockW;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...ORANGE);
      doc.text(b.num, bx, summaryStripY + 14.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...SLATE_DEEP);
      doc.text(b.title, bx, summaryStripY + 19.8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(b.sub, bx, summaryStripY + 25);
    });
  }

  // =========================================================================
  // PAGE 2 (AND PAGE 3 IF NEEDED): SCOPE OF WORK
  // =========================================================================
  doc.addPage();
  drawContinuationHeader('TECHNICAL SCOPE OF WORK');
  cursorY = 23;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...TEAL);
  doc.text('TECHNICAL PROPOSAL / SCOPE OF WORK', marginX, cursorY);
  cursorY += 7.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...SLATE_DEEP);
  doc.text('Scope of Work', marginX, cursorY);
  cursorY += 5.5;

  if (quotation.scopeOverview && quotation.scopeOverview.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...SLATE_MUTED);
    const overviewLines = doc.splitTextToSize(quotation.scopeOverview.trim(), contentWidth);
    doc.text(overviewLines, marginX, cursorY);
    cursorY += overviewLines.length * 4.3 + 4.5;
  } else {
    cursorY += 2.5;
  }

  const measureScopeCard = (svc: QuotationServiceItem, compactMode: boolean) => {
    const headerH = compactMode ? 7.5 : 8.5;
    const descFont = compactMode ? 8 : 8.5;
    const bulletFont = compactMode ? 7.9 : 8.4;
    const lineH = compactMode ? 3.8 : 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(descFont);
    const descLines =
      svc.description && svc.description.trim()
        ? doc.splitTextToSize(svc.description.trim(), contentWidth - 11)
        : [];

    doc.setFontSize(bulletFont);
    const points = svc.scopePoints.map((p) => p.trim()).filter(Boolean);
    const wrappedPoints = points.map((pt) => doc.splitTextToSize(pt, contentWidth - 15));

    let bodyH = compactMode ? 3 : 4;
    if (descLines.length > 0) {
      bodyH += descLines.length * lineH + (compactMode ? 2.5 : 3.5);
    }
    wrappedPoints.forEach((wp) => {
      bodyH += wp.length * lineH + (compactMode ? 1 : 1.4);
    });
    bodyH += compactMode ? 2.5 : 3.5;

    return {
      totalH: headerH + bodyH,
      headerH,
      descLines,
      wrappedPoints,
      descFont,
      bulletFont,
      lineH,
    };
  };

  const normalTotalScopeH = quotation.services.reduce(
    (sum, s) => sum + measureScopeCard(s, false).totalH + 5,
    0
  );
  const useCompactScope = normalTotalScopeH > 430;
  const cardGap = useCompactScope ? 3.5 : 5;

  if (quotation.services.length === 0) {
    doc.setFillColor(...SURFACE_TINT);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.roundedRect(marginX, cursorY, contentWidth, 24, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      'Scope of work items will appear here as configured in the quotation.',
      marginX + 6,
      cursorY + 13
    );
    cursorY += 30;
  } else {
    quotation.services.forEach((svc, idx) => {
      const m = measureScopeCard(svc, useCompactScope);

      if (cursorY + m.totalH > maxBodyY) {
        doc.addPage();
        drawContinuationHeader('TECHNICAL SCOPE OF WORK (CONTINUED)');
        cursorY = 22;
      }

      const cardY = cursorY;

      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.32);
      doc.roundedRect(marginX, cardY, contentWidth, m.totalH, 1.2, 1.2, 'FD');

      doc.setFillColor(...SURFACE_TINT);
      doc.rect(marginX + 0.2, cardY + 0.2, contentWidth - 0.4, m.headerH, 'F');

      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.25);
      doc.line(marginX, cardY + m.headerH, marginX + contentWidth, cardY + m.headerH);

      const numStr = String(idx + 1).padStart(2, '0');
      const titleBaselineY = cardY + m.headerH - (useCompactScope ? 2.2 : 2.6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(useCompactScope ? 9.5 : 10.2);
      doc.setTextColor(...ORANGE);
      doc.text(numStr, marginX + 4.2, titleBaselineY);

      doc.setTextColor(...SLATE_DEEP);
      doc.text((svc.title || 'SCOPE ITEM').toUpperCase(), marginX + 11.2, titleBaselineY);

      let innerY = cardY + m.headerH + (useCompactScope ? 4.8 : 5.5);

      if (m.descLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(m.descFont);
        doc.setTextColor(...SLATE_DARK);
        doc.text(m.descLines, marginX + 4.5, innerY);
        innerY += m.descLines.length * m.lineH + (useCompactScope ? 2.2 : 3);
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(m.bulletFont);
      doc.setTextColor(...SLATE_DARK);
      m.wrappedPoints.forEach((wp) => {
        doc.setFillColor(...TEAL);
        doc.circle(marginX + 6, innerY - 1.1, 0.55, 'F');
        doc.text(wp, marginX + 9.2, innerY);
        innerY += wp.length * m.lineH + (useCompactScope ? 1 : 1.4);
      });

      cursorY = cardY + m.totalH + cardGap;
    });
  }

  // Deliverables & Customer-Side Arrangements two-column box
  const cleanDeliverables = (quotation.deliverables || []).map((d) => d.trim()).filter(Boolean);
  const cleanArrangements = (quotation.customerArrangements || [])
    .map((c) => c.trim())
    .filter(Boolean);

  if (cleanDeliverables.length > 0 || cleanArrangements.length > 0) {
    const halfW = contentWidth / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const delivWrapped = cleanDeliverables.map((d) => doc.splitTextToSize(d, halfW - 11));
    const arrWrapped = cleanArrangements.map((c) => doc.splitTextToSize(c, halfW - 11));

    const delivH = delivWrapped.reduce((s, w) => s + w.length * 3.8 + 1.4, 0);
    const arrH = arrWrapped.reduce((s, w) => s + w.length * 3.8 + 1.4, 0);
    const bodyBoxH = Math.max(12, Math.max(delivH, arrH) + 6);
    const totalTableH = 8 + bodyBoxH;

    if (cursorY + totalTableH > maxBodyY) {
      doc.addPage();
      drawContinuationHeader('TECHNICAL SCOPE OF WORK (CONTINUED)');
      cursorY = 22;
    }

    if (cursorY + totalTableH <= maxBodyY + 6) {
      const boxTopY = cursorY + 1;
      doc.setFillColor(...SLATE_DEEP);
      doc.rect(marginX, boxTopY, contentWidth, 8, 'F');
      doc.setDrawColor(...WHITE);
      doc.setLineWidth(0.35);
      doc.line(marginX + halfW, boxTopY, marginX + halfW, boxTopY + 8);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...WHITE);
      doc.text('DELIVERABLES', marginX + 4.5, boxTopY + 5.3);
      doc.text('CUSTOMER-SIDE ARRANGEMENTS', marginX + halfW + 4.5, boxTopY + 5.3);

      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.32);
      doc.rect(marginX, boxTopY + 8, contentWidth, bodyBoxH, 'FD');
      doc.line(marginX + halfW, boxTopY + 8, marginX + halfW, boxTopY + 8 + bodyBoxH);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_DARK);

      let dy = boxTopY + 13;
      delivWrapped.forEach((wp) => {
        doc.setFillColor(...ORANGE);
        doc.rect(marginX + 4.5, dy - 2, 1.3, 1.3, 'F');
        doc.text(wp, marginX + 8, dy);
        dy += wp.length * 3.8 + 1.4;
      });

      let ay = boxTopY + 13;
      arrWrapped.forEach((wp) => {
        doc.setFillColor(...TEAL);
        doc.rect(marginX + halfW + 4.5, ay - 2, 1.3, 1.3, 'F');
        doc.text(wp, marginX + halfW + 8, ay);
        ay += wp.length * 3.8 + 1.4;
      });
    }
  }

  // =========================================================================
  // FINAL PAGE: PRICING, REMITTANCE, TERMS & AUTHORIZED SIGNATORY
  // =========================================================================
  doc.addPage();
  drawContinuationHeader('COMMERCIAL OFFER & TERMS');
  cursorY = 23;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...TEAL);
  doc.text('COMMERCIAL PROPOSAL', marginX, cursorY);
  cursorY += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...SLATE_DEEP);
  doc.text('Commercial Offer & Terms', marginX, cursorY);
  cursorY += 5.5;

  const tableHead = quotation.gstEnabled
    ? [['Sr.', 'Service / Description', 'Unit Price (INR)', 'Qty', 'Type', 'GST %', 'GST Amt (INR)', 'Total (INR)']]
    : [['Sr.', 'Service / Description', 'Unit Price (INR)', 'Qty', 'Type', 'Total (INR)']];

  const tableBody = quotation.pricingItems.map((item, idx) =>
    quotation.gstEnabled
      ? [
          String(idx + 1),
          item.description || 'Service Item',
          formatINR(item.unitPrice, false),
          String(item.quantity),
          item.unitType || 'Per Job',
          `${item.gstRate}%`,
          formatINR(item.gstAmount, false),
          formatINR(item.totalAmount, false),
        ]
      : [
          String(idx + 1),
          item.description || 'Service Item',
          formatINR(item.unitPrice, false),
          String(item.quantity),
          item.unitType || 'Per Job',
          formatINR(item.totalAmount, false),
        ]
  );

  const compactTable = quotation.pricingItems.length > 6 || quotation.terms.length > 9;

  autoTable(doc, {
    startY: cursorY,
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    margin: { left: marginX, right: marginX, top: 20, bottom: footerReserved + 4 },
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    styles: {
      font: 'helvetica',
      fontSize: compactTable ? 7.6 : 8.1,
      cellPadding: compactTable
        ? { top: 2.2, right: 2.4, bottom: 2.2, left: 2.4 }
        : { top: 3, right: 2.8, bottom: 3, left: 2.8 },
      textColor: SLATE_DARK,
      lineColor: BORDER_LIGHT,
      lineWidth: 0.25,
      valign: 'middle',
    },
    headStyles: {
      fillColor: SLATE_DEEP,
      textColor: WHITE,
      fontStyle: 'bold',
      fontSize: 7.6,
      halign: 'left',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: quotation.gstEnabled
      ? {
          0: { halign: 'center', cellWidth: 9 },
          1: { halign: 'left', cellWidth: 52 },
          2: { halign: 'right', cellWidth: 26 },
          3: { halign: 'center', cellWidth: 11 },
          4: { halign: 'center', cellWidth: 18 },
          5: { halign: 'center', cellWidth: 13 },
          6: { halign: 'right', cellWidth: 24 },
          7: { halign: 'right', cellWidth: 27, fontStyle: 'bold', textColor: SLATE_DEEP },
        }
      : {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'left', cellWidth: 78 },
          2: { halign: 'right', cellWidth: 30 },
          3: { halign: 'center', cellWidth: 14 },
          4: { halign: 'center', cellWidth: 20 },
          5: { halign: 'right', cellWidth: 28, fontStyle: 'bold', textColor: SLATE_DEEP },
        },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  cursorY = ((doc as any).lastAutoTable?.finalY ?? cursorY) + 4.5;

  const hasAdvance = (quotation.advanceAmount || 0) > 0;
  const summaryW = 82;
  const summaryX = pageWidth - marginX - summaryW;
  let sy = cursorY;

  const drawSummaryRow = (label: string, value: string, highlight = false) => {
    if (highlight) {
      doc.setFillColor(...SLATE_DEEP);
      doc.rect(summaryX, sy, summaryW, 7.6, 'F');
      doc.setFillColor(...ORANGE);
      doc.rect(summaryX, sy, 2, 7.6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(...WHITE);
      doc.text(label, summaryX + 4.5, sy + 5.1);
      doc.setTextColor(...ORANGE);
      doc.text(value, summaryX + summaryW - 3.2, sy + 5.1, { align: 'right' });
      sy += 7.6;
    } else {
      doc.setFillColor(...SURFACE_TINT);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.25);
      doc.rect(summaryX, sy, summaryW, 6.2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_DARK);
      doc.text(label, summaryX + 3.8, sy + 4.2);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...SLATE_DEEP);
      doc.text(value, summaryX + summaryW - 3.2, sy + 4.2, { align: 'right' });
      sy += 6.2;
    }
  };

  drawSummaryRow('Subtotal (Taxable Value)', formatINR(quotation.subtotal, false));
  if (quotation.gstEnabled) {
    drawSummaryRow('Total GST', formatINR(quotation.totalGst, false));
  }
  drawSummaryRow('GRAND TOTAL', formatINR(quotation.grandTotal, false), true);
  if (hasAdvance) {
    drawSummaryRow('Advance Payable', formatINR(quotation.advanceAmount, false));
    drawSummaryRow('Balance Payable', formatINR(quotation.balanceAmount, false));
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...TEAL);
  doc.text('AMOUNT IN WORDS:', marginX, cursorY + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...SLATE_DARK);
  const wordsWrapped = doc.splitTextToSize(
    numberToIndianWords(quotation.grandTotal),
    summaryX - marginX - 6
  );
  doc.text(wordsWrapped, marginX, cursorY + 8.5);

  const validityY = cursorY + 10 + wordsWrapped.length * 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...SLATE_DEEP);
  doc.text('VALIDITY:', marginX, validityY);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...SLATE_DARK);
  doc.text(
    `Valid until ${formatDateDisplay(quotation.validUntil)}`,
    marginX + 17,
    validityY
  );

  cursorY = Math.max(sy, validityY + 4) + 5.5;

  const drawFinalSubHeading = (label: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...TEAL);
    doc.text(label.toUpperCase(), marginX, cursorY);
    doc.setDrawColor(...TEAL);
    doc.setLineWidth(0.7);
    doc.line(marginX, cursorY + 1.5, marginX + 16, cursorY + 1.5);
    doc.setDrawColor(...ORANGE);
    doc.setLineWidth(0.7);
    doc.line(marginX + 16, cursorY + 1.5, marginX + 22, cursorY + 1.5);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.25);
    doc.line(marginX + 22, cursorY + 1.5, pageWidth - marginX, cursorY + 1.5);
    cursorY += 5.2;
  };

  // Payment Terms & Bank Details (including MICR)
  const hasBankDetails =
    settings.bankDetails &&
    Boolean(
      settings.bankDetails.bankName ||
        settings.bankDetails.accountNumber ||
        settings.bankDetails.ifscCode ||
        settings.bankDetails.micrCode ||
        settings.bankDetails.upiId
    );

  if ((quotation.paymentTerms && quotation.paymentTerms.trim()) || hasBankDetails) {
    drawFinalSubHeading('Payment Terms & Bank Remittance');
    if (quotation.paymentTerms && quotation.paymentTerms.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_DARK);
      const ptLines = doc.splitTextToSize(quotation.paymentTerms.trim(), contentWidth);
      doc.text(ptLines, marginX, cursorY);
      cursorY += ptLines.length * 3.8 + 2.2;
    }

    if (hasBankDetails) {
      const bankEntries: [string, string][] = [
        ['Account Holder', settings.bankDetails.accountName],
        ['Bank Name', settings.bankDetails.bankName],
        ['Account No.', settings.bankDetails.accountNumber],
        ['IFSC Code', settings.bankDetails.ifscCode],
        ['MICR Code', settings.bankDetails.micrCode],
        ['Branch', settings.bankDetails.branch],
        ['UPI ID', settings.bankDetails.upiId],
      ].filter(([, v]) => Boolean(v && v.trim())) as [string, string][];

      const rowsNeeded = Math.ceil(bankEntries.length / 2);
      const bankBoxH = rowsNeeded * 4.4 + 4.5;
      doc.setFillColor(...SURFACE_TINT);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.roundedRect(marginX, cursorY, contentWidth, bankBoxH, 1.2, 1.2, 'FD');

      bankEntries.forEach(([label, val], idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = marginX + 4 + col * (contentWidth / 2);
        const by = cursorY + 4.2 + row * 4.4;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...SLATE_MUTED);
        doc.text(`${label}:`, bx, by);
        doc.setTextColor(...SLATE_DEEP);
        doc.text(val, bx + 26, by);
      });
      cursorY += bankBoxH + 4;
    }
  }

  // Commercial Notes
  if (quotation.commercialNotes && quotation.commercialNotes.trim()) {
    drawFinalSubHeading('Commercial Notes');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_DARK);
    const noteLines = doc.splitTextToSize(quotation.commercialNotes.trim(), contentWidth);
    doc.text(noteLines, marginX, cursorY);
    cursorY += noteLines.length * 3.8 + 3.5;
  }

  // Terms & Conditions
  const cleanTerms = quotation.terms.map((t) => t.trim()).filter(Boolean);
  const signatoryReserved = showSigStamp ? 34 : 29;
  const availableForTerms = maxBodyY - signatoryReserved - cursorY - 6;

  if (cleanTerms.length > 0) {
    drawFinalSubHeading('Terms & Conditions');
    const denseTerms = cleanTerms.length > 7 || availableForTerms < 52;
    const termFont = denseTerms ? 7.3 : 7.8;
    const termLineH = denseTerms ? 3.2 : 3.6;
    const termGap = denseTerms ? 0.65 : 1.0;

    cleanTerms.forEach((term, idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(termFont);
      const wrapped = doc.splitTextToSize(term, contentWidth - 7);
      const neededH = wrapped.length * termLineH + termGap;
      if (cursorY + neededH <= maxBodyY - signatoryReserved) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...TEAL);
        doc.text(`${idx + 1}.`, marginX, cursorY);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...SLATE_DARK);
        doc.text(wrapped, marginX + 5.5, cursorY);
        cursorY += neededH;
      }
    });
    cursorY += 2.5;
  }

  // Closing Statement & Authorized Signatory (with optional official Signature & Round Stamp)
  const sigStartY = Math.max(cursorY + 2, maxBodyY - signatoryReserved);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.setLineWidth(0.3);
  doc.line(marginX, sigStartY, pageWidth - marginX, sigStartY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.1);
  doc.setTextColor(...SLATE_DARK);
  doc.text(
    'We look forward to your valuable association and assure you of our best technical support and reliability services.',
    marginX,
    sigStartY + 4.8
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(...SLATE_DEEP);
  doc.text(
    `For ${settings.companyName || 'FURIOUS INDUSTRIAL SOLUTIONS'}`,
    marginX,
    sigStartY + 10.6
  );

  if (showSigStamp && (signatureImage || stampImage)) {
    if (signatureImage) {
      const sigH = 10.5;
      const sigW = sigH * (signatureImage.width / signatureImage.height);
      doc.addImage(
        signatureImage.dataUrl,
        signatureImage.format,
        marginX + 1,
        sigStartY + 12.2,
        sigW,
        sigH
      );
    }
    if (stampImage) {
      const stampSize = 15.5;
      doc.addImage(
        stampImage.dataUrl,
        stampImage.format,
        marginX + 25,
        sigStartY + 10.2,
        stampSize,
        stampSize
      );
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...SLATE_DEEP);
    doc.text(
      settings.signatoryName || settings.contactPerson || 'Ajit Rangrao Patil',
      marginX,
      sigStartY + 28.5
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      settings.signatoryTitle || 'Proprietor · Authorized Signatory',
      marginX,
      sigStartY + 32.1
    );
  } else {
    doc.setDrawColor(...TEAL);
    doc.setLineWidth(0.4);
    doc.line(marginX, sigStartY + 20.5, marginX + 52, sigStartY + 20.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_DEEP);
    doc.text(
      settings.signatoryName || settings.contactPerson || 'Ajit Rangrao Patil',
      marginX,
      sigStartY + 24.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      settings.signatoryTitle || 'Proprietor · Authorized Signatory',
      marginX,
      sigStartY + 28.2
    );
  }

  // =========================================================================
  // CONSISTENT FOOTER WITH PAGE NUMBERS ON EVERY PAGE
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const footerY = pageHeight - 9.5;

    doc.setDrawColor(...TEAL);
    doc.setLineWidth(0.6);
    doc.line(marginX, footerY - 3.5, marginX + 20, footerY - 3.5);
    doc.setDrawColor(...ORANGE);
    doc.setLineWidth(0.6);
    doc.line(marginX + 20, footerY - 3.5, marginX + 28, footerY - 3.5);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.25);
    doc.line(marginX + 28, footerY - 3.5, pageWidth - marginX, footerY - 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...SLATE_MUTED);
    const leftFooter = [
      settings.companyName || 'FURIOUS INDUSTRIAL SOLUTIONS',
      settings.phone,
      settings.email,
      settings.website ? settings.website.replace(/^https?:\/\//i, '') : '',
    ]
      .filter(Boolean)
      .join('  |  ');
    doc.text(leftFooter, marginX, footerY + 0.8);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_DEEP);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, footerY + 0.8, { align: 'right' });
  }

  return doc;
}

export async function downloadQuotationPdf(quotation: Quotation, settings: CompanySettings) {
  const doc = await generateQuotationPdfDoc(quotation, settings);
  const safeNum = (quotation.quotationNumber || 'Quotation').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeCust = (quotation.customer.companyName || 'Customer')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .slice(0, 32);
  doc.save(`${safeNum}_${safeCust}.pdf`);
}

export async function printQuotationPdf(quotation: Quotation, settings: CompanySettings) {
  const doc = await generateQuotationPdfDoc(quotation, settings);
  doc.autoPrint();
  const blobUrl = doc.output('bloburl');
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = String(blobUrl);
  document.body.appendChild(iframe);
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      void downloadQuotationPdf(quotation, settings);
    }
    setTimeout(() => {
      document.body.removeChild(iframe);
    }, 60000);
  };
}
