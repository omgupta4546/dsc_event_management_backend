import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465, // or 587
  secure: true, // true for 465, false for 587
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const handleContactRequest = async(req, res) => {
    try {
      const {name, message, email, branch, year} = req.body;

      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: process.env.ADMIN_EMAIL,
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
