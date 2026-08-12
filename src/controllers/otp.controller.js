import OTP from '../models/OTP/otp.model.js';
import { sendEmail } from '../utils/emailService.js';

/**
 * @desc Generate and send OTP via Gmail API. Save/upsert it in database.
 * @route POST /api/users/send-otp
 * @access Public
 */
export const sendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required.',
      });
    }

    // Basic email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    // Generate 6-digit numeric OTP code
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Store OTP in database (overwrite/upsert existing for this email)
    await OTP.findOneAndUpdate(
      { email },
      { otp, createdAt: new Date() },
      { upsert: true, new: true }
    );

    console.log(`[OTPController] Generated OTP ${otp} for email ${email}`);

    // Construct the HTML body for the email
    const htmlContent = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 500px; margin: auto; padding: 30px; border: 1px solid #e0e0e0; border-radius: 12px; background-color: #ffffff; box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #1a73e8; margin: 0; font-size: 24px; font-weight: 700;">Verification Code</h2>
          <p style="color: #5f6368; font-size: 14px; margin-top: 5px;">Developer Students Club</p>
        </div>
        <hr style="border: none; border-top: 1px solid #f1f3f4; margin: 20px 0;" />
        <p style="color: #3c4043; font-size: 16px; line-height: 1.5; margin-bottom: 20px;">
          Hello,
        </p>
        <p style="color: #3c4043; font-size: 16px; line-height: 1.5; margin-bottom: 25px;">
          Please use the following One-Time Password (OTP) to complete your verification process. This OTP is valid for <strong>5 minutes</strong>:
        </p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-family: monospace; font-size: 36px; font-weight: 700; letter-spacing: 6px; color: #1a73e8; background-color: #f1f3f4; border: 1px solid #dadce0; padding: 12px 24px; border-radius: 8px; display: inline-block;">${otp}</span>
        </div>
        <p style="color: #d93025; font-size: 13px; line-height: 1.4; margin-bottom: 20px; font-style: italic;">
          If you did not request this code, please ignore this email. Do not share this code with anyone.
        </p>
        <hr style="border: none; border-top: 1px solid #f1f3f4; margin: 20px 0;" />
        <div style="text-align: center;">
          <p style="color: #70757a; font-size: 12px; margin: 0;">This email was sent from an automated service.</p>
        </div>
      </div>
    `;

    // Send the email using direct Gmail REST API
    await sendEmail({
      to: email,
      subject: 'Your One-Time Password (OTP) Verification Code',
      html: htmlContent,
    });

    return res.status(200).json({
      success: true,
      message: 'OTP has been successfully sent to your email.',
    });
  } catch (error) {
    console.error('[OTPController] Error sending OTP:', error.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again later.',
    });
  }
};

/**
 * @desc Verify OTP code from database.
 * @route POST /api/users/verify-otp
 * @access Public
 */
export const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Both email and OTP code are required.',
      });
    }

    // Retrieve OTP record
    const otpRecord = await OTP.findOne({ email });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired or is invalid. Please request a new code.',
      });
    }

    // Check match
    if (otpRecord.otp !== otp.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code. Please try again.',
      });
    }

    // Delete the verified OTP record
    await OTP.deleteOne({ _id: otpRecord._id });

    console.log(`[OTPController] OTP successfully verified for email ${email}`);

    return res.status(200).json({
      success: true,
      message: 'Email address verified successfully.',
    });
  } catch (error) {
    console.error('[OTPController] Error verifying OTP:', error.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify code. Please try again later.',
    });
  }
};
