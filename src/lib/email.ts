import { env } from './env'

/**
 * Send an email (stub implementation)
 * In development, logs to console. In production, should use Resend or similar.
 * @param to - Recipient email address
 * @param subject - Email subject
 * @param html - Email HTML content
 * @param text - Email plain text content (optional)
 */
export async function sendEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string
  subject: string
  html: string
  text?: string
}): Promise<void> {
  if (env.NODE_ENV === 'development') {
    console.log('📧 Email (dev mode):')
    console.log(`To: ${to}`)
    console.log(`Subject: ${subject}`)
    console.log(`Text: ${text || html}`)
    console.log('---')
    return
  }

  // TODO: Implement with Resend or similar email service
  // Example:
  // import { Resend } from 'resend'
  // const resend = new Resend(process.env.RESEND_API_KEY)
  // await resend.emails.send({
  //   from: 'noreply@example.com',
  //   to,
  //   subject,
  //   html,
  //   text,
  // })
  
  throw new Error('Email sending not implemented in production')
}
