# BRIGHT EDGE AI FRONTEND REDESIGN PLAN

## PROJECT SUMMARY
Complete visual redesign of Bright Edge AI using Bolt.new, preserving all backend functionality while implementing premium dark glassmorphism design inspired by screenshots provided.

## CURRENT STATE
- **Framework**: Next.js 15.5.29 + TypeScript
- **Styling**: Tailwind CSS with custom components
- **Database**: Supabase PostgreSQL
- **Auth**: Supabase Auth
- **AI Gateway**: FreeLLMAPI (http://127.0.0.1:31415/v1)
- **Website Generation**: OpenRouter (aggregated AI providers)
- **Authentication**: Supabase Auth with OAuth flows
- **Deployment**: Supabase + Cloudflare + Vercel

## REDESIGN REQUIREMENTS

### Design Direction
- **Primary Colors**: Deep charcoal (#1A1A1E), near-black (#0E0E11)
- **Accent Color**: Burnt orange (#E8622C) and dark amber (#C96A17)
- **Secondary Accent**: Muted teal (#0F9D8B) or slate blue
- **Glass Effects**: Translucent panels with backdrop blur, subtle borders
- **Typography**: Inter (headings) + thoughtful font pairing
- **Effects**: Subtle ambient lighting, careful shadows, smooth micro-interactions

### Key Pages to Redesign
1. **Dashboard** (`/app/page.tsx`) - Central control center with:
   - Active projects overview
   - Leads/qualified leads metrics
   - Websites generated count
   - Websites awaiting approval
   - Customers/active clients
   - Recent activity feed
   - Sales pipeline overview
   - Website quality scores
   - Background task status
   - AI provider status
   - Quick actions panel
   - Charts from real database data

2. **Website Studio** (`/app/website-studio/page.tsx`) - Website-building workspace with:
   - Project selector
   - Chat interface
   - File explorer
   - Live preview panel
   - Device switching (desktop/tablet/mobile)
   - Version history
   - Quality inspection tools

3. **Business Finder** (`/app/business-finder/page.tsx`) - Research interface with:
   - Search and filters
   - Business results list
   - Website previews
   - Lead qualification scoring
   - Action buttons

4. **CRM** (`/app/crm/page.tsx`) - Sales pipeline with:
   - Kanban board view
   - Table view option
   - Customer profiles
   - Lead information
   - Activity history

5. **Customers** (`/app/customers/page.tsx`) - Customer management with:
   - Project progress tracking
   - Website previews
   - Communications history
   - Approval workflows
   - Revision requests

6. **Quality Inspector** - New section needed:
   - Scores out of 100
   - Category breakdowns
   - Failures and warnings
   - Test evidence
   - Auto-fix progress

7. **Settings** (`/app/settings/page.tsx`) - Organized configuration:
   - Tabbed interface
   - Account settings
   - Integrations
   - AI Providers (FreeLLMAPI + OpenRouter)
   - Background Tasks

## NAVIGATION STRUCTURE

### Proposed Groups
**WORKSPACE**
- Dashboard (`/app`)
- Website Studio (`/app/website-studio`)
- Projects (`/app/projects`)
- Website Builder (`/app/website-builder`)

**GROWTH**
- Business Finder (`/app/business-finder`)
- Leads (via CRM - existing)
- Sales Pipeline (`/app/crm`)
- Outreach (`/app/outreach`)
- Email Campaigns (via Outreach - existing)

**CUSTOMERS**
- Customers (`/app/customers`)
- Customer Portal (needs building - map to customers page)
- Approvals (needs building - map to projects)
- Support/Change Requests (needs building - map to assistant)

**INTELLIGENCE**
- AI Assistant (`/app/assistant`)
- Quality Inspector (needs building - use website-builder)
- Analytics (`/app/analytics`)
- Reports (via analytics - existing)

**SYSTEM**
- Integrations (via settings - existing)
- AI Providers (via settings - existing)
- Background Tasks (`/app/automation`)
- Settings (`/app/settings`)

## COMPONENT LIBRARY NEEDS
- Buttons (primary, secondary, ghost, danger)
- Inputs (text, search, textarea, select)
- Glass panels with backdrop blur
- Status indicators (dots, badges)
- Progress bars
- Charts (line, bar, pie)
- Modals and dropdowns
- Tooltips
- Toast notifications
- Empty states
- Loading skeletons
- Error states

## IMPLEMENTATION ROADMAP

### Safe Import Process
1. **Create Bolt.new project** with same Next.js + TypeScript setup
2. **Import frontend files only** (components/, app/ layouts & pages, styles)
3. **Preserve backend files** (api/, lib/config.ts, lib/supabase/, lib/ai/)
4. **Reconnect frontend** to existing APIs via fetch calls
5. **Test all functionality** before considering complete

### Safe Import Files:
- `components/**` (except auth-related)
- `app/**/page.tsx` (all pages)
- `app/layout.tsx`, `app/app/layout.tsx`
- `app/globals.css`, `app/app/globals.css`
- `lib/navigation.ts` (can enhance)
- `lib/types.ts` (can enhance)
- `lib/utils.ts`

### Files PRESERVE (Do Not Modify):
- `app/api/**` (all API routes)
- `lib/config.ts`
- `lib/supabase/**`
- `lib/ai/**`
- `middleware.ts`
- `instrumentation.ts`

## DESIGN INSPIRATION
Based on attached screenshots:
- Dark charcoal backgrounds with burnt orange accents
- Glassmorphism panels with subtle borders
- Professional typography
- Sophisticated charts and data visualizations
- Clean sidebar navigation with icons
- Dashboard cards with real-time metrics
- Activity streams and project status panels
- Premium code editor integration

## NEXT STEPS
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