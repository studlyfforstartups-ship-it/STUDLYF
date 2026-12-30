/**
 * Applies version-specific legal/entity/tax/stage framing to a template's
 * Markdown content so that Preview, Copy, and Download stay 100% identical.
 */
export function applyTemplateVersion(markdownContent, version, template = {}) {
  const base = String(markdownContent || '').trim();
  if (!base) return '';
  if (!version || !version.versionLabel) return base;

  const label = String(version.versionLabel).trim();
  const lower = label.toLowerCase();
  let adapted = base;
  const framingLines = [];

  if (lower.includes('private limited') || lower.includes('pvt ltd')) {
    framingLines.push(
      '**Entity Structure:** Private Limited Company (Companies Act, 2013) | **CIN:** [U72900KA2026PTC000000]'
    );
    adapted = adapted
      .replace(/\[Startup Legal Name\]/g, '[Startup Private Limited]')
      .replace(/\[Your Startup Legal Name\]/g, '[Startup Private Limited]')
      .replace(/\[Company Legal Name\]/g, '[Startup Private Limited]')
      .replace(/Director \/ Partner/g, 'Director / Authorized Signatory');
  } else if (lower.includes('llp')) {
    framingLines.push(
      '**Entity Structure:** Limited Liability Partnership (LLP Act, 2008) | **LLPIN:** [AAA-0000]'
    );
    adapted = adapted
      .replace(/\[Startup Private Limited\]/g, '[Startup LLP]')
      .replace(/\[Startup Legal Name\]/g, '[Startup LLP]')
      .replace(/\[Your Startup Legal Name\]/g, '[Startup LLP]')
      .replace(/\[Company Legal Name\]/g, '[Startup LLP]')
      .replace(/\bBoard of Directors\b/g, 'Designated Partners')
      .replace(/\bBoard Resolution\b/g, 'Partners Resolution')
      .replace(/\bDirector \/ Authorized Signatory\b/g, 'Designated Partner')
      .replace(/\bAuthorized Signatory \/ Director\b/g, 'Designated Partner');
  } else if (lower.includes('proprietor') || lower.includes('unregistered')) {
    framingLines.push(
      '**Entity / Tax Mode:** Unregistered / Sole Proprietorship (No GST charged under threshold)'
    );
    adapted = adapted
      .replace(/\[Startup Private Limited\]/g, '[Founder Proprietorship]')
      .replace(/18%/g, '0% (Exempt)')
      .replace(/\bCGST \/ SGST \/ IGST:\*\*\s*₹\[0\.00\]/g, 'CGST / SGST / IGST:** ₹0.00 (Unregistered)');
  } else if (lower.includes('gst registered')) {
    framingLines.push(
      '**Tax Regime:** GST Registered Entity (18% IGST or 9% CGST + 9% SGST applicable)'
    );
  } else if (lower.includes('series a') || lower.includes('institutional')) {
    framingLines.push(
      '**Round Framing:** Series A / Institutional Financing (1x Non-Participating Preference & Board Seat)'
    );
  } else if (lower.includes('seed') || lower.includes('angel')) {
    framingLines.push(
      '**Round Framing:** Pre-Seed / Seed & Angel Round (Founder-Friendly Standard Terms)'
    );
  } else {
    framingLines.push(`**Selected Version:** ${label}`);
  }

  if (framingLines.length > 0 && !adapted.includes(framingLines[0])) {
    const lines = adapted.split(/\r?\n/);
    const h1Index = lines.findIndex((l) => l.trim().startsWith('# '));
    const insertAt = h1Index >= 0 ? h1Index + 1 : 0;
    lines.splice(insertAt, 0, '', ...framingLines);
    adapted = lines.join('\n');
  }

  if (template?.category === 'Startup Pitch Decks' && !adapted.includes('**Deck Version:**')) {
    // Keep pitch deck clean; framing line already injected after H1
  }

  return adapted;
}
