export function buildOtpEmail({ code, expiresAt, ttlMinutes = 10 }) {
  const subject = 'Your STUDYLF verification code';
  const text = [
    'Your STUDYLF verification code',
    '',
    `Code: ${code}`,
    '',
    `This code expires in ${ttlMinutes} minutes.`,
    'If you did not request this code, you can safely ignore this email.',
    'Never share this code with anyone, including STUDYLF staff.',
    '',
    'STUDYLF',
  ].join('\n');

  const expires = expiresAt
    ? new Date(expiresAt).toUTCString()
    : `${ttlMinutes} minutes from receipt`;

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#F4F4F0;font-family:Inter Tight,Arial,sans-serif;color:#0E1012;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F0;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #DCDCD4;border-radius:16px;">
          <tr><td style="padding:32px 36px 26px;">
            <div style="font-size:20px;font-weight:700;letter-spacing:0.22em;color:#14463A;">STUDYLF</div>
            <div style="margin-top:6px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#7A5C24;">Account verification</div>
          </td></tr>
          <tr><td style="padding:0 36px;">
            <h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:28px;font-weight:400;letter-spacing:-0.015em;color:#0E1012;">Your verification code</h1>
            <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4E5258;">Use the code below to continue signing in to your STUDYLF account.</p>
            <div style="border:1px solid #DCDCD4;border-radius:12px;background:#F4F4F0;padding:22px;text-align:center;">
              <div style="display:inline-block;font-family:JetBrains Mono,ui-monospace,monospace;font-size:36px;letter-spacing:0.28em;font-weight:600;color:#14463A;">${code}</div>
            </div>
            <p style="margin:18px 0 6px;font-size:14px;color:#0E1012;">This code expires in <strong>${ttlMinutes} minutes</strong> (${expires}).</p>
            <p style="margin:0;font-size:13px;line-height:1.6;color:#4E5258;">For your security, never share this code with anyone. STUDYLF will never ask you for it. If you did not request a code, you can safely ignore this email.</p>
          </td></tr>
          <tr><td style="padding:28px 36px 32px;">
            <div style="border-top:1px solid #DCDCD4;padding-top:18px;font-size:11px;color:#6B7280;">Sent by STUDYLF &middot; India&apos;s startup ecosystem</div>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
