# BGYCC Platform Deployment Guide

This guide covers production deployment options for the BGYCC platform.

## 🌐 Vercel Deployment (Recommended)

### Prerequisites
- Vercel account
- GitHub repository
- Supabase project configured

### Step-by-Step Deployment

1. **Connect Repository**
\`\`\`bash
# Install Vercel CLI
npm i -g vercel

# Login and link project
vercel login
vercel link
\`\`\`

2. **Environment Variables**
Add these in Vercel Dashboard → Project Settings → Environment Variables:

\`\`\`env
# Required
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
NEXT_PUBLIC_SITE_URL=https://your-domain.vercel.app

# Optional Integrations
MAILCHIMP_API_KEY=your_mailchimp_key
MAILCHIMP_TRANSACTIONAL_API_KEY=your_mandrill_key
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
\`\`\`

3. **Deploy**
\`\`\`bash
# Production deployment
vercel --prod
\`\`\`

### Automatic Deployments
- Push to `main` branch → Production deployment
- Push to `develop` branch → Preview deployment
- Pull requests → Preview deployments

## 🐳 Docker Deployment

### Build and Run
\`\`\`bash
# Build image
docker build -t bgycc-platform .

# Run container
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_SUPABASE_URL=your_url \
  -e NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key \
  bgycc-platform
\`\`\`

### Docker Compose
\`\`\`bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop services
docker-compose down
\`\`\`

## ☁️ AWS Deployment

### Using AWS Amplify
1. Connect GitHub repository
2. Configure build settings:
\`\`\`yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm ci
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: .next
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*
\`\`\`

### Using ECS with Fargate
\`\`\`bash
# Build and push to ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin your-account.dkr.ecr.us-east-1.amazonaws.com

docker build -t bgycc-platform .
docker tag bgycc-platform:latest your-account.dkr.ecr.us-east-1.amazonaws.com/bgycc-platform:latest
docker push your-account.dkr.ecr.us-east-1.amazonaws.com/bgycc-platform:latest
\`\`\`

## 🔧 Database Migration

### Supabase Setup
\`\`\`bash
# Install Supabase CLI
npm install -g supabase

# Login and link project
supabase login
supabase link --project-ref your-project-id

# Run migrations
supabase db push
\`\`\`

### Manual Migration
Execute SQL scripts in order:
1. `001_create_schema.sql`
2. `002_enable_rls.sql`
3. `003_create_functions.sql`
4. `004_verification_functions.sql`
5. `005_reporting_functions.sql`
6. `006_leader_functions.sql`
7. `007_admin_functions.sql`

## 📧 Email Configuration

### Mailchimp Setup
1. Create Mailchimp account
2. Generate API key
3. Set up transactional email (Mandrill)
4. Configure environment variables

### Alternative: Supabase Auth Emails
\`\`\`sql
-- Configure SMTP in Supabase Dashboard
-- Settings → Authentication → SMTP Settings
\`\`\`

## 📱 WhatsApp Integration

### Twilio Setup
1. Create Twilio account
2. Set up WhatsApp Business API
3. Configure webhook endpoints
4. Add environment variables

## 🔍 Monitoring Setup

### Vercel Analytics
\`\`\`bash
# Install Vercel Analytics
npm install @vercel/analytics

# Add to app/layout.tsx
import { Analytics } from '@vercel/analytics/react'
\`\`\`

### Error Tracking
\`\`\`bash
# Install Sentry
npm install @sentry/nextjs

# Configure in next.config.js
const { withSentryConfig } = require('@sentry/nextjs')
\`\`\`

## 🚀 Performance Optimization

### Build Optimization
\`\`\`javascript
// next.config.js
module.exports = {
  experimental: {
    optimizeCss: true,
    optimizePackageImports: ['lucide-react']
  },
  images: {
    domains: ['your-supabase-url.supabase.co']
  }
}
\`\`\`

### CDN Configuration
- Enable Vercel Edge Network
- Configure image optimization
- Set up proper caching headers

## 🔒 Security Configuration

### Environment Security
- Use Vercel's encrypted environment variables
- Rotate API keys regularly
- Implement IP whitelisting for admin routes

### SSL/TLS
- Vercel provides automatic HTTPS
- Configure custom domain with SSL
- Set up HSTS headers

## 📊 Health Checks

### Monitoring Endpoints
\`\`\`typescript
// app/api/health/route.ts
export async function GET() {
  return Response.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version
  })
}
\`\`\`

### Uptime Monitoring
- Set up Vercel monitoring
- Configure alerts for downtime
- Monitor database connectivity

## 🔄 Backup Strategy

### Database Backups
\`\`\`bash
# Automated Supabase backups
# Configure in Supabase Dashboard → Settings → Database → Backups
\`\`\`

### File Storage Backups
- Supabase Storage has built-in redundancy
- Consider cross-region replication for critical files

## 📈 Scaling Considerations

### Database Scaling
- Monitor connection pool usage
- Consider read replicas for heavy read workloads
- Implement connection pooling

### Application Scaling
- Vercel automatically scales based on traffic
- Monitor function execution times
- Optimize database queries

## 🚨 Troubleshooting

### Common Issues
1. **Build Failures**: Check environment variables and dependencies
2. **Database Connection**: Verify Supabase credentials and network access
3. **Email Delivery**: Check Mailchimp configuration and quotas
4. **File Uploads**: Verify Supabase Storage policies and limits

### Debug Commands
\`\`\`bash
# Check build locally
npm run build

# Verify environment variables
vercel env ls

# Check function logs
vercel logs
\`\`\`

## 📞 Support

For deployment issues:
- Check Vercel documentation
- Review Supabase status page
- Contact support teams for respective services

---

This deployment guide ensures a robust, scalable production environment for the BGYCC platform.
