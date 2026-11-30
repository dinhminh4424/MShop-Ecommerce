import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

const sendMail = async ({
  email,
  subject,
  text,
}: {
  email: string;
  subject: string;
  text: string;
}) => {
  try {
    const res = await transporter.sendMail({
      from: `"Dinh Cong Minh" <${process.env.GMAIL_USER}>`,
      to: email,
      subject,
      text,
    });

    console.log("MESSAGE SENT:", res.messageId);

    return res;
  } catch (error) {
    console.error("SEND MAIL ERROR:", error);
    throw error;
  }
};

export default sendMail;
