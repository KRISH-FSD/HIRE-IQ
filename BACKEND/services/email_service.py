import os
import requests

def send_otp_email(email, otp_code):
    """
    Sends an OTP code to the requested email address using Resend API.
    Requires RESEND_API_KEY in .env.
    """
    api_key = os.environ.get("RESEND_API_KEY")
    # Onboarding email address for Resend free plan (works for test emails)
    sender_email = "onboarding@resend.dev"
    
    if not api_key or api_key == "re_your_api_key_here":
        print("⚠️ WARNING: RESEND_API_KEY is not set or is using placeholder!")
        print(f"   Simulating OTP for {email}: {otp_code}")
        return False

    subject = "Your HireIQ Verification Code"
    
    # HTML body for styled email
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: 'Inter', Arial, sans-serif; background-color: #f4f7f6; margin: 0; padding: 0;">
        <div style="max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);">
            <div style="background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%); padding: 30px 20px; text-align: center; color: #ffffff;">
                <h1 style="margin: 0; font-size: 24px; font-weight: 600; letter-spacing: 0.5px;">HireIQ Verification</h1>
            </div>
            <div style="padding: 40px 30px; color: #333333; text-align: center;">
                <p style="font-size: 16px; line-height: 1.5; margin-bottom: 24px; color: #555555; text-align: left;">Hello,</p>
                <p style="font-size: 16px; line-height: 1.5; margin-bottom: 24px; color: #555555; text-align: left;">Thank you for choosing HireIQ. Please use the following One-Time Password (OTP) to complete your verification process.</p>
                
                <div style="margin: 30px 0;">
                    <div style="display: inline-block; background-color: #f0f4f8; border: 2px dashed #2a5298; border-radius: 8px; padding: 15px 30px; font-size: 32px; font-weight: 700; color: #2a5298; letter-spacing: 4px;">{otp_code}</div>
                </div>
                
                <p style="font-size: 16px; line-height: 1.5; margin-bottom: 24px; color: #555555; text-align: left;">This code will expire in <strong>10 minutes</strong>.</p>
                <p style="font-size: 14px; color: #888888; margin-top: 30px; text-align: left;">If you did not request this verification, please ignore this email.</p>
            </div>
            <div style="background-color: #f9f9f9; padding: 20px; text-align: center; font-size: 13px; color: #888888; border-top: 1px solid #eeeeee;">
                &copy; 2026 HireIQ Team. All rights reserved.
            </div>
        </div>
    </body>
    </html>
    """
    
    print(f"📧 Sending via Resend to: {email}")
    
    try:
        response = requests.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": f"HireIQ <{sender_email}>",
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

