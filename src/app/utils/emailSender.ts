import axios from "axios";
import config from "../config";
import logger from "./logger";

interface IEmailOptions {
  to: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
}

interface IEmailTemplate {
  title: string;
  message: string;
  buttonText?: string;
  buttonUrl?: string;
  additionalInfo?: string;
}

/**
 * Core email sending function using Brevo API
 */
const sendEmail = async (options: IEmailOptions): Promise<void> => {
  try {
    const response = await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      {
        sender: {
          email: config.brevo.sender_email,
          name: config.brevo.sender_name,
        },
        to: [{ email: options.to }],
        subject: options.subject,
        htmlContent: options.htmlContent,
        ...(options.textContent && { textContent: options.textContent }),
      },
      {
        headers: {
          "api-key": config.brevo.api_key,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        timeout: 10_000,
      }
    );

    logger.info(`Email sent successfully to ${options.to}`, {
      messageId: response.data.messageId,
      subject: options.subject,
    });
  } catch (error: any) {
    // Log detailed error information
    logger.error("Failed to send email via Brevo:", {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
      to: options.to,
      subject: options.subject,
      message: error.message,
    });

    // Extract meaningful error message
    const errorMessage =
      error.response?.data?.message ||
      error.response?.data?.code ||
      error.message ||
      "Failed to send email";

    throw new Error(`Email delivery failed: ${errorMessage}`);
  }
};

/**
 * Generate base email template with modern, responsive design
 */
const generateBaseTemplate = (content: string): string => {
  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta http-equiv="X-UA-Compatible" content="IE=edge">
        <title>Email from ${config.brevo.sender_name}</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333333;
            background-color: #f4f7fa;
            padding: 20px;
          }
          
          .email-wrapper {
            max-width: 600px;
            margin: 0 auto;
            background-color: #ffffff;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.07);
          }
          
          .email-header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: #ffffff;
            padding: 40px 30px;
            text-align: center;
          }
          
          .email-header h1 {
            font-size: 28px;
            font-weight: 700;
            margin: 0;
            letter-spacing: -0.5px;
          }
          
          .email-body {
            padding: 40px 30px;
          }
          
          .email-footer {
            background-color: #f8f9fa;
            padding: 30px;
            text-align: center;
            border-top: 1px solid #e9ecef;
          }
          
          .email-footer p {
            font-size: 13px;
            color: #6c757d;
            margin: 8px 0;
          }
          
          .email-footer a {
            color: #667eea;
            text-decoration: none;
          }
          
          .social-links {
            margin-top: 20px;
          }
          
          .social-links a {
            display: inline-block;
            margin: 0 8px;
            color: #6c757d;
            text-decoration: none;
            font-size: 14px;
          }
          
          /* Responsive */
          @media only screen and (max-width: 600px) {
            body {
              padding: 10px;
            }
            
            .email-header {
              padding: 30px 20px;
            }
            
            .email-header h1 {
              font-size: 24px;
            }
            
            .email-body {
              padding: 30px 20px;
            }
            
            .email-footer {
              padding: 20px;
            }
          }
        </style>
      </head>
      <body>
        <div class="email-wrapper">
          ${content}
          <div class="email-footer">
            <p><strong>This is an automated message.</strong> Please do not reply to this email.</p>
            <p>© ${new Date().getFullYear()} ${config.brevo.sender_name}. All rights reserved.</p>
          </div>
        </div>
      </body>
    </html>
  `;
};

/**
 * Generate custom email template with flexible content
 */
const generateCustomTemplate = (template: IEmailTemplate): string => {
  const buttonHtml = template.buttonText && template.buttonUrl
    ? `
      <div style="text-align: center; margin: 30px 0;">
        <a href="${template.buttonUrl}" 
           style="display: inline-block; 
                  padding: 14px 32px; 
                  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                  color: #ffffff; 
                  text-decoration: none; 
                  border-radius: 8px; 
                  font-weight: 600;
                  font-size: 16px;
                  box-shadow: 0 4px 6px rgba(102, 126, 234, 0.3);">
          ${template.buttonText}
        </a>
      </div>
    `
    : '';

  const additionalInfoHtml = template.additionalInfo
    ? `
      <div style="background-color: #f8f9fa; 
                  padding: 20px; 
                  border-left: 4px solid #667eea; 
                  border-radius: 6px; 
                  margin-top: 25px;">
        <p style="margin: 0; color: #495057; font-size: 14px; line-height: 1.6;">
          ${template.additionalInfo}
        </p>
      </div>
    `
    : '';

  const content = `
    <div class="email-header">
      <h1>${template.title}</h1>
    </div>
    <div class="email-body">
      <p style="font-size: 16px; color: #495057; margin-bottom: 20px; line-height: 1.7;">
        ${template.message}
      </p>
      ${buttonHtml}
      ${additionalInfoHtml}
    </div>
  `;

  return generateBaseTemplate(content);
};

/**
 * Generate OTP email template
 */
const generateOTPTemplate = (otp: string, type: string): string => {
  const subjects: Record<string, string> = {
    SIGNUP: "Verify Your Account",
    LOGIN: "Login Verification Code",
    FORGOT_PASSWORD: "Reset Your Password",
    CHANGE_PASSWORD: "Change Password Verification",
  };

  const messages: Record<string, string> = {
    SIGNUP: "Thank you for signing up! Please verify your email address to complete your registration.",
    LOGIN: "We received a login request for your account. Please use the code below to continue.",
    FORGOT_PASSWORD: "You've requested to reset your password. Use the verification code below to proceed.",
    CHANGE_PASSWORD: "You've requested to change your password. Please verify this action using the code below.",
  };

  const warnings: Record<string, string> = {
    SIGNUP: "If you didn't create an account, please ignore this email.",
    LOGIN: "If you didn't attempt to log in, please secure your account immediately.",
    FORGOT_PASSWORD: "If you didn't request a password reset, please ignore this email and ensure your account is secure.",
    CHANGE_PASSWORD: "If you didn't request a password change, please contact support immediately.",
  };

  const content = `
    <div class="email-header">
      <h1>${subjects[type] || "Verification Code"}</h1>
    </div>
    <div class="email-body">
      <p style="font-size: 16px; color: #495057; margin-bottom: 25px; line-height: 1.7;">
        ${messages[type] || "Your verification code is ready."}
      </p>
      
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                  color: #ffffff;
                  padding: 30px;
                  text-align: center;
                  font-size: 42px;
                  font-weight: 700;
                  letter-spacing: 12px;
                  border-radius: 12px;
                  margin: 30px 0;
                  box-shadow: 0 8px 16px rgba(102, 126, 234, 0.25);">
        ${otp}
      </div>
      
      <div style="background-color: #e8f4f8; 
                  padding: 20px; 
                  border-left: 4px solid #0891b2; 
                  border-radius: 6px; 
                  margin: 25px 0;">
        <p style="margin: 0; color: #0c4a6e; font-weight: 600; font-size: 14px;">
          ⏱️ This code expires in ${config.otp_expiry_minutes} minutes
        </p>
      </div>
      
      <p style="font-size: 15px; color: #6c757d; margin-top: 25px; line-height: 1.6;">
        Enter this code to complete your ${type.toLowerCase().replace(/_/g, " ")} process.
      </p>
      
      <div style="background-color: #fef2f2; 
                  padding: 20px; 
                  border-left: 4px solid #dc2626; 
                  border-radius: 6px; 
                  margin-top: 30px;">
        <p style="margin: 0; color: #991b1b; font-weight: 600; font-size: 14px;">
          ⚠️ ${warnings[type] || "If you didn't request this code, please ignore this email."}
        </p>
      </div>
    </div>
  `;

  return generateBaseTemplate(content);
};

/**
 * Generate plain text version of OTP email
 */
const generateOTPPlainText = (otp: string, type: string): string => {
  const subjects: Record<string, string> = {
    SIGNUP: "Verify Your Account",
    LOGIN: "Login Verification Code",
    FORGOT_PASSWORD: "Reset Your Password",
    CHANGE_PASSWORD: "Change Password Verification",
  };

  return `
${subjects[type] || "Verification Code"}

Your verification code is: ${otp}

This code expires in ${config.otp_expiry_minutes} minutes.

If you didn't request this code, please ignore this email.

---
${config.brevo.sender_name}
This is an automated message. Please do not reply.
  `.trim();
};

/**
 * Send OTP email with improved design and error handling
 */
export const sendOTPEmail = async (
  email: string,
  otp: string,
  type: string
): Promise<void> => {
  const subjects: Record<string, string> = {
    SIGNUP: "Verify Your Account",
    LOGIN: "Login Verification Code",
    FORGOT_PASSWORD: "Reset Your Password",
    CHANGE_PASSWORD: "Change Password Verification",
  };

  const htmlContent = generateOTPTemplate(otp, type);
  const textContent = generateOTPPlainText(otp, type);

  await sendEmail({
    to: email,
    subject: subjects[type] || "Verification Code",
    htmlContent,
    textContent,
  });
};

/**
 * Send welcome email after successful verification
 */
export const sendWelcomeEmail = async (
  email: string,
  name: string
): Promise<void> => {
  const htmlContent = generateCustomTemplate({
    title: "Welcome Aboard! 🎉",
    message: `Hi ${name},<br><br>Welcome to ${config.brevo.sender_name}! We're excited to have you on board. Your account has been successfully verified and you're all set to get started.`,
    buttonText: "Get Started",
    buttonUrl: config.client_url,
    additionalInfo: "If you have any questions or need assistance, our support team is here to help. Feel free to reach out anytime!",
  });

  await sendEmail({
    to: email,
    subject: `Welcome to ${config.brevo.sender_name}!`,
    htmlContent,
  });
};

/**
 * Send password reset confirmation email
 */
export const sendPasswordResetConfirmationEmail = async (
  email: string,
  name: string
): Promise<void> => {
  const htmlContent = generateCustomTemplate({
    title: "Password Reset Successful",
    message: `Hi ${name},<br><br>Your password has been successfully reset. You can now log in to your account using your new password.`,
    buttonText: "Log In",
    buttonUrl: `${config.client_url}/login`,
    additionalInfo: "If you didn't make this change or believe an unauthorized person has accessed your account, please contact our support team immediately.",
  });

  await sendEmail({
    to: email,
    subject: "Your Password Has Been Reset",
    htmlContent,
  });
};

/**
 * Send password change notification email
 */
export const sendPasswordChangeNotificationEmail = async (
  email: string,
  name: string
): Promise<void> => {
  const htmlContent = generateCustomTemplate({
    title: "Password Changed",
    message: `Hi ${name},<br><br>This is a confirmation that your account password was successfully changed. If you made this change, no further action is needed.`,
    additionalInfo: "⚠️ If you didn't change your password, your account may be compromised. Please contact our support team immediately to secure your account.",
  });

  await sendEmail({
    to: email,
    subject: "Your Password Has Been Changed",
    htmlContent,
  });
};

/**
 * Send account deletion confirmation email
 */
export const sendAccountDeletionEmail = async (
  email: string,
  name: string
): Promise<void> => {
  const htmlContent = generateCustomTemplate({
    title: "Account Deleted",
    message: `Hi ${name},<br><br>We're sorry to see you go. Your account has been successfully deleted from our system. All your data has been removed in accordance with our privacy policy.`,
    additionalInfo: "If you deleted your account by mistake, please contact our support team within 30 days to discuss recovery options.",
  });

  await sendEmail({
    to: email,
    subject: "Your Account Has Been Deleted",
    htmlContent,
  });
};

/**
 * Send generic notification email
 */
export const sendNotificationEmail = async (
  email: string,
  subject: string,
  template: IEmailTemplate
): Promise<void> => {
  const htmlContent = generateCustomTemplate(template);

  await sendEmail({
    to: email,
    subject,
    htmlContent,
  });
};

export default sendEmail;