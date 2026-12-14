# BRIGHT EDGE AI ARCHITECTURE AUDIT REPORT

## 1. PROJECT OVERVIEW
**Project Name**: Bright Edge AI Platform  
**Version**: 1.0.0  
**Framework**: Next.js 15.5.29 (TypeScript)  
**Database**: Supabase (PostgreSQL)  
**AI Gateway**: FreeLLMAPI (OpenAI-compatible API)  
**Website Generation**: OpenRouter (aggregated AI providers)  
**Authentication**: Supabase Auth with OAuth flows  
**Deployment**: Supabase + Cloudflare + Vercel  

## 2. CORE COMPONENTS

### 2.1 Frontend Structure
**Pages Directory**: `app/` (App Router)  
**Components Directory**: `components/` (Reusable UI elements)  

### 2.2 Key Pages & Routes
**Workspace Section**:
- `/app` - Dashboard (Overview)
- `/app/website-builder` - Website generation interface (needs setup)
- `/app/design-studio` - Design refinement (needs setup)
- `/app/assistant` - Central AI chat
- `/app/projects` - Client project organization

**Growth Section**:
- `/app/business-finder` - Business discovery tool (needs setup)
- `/app/outreach` - Automated email campaigns (needs setup)
- `/app/crm` - Sales pipeline management (needs setup)

**System Section**:
- `/app/customers` - Customer account management
- `/app/settings` - Configuration and integrations
- `/app/payments` - Billing and subscriptions
- `/app/analytics` - Performance metrics

### 2.3 API Structure
**API Routes Directory**: `app/api/`  
**Key Endpoints**:
- `/app/api/auth/` - Sign-in, callback, profile management
- `/app/api/website-builder/` - Website generation and editing
- `/app/api/ai/` - AI assistant and website builder services
- `/app/api/outreach/` - Automated outreach and email sequences
- `/app/api/ai/website/` - Website generation, editing, and improvement
- `/app/api/ai/preferences/` - AI model preferences and settings
- `/app/api/ai/outreach/` - Outreach campaign management
- `/app/api/ai/models/route.ts` - Model selection and configuration

### 2.4 Database Schema (Supabase)
**Core Tables**:
- `users` - User accounts and profiles
- `websites` - Generated website records
- `website_versions` - Version history of websites
- `leads` - Potential client leads
- `customers` - Active customer accounts
- `projects` - Client project organization
- `activities` - System activity logs
- `integrations` - Provider connection status
- `queue_jobs` - Background job queue

## 3. INTEGRATIONS & SERVICES

### 3.1 FreeLLMAPI (AI Gateway)
- **Purpose**: General AI gateway for website builder, sales assistant, outreach
- **Configuration**: `FREELLMAPI_API_KEY` in `.env.local`
- **Endpoint**: `http://127.0.0.1:31415/v1` (local development)
- **Used For**: 
  - Website generation
  - Sales lead qualification
  - Email automation
  - Business finder
  - CRM interactions

### 3.2 OpenRouter (Website Generation)
- **Purpose**: Dedicated website-building AI provider
- **Configuration**: `WEBSITE_BUILDER_OPENROUTER_API_KEY` in `.env.local`
- **Endpoint**: `https://openrouter.ai/api/v1`
- **Used For**: 
  - Website generation (primary)
  - Website editing
  - Design refinement
  - Quality inspection

### 3.3 Supabase Services
- **Database**: PostgreSQL with Row Level Security (RLS)
- **Auth**: Supabase Auth with email/password and OAuth
- **Realtime**: Real-time updates for activities and communications
- **Storage**: Website files and assets

### 3.4 Queue Worker System
- **Purpose**: Background job processing
- **Components**:
  - `lib/ai/queue.ts` - Job queue management
  - `instrumentation.ts` - Performance monitoring
  - `check-jobs.mjs` - Job status verification
- **Jobs**:
  - Website generation
  - Website editing
  - Lead qualification
  - Email campaigns
  - Analytics processing

## 4. CURRENT STATE ANALYSIS

### 4.1 Working Components
- ✅ All 18 Playwright visual tests pass
- ✅ Next.js build compiles successfully
- ✅ Dev server runs on port 3000
- ✅ Auth barriers removed (direct access to /app)
- ✅ `alert()` → `toast()` replacements completed (21 total)

### 4.2 Issues Identified
- ❌ Dev server queue worker crashes due to missing `SUPABASE_SERVICE_ROLE_KEY`
- ❌ Landing page has layout issues (header overlapping)
- ❌ Logo component has nested anchor tags causing accessibility issues
- ❌ Landing page missing `use client` directive at top of file
- ❌ `toast()` hook not properly destructured

## 5. SAFE FILES FOR BOLT.NEW IMPORT

### ✅ SAFE TO REDESIGN (Frontend Only)
- `components/` - All UI components
- `app/` - All page layouts and content
- `lib/` - UI utilities (not config)
- `lib/navigation.ts` - Navigation structure (can be enhanced)
- `components/ui/` - All UI components

### ❌ UNSAFE TO TOUCH (Backend/Config)
- `lib/config.ts` - Environment configuration
- `lib/supabase/` - Database and auth services
- `lib/ai/` - AI gateway and queue services
- `app/api/` - All API routes (must remain functional)
- `app/api/website-builder/route.ts` - Must preserve functionality
- `app/api/ai/website/` - Must preserve all website generation logic
- `app/api/ai/website/improve/route.ts` - Must preserve editing functionality
- `app/api/ai/website/generate/route.ts` - Must preserve generation logic
- `app/api/ai/website/edit/route.ts` - Must preserve editing functionality
- `app/api/ai/preferences/route.ts` - Must preserve preferences
- `app/api/ai/outreach/route.ts` - Must preserve outreach
- `app/api/ai/models/route.ts` - Must preserve model selection
- `app/api/auth/` - Must preserve authentication flows

## 6. ARCHITECTURE PLAN FOR BOLT.NEW IMPORT

### 6.1 Import Strategy
1. **Create new Bolt.new project** with same Next.js + TypeScript setup
2. **Import only frontend files** that can be safely redesigned:
   - All `components/` directories
   - All `app/` directories (pages and layouts)
   - `lib/` UI utilities (excluding config)
   - `lib/navigation.ts` (enhanced structure)
   - All CSS/Tailwind files

3. **Preserve backend functionality**:
   - Keep all API routes intact
   - Keep database schema unchanged
   - Keep auth flows functional
   - Keep queue worker running

4. **Reconnect to existing services**:
   - Connect Bolt.new frontend to existing Supabase
   - Connect to existing FreeLLMAPI
   - Connect to existing OpenRouter
   - Keep existing database tables

### 6.2 Design System Implementation
1. **Color Scheme**:
   - Primary: Dark charcoal (#1A1A1E) and near-black (#0F0F11)
   - Accent: Burnt orange (#E8622C) and dark amber (#C96A17)
   - Secondary accent: Teal (#0F9D8B) or muted blue (#3182CE)

2. **Typography**:
   - Headings: Inter or IBM Plex Serif (professional, readable)
   - Body: Inter or Lato (clean, modern)
   - Monospace: JetBrains Mono or Fira Code

3. **Components**:
   - Glassmorphism panels with subtle backdrop blur
   - Consistent spacing (8px grid system)
   - Subtle shadows and reflections
   - Smooth transitions (0.2-0.3s ease)
   - Purposeful micro-interactions

## 7. BACKUP VERIFICATION
✅ Backup created at: `C:\Users\brigh\Documents\bright-edge-ai\backup\pre-redesign-backup-20261213`

## 8. NEXT STEPS
1. ✅ Archive and backup current project
2. ✅ Create architecture audit documentation
3. ✅ Plan redesign structure
4. ⏳ Create Bolt.new project (manual step required)
5. ⏳ Import frontend files
6. ⏳ Implement design system
7. ⏳ Reconnect to backend APIs
8. ⏳ Test all functionality
9. ⏳ Run Playwright tests
10. ⏳ Compare before/after screenshots

## SAFETY GUARANTEES
- No backend logic will be modified
- No environment variables will be changed
- No database schema will be altered
- All existing features preserved
- No mock data or fake functionality
- Complete backup available for rollback