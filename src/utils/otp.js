import { randomInt } from "node:crypto";

// Generate 6-digit OTP
export function generateOtp() {
  return randomInt(100000, 1000000).toString();
}

// Escape HTML characters
function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

// OTP Email HTML Template
function createOtpEmailHtml(name, otp, expiry) {
  const safeName = escapeHtml(name);

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Email Verification</title>
  </head>

  <body style="
    margin: 0;
    padding: 0;
    background-color: #f3f4f6;
    font-family: Arial, Helvetica, sans-serif;
  ">

    <table width="100%" cellpadding="0" cellspacing="0"
      style="padding: 40px 15px;">

      <tr>
        <td align="center">

          <table width="100%" cellpadding="0" cellspacing="0"
            style="
              max-width: 480px;
              background-color: #ffffff;
              border-radius: 16px;
              overflow: hidden;
            ">

            <tr>
              <td style="
                background-color: #111827;
                padding: 30px;
                text-align: center;
              ">
                <h1 style="
                  color: #ffffff;
                  margin: 0;
                  font-size: 25px;
                  letter-spacing: 1px;
                ">
                  YouTube Auth
                </h1>

                <p style="
                  color: #9ca3af;
                  margin: 10px 0 0;
                  font-size: 13px;
                ">
                  Secure Account Verification
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding: 35px 30px;">

                <h2 style="
                  color: #111827;
                  font-size: 22px;
                  margin-top: 0;
                ">
                  Verify your email address
                </h2>

                <p style="
                  color: #4b5563;
                  font-size: 15px;
                  line-height: 1.7;
                ">
                  Hello ${safeName},
                  <br><br>
                  Thank you for creating an account.
                  Use the verification code below to
                  complete your registration.
                </p>

                <div style="
                  background-color: #f3f4f6;
                  border: 1px dashed #9ca3af;
                  border-radius: 12px;
                  padding: 22px;
                  text-align: center;
                  margin: 25px 0;
                ">

                  <p style="
                    color: #6b7280;
                    font-size: 12px;
                    margin: 0 0 12px;
                    letter-spacing: 2px;
                  ">
                    YOUR VERIFICATION CODE
                  </p>

                  <h1 style="
                    color: #111827;
                    font-size: 34px;
                    letter-spacing: 10px;
                    margin: 0;
                  ">
                    ${otp}
                  </h1>

                </div>

                <p style="
                  color: #6b7280;
                  font-size: 13px;
                  line-height: 1.6;
                ">
                  This code will expire in
                  <strong>${expiry} minutes</strong>.
                  Please do not share this code with anyone.
                </p>

                <p style="
                  color: #4b5563;
                  font-size: 14px;
                  margin-top: 30px;
                ">
                  If you didn't create this account,
                  you can safely ignore this email.
                </p>

              </td>
            </tr>

            <tr>
              <td style="
                background-color: #f9fafb;
                padding: 22px;
                text-align: center;
              ">
                <p style="
                  color: #9ca3af;
                  font-size: 12px;
                  margin: 0;
                ">
                  © ${new Date().getFullYear()} YouTube Auth.
                  All rights reserved.
                </p>
              </td>
            </tr>

          </table>

        </td>
      </tr>
    </table>

  </body>
  </html>
  `;
}

// Send OTP Email using Brevo
export async function sendOtpEmail({ email, name, otp }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME;

  if (!apiKey || !senderEmail || !senderName) {
    throw new Error("Brevo environment variables are missing");
  }

  if (!/^\d{6}$/.test(String(otp))) {
    throw new Error("OTP must be a 6-digit number");
  }

  const expiry = Number(process.env.OTP_EXPIRATION_MINUTES || 5);

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",

    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },

    body: JSON.stringify({
      sender: {
        name: senderName,
        email: senderEmail,
      },

      to: [
        {
          email,
          name: name || "User",
        },
      ],

      subject: "Verify Your Email Address",

      htmlContent: createOtpEmailHtml(name || "there", otp, expiry),
    }),
  });

  const responseText = await response.text();

  let result;

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch {
    result = { message: responseText };
  }

  if (!response.ok) {
    throw new Error(
      `Brevo API Error (${response.status}): ${result.message || responseText}`,
    );
  }

  return result;
}
