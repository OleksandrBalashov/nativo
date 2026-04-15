# Mobile App Workflow & Architecture

## User Flows

### 1. New User Registration

```
Launch App
  -> (auth)/login
  -> (auth)/register (email, password, name, country, city)
  -> (auth)/verify-email (wait for email confirmation)
  -> /onboarding (select preferred categories, language)
  -> /(tabs) (home screen)
```

### 2. Find & Contact Provider

```
/(tabs) (home)
  -> /(tabs)/providers (browse/search)
  -> /(tabs)/providers/[id] (provider profile)
  -> Start conversation (auto-creates conversation)
  -> /(tabs)/messages/[id] (real-time chat)
  -> Book service (BookingForm inside chat)
```

### 3. Create Service Request

```
/(tabs)/requests
  -> /(tabs)/requests/new (fill form: title, description, category, budget, location)
  -> Request published
  -> Providers respond with offers
  -> Accept offer -> conversation starts
```

### 4. Quick Request

```
/requests/quick
  -> Describe what you need in one text field
  -> AI auto-detects category
  -> Request published instantly
```

### 5. Become a Provider

```
/(tabs)/profile
  -> /become-provider (form: category, description, price range, languages, experience)
  -> Provider profile created
  -> /provider/verification (upload ID documents)
  -> Await admin verification
  -> /provider/edit (complete profile: portfolio, availability, etc.)
```

### 6. Provider Daily Workflow

```
/(tabs) (home -- sees incoming requests)
  -> /(tabs)/requests (view matching requests)
  -> /(tabs)/requests/[id] (respond with offer)
  -> /(tabs)/messages (chat with clients)
  -> /dashboard/earnings (track income)
```

## Architecture

### Data Flow

```
Mobile App (Expo/React Native)
  |
  |-- Supabase Client (lib/supabase.ts)
  |     |-- Auth (session management via SecureStore)
  |     |-- Database (PostgreSQL queries)
  |     |-- Realtime (live message updates)
  |     |-- Storage (avatars, portfolio images)
  |
  |-- Web API (Next.js backend)
  |     |-- /api/providers (search with geo-sorting)
  |     |-- /api/stripe/* (payment processing)
  |     |-- /api/telegram/* (notifications)
  |     |-- /api/ai/* (category detection, translations)
  |
  |-- External Services
        |-- Stripe (subscriptions via WebBrowser)
        |-- Google Maps (map view, geocoding)
        |-- Expo Notifications (push)
```

### Authentication Flow

```
App Launch
  -> Check SecureStore for session
  -> If found: refresh token via Supabase
  -> If valid: load user data, navigate to (tabs)
  -> If expired: redirect to (auth)/login
  -> If not found: redirect to (auth)/login

Login
  -> Supabase signInWithPassword
  -> Store session in SecureStore
  -> Fetch user profile
  -> Check onboarding status (has city?)
  -> Navigate to (tabs) or /onboarding
```

### Real-time Features

**Messages:**
- Supabase Realtime subscription on `messages` table
- Filtered by conversation_id
- Auto-scroll to new messages
- Typing indicators via presence

**Notifications:**
- Expo push notifications registered on login
- Push subscription stored in `push_subscriptions` table
- Triggered by backend on: new message, new response, booking update, verification status

### Offline Handling

- AsyncStorage caches last fetched data
- Supabase client auto-retries on reconnection
- UI shows loading/error states gracefully
- Pull-to-refresh on all list screens

## State Management

### Contexts

| Context | Provider | Data |
|---------|----------|------|
| `AuthContext` | `lib/auth.tsx` | session, user, provider, isLoading |
| `LanguageContext` | `lib/i18n.tsx` | language, t(), setLanguage |
| `ThemeContext` | `lib/theme-context.tsx` | colors, isDark, mode, setMode, toggleTheme |

### Local State Pattern

Each screen manages its own state with `useState` + `useEffect`:
- Fetch on mount
- Pull-to-refresh with `RefreshControl`
- Loading/error/empty states
- Pagination where applicable

## API Integration

The mobile app communicates with the backend in two ways:

### 1. Direct Supabase (most operations)
```typescript
const { data, error } = await supabase
  .from('providers')
  .select('*')
  .eq('is_active', true);
```

### 2. Web API (complex operations)
```typescript
// For operations requiring server-side logic
const res = await fetch(`${API_URL}/api/providers?lat=52.5&lng=13.4&radius=50`);
```

Used for: geo-search, Stripe checkout, AI features, email sending.

## Testing

### Unit Tests (Jest)
```bash
# Run all 142 tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

**5 test suites, 142 tests** covering:
- `lib/utils.ts` -- 68 tests (formatPriceRange, getCategoryName, formatRelativeTime, validators)
- `lib/theme.ts` -- 38 tests (colors, darkColors, getColors, spacing, borderRadius, shadows)
- `lib/constants.ts` -- 25 tests (countries, languages, currencies, cities)
- `components/ui/Badge.tsx` -- 9 tests (rendering, styles, i18n)
- `components/ui/Button.tsx` -- 14 tests (variants, loading, disabled, events)

### Type Check
```bash
npx tsc --noEmit
```

### Lint
```bash
npx eslint .
```

### Manual Testing
1. Start Expo: `npx expo start --tunnel`
2. Scan QR with Expo Go
3. Test all flows from the user flows section above
4. For Google OAuth: run a development build (`npx expo start --dev-client --tunnel`)

### Key Test Scenarios
- [ ] Register new account
- [ ] Login with existing account
- [ ] Complete onboarding
- [ ] Browse providers (list + map)
- [ ] View provider profile (rating breakdown, service guarantees)
- [ ] Send message to provider
- [ ] Create a request
- [ ] Create a quick request
- [ ] Become a provider
- [ ] Edit provider profile
- [ ] Set availability
- [ ] View notifications
- [ ] Change language
- [ ] Toggle dark mode (System / Light / Dark)
- [ ] Search providers and verify recent searches appear
- [ ] Pull-to-refresh on all screens
- [ ] Deep link: `nativo://auth/callback`
- [ ] Admin panel (users, verifications, analytics)

## Deployment

### EAS Build Configuration (eas.json)

| Profile | Distribution | Use Case |
|---------|-------------|----------|
| development | internal | Dev builds with Expo Dev Client |
| preview | internal | Internal testing |
| production | store | App Store / Google Play |

### Release Process

1. Bump version in `app.json`
2. Run tests: `npm test`
3. Run type check: `npx tsc --noEmit`
4. Build: `eas build --platform all --profile production`
5. Submit: `eas submit --platform all`
6. Monitor via Expo Dashboard

## New Features (v2)

### Dark Mode
- ThemeProvider wraps entire app in `_layout.tsx`
- 3 modes: System (auto-detect via `useColorScheme`), Light, Dark
- Preference saved to AsyncStorage (`nativo-theme` key)
- Toggle in Profile > Appearance section
- StatusBar auto-adjusts (light/dark) based on theme

### Rating Breakdown
- Animated star distribution chart on provider detail page
- Shows average rating (large number), star icons, total reviews
- Per-star bars with percentage, color-coded (green/yellow/red)
- Staggered animation (600ms duration, 80ms delay per row)

### Recent Searches
- `useRecentSearches` hook with AsyncStorage persistence
- Max 10 entries, deduplication, case-insensitive
- Shows when search bar is focused and empty
- Each entry has clock icon, tap to search, X to remove
- "Clear all" button in header

### Service Guarantee Badges
- 5 guarantee types: punctuality, money-back, satisfaction, insurance, warranty
- Auto-derived from provider attributes (is_verified, rating, has_gewerbe, can_invoice)
- Horizontal scrollable colored chips with Ionicons
- Displayed on provider detail screen between stats and reviews

### Admin Panel
- 9-section admin dashboard accessible to users with `is_admin` flag
- Users: search, filter by role, toggle admin status
- Verifications: document review with OCR match scores, approve/reject
- Reports, Categories, Pages, Emails, Analytics, Finance, Settings
