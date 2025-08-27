# BGYCC Platform - Becoming The Greatest You Christian Community

A comprehensive leadership development platform that automates onboarding, leader assignment, 30-day cyclical reporting, and accountability workflows for the BGYCC School of Leadership.

## 🌟 Features

### Core Functionality
- **User Onboarding & Verification**: Supabase native email confirmation system
- **Leader Assignment**: Automated load-balanced assignment with manual override capabilities
- **30-Day Reporting Cycles**: Structured daily reporting with progress tracking
- **Anti-Copy-Paste Validation**: Advanced heuristics to ensure authentic submissions
- **Voice Note Integration**: Duration-validated audio submissions for specific pathways
- **Accountability System**: Peer partnerships and leader feedback mechanisms
- **Admin Dashboard**: Comprehensive platform management and analytics

### Technical Features
- **Mobile-First Design**: Responsive UI optimized for all devices
- **Real-time Autosave**: Draft recovery and offline resilience
- **Secure Authentication**: Supabase Auth with Row Level Security
- **Email Integration**: Supabase native email confirmation
- **File Storage**: Supabase Storage for audio and media files
- **Analytics Tracking**: User progress and engagement metrics

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- Supabase account and project

### Installation

1. **Clone and install dependencies**
\`\`\`bash
git clone <repository-url>
cd bgycc-platform
npm install
\`\`\`

2. **Environment Setup**
Create a `.env.local` file with the following variables:

\`\`\`env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Site Configuration
NEXT_PUBLIC_SITE_URL=http://localhost:3000
\`\`\`

3. **Database Setup**
Run the SQL scripts in order to set up your Supabase database:

\`\`\`bash
# Execute in Supabase SQL Editor or via CLI
psql -h your-db-host -U postgres -d postgres -f scripts/001_create_schema.sql
psql -h your-db-host -U postgres -d postgres -f scripts/002_enable_rls.sql
psql -h your-db-host -U postgres -d postgres -f scripts/003_create_functions.sql
psql -h your-db-host -U postgres -d postgres -f scripts/008_remove_custom_verification.sql
# ... continue with remaining scripts
\`\`\`

4. **Supabase Email Configuration**
Configure email templates in your Supabase dashboard:
- Go to Authentication > Email Templates
- Customize the "Confirm signup" template for your brand
- Set up SMTP settings for email delivery

5. **Development Server**
\`\`\`bash
npm run dev
\`\`\`

Visit `http://localhost:3000` to see the application.

## 📊 Database Schema

### Core Tables
- **profiles**: Extended user profiles with pathway and leader assignments
- **user_progress**: Tracks current cycle and day progress for each user
- **reports**: Daily written reports and voice notes with validation metadata
- **feedbacks**: Leader and peer feedback on reports

### Key Features
- **Row Level Security**: Users can only access their own data
- **Automated Functions**: Cycle progression, leader assignment, and missed day handling
- **Audit Trails**: Comprehensive logging for accountability and analytics

## 🔧 API Endpoints

### Authentication
- Uses Supabase Auth native endpoints
- `POST /api/send-welcome` - Process welcome flow

### Reporting
- `POST /api/reports` - Submit daily report
- `GET /api/reports/[id]` - Get specific report
- `POST /api/drafts` - Autosave draft
- `POST /api/upload-audio` - Upload voice note

### Admin
- `GET /api/admin/users` - User management
- `POST /api/admin/assign-leader` - Manual leader assignment
- `GET /api/admin/analytics` - Platform analytics

## 🧪 Testing

### Run Tests
\`\`\`bash
# Unit tests
npm run test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
\`\`\`

### Test Coverage
- Authentication flow and email uniqueness
- Report validation (character count, anti-paste)
- Audio duration validation
- Cycle restart logic
- Leader assignment algorithms

## 🚀 Deployment

### Vercel (Recommended)
1. Connect your GitHub repository to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

\`\`\`bash
# Manual deployment
npm run deploy:vercel
\`\`\`

### Docker
\`\`\`bash
# Build and run with Docker Compose
docker-compose up -d

# Or build standalone
docker build -t bgycc-platform .
docker run -p 3000:3000 bgycc-platform
\`\`\`

### Supabase Functions
\`\`\`bash
# Deploy edge functions
supabase functions deploy
\`\`\`

## 🔒 Security Checklist

- ✅ Row Level Security (RLS) enabled on all tables
- ✅ Input validation and sanitization
- ✅ Anti-copy-paste heuristics
- ✅ Secure file upload with type validation
- ✅ Rate limiting on API endpoints
- ✅ HTTPS enforcement in production
- ✅ Environment variable protection
- ✅ SQL injection prevention
- ✅ XSS protection with Content Security Policy
- ✅ Supabase native email confirmation

## ♿ Accessibility Features

- ✅ Keyboard navigation support
- ✅ Screen reader compatibility
- ✅ High contrast color schemes
- ✅ Semantic HTML structure
- ✅ ARIA labels and roles
- ✅ Focus management
- ✅ Readable font sizes (minimum 16px)
- ✅ Alternative text for images

## 📈 Analytics & Monitoring

### Tracked Events
- User registration and email confirmation
- Daily report submissions
- Missed report incidents
- Leader response times
- Audio upload success rates
- Platform engagement metrics

### Health Monitoring
- Database connection status
- Email delivery rates
- File upload performance
- API response times
- Error rates and logging

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow TypeScript strict mode
- Write tests for new features
- Use conventional commit messages
- Ensure accessibility compliance
- Update documentation

## 📞 Support

For technical support or questions:
- Email: support@bgycc.org
- Documentation: [Link to docs]
- Issues: [GitHub Issues]

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

**BGYCC Platform** - Transforming lives through structured leadership development and accountability.
