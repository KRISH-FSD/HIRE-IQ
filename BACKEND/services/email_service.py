import os
import requests

def send_otp_email(email, otp_code):
    """
    Sends a styled OTP verification email via Resend API.
    Requires RESEND_API_KEY in .env.
    """
    api_key = os.environ.get("RESEND_API_KEY")
    sender_email = "onboarding@resend.dev"

    if not api_key or api_key == "re_your_api_key_here":
        print("⚠️ WARNING: RESEND_API_KEY is not set or is using placeholder!")
        print(f"   Simulating OTP for {email}: {otp_code}")
        return False

    subject = "Your Hire Gen-Z AI Verification Code"

    # OTP digits split for individual box rendering
    digits = list(otp_code)
    digit_boxes = "".join([
        f'<span style="display:inline-block;width:48px;height:56px;line-height:56px;'
        f'text-align:center;font-size:28px;font-weight:800;color:#6c47ff;'
        f'background:#f3f0ff;border-radius:10px;margin:0 4px;'
        f'border:2px solid #d4c8ff;letter-spacing:0;">{d}</span>'
        for d in digits
    ])

    html_body = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Hire Gen-Z AI — Verify Your Account</title>
</head>
<body style="margin:0;padding:0;background-color:#0f0f1a;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
    <tr>
      <td align="center" style="padding:48px 16px;">
        <table width="580" cellpadding="0" cellspacing="0" role="presentation"
               style="background:#1a1a2e;border-radius:20px;overflow:hidden;
                      box-shadow:0 0 60px rgba(108,71,255,0.25);">

          <!-- ── Header ── -->
          <tr>
            <td style="background:linear-gradient(135deg,#6c47ff 0%,#a855f7 50%,#ec4899 100%);
                        padding:36px 40px;text-align:center;">
              <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;letter-spacing:3px;
                         color:rgba(255,255,255,0.7);text-transform:uppercase;">Powered by AI</p>
              <h1 style="margin:0;font-size:32px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                Hire Gen-Z AI
              </h1>
              <p style="margin:8px 0 0 0;font-size:13px;color:rgba(255,255,255,0.8);font-weight:400;">
                Next-Gen Career Intelligence Platform
              </p>
            </td>
          </tr>

          <!-- ── Icon Banner ── -->
          <tr>
            <td style="background:#16213e;padding:28px 40px 0;text-align:center;">
              <div style="display:inline-block;width:64px;height:64px;line-height:64px;
                          border-radius:50%;background:linear-gradient(135deg,#6c47ff,#ec4899);
                          font-size:28px;color:#fff;text-align:center;">&#x1F512;</div>
              <h2 style="margin:16px 0 4px;font-size:22px;font-weight:800;color:#ffffff;">
                Verify Your Account
              </h2>
              <p style="margin:0;font-size:14px;color:#8b8fa8;">
                One step away from your AI-powered career journey
              </p>
            </td>
          </tr>

          <!-- ── Body ── -->
          <tr>
            <td style="background:#16213e;padding:28px 40px 36px;">

              <p style="font-size:15px;color:#c4c8e8;line-height:1.7;margin:0 0 20px;">
                Hi there,
              </p>
              <p style="font-size:15px;color:#c4c8e8;line-height:1.7;margin:0 0 28px;">
                We received a request to create your <strong style="color:#ffffff;">Hire Gen-Z AI</strong> account.
                Use the verification code below to complete your registration. This code is valid for
                <strong style="color:#a78bfa;">10 minutes</strong> and can only be used once.
              </p>

              <!-- ── OTP Box ── -->
              <div style="text-align:center;margin:36px 0;">
                <p style="margin:0 0 16px;font-size:11px;font-weight:700;letter-spacing:2.5px;
                           color:#6c47ff;text-transform:uppercase;">Your One-Time Code</p>
                <div style="background:#0f0f1a;border-radius:16px;padding:28px 20px;
                             border:1px solid rgba(108,71,255,0.3);display:inline-block;">
                  {digit_boxes}
                </div>
                <p style="margin:16px 0 0;font-size:12px;color:#5a5f7a;">
                  Enter this code exactly as shown — do not share it with anyone.
                </p>
              </div>

              <!-- ── Security Notice ── -->
              <div style="background:rgba(108,71,255,0.08);border-left:3px solid #6c47ff;
                           border-radius:0 10px 10px 0;padding:16px 20px;margin:0 0 24px;">
                <p style="margin:0;font-size:13px;color:#a78bfa;font-weight:600;">🛡️ Security Notice</p>
                <p style="margin:6px 0 0;font-size:13px;color:#8b8fa8;line-height:1.6;">
                  <strong style="color:#c4c8e8;">Hire Gen-Z AI will never ask for your password or this code via phone or chat.</strong>
                  If you did not request this, please ignore this email — your account is safe.
                </p>
              </div>

              <!-- ── What's Next ── -->
              <div style="background:#1a1a2e;border-radius:12px;padding:20px 24px;border:1px solid #2a2a4a;">
                <p style="margin:0 0 12px;font-size:13px;font-weight:700;color:#ffffff;">
                  ✨ What you can do with Hire Gen-Z AI
                </p>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding:5px 0;font-size:13px;color:#8b8fa8;">🎯&nbsp;&nbsp;AI-powered mock interviews with real-time feedback</td>
                  </tr>
                  <tr>
                    <td style="padding:5px 0;font-size:13px;color:#8b8fa8;">📄&nbsp;&nbsp;ATS resume scoring against job descriptions</td>
                  </tr>
                  <tr>
                    <td style="padding:5px 0;font-size:13px;color:#8b8fa8;">🗺️&nbsp;&nbsp;Personalised career roadmaps powered by Gemini AI</td>
                  </tr>
                </table>
              </div>

            </td>
          </tr>

          <!-- ── Footer ── -->
          <tr>
            <td style="background:#0f0f1a;padding:24px 40px;text-align:center;
                        border-top:1px solid #2a2a4a;">
              <p style="margin:0 0 6px;font-size:12px;color:#5a5f7a;">
                This is an automated message from <strong style="color:#6c47ff;">Hire Gen-Z AI</strong>.
                Please do not reply to this email.
              </p>
              <p style="margin:0;font-size:11px;color:#3d3f5a;">
                &copy; 2026 Hire Gen-Z AI. All rights reserved. &nbsp;|&nbsp; Made with ❤️ for the next generation.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    print(f"📧 Sending Hire Gen-Z AI OTP email via Resend to: {email}")

    try:
        response = requests.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": f"Hire Gen-Z AI <{sender_email}>",
                "to": [email],
                "subject": subject,
                "html": html_body,
            }
        )

        if response.status_code in [200, 201]:
            print(f"✅ OTP email sent successfully to {email}")
            return True
        else:
            print(f"❌ Resend API Error ({response.status_code}): {response.text}")
            return False

    except Exception as e:
        print(f"❌ Failed to send email via Resend: {str(e)}")
        return False
