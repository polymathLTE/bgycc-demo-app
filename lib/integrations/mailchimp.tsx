interface MailchimpConfig {
  apiKey: string
  serverPrefix: string
  listId: string
}

interface EmailTemplate {
  subject: string
  html: string
  text: string
}

export class MailchimpService {
  private config: MailchimpConfig
  private baseUrl: string

  constructor(config: MailchimpConfig) {
    this.config = config
    this.baseUrl = `https://${config.serverPrefix}.api.mailchimp.com/3.0`
  }

  private async makeRequest(endpoint: string, options: RequestInit = {}) {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    })

    if (!response.ok) {
      throw new Error(`Mailchimp API error: ${response.statusText}`)
    }

    return response.json()
  }

  async sendVerificationEmail(email: string, verificationCode: string, verificationLink: string) {
    const template: EmailTemplate = {
      subject: "Verify Your BGYCC Account - Verification Code Inside",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #1e40af; margin: 0;">BGYCC School of Leadership</h1>
            <p style="color: #6b7280; margin: 5px 0;">Becoming The Greatest You Christian Community</p>
          </div>
          
          <div style="background: #f8fafc; padding: 30px; border-radius: 8px; margin-bottom: 20px;">
            <h2 style="color: #1f2937; margin-top: 0;">Verify Your Account</h2>
            <p style="color: #4b5563; line-height: 1.6;">
              Welcome to BGYCC! Please verify your email address to complete your registration.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <div style="background: #1e40af; color: white; font-size: 32px; font-weight: bold; 
                          padding: 20px; border-radius: 8px; letter-spacing: 8px; display: inline-block;">
                ${verificationCode}
              </div>
            </div>
            
            <p style="color: #4b5563; text-align: center;">
              Or click the button below to verify automatically:
            </p>
            
            <div style="text-align: center; margin: 20px 0;">
              <a href="${verificationLink}" 
                 style="background: #1e40af; color: white; padding: 12px 30px; 
                        text-decoration: none; border-radius: 6px; display: inline-block;">
                Verify Account
              </a>
            </div>
          </div>
          
          <p style="color: #6b7280; font-size: 14px; text-align: center;">
            This verification code will expire in 10 minutes. If you didn't create an account, please ignore this email.
          </p>
        </div>
      `,
      text: `
        BGYCC School of Leadership - Verify Your Account
        
        Welcome to BGYCC! Please verify your email address to complete your registration.
        
        Your verification code is: ${verificationCode}
        
        Or visit this link to verify: ${verificationLink}
        
        This code will expire in 10 minutes.
      `,
    }

    return this.sendTransactionalEmail(email, template)
  }

  async sendWelcomeEmail(email: string, fullName: string, pathway: string) {
    const template: EmailTemplate = {
      subject: "Welcome to BGYCC School of Leadership! 🎉",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #1e40af; margin: 0;">BGYCC School of Leadership</h1>
            <p style="color: #6b7280; margin: 5px 0;">Becoming The Greatest You Christian Community</p>
          </div>
          
          <div style="background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); 
                      color: white; padding: 40px; border-radius: 12px; text-align: center; margin-bottom: 30px;">
            <h2 style="margin: 0 0 10px 0; font-size: 28px;">Congratulations, ${fullName}!</h2>
            <p style="margin: 0; font-size: 18px; opacity: 0.9;">
              Welcome to BGYCC School of Leadership — a place where lives are transformed.
            </p>
          </div>
          
          <div style="background: #f8fafc; padding: 30px; border-radius: 8px; margin-bottom: 20px;">
            <h3 style="color: #1f2937; margin-top: 0;">Your Leadership Journey Begins</h3>
            <p style="color: #4b5563; line-height: 1.6;">
              You've been enrolled in the <strong>${pathway}</strong> pathway. Your leader has been assigned 
              and will guide you through your 30-day transformation cycles.
            </p>
            
            <div style="background: white; padding: 20px; border-radius: 6px; margin: 20px 0; 
                        border-left: 4px solid #1e40af;">
              <h4 style="margin: 0 0 10px 0; color: #1e40af;">Your First Assignment</h4>
              <p style="margin: 0; color: #4b5563;">
                Read "The Miracle Morning" by Hal Elrod and begin your daily reporting journey.
              </p>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${process.env.NEXT_PUBLIC_SITE_URL}/dashboard" 
                 style="background: #1e40af; color: white; padding: 15px 40px; 
                        text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
                Start Your Journey
              </a>
            </div>
          </div>
          
          <div style="text-align: center; color: #6b7280; font-size: 14px;">
            <p>Ready to become the greatest version of yourself?</p>
            <p>Your transformation starts today!</p>
          </div>
        </div>
      `,
      text: `
        Congratulations and Welcome to BGYCC School of Leadership!
        
        Dear ${fullName},
        
        Welcome to BGYCC School of Leadership — a place where lives are transformed.
        
        You've been enrolled in the ${pathway} pathway. Your leader has been assigned and will guide you through your 30-day transformation cycles.
        
        Your First Assignment:
        Read "The Miracle Morning" by Hal Elrod and begin your daily reporting journey.
        
        Visit your dashboard to start: ${process.env.NEXT_PUBLIC_SITE_URL}/dashboard
        
        Ready to become the greatest version of yourself? Your transformation starts today!
      `,
    }

    return this.sendTransactionalEmail(email, template)
  }

  private async sendTransactionalEmail(email: string, template: EmailTemplate) {
    try {
      // Using Mailchimp Transactional API (Mandrill)
      const response = await fetch("https://mandrillapp.com/api/1.0/messages/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          key: process.env.MAILCHIMP_TRANSACTIONAL_API_KEY,
          message: {
            html: template.html,
            text: template.text,
            subject: template.subject,
            from_email: "noreply@bgycc.org",
            from_name: "BGYCC School of Leadership",
            to: [
              {
                email: email,
                type: "to",
              },
            ],
            headers: {
              "Reply-To": "support@bgycc.org",
            },
            track_opens: true,
            track_clicks: true,
            auto_text: true,
            auto_html: false,
            inline_css: true,
            url_strip_qs: false,
            preserve_recipients: false,
            view_content_link: false,
            tracking_domain: "bgycc.org",
            signing_domain: "bgycc.org",
            return_path_domain: "bgycc.org",
          },
        }),
      })

      const result = await response.json()

      if (result[0]?.status === "rejected" || result[0]?.status === "invalid") {
        throw new Error(`Email delivery failed: ${result[0]?.reject_reason}`)
      }

      return result[0]
    } catch (error) {
      console.error("Failed to send email:", error)
      throw error
    }
  }
}

// Initialize Mailchimp service
export const mailchimpService = new MailchimpService({
  apiKey: process.env.MAILCHIMP_API_KEY!,
  serverPrefix: process.env.MAILCHIMP_SERVER_PREFIX!,
  listId: process.env.MAILCHIMP_LIST_ID!,
})
