import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  connectionTimeout: 10000, // 10 seconds connection timeout
  socketTimeout: 10000,     // 10 seconds socket timeout
});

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

      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || !adminEmail) {
        return res.status(500).json({
          success: false,
          message: 'Email service is not configured.',
        });
      }

      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: adminEmail,
        subject: 'New Contact information',
        html: `
             <h1>New Contact Us Form Submission</h1>
                <p><strong>Name:</strong> ${name}</p>
                <p><strong>User message</strong> ${message}</p>
                <p><strong>Email:</strong> ${email}</p>
                <p><strong>Branch:</strong> ${branch}</p>
                <p><strong>Year:</strong> ${year}</p>
                `
      };

      await transporter.sendMail(mailOptions);

      res.status(200).json({ success: true, message: 'Your message has been sent successfully!' });
    } catch(error) {
        console.error("Error sending email: ", error);
        res.status(500).json({ success: false, message: 'Failed to send message. Please try again later.' });
    }
};


export default handleContactRequest;
