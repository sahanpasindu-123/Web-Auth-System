import { env } from "../config/env.js";
import AppError from "./AppError.js";

let transporterPromise;

// 📌 Email config
const getEmailConfig = () => ({
  user: env.EMAIL_USER,
  pass: env.EMAIL_PASS,
  from: env.EMAIL_FROM || env.EMAIL_USER,
});

// 📌 Load nodemailer safely
const getNodemailer = async () => {
  try {
    const module = await import("nodemailer");
    return module.default;
  } catch (error) {
    const dependencyError = new AppError(
      'Nodemailer is not installed. Run "npm install nodemailer"',
      500,
      "EMAIL_DEPENDENCY_MISSING"
    );
    dependencyError.cause = error;
    throw dependencyError;
  }
};

// 📌 Create transporter (singleton)
const createTransport = async () => {
  if (transporterPromise) return transporterPromise;

  const nodemailer = await getNodemailer();
  const emailConfig = getEmailConfig();

  transporterPromise = Promise.resolve(
    env.SMTP_HOST
      ? nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_SECURE,
          auth: {
            user: emailConfig.user,
            pass: emailConfig.pass,
          },
        })
      : nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: emailConfig.user,
            pass: emailConfig.pass,
          },
        })
  );

  return transporterPromise;
};

// ✅ MAIN FIXED FUNCTION
const sendEmail = async ({ to, subject, text, html }) => {
  try {
    const { from } = getEmailConfig();

    // 🔥 TERMINAL LOG
    console.log("\n📧 ===== EMAIL DEBUG =====");
    console.log("To:", to);
    console.log("Subject:", subject);
    console.log("Content:", text);
    console.log("=========================\n");

    const transporter = await createTransport();

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });

    console.log("✅ Email sent successfully:", info.response);
  } catch (error) {
    console.error("❌ Email sending failed:");
    console.error(error);
  }
};

// 📌 UI Template
const renderShell = ({ title, intro, code, expiresInMinutes }) => `
  <div style="max-width: 560px; margin: 0 auto; padding: 32px; border-radius: 24px; background: linear-gradient(145deg, #06141d, #0e2432); color: #e2e8f0; font-family: Arial, sans-serif;">
    <p style="margin: 0 0 12px; font-size: 12px; letter-spacing: 0.35em; text-transform: uppercase; color: #67e8f9;">Door Lock Access</p>
    <h2 style="margin: 0 0 12px; font-size: 28px; color: #f8fafc;">${title}</h2>
    <p style="margin: 0 0 20px; color: #cbd5e1; line-height: 1.6;">${intro}</p>
    <p style="margin: 0 0 18px; font-size: 30px; font-weight: bold; letter-spacing: 8px; color: #f8fafc;">${code}</p>
    <p style="margin: 0; color: #94a3b8; line-height: 1.6;">This code expires in ${expiresInMinutes} minutes.</p>
  </div>
`;

// 📌 Verification Email
export const sendVerificationEmail = async ({
  to,
  name,
  code,
  expiresInMinutes,
}) => {
  const recipientName = name?.trim() || "there";

  await sendEmail({
    to,
    subject: "Verify your email address",
    text: `Hello ${recipientName}, your email verification code is ${code}. It expires in ${expiresInMinutes} minutes.`,
    html: renderShell({
      title: "Verify your email",
      intro: `Hello ${recipientName}, use the code below to activate your Door Lock account and complete signup.`,
      code,
      expiresInMinutes,
    }),
  });
};

// 📌 Password Reset Email
export const sendPasswordResetEmail = async ({
  to,
  name,
  code,
  expiresInMinutes,
}) => {
  const recipientName = name?.trim() || "there";

  await sendEmail({
    to,
    subject: "Your password reset code",
    text: `Hello ${recipientName}, your password reset code is ${code}. It expires in ${expiresInMinutes} minutes.`,
    html: renderShell({
      title: "Reset your password",
      intro: `Hello ${recipientName}, use the code below to continue your secure password reset request.`,
      code,
      expiresInMinutes,
    }),
  });
};