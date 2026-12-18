import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const BUNDLED_FONT_PATH = path.resolve(process.cwd(), 'server/assets/fonts/NotoSans.ttf');

const UNICODE_FONT_CANDIDATES = [
  { path: BUNDLED_FONT_PATH, family: undefined },
  { path: '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf', family: undefined },
  { path: '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', family: undefined },
];

function findUnicodeFont() {
  return UNICODE_FONT_CANDIDATES.find((c) => fs.existsSync(c.path)) || null;
}

function formatPdfCurrencyText(rawValue, currency, hasUnicodeRupeeFont) {
  const str = String(rawValue || '').trim();
  if (!str) return '';
  if (hasUnicodeRupeeFont) {
    return str.includes('₹') || str.startsWith(currency) ? str : `${currency} ${str}`;
  }
  // Helvetica fallback: replace ₹ with INR without duplicating "INR INR"
  const withoutSymbol = str.replace(/₹\s*/g, '').trim();
  return withoutSymbol.startsWith(currency) ? withoutSymbol : `${currency} ${withoutSymbol}`;
}

/**
 * Generates an official non-binding Investment Offer Proposal PDF buffer.
 */
export function generateOfferPdfBuffer(offerDetails = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 52 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const unicodeFont = findUnicodeFont();
    const regularFont = unicodeFont ? 'BodyUnicode' : 'Helvetica';
    const boldFont = unicodeFont ? 'BodyUnicode' : 'Helvetica-Bold';
    if (unicodeFont) {
      doc.registerFont('BodyUnicode', unicodeFont.path, unicodeFont.family);
    }

    const currency = offerDetails.currency || 'INR';

    // Editorial accent bars (Forest Green & Muted Brass)
    doc.rect(52, 48, 491, 4).fill('#14463A');
    doc.rect(52, 52, 491, 2).fill('#7A5C24');

    doc.y = 66;
    doc.fillColor('#15181B').font(boldFont).fontSize(20).text('STUDYLF', 52, doc.y);
    doc
      .font(regularFont)
      .fontSize(9.5)
      .fillColor('#545B62')
      .text("India's Startup & Investor Ecosystem · Proposed Investment Offer", 52, doc.y + 2);

    doc.y += 14;
    const noticeBoxY = doc.y;
    doc.rect(52, noticeBoxY, 491, 48).fillAndStroke('#F7F6F3', '#E3E0D9');
    doc
      .fillColor('#15181B')
      .font(boldFont)
      .fontSize(8.5)
      .text(
        'NON-BINDING PROPOSAL NOTICE: This document is a proposed investment offer generated for review and discussion. It is NOT a legally binding agreement unless formally executed through definitive legal documentation by authorized signatories of both parties.',
        62,
        noticeBoxY + 9,
        { width: 471 }
      );
    doc.y = noticeBoxY + 60;

    const startY = doc.y;
    doc.font(boldFont).fontSize(9.5).fillColor('#15181B').text('Offer Reference:', 52, startY);
    doc.font(regularFont).fillColor('#545B62').text(offerDetails.id || 'N/A', 148, startY);

    doc.font(boldFont).fillColor('#15181B').text('Offer Date:', 325, startY);
    doc.font(regularFont).fillColor('#545B62').text(offerDetails.offer_date || 'N/A', 398, startY);

    doc.font(boldFont).fillColor('#15181B').text('Offer Status:', 52, startY + 16);
    doc.font(boldFont).fillColor('#14463A').text(offerDetails.status || 'Draft', 148, startY + 16);

    doc.font(boldFont).fillColor('#15181B').text('Expiry Date:', 325, startY + 16);
    doc.font(regularFont).fillColor('#545B62').text(offerDetails.expiry_date || 'N/A', 398, startY + 16);

    // Reset X margin to 52 cleanly after two-column metadata block
    doc.x = 52;
    doc.y = startY + 42;

    // 1. Legal Parties
    doc.font(boldFont).fontSize(11).fillColor('#15181B').text('1. Parties', 52, doc.y);
    doc.moveTo(52, doc.y + 3).lineTo(543, doc.y + 3).stroke('#E3E0D9');
    doc.y += 10;

    const invLine = `Investor: ${offerDetails.investor_name || 'N/A'}${
      offerDetails.investor_org ? ` (${offerDetails.investor_org})` : ''
    }${offerDetails.investor_email ? ` — ${offerDetails.investor_email}` : ''}`;
    doc.font(regularFont).fontSize(9.5).fillColor('#15181B').text(invLine, 52, doc.y, { width: 491 });
    if (offerDetails.investor_legal_details) {
      doc
        .font(regularFont)
        .fontSize(9)
        .fillColor('#545B62')
        .text(`Investor Legal Entity: ${offerDetails.investor_legal_details}`, 52, doc.y + 2, { width: 491 });
    }

    const startupLine = `Startup: ${offerDetails.startup_name || 'N/A'}${
      offerDetails.startup_industry ? ` (${offerDetails.startup_industry}${offerDetails.startup_hq ? `, ${offerDetails.startup_hq}` : ''})` : ''
    }`;
    doc.font(regularFont).fontSize(9.5).fillColor('#15181B').text(startupLine, 52, doc.y + 4, { width: 491 });
    if (offerDetails.startup_legal_details) {
      doc
        .font(regularFont)
        .fontSize(9)
        .fillColor('#545B62')
        .text(`Startup Legal Entity: ${offerDetails.startup_legal_details}`, 52, doc.y + 2, { width: 491 });
    }

    const founderLine = `Founder Recipient: ${offerDetails.founder_name || 'N/A'}${
      offerDetails.founder_email ? ` — ${offerDetails.founder_email}` : ''
    }`;
    doc.font(regularFont).fontSize(9.5).fillColor('#15181B').text(founderLine, 52, doc.y + 4, { width: 491 });

    doc.y += 16;

    // 2. Proposed Investment Terms Summary
    doc.font(boldFont).fontSize(11).fillColor('#15181B').text('2. Proposed Investment Summary', 52, doc.y);
    doc.moveTo(52, doc.y + 3).lineTo(543, doc.y + 3).stroke('#E3E0D9');
    doc.y += 10;

    const amountText = formatPdfCurrencyText(offerDetails.proposed_amount || 'Not specified', currency, Boolean(unicodeFont));
    doc.font(boldFont).fontSize(12).fillColor('#14463A').text(amountText, 52, doc.y, { width: 491 });

    doc.font(regularFont).fontSize(9.5).fillColor('#15181B');
    if (offerDetails.instrument_type) {
      doc.text(`Instrument Type: ${offerDetails.instrument_type}`, 52, doc.y + 4, { width: 491 });
    }
    if (offerDetails.valuation) {
      const valText = formatPdfCurrencyText(offerDetails.valuation, currency, Boolean(unicodeFont));
      doc.text(`Proposed Valuation / Cap: ${valText}`, 52, doc.y + 3, { width: 491 });
    }
    if (offerDetails.equity_terms) {
      doc.text(`Equity / Ownership Terms: ${offerDetails.equity_terms}`, 52, doc.y + 3, { width: 491 });
    }

    doc.y += 16;

    // 3. Terms & Conditions
    doc.font(boldFont).fontSize(11).fillColor('#15181B').text('3. Terms & Conditions', 52, doc.y);
    doc.moveTo(52, doc.y + 3).lineTo(543, doc.y + 3).stroke('#E3E0D9');
    doc.y += 10;
    doc
      .font(regularFont)
      .fontSize(10)
      .fillColor('#15181B')
      .text(offerDetails.terms_and_conditions || 'Standard terms subject to diligence.', 52, doc.y, {
        width: 491,
        lineGap: 3,
      });

    if (offerDetails.additional_conditions) {
      doc.y += 14;
      doc.font(boldFont).fontSize(11).fillColor('#15181B').text('4. Additional Conditions & Due Dates', 52, doc.y);
      doc.moveTo(52, doc.y + 3).lineTo(543, doc.y + 3).stroke('#E3E0D9');
      doc.y += 10;
      doc
        .font(regularFont)
        .fontSize(10)
        .fillColor('#15181B')
        .text(offerDetails.additional_conditions, 52, doc.y, { width: 491, lineGap: 3 });
    }

    if (doc.y > 700) {
      doc.addPage();
      doc.y = 60;
    } else {
      doc.y += 32;
    }

    const sigY = doc.y;
    doc.moveTo(52, sigY).lineTo(250, sigY).stroke('#15181B');
    doc
      .font(boldFont)
      .fontSize(9.5)
      .fillColor('#15181B')
      .text(offerDetails.signature_name || offerDetails.investor_name || 'Authorized Signatory', 52, sigY + 6);
    doc
      .font(regularFont)
      .fontSize(8.5)
      .fillColor('#545B62')
      .text('Authorized Investor Signatory (Proposal)', 52, sigY + 20);

    if (offerDetails.founder_signature_name) {
      doc.moveTo(310, sigY).lineTo(520, sigY).stroke('#14463A');
      doc.font(boldFont).fontSize(9.5).fillColor('#15181B').text(offerDetails.founder_signature_name, 310, sigY + 6);
      doc.font(regularFont).fontSize(8.5).fillColor('#14463A').text('Founder Acceptance Confirmed', 310, sigY + 20);
    }

    doc.end();
  });
}
