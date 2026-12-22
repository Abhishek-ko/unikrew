async function sendOtpEmail({ to, otp, name }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.EMAIL_FROM;

  if (!apiKey || !senderEmail) {
    console.log(`[DEV OTP] To: ${to} | OTP: ${otp}`);
    return;
  }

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
      subject: 'Your UniKrew verification code',
      htmlContent: `
        <div style="font-family:sans-serif;max-width:440px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px">
          <h2 style="margin:0 0 8px">Welcome to UniKrew</h2>
          <p style="color:#475569;margin:0 0 16px">Use this 6-digit OTP to verify your college account:</p>
          <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:12px 16px;background:#f1f5f9;border-radius:8px;text-align:center">${otp}</div>
          <p style="color:#64748b;font-size:12px;margin-top:16px">If you didn't request this code, ignore this email.</p>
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
