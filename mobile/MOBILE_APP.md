# Nativo Mobile App

Nativo Mobile -- React Native / Expo application for the Nativo service marketplace platform.

## Tech Stack

- **Framework:** React Native 0.81 + Expo SDK 54
- **Routing:** Expo Router 6 (file-based)
- **Styling:** NativeWind 4 (Tailwind CSS for React Native)
- **Backend:** Supabase (Auth, Database, Realtime, Storage)
- **Payments:** Stripe (via web-based checkout)
- **Language:** TypeScript (strict mode)
- **State:** React Context (Auth, Language, Theme)
- **Testing:** Jest + jest-expo (142 tests)

## Getting Started

### Prerequisites

- Node.js 18+
- Expo Go app on your phone (iOS/Android)
- Expo CLI: `npm install -g expo-cli`
- EAS CLI (for development build): `npm install -g eas-cli`

### Setup

```bash
cd mobile
npm install
```

### Environment Variables

Create `.env` in the `mobile/` directory:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_APP_URL=http://localhost:8081
```

### Running

```bash
# Start with Expo Go (local network)
npx expo start

# Start with tunnel (for remote testing)
npx expo start --tunnel

# Start for development build (recommended for OAuth)
npx expo start --dev-client --tunnel

# Type check
npx tsc --noEmit
```

Scan the QR code with Expo Go (Android) or Camera app (iOS).

### OAuth Note

Google OAuth in Expo Go is unreliable because callback URLs are not stable in store client mode.  
Use a **development build** for stable Google sign-in:

```bash
# Build a development client (one-time per platform)
eas build --profile development --platform ios
eas build --profile development --platform android

# Run Metro for dev client
npx expo start --dev-client --tunnel
```

### Building for Production

```bash
# Install EAS CLI
npm install -g eas-cli

# Build for iOS
eas build --platform ios

# Build for Android
eas build --platform android
```

## Project Structure

```
mobile/
  app/                    # Screens (file-based routing)
    (auth)/               # Auth screens (login, register, etc.)
    (tabs)/               # Main tab navigation
      index.tsx           # Home
      providers/          # Browse providers
      requests/           # Manage requests
      messages/           # Chat
      profile/            # User profile
    categories/           # Category browsing
    dashboard/            # Provider dashboard
    legal/                # Legal pages
    provider/             # Provider management
    requests/             # Quick request
    _layout.tsx           # Root layout
    onboarding.tsx        # Onboarding flow
  components/
    ui/                   # Base UI components (Button, Input, Card, RatingBreakdown, RecentSearches, ServiceGuarantee)
    cards/                # Card components (Provider, Request, Booking, etc.)
    forms/                # Form components (Booking, Review)
    layout/               # Layout components (Loading, Error, Empty)
  hooks/                  # Custom hooks (useRecentSearches, useCategories, useFavorites, etc.)
  i18n/                   # Translations (en, de, uk, ru)
  lib/                    # Core libraries
    auth.tsx              # Auth context & provider
    i18n.tsx              # Language context & translations
    supabase.ts           # Supabase client
    constants.ts          # App constants
    theme.ts              # Theme colors, spacing, fonts (light + dark palettes)
    theme-context.tsx     # ThemeProvider with system/light/dark mode support
    types.ts              # TypeScript types
  assets/                 # Images, fonts
  __tests__/              # Jest test suites
    lib/                  # utils, theme, constants tests
    components/ui/        # Badge, Button component tests
```

## Screens Overview

### Authentication (6 screens)
| Screen | Path | Description |
|--------|------|-------------|
| Login | `/(auth)/login` | Email/password + Google OAuth |
| Register | `/(auth)/register` | New account creation |
| Forgot Password | `/(auth)/forgot-password` | Password reset request |
| Reset Password | `/(auth)/reset-password` | Set new password |
| Verify Email | `/(auth)/verify-email` | Email confirmation |

### Main Tabs (5 tabs)
| Tab | Path | Description |
|-----|------|-------------|
| Home | `/(tabs)` | Featured providers, stats, categories |
| Providers | `/(tabs)/providers` | Browse, search, filter providers |
| Requests | `/(tabs)/requests` | User's active requests |
| Messages | `/(tabs)/messages` | Conversations list |
| Profile | `/(tabs)/profile` | User settings, logout |

### Provider Management
| Screen | Path | Description |
|--------|------|-------------|
| Edit Profile | `/provider/edit` | Edit provider profile |
| Verification | `/provider/verification` | ID/document verification |
| Availability | `/provider/availability` | Weekly schedule setup |
| Calculator | `/provider/calculator` | Price estimation tool |
| Google Reviews | `/provider/google-reviews` | Import Google reviews |

### Dashboard
| Screen | Path | Description |
|--------|------|-------------|
| Subscription | `/dashboard/subscription` | Pro/Business plans |
| Earnings | `/dashboard/earnings` | Revenue tracking |
| Referrals | `/dashboard/referrals` | Referral program |

### Admin Panel (9 sections)
| Screen | Path | Description |
|--------|------|-------------|
| Dashboard | `/admin` | Stats overview: users, providers, pending verifications, requests |
| Users | `/admin/users` | User management with search, role filters, admin toggle |
| Verifications | `/admin/verifications` | Document review with OCR scores, approve/reject |
| Reports | `/admin/reports` | User report moderation |
| Categories | `/admin/categories` | Category CRUD with sort order |
| Pages | `/admin/pages` | CMS page management |
| Emails | `/admin/emails` | Email template editor and bulk send |
| Analytics | `/admin/analytics` | Registrations, requests by category, top providers |
| Finance | `/admin/finance` | Revenue, bookings, payouts |
| Settings | `/admin/settings` | Platform configuration |

## Configuration

### app.json
- **name:** Nativo
- **slug:** nativo
- **scheme:** nativo (deep linking)
- **bundle ID:** eu.nativo.app (iOS & Android)
- **SDK:** Expo 54
- **Architecture:** New Architecture enabled

### Supported Platforms
- iOS 13+
- Android 6+ (API 23)

### Permissions
- Location (finding nearby providers)
- Camera (profile photos, verification)
- Photo Library (profile photos, messages)
- Notifications (push notifications)

## Internationalization

4 languages supported:
- **uk** -- Ukrainian (primary)
- **ru** -- Russian
- **de** -- German
- **en** -- English

Translation files: `mobile/i18n/{lang}.json`

Language is detected from device locale, with manual override in profile settings.

## Platform Coverage

21 European countries with localized city lists:
DE, PL, CZ, AT, NL, BE, FR, IT, ES, PT, CH, SK, HU, RO, BG, SE, NO, DK, FI, IE, GB

12 service languages supported for provider matching.

## Theme

Supports **System**, **Light**, and **Dark** modes. Preference persisted to AsyncStorage.

### Light Theme
| Token | Value |
|-------|-------|
| Primary | `#6c8aff` |
| Accent | `#22c55e` |
| Error | `#ef4444` |
| Background | `#f8fafc` |
| Card | `#ffffff` |
| Text | `#111827` |
| Text Secondary | `#6b7280` |
| Border | `#e5e7eb` |

### Dark Theme
| Token | Value |
|-------|-------|
| Primary | `#818cf8` |
| Accent | `#34d399` |
| Error | `#f87171` |
| Background | `#0f172a` |
| Card | `#1e293b` |
| Text | `#f1f5f9` |
| Text Secondary | `#94a3b8` |
| Border | `#334155` |

### Theme Toggle
Located in **Profile > Appearance** with 3 options: System (auto-detect), Light, Dark.

## Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

**Test suites:** 5 | **Tests:** 142 | **Framework:** Jest + jest-expo

| Suite | Tests | Coverage |
|-------|-------|----------|
| `lib/utils.test.ts` | 68 | formatPriceRange, getCategoryName, formatRelativeTime, email/phone validation |
| `lib/theme.test.ts` | 38 | colors, darkColors, getColors(), spacing, borderRadius, fontSize, shadows |
| `lib/constants.test.ts` | 25 | countries, languages, currencies, cities, time slots |
| `components/ui/Badge.test.tsx` | 9 | rendering, colors, sizes, icons, i18n characters |
| `components/ui/Button.test.tsx` | 14 | variants, sizes, loading, disabled, onPress, icons |
