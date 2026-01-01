/*
SMTP test script using nodemailer.
Usage (example):
  SMTP_HOST=smtp.gmail.com SMTP_PORT=587 SMTP_USER=you@gmail.com SMTP_PASS=<app-password> FROM="IskoMarket <you@gmail.com>" TO=recipient@example.com node scripts/test_smtp.js

This helps verify that the SMTP credentials actually work from your environment.
*/

const nodemailer = require('nodemailer')

async function main() {
  const host = process.env.SMTP_HOST
  const port = process.env.SMTP_PORT || 587
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  const from = process.env.FROM || (user)
  const to = process.env.TO

  if (!host || !user || !pass || !to) {
    console.error('Missing env vars. Required: SMTP_HOST, SMTP_USER, SMTP_PASS, TO')
    process.exit(1)
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Number(port) === 465, // true for 465, false for 587
    auth: { user, pass },
  })

  try {
    await transporter.verify()
    console.log('✅ SMTP verification succeeded')
  } catch (err) {
    console.error('❌ SMTP verification failed', err)
    process.exit(2)
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject: 'IskoMarket — SMTP test',
      text: 'This is a test email from IskoMarket to verify SMTP settings.',
    })
    console.log('✅ Test email sent. MessageId:', info.messageId)
  } catch (err) {
    console.error('❌ Failed to send test email', err)
    process.exit(3)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(99)
})
