import { sendEmail } from '../utils/emailService.js';
import dotenv from 'dotenv';
dotenv.config();

const handleContactRequest = async(req, res) => {
    try {
      const {name, message, email, branch, year} = req.body;

      if (!name || !message || !email || !branch || !year) {
        return res.status(400).json({
          success: false,
          message: 'Please fill all contact form fields.',
        });
      }

      const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;

      const { EMAIL_USER, GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN } = process.env;
      if (!EMAIL_USER || !GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN || !adminEmail) {
        return res.status(500).json({
          success: false,
          message: 'Email service is not configured.',
        });
      }

      const htmlContent = `
        <h1>New Contact Us Form Submission</h1>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>User message:</strong> ${message}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Branch:</strong> ${branch}</p>
        <p><strong>Year:</strong> ${year}</p>
      `;

      await sendEmail({
        to: adminEmail,
        subject: 'New Contact information',
        html: htmlContent
      });

      res.status(200).json({ success: true, message: 'Your message has been sent successfully!' });
    } catch(error) {
        console.error("Error sending email: ", error);
        res.status(500).json({ success: false, message: 'Failed to send message. Please try again later.' });
    }
};


export default handleContactRequest;
