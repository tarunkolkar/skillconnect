import nodemailer from 'nodemailer';

const getTransport = () => {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASS;
  if (!host || !user || !password) return null;

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user, pass: password }
  });
};

export const sendVerificationEmail = async (email, token) => {
  const transport = getTransport();
  if (!transport) return { sent: false, reason: 'not_configured' };

  const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/api/auth/verify-email/${encodeURIComponent(token)}`;
  await transport.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'Verify your SkillConnect email',
    text: `Confirm your email address by opening this link: ${verificationUrl}`,
    html: `<p>Welcome to SkillConnect.</p><p><a href="${verificationUrl}">Verify your email address</a></p><p>If you did not create this account, you can ignore this message.</p>`
  });
  return { sent: true };
};

export const sendTeacherDecisionEmail = async (email, fullName, status, notes) => {
  const transport = getTransport();
  if (!transport) return { sent: false, reason: 'not_configured' };

  const decision = status === 'approved'
    ? 'Your teacher application has been approved.'
    : status === 'rejected'
      ? 'Your teacher application was not approved.'
      : 'The review team needs additional information for your teacher application.';
  const dashboardUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/dashboard.html?view=verification`;
  const safeName = String(fullName || 'SkillConnect member').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
  const safeNotes = String(notes || '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
  await transport.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'SkillConnect teacher application update',
    text: `${decision}${notes ? ` Review note: ${notes}` : ''} View your application: ${dashboardUrl}`,
    html: `<p>Hello ${safeName},</p><p>${decision}</p>${safeNotes ? `<p>Review note: ${safeNotes}</p>` : ''}<p><a href="${dashboardUrl}">View your application</a></p>`
  });
  return { sent: true };
};

export const sendPasswordResetEmail = async (email, token) => {
  const transport = getTransport();
  if (!transport) return { sent: false, reason: 'not_configured' };

  const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/reset-password.html?token=${encodeURIComponent(token)}`;
  await transport.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'Reset your SkillConnect password',
    text: `Reset your password using this one-time link: ${resetUrl}. The link expires in one hour.`,
    html: `<p>A password reset was requested for your SkillConnect account.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This one-time link expires in one hour. If you did not request a reset, ignore this email.</p>`
  });
  return { sent: true };
};
