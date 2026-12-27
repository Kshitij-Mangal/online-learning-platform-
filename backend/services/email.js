const { Resend } = require('resend');

// Initialize Resend with YOUR API key

const resend = new Resend({
  apiKey: process.env.RESEND_API_KEY
});

// Your email address (where all test emails will go)
const YOUR_EMAIL = 'kshitij02mangal@gmail.com';

async function sendWelcomeEmail(userEmail, userName) {
  try {
    // For now, send to YOUR email for testing
    // When you verify a domain, you can send to any email
    const { data, error } = await resend.emails.send({
      from: 'onboarding@resend.dev',
      to: [YOUR_EMAIL], // Sending to YOUR email only (Resend free restriction)
      subject: `🎉 NEW USER REGISTERED: ${userName} (${userEmail})`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="margin: 0; padding: 0; font-family: 'Inter', Arial, sans-serif; background: linear-gradient(135deg, #0a0a1a 0%, #1a1a2e 100%);">
          <div style="max-width: 600px; margin: 0 auto; background: #0a0a1a; border-radius: 24px; overflow: hidden; border: 1px solid rgba(139, 92, 246, 0.3);">
            
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #8b5cf6, #6d28d9); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0; font-size: 32px;">GSAP<span style="font-size: 20px;">®</span></h1>
              <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">New User Registration Alert</p>
            </div>
            
            <!-- Content -->
            <div style="padding: 30px; color: #ffffff;">
              <h2 style="color: #a78bfa; margin-top: 0;">🎉 New User Joined!</h2>
              
              <div style="background: rgba(139, 92, 246, 0.15); border-radius: 16px; padding: 20px; margin: 25px 0;">
                <h3 style="color: #c4b5fd; margin-top: 0;">📝 User Details:</h3>
                <ul style="margin: 10px 0; padding-left: 20px; line-height: 1.8;">
                  <li><strong>Name:</strong> ${userName}</li>
                  <li><strong>Email:</strong> ${userEmail}</li>
                  <li><strong>Registered:</strong> ${new Date().toLocaleString()}</li>
                </ul>
              </div>
              
              <div style="background: rgba(139, 92, 246, 0.1); border-radius: 12px; padding: 15px; margin-top: 20px;">
                <p style="margin: 0; font-size: 14px; color: #9ca3af; text-align: center;">
                  💡 This is a test email. To send real emails to users, verify a domain at <strong>resend.com/domains</strong>
                </p>
              </div>
            </div>
            
            <!-- Footer -->
            <div style="border-top: 1px solid rgba(255,255,255,0.1); padding: 20px; text-align: center; font-size: 12px; color: #6c7283;">
              <p>© 2024 GSAP Learning Platform</p>
            </div>
          </div>
        </body>
        </html>
      `
    });
    
    if (error) {
      console.error('❌ Resend error:', error);
      return false;
    }
    
    console.log('✅ Registration notification sent to admin:', YOUR_EMAIL);
    console.log('📧 Email ID:', data?.id);
    return true;
    
  } catch (error) {
    console.error('❌ Email sending failed:', error.message);
    return false;
  }
}

// Progress email - also sends to your email for testing
async function sendProgressEmail(userEmail, userName, progress) {
  try {
    const { data, error } = await resend.emails.send({
      from: 'onboarding@resend.dev',
      to: [YOUR_EMAIL],
      subject: `📊 PROGRESS UPDATE: ${userName} reached ${progress}%`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
        </head>
        <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background: #0a0a1a;">
          <div style="max-width: 600px; margin: 0 auto; background: #0a0a1a; border-radius: 24px; overflow: hidden; border: 1px solid rgba(139, 92, 246, 0.3);">
            
            <div style="background: linear-gradient(135deg, #8b5cf6, #6d28d9); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Progress Update! 📊</h1>
            </div>
            
            <div style="padding: 30px; color: white;">
              <h2 style="color: #a78bfa;">User Progress Update</h2>
              
              <div style="background: rgba(139, 92, 246, 0.15); border-radius: 16px; padding: 20px; margin: 20px 0;">
                <p><strong>👤 User:</strong> ${userName} (${userEmail})</p>
                <p><strong>📈 Progress:</strong> ${progress}% Complete</p>
                
                <div style="background: #2a2a4a; border-radius: 10px; padding: 5px; margin: 15px 0;">
                  <div style="background: linear-gradient(90deg, #8b5cf6, #ec4899); width: ${progress}%; height: 12px; border-radius: 8px;"></div>
                </div>
                
                ${progress >= 80 ? '<p style="color: #10b981;">🎉 User is now ELIGIBLE for certificate!</p>' : ''}
              </div>
            </div>
            
            <div style="border-top: 1px solid rgba(255,255,255,0.1); padding: 20px; text-align: center; font-size: 12px; color: #6c7283;">
              <p>© 2024 GSAP Learning Platform</p>
            </div>
          </div>
        </body>
        </html>
      `
    });
    
    if (error) {
      console.error('❌ Progress email error:', error);
      return false;
    }
    
    console.log('✅ Progress notification sent to admin');
    return true;
    
  } catch (error) {
    console.error('❌ Progress email failed:', error.message);
    return false;
  }
}

// Verification email - sent on signup, must be clicked before login is allowed
async function sendVerificationEmail(userEmail, userName, token) {
  const verifyUrl = `http://localhost:3000/api/auth/verify-email?token=${token}`;

  try {
    const { data, error } = await resend.emails.send({
      from: 'onboarding@resend.dev',
      to: [YOUR_EMAIL], // Free tier limit — will go to real userEmail once a domain is verified
      subject: `Verify your email — GSAP Learning`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
        </head>
        <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background: #0a0a1a;">
          <div style="max-width: 600px; margin: 0 auto; background: #0a0a1a; border-radius: 24px; overflow: hidden; border: 1px solid rgba(139, 92, 246, 0.3);">
            
            <div style="background: linear-gradient(135deg, #8b5cf6, #6d28d9); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Verify Your Email</h1>
            </div>
            
            <div style="padding: 30px; color: white;">
              <p>Hi ${userName},</p>
              <p>Intended recipient: <strong>${userEmail}</strong></p>
              <p>Click below to verify your email and activate your account:</p>
              <p style="text-align: center; margin: 30px 0;">
                <a href="${verifyUrl}" style="background: linear-gradient(135deg, #8b5cf6, #6d28d9); color: white; padding: 14px 32px; border-radius: 40px; text-decoration: none; font-weight: 600;">Verify Email</a>
              </p>
              <p style="color: #9ca3af; font-size: 13px;">If the button doesn't work, copy this link: ${verifyUrl}</p>
            </div>

            <div style="border-top: 1px solid rgba(255,255,255,0.1); padding: 20px; text-align: center; font-size: 12px; color: #6c7283;">
              <p>© 2024 GSAP Learning Platform</p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      console.error('❌ Verification email error:', error);
      return false;
    }
    console.log('✅ Verification email sent (to admin inbox — free tier)');
    return true;
  } catch (error) {
    console.error('❌ Verification email failed:', error.message);
    return false;
  }
}

module.exports = { sendWelcomeEmail, sendProgressEmail, sendVerificationEmail };