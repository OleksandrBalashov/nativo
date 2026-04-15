# Nativo Mobile -- Feature List

## Core Features

### For Clients (Service Seekers)

| Feature | Status | Description |
|---------|--------|-------------|
| Provider Search | Done | Search by name, category, city with filters |
| Map View | Done | Browse providers on interactive map |
| Provider Profiles | Done | View full profile: bio, reviews, portfolio, languages |
| Messaging | Done | Real-time chat with providers |
| Service Requests | Done | Create detailed requests with category, budget, location |
| Quick Requests | Done | One-tap request with AI category detection |
| Bookings | Done | Book services with date/time selection |
| Reviews | Done | Rate and review providers after service |
| Favorites | Done | Save providers for quick access |
| Notifications | Done | Push notifications for messages, responses, bookings |
| Categories | Done | Browse providers by service category |

### For Providers (Service Professionals)

| Feature | Status | Description |
|---------|--------|-------------|
| Provider Registration | Done | Become a provider with profile setup |
| Profile Editor | Done | Edit bio, services, prices, portfolio photos |
| ID Verification | Done | Upload documents for identity verification |
| Availability | Done | Set weekly working schedule |
| Request Feed | Done | View and respond to client requests |
| Earnings Dashboard | Done | Track revenue and payout history |
| Subscription Plans | Done | Free / Pro / Business tier management |
| Google Reviews Import | Done | Connect Google Business profile |
| Price Calculator | Done | Estimate service pricing |
| Referral Program | Done | Earn bonuses by inviting other providers |

### Platform Features

| Feature | Status | Description |
|---------|--------|-------------|
| Multi-language UI | Done | Ukrainian, Russian, German, English |
| 21 Countries | Done | European market coverage |
| 12 Service Languages | Done | Provider language matching |
| Onboarding | Done | Guided setup: location, language, categories |
| Deep Linking | Done | `nativo://` scheme for auth callbacks |
| Geolocation | Done | GPS-based provider discovery |
| Error Boundaries | Done | Graceful error handling |
| Activity Tracking | Done | Online status for users |
| Auto-Translation | Done | Translate messages between languages |
| Dark Mode | Done | System/Light/Dark theme with persistence via AsyncStorage |
| Rating Breakdown | Done | Animated star distribution chart on provider profiles |
| Recent Searches | Done | Persistent search history with AsyncStorage (max 10) |
| Service Guarantees | Done | Auto-derived guarantee badges (punctuality, money-back, satisfaction, insurance, warranty) |
| Admin Panel | Done | Full admin dashboard: users, verifications, reports, categories, pages, emails, analytics, finance, settings |
| Test Suite | Done | Jest + jest-expo, 142 tests across 5 suites |

## Feature Comparison: Web vs Mobile

| Feature | Web | Mobile | Notes |
|---------|-----|--------|-------|
| Provider search & filters | Yes | Yes | |
| Map view | Yes | Yes | Mobile uses react-native-maps |
| Real-time messaging | Yes | Yes | |
| Service requests | Yes | Yes | |
| Quick requests | Yes | Yes | |
| Bookings | Yes | Yes | |
| Reviews & ratings | Yes | Yes | |
| Push notifications | Web Push | Expo Notifications | Platform-native |
| Provider verification | Yes | Yes | |
| Subscription management | Yes | Yes | Via Stripe web checkout |
| Earnings dashboard | Yes | Yes | |
| Referral program | Yes | Yes | |
| Admin panel | Yes | Yes | Mobile has 9-section admin dashboard |
| Blog | Yes | No | Web-only |
| Price calculator (client) | Yes | No | Provider-side only in mobile |
| SEO / Schema.org | Yes | N/A | Web-only concern |
| PWA / Service Worker | Yes | N/A | Native app instead |

## Subscription Plans

| Plan | Price | Features |
|------|-------|----------|
| Free | 0 EUR | Basic provider profile, limited responses |
| Pro | 9.99 EUR/mo | Unlimited responses, analytics, Pro badge |
| Business | 19.99 EUR/mo | Everything in Pro + priority support, multiple cities, team |

## New UI Components (v2)

| Component | File | Description |
|-----------|------|-------------|
| RatingBreakdown | `components/ui/RatingBreakdown.tsx` | Animated star distribution chart (like Amazon). Shows average rating, star rows, and per-star percentage bars with staggered animation |
| RecentSearches | `components/ui/RecentSearches.tsx` | Dropdown with clock icons showing recent search queries. Supports remove individual + clear all |
| ServiceGuarantee | `components/ui/ServiceGuarantee.tsx` | Horizontal scrollable guarantee chips. 5 types: punctuality, money-back, satisfaction, insurance, warranty. Auto-derived from provider attributes |
| ThemeProvider | `lib/theme-context.tsx` | React Context for dark mode. Supports system/light/dark modes. Persists preference to AsyncStorage |

## Testing

- **Framework:** Jest with jest-expo preset
- **Test suites:** 5 (utils, theme, constants, Badge, Button)
- **Total tests:** 142
- **Coverage:** lib/ and components/ directories
- **Run:** `npm test` or `npm run test:watch`
