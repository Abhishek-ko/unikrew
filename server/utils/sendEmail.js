const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

async function sendOtpEmail({ to, otp, name, purpose = 'verify' }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_FROM;
  const isReset = purpose === 'reset';

  // Safe local fallback if env vars aren't configured
  if (!apiKey || !senderEmail) {
    console.log(`[DEV ${isReset ? 'RESET' : 'OTP'}] To: ${to} | Code: ${otp}`);
    return;
  }

  const safeName = escapeHtml(name || 'there');
  const subject = isReset
    ? 'Reset your UniKrew password'
    : 'Your UniKrew verification code';
  const heading = isReset ? 'Reset your password' : 'Welcome to UniKrew';
  const intro = isReset
    ? `Hi ${safeName}, use this 6-digit code to set a new password for your UniKrew account:`
    : `Hi ${safeName}, use this 6-digit code to verify your college account:`;
  const footer = isReset
    ? "This code expires in 10 minutes. If you didn't request a password reset, you can safely ignore this email."
    : "This code expires in 10 minutes. If you didn't request it, you can safely ignore this email.";

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'UniKrew', email: senderEmail },
      to: [{ email: to, name: name || 'Student' }],
      subject,
      htmlContent: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:440px;margin:auto;padding:28px;background:#faf8f4;border:1px solid #e6e1d6;border-radius:14px">
          <div style="display:inline-block;padding:6px 10px;background:#d94e2a;color:#ffffff;font-weight:800;font-size:13px;border-radius:6px;letter-spacing:0.04em;margin-bottom:14px">UK</div>
          <h2 style="margin:0 0 8px;color:#1b1b18;font-size:20px">${heading}</h2>
          <p style="color:#57534a;margin:0 0 18px;font-size:14px;line-height:1.5">${intro}</p>
          <div style="font-family:monospace;font-size:30px;font-weight:700;letter-spacing:8px;padding:14px 16px;background:#ffffff;border:1px solid #e6e1d6;border-radius:10px;text-align:center;color:#d94e2a">${escapeHtml(otp)}</div>
          <p style="color:#7c776c;font-size:12px;margin-top:18px;line-height:1.4">${footer}</p>
        </div>
      `,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Email send failed (${res.status}): ${body}`);
  }
}

module.exports = { sendOtpEmail };
