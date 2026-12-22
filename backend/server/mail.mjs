// Sends emails through Brevo's web API. (Render's free plan blocks the usual email ports, but not this.)
// Without BREVO_API_KEY and MAIL_FROM nothing is sent, and Grab staff copy the invite link themselves.
const { BREVO_API_KEY: KEY, MAIL_FROM: FROM, MAIL_URL = 'https://api.brevo.com/v3/smtp/email' } = process.env

export const mailReady = !!(KEY && FROM)
if (!mailReady) console.log('Emails are off: set BREVO_API_KEY and MAIL_FROM to send invites by email.')

const html = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Emails a new partner its invite link. True when the email service took it. */
export async function sendInvite({ name, contact, email, invite }) {
  const link = `${process.env.PUBLIC_URL.replace(/\/$/, '')}/partner/invite/${encodeURIComponent(invite.token)}`
  const until = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'Asia/Phnom_Penh' }).format(new Date(invite.expires))
  const hello = `Hello ${contact},`
  const why = `Grab added ${name} as an EV partner. Open this link and choose a password to start.`
  const end = `The link works until ${until}. If you did not expect this email, you can ignore it.`
  try {
    const r = await fetch(MAIL_URL, {
      method: 'POST',
      headers: { 'api-key': KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Grab EV Partners', email: FROM },
        to: [{ email, name: contact }],
        subject: 'Your link to join Grab EV Partners',
        textContent: [hello, why, link, end].join('\n\n'),
        htmlContent: `<div style="font:16px/1.5 Arial,sans-serif;color:#1c1c1c;max-width:480px">
<p>${html(hello)}</p>
<p>${html(why)}</p>
<p><a href="${html(link)}" style="display:inline-block;background:#00804a;color:#fff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:24px">Open the link</a></p>
<p style="color:#5c5c5c;font-size:14px">${html(end)}</p>
</div>`,
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (r.ok) return true
    console.error(`Invite email not sent (${r.status}):`, (await r.text()).slice(0, 300))
  } catch (e) {
    console.error('Invite email not sent:', e.message)
  }
  return false
}
