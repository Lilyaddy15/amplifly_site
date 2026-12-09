// Employer / workplace pilot inquiries from /enterprise/.
// Each inquiry is stored in Supabase (enterprise_inquiries), added to the "Employer inquiries"
// Resend audience for follow-up about pilots and volume access, forwarded to hello@amplifly.me so
// it can be answered by reply, and acknowledged to the sender.
const { supabaseInsert, resendAddContact, resendSend, escapeHtml, emailShell, p } = require('../lib/lists');

const INBOX = 'hello@amplifly.me';
const THANKS = '/enterprise-thanks';

const clip = (s, n) => (s || '').toString().trim().slice(0, n) || null;

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const params = new URLSearchParams(event.body || '');

  // Honeypot: the "website" field is hidden from people; anything in it is a bot.
  if (params.get('website')) {
    return { statusCode: 302, headers: { Location: THANKS }, body: '' };
  }

  const inquiry = {
    name: clip(params.get('name'), 200),
    email: (params.get('email') || '').trim().toLowerCase().slice(0, 320) || null,
    organization: clip(params.get('organization'), 200),
    role: clip(params.get('role'), 200),
    cohort_size: clip(params.get('cohort_size'), 50),
    interest: clip(params.get('interest'), 50),
    message: clip(params.get('message'), 4000),
  };
  const meta = {
    ip: (event.headers['x-forwarded-for'] || '').split(',')[0].trim() || null,
    user_agent: event.headers['user-agent'] || null,
    referrer: event.headers['referer'] || null,
  };

  if (!inquiry.email || !inquiry.organization) {
    return { statusCode: 302, headers: { Location: THANKS }, body: '' };
  }

  const firstName = inquiry.name ? inquiry.name.split(' ')[0] : null;
  await supabaseInsert('enterprise_inquiries', { ...inquiry, ...meta });
  await resendAddContact('employers', inquiry.email, firstName);

  // Forward to the inbox, with reply-to set so answering the email answers the person.
  const rows = [
    ['Name', inquiry.name],
    ['Email', inquiry.email],
    ['Organization', inquiry.organization],
    ['Role', inquiry.role],
    ['Cohort size', inquiry.cohort_size],
    ['Interested in', inquiry.interest],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#6093D4;font-size:13px;text-transform:uppercase;letter-spacing:.1em;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:6px 0;color:#ffffff;font-size:16px">${escapeHtml(v)}</td></tr>`)
    .join('');
  const message = inquiry.message
    ? p(escapeHtml(inquiry.message).replace(/\n/g, '<br>'))
    : p('<em style="color:#ADC9E9">No message.</em>');
  await resendSend(
    INBOX,
    `Workplace pilot inquiry: ${inquiry.organization}`,
    emailShell({
      eyebrow: 'Enterprise inquiry',
      title: escapeHtml(inquiry.organization),
      intro: `From the employer page on amplifly.me.`,
      body: `<table cellpadding="0" cellspacing="0" style="margin:0 0 20px">${rows}</table>${message}`,
      next: ['Reply to this email to answer them directly.', 'The inquiry is stored in Supabase (enterprise_inquiries) and the contact is in the "Employer inquiries" audience on Resend.'],
    }),
    { replyTo: inquiry.email },
  );

  // Acknowledge to the sender.
  await resendSend(
    inquiry.email,
    'Thanks for getting in touch about an Amplifly pilot',
    emailShell({
      eyebrow: 'Amplifly for employers',
      title: 'Got it.',
      intro: "We'll be in touch within two business days.",
      body: p(firstName ? `Hi ${escapeHtml(firstName)},` : 'Hi there,')
        + p(`Thanks for telling us about ${escapeHtml(inquiry.organization)}. A person, not a sequence, will reply with a straight answer about whether a pilot makes sense and what it would involve.`)
        + p('Until then, <a href="https://amplifly.me/about/" style="color:#6093D4;text-decoration:none;font-weight:600;">the About page</a> explains what each part of the app is and where people\'s data lives.'),
      next: [
        'We reply within two business days.',
        'Pilots are paid and scoped to your program. If one goes well, the next step is volume access for your employees.',
        'Pilots run on the same app anyone can download, with the same privacy: your organization never sees anyone\'s data.',
        'Anything to add in the meantime? Just reply to this email.',
      ],
    }),
  );

  return { statusCode: 302, headers: { Location: THANKS }, body: '' };
};
