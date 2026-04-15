-- ============================================================
-- UkrHelp Platform - Consolidated Database Setup
-- ============================================================
-- This migration creates all tables, indexes, RLS policies, functions,
-- and seed data needed for the complete platform.
-- All statements use IF NOT EXISTS for idempotent execution.
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================================
-- TABLE: users
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  city TEXT,
  country TEXT DEFAULT 'DE' NOT NULL,
  language TEXT DEFAULT 'uk' NOT NULL,
  is_provider BOOLEAN DEFAULT false NOT NULL,
  telegram_id BIGINT,
  telegram_username TEXT,
  notifications_email BOOLEAN DEFAULT true NOT NULL,
  notifications_push BOOLEAN DEFAULT true NOT NULL,
  notifications_telegram BOOLEAN DEFAULT false NOT NULL,
  last_seen TIMESTAMPTZ,
  preferred_service_language TEXT,
  onboarding_completed BOOLEAN DEFAULT false NOT NULL,
  preferred_categories INTEGER[] DEFAULT '{}' NOT NULL,
  is_admin BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_telegram_id ON users(telegram_id);
CREATE INDEX IF NOT EXISTS idx_users_is_provider ON users(is_provider);
CREATE INDEX IF NOT EXISTS idx_users_is_admin ON users(is_admin);
CREATE INDEX IF NOT EXISTS idx_users_preferred_categories ON users USING GIN(preferred_categories);

-- ============================================================
-- TABLE: categories
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_uk TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_de TEXT NOT NULL,
  name_en TEXT,
  icon TEXT,
  parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  sort_order INTEGER DEFAULT 0 NOT NULL,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_is_active ON categories(is_active);
CREATE INDEX IF NOT EXISTS idx_categories_sort_order ON categories(sort_order);

COMMENT ON COLUMN categories.parent_id IS 'Parent category ID for hierarchical grouping. NULL = top-level group.';

-- ============================================================
-- TABLE: providers
-- ============================================================
CREATE TABLE IF NOT EXISTS providers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT,
  city TEXT NOT NULL,
  country TEXT DEFAULT 'DE' NOT NULL,
  service_areas TEXT[],
  price_from NUMERIC(10,2),
  price_to NUMERIC(10,2),
  price_unit TEXT DEFAULT 'hour' NOT NULL,
  portfolio_urls TEXT[],
  is_verified BOOLEAN DEFAULT false NOT NULL,
  is_active BOOLEAN DEFAULT true NOT NULL,
  has_gewerbe BOOLEAN DEFAULT false NOT NULL,
  has_transport BOOLEAN DEFAULT false NOT NULL,
  can_invoice BOOLEAN DEFAULT false NOT NULL,
  rating NUMERIC(3,2) DEFAULT 0.0 NOT NULL,
  reviews_count INTEGER DEFAULT 0 NOT NULL,
  views_count INTEGER DEFAULT 0 NOT NULL,
  response_time_hours INTEGER,
  -- Verification fields
  verification_status TEXT CHECK (verification_status IN ('none', 'pending', 'approved', 'rejected')),
  gewerbe_url TEXT,
  id_url TEXT,
  verification_submitted_at TIMESTAMPTZ,
  verification_reviewed_at TIMESTAMPTZ,
  verification_rejection_reason TEXT,
  -- Passport verification
  passport_first_name TEXT,
  passport_last_name TEXT,
  passport_dob TEXT,
  passport_number TEXT,
  passport_photo_url TEXT,
  passport_hash TEXT,
  ocr_extracted_text TEXT,
  ocr_match_score NUMERIC(5,2),
  ocr_field_scores JSONB,
  -- Location
  latitude NUMERIC(10,7),
  longitude NUMERIC(10,7),
  service_radius INTEGER DEFAULT 50 NOT NULL,
  suggested_category TEXT,
  -- Google integration
  google_place_id TEXT,
  google_rating NUMERIC(2,1),
  google_reviews_count INTEGER DEFAULT 0 NOT NULL,
  -- Other fields
  languages_spoken TEXT[] DEFAULT '{}' NOT NULL,
  skills TEXT[] DEFAULT '{}' NOT NULL,
  search_vector TSVECTOR,
  last_activity_at TIMESTAMPTZ,
  about_me TEXT,
  video_url TEXT,
  certificates TEXT[] DEFAULT '{}' NOT NULL,
  faq JSONB DEFAULT '[]' NOT NULL,
  accepts_bookings BOOLEAN DEFAULT false NOT NULL,
  working_hours JSONB,
  subscription_plan TEXT DEFAULT 'free' NOT NULL CHECK (subscription_plan IN ('free', 'pro', 'business')),
  stripe_account_id TEXT,
  stripe_onboarding_complete BOOLEAN DEFAULT false NOT NULL,
  is_promoted BOOLEAN DEFAULT false NOT NULL,
  promotion_boost INTEGER DEFAULT 0 NOT NULL,
  currency TEXT DEFAULT 'EUR' NOT NULL,
  verification_type TEXT,
  verification_number TEXT,
  verification_document_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id)
);

CREATE INDEX IF NOT EXISTS idx_providers_user_id ON providers(user_id);
CREATE INDEX IF NOT EXISTS idx_providers_category_id ON providers(category_id);
CREATE INDEX IF NOT EXISTS idx_providers_city ON providers(city);
CREATE INDEX IF NOT EXISTS idx_providers_is_active ON providers(is_active);
CREATE INDEX IF NOT EXISTS idx_providers_is_verified ON providers(is_verified);
CREATE INDEX IF NOT EXISTS idx_providers_rating ON providers(rating DESC);
CREATE INDEX IF NOT EXISTS idx_providers_languages ON providers USING GIN(languages_spoken);
CREATE INDEX IF NOT EXISTS idx_providers_service_areas ON providers USING GIN(service_areas);
CREATE INDEX IF NOT EXISTS idx_providers_skills ON providers USING GIN(skills);
CREATE INDEX IF NOT EXISTS idx_providers_location ON providers(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_providers_search_vector ON providers USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS idx_providers_subscription_plan ON providers(subscription_plan);
CREATE INDEX IF NOT EXISTS idx_providers_is_promoted ON providers(is_promoted);

-- ============================================================
-- TABLE: requests
-- ============================================================
CREATE TABLE IF NOT EXISTS requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT,
  budget_from NUMERIC(10,2),
  budget_to NUMERIC(10,2),
  deadline TIMESTAMPTZ,
  images TEXT[],
  status TEXT DEFAULT 'open' NOT NULL CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  is_urgent BOOLEAN DEFAULT false NOT NULL,
  is_quick BOOLEAN DEFAULT false NOT NULL,
  require_verified BOOLEAN DEFAULT false NOT NULL,
  responses_count INTEGER DEFAULT 0 NOT NULL,
  views_count INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_requests_user_id ON requests(user_id);
CREATE INDEX IF NOT EXISTS idx_requests_category_id ON requests(category_id);
CREATE INDEX IF NOT EXISTS idx_requests_city ON requests(city);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_is_urgent ON requests(is_urgent);
CREATE INDEX IF NOT EXISTS idx_requests_created_at ON requests(created_at DESC);

-- ============================================================
-- TABLE: responses
-- ============================================================
CREATE TABLE IF NOT EXISTS responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  price NUMERIC(10,2),
  estimated_time TEXT,
  is_accepted BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_responses_request_id ON responses(request_id);
CREATE INDEX IF NOT EXISTS idx_responses_provider_id ON responses(provider_id);
CREATE INDEX IF NOT EXISTS idx_responses_created_at ON responses(created_at DESC);

-- ============================================================
-- TABLE: conversations
-- ============================================================
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  participant_1 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  participant_2 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id UUID REFERENCES requests(id) ON DELETE SET NULL,
  last_message TEXT,
  last_message_at TIMESTAMPTZ,
  unread_count_1 INTEGER DEFAULT 0 NOT NULL,
  unread_count_2 INTEGER DEFAULT 0 NOT NULL,
  archived_by_1 BOOLEAN DEFAULT false NOT NULL,
  archived_by_2 BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CHECK (participant_1 != participant_2)
);

CREATE INDEX IF NOT EXISTS idx_conversations_participant_1 ON conversations(participant_1);
CREATE INDEX IF NOT EXISTS idx_conversations_participant_2 ON conversations(participant_2);
CREATE INDEX IF NOT EXISTS idx_conversations_request_id ON conversations(request_id);
CREATE INDEX IF NOT EXISTS idx_conversations_last_message_at ON conversations(last_message_at DESC);

-- ============================================================
-- TABLE: messages
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  image_url TEXT,
  images TEXT[],
  is_read BOOLEAN DEFAULT false NOT NULL,
  reply_to_id UUID REFERENCES messages(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_is_read ON messages(is_read);

-- ============================================================
-- TABLE: reviews
-- ============================================================
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id UUID REFERENCES requests(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  service_type TEXT,
  tags TEXT[],
  images TEXT[],
  is_verified BOOLEAN DEFAULT false NOT NULL,
  provider_response TEXT,
  provider_response_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reviews_provider_id ON reviews(provider_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_request_id ON reviews(request_id);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews(rating);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at DESC);

-- ============================================================
-- TABLE: favorites
-- ============================================================
CREATE TABLE IF NOT EXISTS favorites (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (user_id, provider_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_user_id ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_provider_id ON favorites(provider_id);

-- ============================================================
-- TABLE: notifications
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  data JSONB,
  is_read BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

-- ============================================================
-- TABLE: reports
-- ============================================================
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  review_id UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  admin_notes TEXT,
  reported_type TEXT,
  reported_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  reviewed_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reports_reporter_id ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_review_id ON reports(review_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports(created_at DESC);

-- ============================================================
-- TABLE: bookings
-- ============================================================
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booking_date DATE NOT NULL,
  time_slot TEXT,
  service_description TEXT,
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
  notes TEXT,
  total_price NUMERIC(10,2),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  confirmed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancelled_by UUID REFERENCES users(id) ON DELETE SET NULL,
  cancellation_reason TEXT,
  reminder_sent_at TIMESTAMPTZ,
  escrow_id UUID
);

CREATE INDEX IF NOT EXISTS idx_bookings_provider_id ON bookings(provider_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_booking_date ON bookings(booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON bookings(created_at DESC);

-- ============================================================
-- TABLE: provider_availability
-- ============================================================
CREATE TABLE IF NOT EXISTS provider_availability (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  is_available BOOLEAN DEFAULT true NOT NULL,
  time_slots JSONB,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(provider_id, date)
);

CREATE INDEX IF NOT EXISTS idx_provider_availability_provider_id ON provider_availability(provider_id);
CREATE INDEX IF NOT EXISTS idx_provider_availability_date ON provider_availability(date);

-- ============================================================
-- TABLE: provider_portfolio_pairs
-- ============================================================
CREATE TABLE IF NOT EXISTS provider_portfolio_pairs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  before_image_url TEXT NOT NULL,
  after_image_url TEXT NOT NULL,
  caption TEXT,
  sort_order INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_portfolio_pairs_provider_id ON provider_portfolio_pairs(provider_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_pairs_sort_order ON provider_portfolio_pairs(sort_order);

-- ============================================================
-- TABLE: push_subscriptions
-- ============================================================
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON push_subscriptions(user_id);

-- ============================================================
-- TABLE: settings
-- ============================================================
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- TABLE: pages
-- ============================================================
CREATE TABLE IF NOT EXISTS pages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT NOT NULL UNIQUE,
  title_uk TEXT DEFAULT '' NOT NULL,
  title_de TEXT DEFAULT '' NOT NULL,
  title_ru TEXT DEFAULT '' NOT NULL,
  title_en TEXT DEFAULT '' NOT NULL,
  content_uk TEXT DEFAULT '' NOT NULL,
  content_de TEXT DEFAULT '' NOT NULL,
  content_ru TEXT DEFAULT '' NOT NULL,
  content_en TEXT DEFAULT '' NOT NULL,
  is_published BOOLEAN DEFAULT false NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_pages_slug ON pages(slug);
CREATE INDEX IF NOT EXISTS idx_pages_is_published ON pages(is_published);

-- ============================================================
-- TABLE: email_templates
-- ============================================================
CREATE TABLE IF NOT EXISTS email_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  subject_uk TEXT DEFAULT '' NOT NULL,
  subject_de TEXT DEFAULT '' NOT NULL,
  subject_ru TEXT DEFAULT '' NOT NULL,
  subject_en TEXT DEFAULT '' NOT NULL,
  body_uk TEXT DEFAULT '' NOT NULL,
  body_de TEXT DEFAULT '' NOT NULL,
  body_ru TEXT DEFAULT '' NOT NULL,
  body_en TEXT DEFAULT '' NOT NULL,
  variables TEXT[] DEFAULT '{}' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_templates_name ON email_templates(name);

-- ============================================================
-- TABLE: email_log
-- ============================================================
CREATE TABLE IF NOT EXISTS email_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  template_id UUID REFERENCES email_templates(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT DEFAULT 'sent' NOT NULL,
  error TEXT,
  sent_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  sent_by UUID REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_email_log_template_id ON email_log(template_id);
CREATE INDEX IF NOT EXISTS idx_email_log_recipient_email ON email_log(recipient_email);
CREATE INDEX IF NOT EXISTS idx_email_log_sent_at ON email_log(sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_log_status ON email_log(status);

-- ============================================================
-- TABLE: escrow_transactions
-- ============================================================
CREATE TABLE IF NOT EXISTS escrow_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID REFERENCES requests(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  response_id UUID REFERENCES responses(id) ON DELETE SET NULL,
  client_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT DEFAULT 'EUR' NOT NULL,
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'funded', 'released', 'disputed', 'refunded', 'cancelled')),
  description TEXT,
  funded_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,
  disputed_at TIMESTAMPTZ,
  refunded_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  auto_release_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_escrow_transactions_request_id ON escrow_transactions(request_id);
CREATE INDEX IF NOT EXISTS idx_escrow_transactions_booking_id ON escrow_transactions(booking_id);
CREATE INDEX IF NOT EXISTS idx_escrow_transactions_client_id ON escrow_transactions(client_id);
CREATE INDEX IF NOT EXISTS idx_escrow_transactions_provider_id ON escrow_transactions(provider_id);
CREATE INDEX IF NOT EXISTS idx_escrow_transactions_status ON escrow_transactions(status);

-- ============================================================
-- TABLE: disputes
-- ============================================================
CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  escrow_id UUID NOT NULL REFERENCES escrow_transactions(id) ON DELETE CASCADE,
  opened_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  description TEXT,
  evidence_urls TEXT[] DEFAULT '{}' NOT NULL,
  status TEXT DEFAULT 'open' NOT NULL CHECK (status IN ('open', 'under_review', 'resolved_client', 'resolved_provider', 'resolved_split', 'closed')),
  resolution TEXT,
  resolution_amount NUMERIC(10,2),
  admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
  admin_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_disputes_escrow_id ON disputes(escrow_id);
CREATE INDEX IF NOT EXISTS idx_disputes_opened_by ON disputes(opened_by);
CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes(status);
CREATE INDEX IF NOT EXISTS idx_disputes_created_at ON disputes(created_at DESC);

-- ============================================================
-- TABLE: google_reviews
-- ============================================================
CREATE TABLE IF NOT EXISTS google_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  google_review_id TEXT NOT NULL UNIQUE,
  author_name TEXT NOT NULL,
  author_photo_url TEXT,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  text TEXT,
  time TIMESTAMPTZ NOT NULL,
  language TEXT,
  imported_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_google_reviews_provider_id ON google_reviews(provider_id);
CREATE INDEX IF NOT EXISTS idx_google_reviews_google_review_id ON google_reviews(google_review_id);
CREATE INDEX IF NOT EXISTS idx_google_reviews_rating ON google_reviews(rating);

-- ============================================================
-- TABLE: user_contacts
-- ============================================================
CREATE TABLE IF NOT EXISTS user_contacts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT DEFAULT 'manual' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, contact_id),
  CHECK (user_id != contact_id)
);

CREATE INDEX IF NOT EXISTS idx_user_contacts_user_id ON user_contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_user_contacts_contact_id ON user_contacts(contact_id);

-- ============================================================
-- TABLE: referrals
-- ============================================================
CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  referrer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referred_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id ON referrals(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referred_id ON referrals(referred_id);
CREATE INDEX IF NOT EXISTS idx_referrals_provider_id ON referrals(provider_id);

-- ============================================================
-- TABLE: subscriptions
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES providers(id) ON DELETE CASCADE,
  plan TEXT DEFAULT 'free' NOT NULL CHECK (plan IN ('free', 'pro', 'business')),
  status TEXT DEFAULT 'active' NOT NULL CHECK (status IN ('active', 'canceled', 'past_due', 'trialing', 'incomplete')),
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  stripe_price_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT false NOT NULL,
  trial_end TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_provider_id ON subscriptions(provider_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_subscription_id ON subscriptions(stripe_subscription_id);

-- ============================================================
-- TABLE: promoted_listings
-- ============================================================
CREATE TABLE IF NOT EXISTS promoted_listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('active', 'paused', 'expired', 'pending')),
  budget_weekly NUMERIC(10,2) DEFAULT 0 NOT NULL,
  spent_total NUMERIC(10,2) DEFAULT 0 NOT NULL,
  impressions INTEGER DEFAULT 0 NOT NULL,
  clicks INTEGER DEFAULT 0 NOT NULL,
  stripe_payment_intent_id TEXT,
  start_date TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  end_date TIMESTAMPTZ,
  auto_renew BOOLEAN DEFAULT false NOT NULL,
  target_categories TEXT[],
  target_cities TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_promoted_listings_provider_id ON promoted_listings(provider_id);
CREATE INDEX IF NOT EXISTS idx_promoted_listings_status ON promoted_listings(status);
CREATE INDEX IF NOT EXISTS idx_promoted_listings_start_date ON promoted_listings(start_date);

-- ============================================================
-- TABLE: payments
-- ============================================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT DEFAULT 'EUR' NOT NULL,
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded')),
  stripe_payment_intent_id TEXT,
  stripe_invoice_id TEXT,
  description TEXT,
  metadata JSONB DEFAULT '{}' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_created_at ON payments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_payment_intent_id ON payments(stripe_payment_intent_id);

-- ============================================================
-- TABLE: response_limits
-- ============================================================
CREATE TABLE IF NOT EXISTS response_limits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  responses_used INTEGER DEFAULT 0 NOT NULL,
  responses_limit INTEGER DEFAULT 5 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(provider_id, month)
);

CREATE INDEX IF NOT EXISTS idx_response_limits_provider_id ON response_limits(provider_id);
CREATE INDEX IF NOT EXISTS idx_response_limits_month ON response_limits(month);

-- ============================================================
-- TABLE: legal_pages
-- ============================================================
CREATE TABLE IF NOT EXISTS legal_pages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  country TEXT NOT NULL,
  type TEXT NOT NULL,
  language TEXT DEFAULT 'de' NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER DEFAULT 1 NOT NULL,
  published_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(country, type, language, version)
);

CREATE INDEX IF NOT EXISTS idx_legal_pages_country ON legal_pages(country);
CREATE INDEX IF NOT EXISTS idx_legal_pages_type ON legal_pages(type);
CREATE INDEX IF NOT EXISTS idx_legal_pages_language ON legal_pages(language);

-- ============================================================
-- TABLE: user_consents
-- ============================================================
CREATE TABLE IF NOT EXISTS user_consents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  version INTEGER NOT NULL,
  country TEXT NOT NULL,
  consented_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  ip_address TEXT
);

CREATE INDEX IF NOT EXISTS idx_user_consents_user_id ON user_consents(user_id);
CREATE INDEX IF NOT EXISTS idx_user_consents_consent_type ON user_consents(consent_type);

-- ============================================================
-- TABLE: referral_codes
-- ============================================================
CREATE TABLE IF NOT EXISTS referral_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  type TEXT DEFAULT 'general' NOT NULL,
  uses_count INTEGER DEFAULT 0 NOT NULL,
  max_uses INTEGER,
  reward_type TEXT DEFAULT 'discount' NOT NULL,
  reward_value NUMERIC(10,2) DEFAULT 0 NOT NULL,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_referral_codes_user_id ON referral_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON referral_codes(code);
CREATE INDEX IF NOT EXISTS idx_referral_codes_is_active ON referral_codes(is_active);

-- ============================================================
-- TABLE: referral_signups
-- ============================================================
CREATE TABLE IF NOT EXISTS referral_signups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  referral_code_id UUID NOT NULL REFERENCES referral_codes(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  referrer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' NOT NULL,
  referrer_rewarded BOOLEAN DEFAULT false NOT NULL,
  referred_rewarded BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  activated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_referral_signups_referral_code_id ON referral_signups(referral_code_id);
CREATE INDEX IF NOT EXISTS idx_referral_signups_referred_user_id ON referral_signups(referred_user_id);
CREATE INDEX IF NOT EXISTS idx_referral_signups_referrer_user_id ON referral_signups(referrer_user_id);

-- ============================================================
-- TABLE: seo_landing_pages
-- ============================================================
CREATE TABLE IF NOT EXISTS seo_landing_pages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT NOT NULL UNIQUE,
  country TEXT NOT NULL,
  city TEXT,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  language TEXT,
  title TEXT NOT NULL,
  meta_description TEXT,
  h1 TEXT NOT NULL,
  content TEXT,
  providers_count INTEGER DEFAULT 0 NOT NULL,
  is_published BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_slug ON seo_landing_pages(slug);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_country ON seo_landing_pages(country);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_city ON seo_landing_pages(city);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_category_id ON seo_landing_pages(category_id);
CREATE INDEX IF NOT EXISTS idx_seo_landing_pages_is_published ON seo_landing_pages(is_published);

-- ============================================================
-- TABLE: blog_posts
-- ============================================================
CREATE TABLE IF NOT EXISTS blog_posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT NOT NULL,
  cover_image_url TEXT,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  language TEXT DEFAULT 'uk' NOT NULL,
  tags TEXT[] DEFAULT '{}' NOT NULL,
  is_published BOOLEAN DEFAULT false NOT NULL,
  published_at TIMESTAMPTZ,
  views_count INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_slug ON blog_posts(slug);
CREATE INDEX IF NOT EXISTS idx_blog_posts_author_id ON blog_posts(author_id);
CREATE INDEX IF NOT EXISTS idx_blog_posts_language ON blog_posts(language);
CREATE INDEX IF NOT EXISTS idx_blog_posts_is_published ON blog_posts(is_published);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published_at ON blog_posts(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_posts_tags ON blog_posts USING GIN(tags);

-- ============================================================
-- TABLE: ai_category_suggestions
-- ============================================================
CREATE TABLE IF NOT EXISTS ai_category_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID REFERENCES requests(id) ON DELETE SET NULL,
  input_text TEXT NOT NULL,
  suggested_category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  confidence NUMERIC(5,2),
  accepted BOOLEAN,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_category_suggestions_request_id ON ai_category_suggestions(request_id);
CREATE INDEX IF NOT EXISTS idx_ai_category_suggestions_suggested_category_id ON ai_category_suggestions(suggested_category_id);

-- ============================================================
-- TABLE: pricing_suggestions
-- ============================================================
CREATE TABLE IF NOT EXISTS pricing_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  city TEXT NOT NULL,
  country TEXT DEFAULT 'DE' NOT NULL,
  avg_price_from NUMERIC(10,2),
  avg_price_to NUMERIC(10,2),
  median_price NUMERIC(10,2),
  sample_size INTEGER DEFAULT 0 NOT NULL,
  calculated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(category_id, city, country)
);

CREATE INDEX IF NOT EXISTS idx_pricing_suggestions_category_id ON pricing_suggestions(category_id);
CREATE INDEX IF NOT EXISTS idx_pricing_suggestions_city ON pricing_suggestions(city);

-- ============================================================
-- DATABASE FUNCTIONS
-- ============================================================

-- Function: calculate_distance (Haversine formula)
CREATE OR REPLACE FUNCTION calculate_distance(
  lat1 NUMERIC,
  lon1 NUMERIC,
  lat2 NUMERIC,
  lon2 NUMERIC
) RETURNS NUMERIC AS $$
DECLARE
  R NUMERIC := 6371; -- Earth radius in km
  dLat NUMERIC;
  dLon NUMERIC;
  a NUMERIC;
  c NUMERIC;
BEGIN
  dLat := radians(lat2 - lat1);
  dLon := radians(lon2 - lon1);
  a := sin(dLat/2) * sin(dLat/2) +
       cos(radians(lat1)) * cos(radians(lat2)) *
       sin(dLon/2) * sin(dLon/2);
  c := 2 * atan2(sqrt(a), sqrt(1-a));
  RETURN R * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function: providers_within_radius
CREATE OR REPLACE FUNCTION providers_within_radius(
  user_lat NUMERIC,
  user_lon NUMERIC,
  radius_km NUMERIC
) RETURNS SETOF providers AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM providers p
  WHERE p.latitude IS NOT NULL
    AND p.longitude IS NOT NULL
    AND p.is_active = true
    AND calculate_distance(user_lat, user_lon, p.latitude, p.longitude) <= radius_km;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_portfolio_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE escrow_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE google_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE promoted_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE response_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE legal_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_signups ENABLE ROW LEVEL SECURITY;
ALTER TABLE seo_landing_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_category_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_suggestions ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS POLICIES: users
-- ============================================================
DROP POLICY IF EXISTS "Users can view their own data" ON users;
CREATE POLICY "Users can view their own data" ON users
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own data" ON users;
CREATE POLICY "Users can update their own data" ON users
  FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can view all users" ON users;
CREATE POLICY "Admins can view all users" ON users
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

DROP POLICY IF EXISTS "Admins can update all users" ON users;
CREATE POLICY "Admins can update all users" ON users
  FOR UPDATE USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: categories (public read)
-- ============================================================
DROP POLICY IF EXISTS "Categories are publicly readable" ON categories;
CREATE POLICY "Categories are publicly readable" ON categories
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage categories" ON categories;
CREATE POLICY "Admins can manage categories" ON categories
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: providers (public read, owner edit)
-- ============================================================
DROP POLICY IF EXISTS "Providers are publicly readable" ON providers;
CREATE POLICY "Providers are publicly readable" ON providers
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Provider owners can update their provider" ON providers;
CREATE POLICY "Provider owners can update their provider" ON providers
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Provider owners can delete their provider" ON providers;
CREATE POLICY "Provider owners can delete their provider" ON providers
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can create providers" ON providers;
CREATE POLICY "Authenticated users can create providers" ON providers
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage all providers" ON providers;
CREATE POLICY "Admins can manage all providers" ON providers
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: requests (public read, owner edit)
-- ============================================================
DROP POLICY IF EXISTS "Requests are publicly readable" ON requests;
CREATE POLICY "Requests are publicly readable" ON requests
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Request owners can update their requests" ON requests;
CREATE POLICY "Request owners can update their requests" ON requests
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Request owners can delete their requests" ON requests;
CREATE POLICY "Request owners can delete their requests" ON requests
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can create requests" ON requests;
CREATE POLICY "Authenticated users can create requests" ON requests
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: responses (providers can create, all can read)
-- ============================================================
DROP POLICY IF EXISTS "Responses are publicly readable" ON responses;
CREATE POLICY "Responses are publicly readable" ON responses
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Providers can create responses" ON responses;
CREATE POLICY "Providers can create responses" ON responses
  FOR INSERT WITH CHECK (EXISTS (
    SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Response owners can update their responses" ON responses;
CREATE POLICY "Response owners can update their responses" ON responses
  FOR UPDATE USING (EXISTS (
    SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid()
  ));

-- ============================================================
-- RLS POLICIES: conversations (participants only)
-- ============================================================
DROP POLICY IF EXISTS "Participants can view their conversations" ON conversations;
CREATE POLICY "Participants can view their conversations" ON conversations
  FOR SELECT USING (auth.uid() = participant_1 OR auth.uid() = participant_2);

DROP POLICY IF EXISTS "Participants can update their conversations" ON conversations;
CREATE POLICY "Participants can update their conversations" ON conversations
  FOR UPDATE USING (auth.uid() = participant_1 OR auth.uid() = participant_2);

DROP POLICY IF EXISTS "Authenticated users can create conversations" ON conversations;
CREATE POLICY "Authenticated users can create conversations" ON conversations
  FOR INSERT WITH CHECK (auth.uid() = participant_1 OR auth.uid() = participant_2);

-- ============================================================
-- RLS POLICIES: messages (conversation participants only)
-- ============================================================
DROP POLICY IF EXISTS "Participants can view conversation messages" ON messages;
CREATE POLICY "Participants can view conversation messages" ON messages
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM conversations
    WHERE id = conversation_id
      AND (participant_1 = auth.uid() OR participant_2 = auth.uid())
  ));

DROP POLICY IF EXISTS "Participants can create messages" ON messages;
CREATE POLICY "Participants can create messages" ON messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (
      SELECT 1 FROM conversations
      WHERE id = conversation_id
        AND (participant_1 = auth.uid() OR participant_2 = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Message senders can update their messages" ON messages;
CREATE POLICY "Message senders can update their messages" ON messages
  FOR UPDATE USING (auth.uid() = sender_id);

-- ============================================================
-- RLS POLICIES: reviews (public read, authenticated create)
-- ============================================================
DROP POLICY IF EXISTS "Reviews are publicly readable" ON reviews;
CREATE POLICY "Reviews are publicly readable" ON reviews
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can create reviews" ON reviews;
CREATE POLICY "Authenticated users can create reviews" ON reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Review authors can update their reviews" ON reviews;
CREATE POLICY "Review authors can update their reviews" ON reviews
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Provider owners can respond to reviews" ON reviews;
CREATE POLICY "Provider owners can respond to reviews" ON reviews
  FOR UPDATE USING (EXISTS (
    SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid()
  ));

-- ============================================================
-- RLS POLICIES: favorites (user owns)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their favorites" ON favorites;
CREATE POLICY "Users can view their favorites" ON favorites
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create favorites" ON favorites;
CREATE POLICY "Users can create favorites" ON favorites
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their favorites" ON favorites;
CREATE POLICY "Users can delete their favorites" ON favorites
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: notifications (user owns)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their notifications" ON notifications;
CREATE POLICY "Users can view their notifications" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their notifications" ON notifications;
CREATE POLICY "Users can update their notifications" ON notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: reports (authenticated users, admin full access)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their own reports" ON reports;
CREATE POLICY "Users can view their own reports" ON reports
  FOR SELECT USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Authenticated users can create reports" ON reports;
CREATE POLICY "Authenticated users can create reports" ON reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Admins can manage all reports" ON reports;
CREATE POLICY "Admins can manage all reports" ON reports
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: bookings (provider and user)
-- ============================================================
DROP POLICY IF EXISTS "Providers and users can view their bookings" ON bookings;
CREATE POLICY "Providers and users can view their bookings" ON bookings
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users can create bookings" ON bookings;
CREATE POLICY "Users can create bookings" ON bookings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Providers and users can update bookings" ON bookings;
CREATE POLICY "Providers and users can update bookings" ON bookings
  FOR UPDATE USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid())
  );

-- ============================================================
-- RLS POLICIES: provider_availability (provider owns)
-- ============================================================
DROP POLICY IF EXISTS "Provider availability is publicly readable" ON provider_availability;
CREATE POLICY "Provider availability is publicly readable" ON provider_availability
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Providers can manage their availability" ON provider_availability;
CREATE POLICY "Providers can manage their availability" ON provider_availability
  FOR ALL USING (EXISTS (
    SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid()
  ));

-- ============================================================
-- RLS POLICIES: provider_portfolio_pairs (public read, provider edit)
-- ============================================================
DROP POLICY IF EXISTS "Portfolio pairs are publicly readable" ON provider_portfolio_pairs;
CREATE POLICY "Portfolio pairs are publicly readable" ON provider_portfolio_pairs
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Providers can manage their portfolio" ON provider_portfolio_pairs;
CREATE POLICY "Providers can manage their portfolio" ON provider_portfolio_pairs
  FOR ALL USING (EXISTS (
    SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid()
  ));

-- ============================================================
-- RLS POLICIES: push_subscriptions (user owns)
-- ============================================================
DROP POLICY IF EXISTS "Users can manage their push subscriptions" ON push_subscriptions;
CREATE POLICY "Users can manage their push subscriptions" ON push_subscriptions
  FOR ALL USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: settings (admin only)
-- ============================================================
DROP POLICY IF EXISTS "Settings are publicly readable" ON settings;
CREATE POLICY "Settings are publicly readable" ON settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage settings" ON settings;
CREATE POLICY "Admins can manage settings" ON settings
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: pages (public read published, admin full)
-- ============================================================
DROP POLICY IF EXISTS "Published pages are publicly readable" ON pages;
CREATE POLICY "Published pages are publicly readable" ON pages
  FOR SELECT USING (is_published = true OR EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

DROP POLICY IF EXISTS "Admins can manage pages" ON pages;
CREATE POLICY "Admins can manage pages" ON pages
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: email_templates (admin only)
-- ============================================================
DROP POLICY IF EXISTS "Admins can manage email templates" ON email_templates;
CREATE POLICY "Admins can manage email templates" ON email_templates
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: email_log (admin only)
-- ============================================================
DROP POLICY IF EXISTS "Admins can view email log" ON email_log;
CREATE POLICY "Admins can view email log" ON email_log
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: escrow_transactions (parties involved)
-- ============================================================
DROP POLICY IF EXISTS "Escrow parties can view transactions" ON escrow_transactions;
CREATE POLICY "Escrow parties can view transactions" ON escrow_transactions
  FOR SELECT USING (
    auth.uid() = client_id
    OR EXISTS (SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Clients can create escrow transactions" ON escrow_transactions;
CREATE POLICY "Clients can create escrow transactions" ON escrow_transactions
  FOR INSERT WITH CHECK (auth.uid() = client_id);

DROP POLICY IF EXISTS "Escrow parties can update transactions" ON escrow_transactions;
CREATE POLICY "Escrow parties can update transactions" ON escrow_transactions
  FOR UPDATE USING (
    auth.uid() = client_id
    OR EXISTS (SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid())
  );

-- ============================================================
-- RLS POLICIES: disputes (parties and admin)
-- ============================================================
DROP POLICY IF EXISTS "Dispute parties can view disputes" ON disputes;
CREATE POLICY "Dispute parties can view disputes" ON disputes
  FOR SELECT USING (
    auth.uid() = opened_by
    OR EXISTS (
      SELECT 1 FROM escrow_transactions e
      WHERE e.id = escrow_id
        AND (e.client_id = auth.uid() OR EXISTS (
          SELECT 1 FROM providers WHERE id = e.provider_id AND user_id = auth.uid()
        ))
    )
  );

DROP POLICY IF EXISTS "Parties can create disputes" ON disputes;
CREATE POLICY "Parties can create disputes" ON disputes
  FOR INSERT WITH CHECK (auth.uid() = opened_by);

DROP POLICY IF EXISTS "Admins can manage disputes" ON disputes;
CREATE POLICY "Admins can manage disputes" ON disputes
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: google_reviews (public read)
-- ============================================================
DROP POLICY IF EXISTS "Google reviews are publicly readable" ON google_reviews;
CREATE POLICY "Google reviews are publicly readable" ON google_reviews
  FOR SELECT USING (true);

-- ============================================================
-- RLS POLICIES: user_contacts (user owns)
-- ============================================================
DROP POLICY IF EXISTS "Users can manage their contacts" ON user_contacts;
CREATE POLICY "Users can manage their contacts" ON user_contacts
  FOR ALL USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: referrals (parties involved)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their referrals" ON referrals;
CREATE POLICY "Users can view their referrals" ON referrals
  FOR SELECT USING (auth.uid() = referrer_id OR auth.uid() = referred_id);

DROP POLICY IF EXISTS "Users can create referrals" ON referrals;
CREATE POLICY "Users can create referrals" ON referrals
  FOR INSERT WITH CHECK (auth.uid() = referrer_id);

-- ============================================================
-- RLS POLICIES: subscriptions (user/provider owns)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their subscriptions" ON subscriptions;
CREATE POLICY "Users can view their subscriptions" ON subscriptions
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users can create subscriptions" ON subscriptions;
CREATE POLICY "Users can create subscriptions" ON subscriptions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their subscriptions" ON subscriptions;
CREATE POLICY "Users can update their subscriptions" ON subscriptions
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: promoted_listings (provider owns)
-- ============================================================
DROP POLICY IF EXISTS "Promoted listings are publicly readable" ON promoted_listings;
CREATE POLICY "Promoted listings are publicly readable" ON promoted_listings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Providers can manage their promotions" ON promoted_listings;
CREATE POLICY "Providers can manage their promotions" ON promoted_listings
  FOR ALL USING (EXISTS (
    SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid()
  ));

-- ============================================================
-- RLS POLICIES: payments (user owns)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their payments" ON payments;
CREATE POLICY "Users can view their payments" ON payments
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create payments" ON payments;
CREATE POLICY "Users can create payments" ON payments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all payments" ON payments;
CREATE POLICY "Admins can view all payments" ON payments
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: response_limits (provider owns)
-- ============================================================
DROP POLICY IF EXISTS "Providers can view their response limits" ON response_limits;
CREATE POLICY "Providers can view their response limits" ON response_limits
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM providers WHERE id = provider_id AND user_id = auth.uid()
  ));

-- ============================================================
-- RLS POLICIES: legal_pages (public read, admin edit)
-- ============================================================
DROP POLICY IF EXISTS "Legal pages are publicly readable" ON legal_pages;
CREATE POLICY "Legal pages are publicly readable" ON legal_pages
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage legal pages" ON legal_pages;
CREATE POLICY "Admins can manage legal pages" ON legal_pages
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: user_consents (user owns)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their consents" ON user_consents;
CREATE POLICY "Users can view their consents" ON user_consents
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create consents" ON user_consents;
CREATE POLICY "Users can create consents" ON user_consents
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: referral_codes (user owns)
-- ============================================================
DROP POLICY IF EXISTS "Referral codes are publicly readable" ON referral_codes;
CREATE POLICY "Referral codes are publicly readable" ON referral_codes
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can manage their referral codes" ON referral_codes;
CREATE POLICY "Users can manage their referral codes" ON referral_codes
  FOR ALL USING (auth.uid() = user_id);

-- ============================================================
-- RLS POLICIES: referral_signups (parties involved)
-- ============================================================
DROP POLICY IF EXISTS "Users can view their referral signups" ON referral_signups;
CREATE POLICY "Users can view their referral signups" ON referral_signups
  FOR SELECT USING (auth.uid() = referred_user_id OR auth.uid() = referrer_user_id);

-- ============================================================
-- RLS POLICIES: seo_landing_pages (public read published, admin all)
-- ============================================================
DROP POLICY IF EXISTS "Published SEO pages are publicly readable" ON seo_landing_pages;
CREATE POLICY "Published SEO pages are publicly readable" ON seo_landing_pages
  FOR SELECT USING (is_published = true OR EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

DROP POLICY IF EXISTS "Admins can manage SEO landing pages" ON seo_landing_pages;
CREATE POLICY "Admins can manage SEO landing pages" ON seo_landing_pages
  FOR ALL USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: blog_posts (public read published, admin/author edit)
-- ============================================================
DROP POLICY IF EXISTS "Published blog posts are publicly readable" ON blog_posts;
CREATE POLICY "Published blog posts are publicly readable" ON blog_posts
  FOR SELECT USING (is_published = true OR auth.uid() = author_id OR EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

DROP POLICY IF EXISTS "Authors can create blog posts" ON blog_posts;
CREATE POLICY "Authors can create blog posts" ON blog_posts
  FOR INSERT WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Authors can update their blog posts" ON blog_posts;
CREATE POLICY "Authors can update their blog posts" ON blog_posts
  FOR UPDATE USING (auth.uid() = author_id OR EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: ai_category_suggestions (admin only)
-- ============================================================
DROP POLICY IF EXISTS "Admins can view AI suggestions" ON ai_category_suggestions;
CREATE POLICY "Admins can view AI suggestions" ON ai_category_suggestions
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM users WHERE id = auth.uid() AND is_admin = true
  ));

-- ============================================================
-- RLS POLICIES: pricing_suggestions (public read)
-- ============================================================
DROP POLICY IF EXISTS "Pricing suggestions are publicly readable" ON pricing_suggestions;
CREATE POLICY "Pricing suggestions are publicly readable" ON pricing_suggestions
  FOR SELECT USING (true);

-- ============================================================
-- SEED DATA: Categories (13 base + 50+ expanded with hierarchy)
-- ============================================================

-- Step 1: Insert parent category groups
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, sort_order, is_active)
VALUES
  ('home-repair', 'Дім і ремонт', 'Дом и ремонт', 'Haus & Reparatur', 'Home & Repair', '🏠', 1, true),
  ('auto-services', 'Авто', 'Авто', 'Auto', 'Auto Services', '🚗', 2, true),
  ('beauty-health', 'Краса і здоров''я', 'Красота и здоровье', 'Schönheit & Gesundheit', 'Beauty & Health', '💆', 3, true),
  ('education', 'Освіта', 'Образование', 'Bildung', 'Education', '🎓', 4, true),
  ('legal-finance', 'Юридичні та фінансові', 'Юридические и финансовые', 'Recht & Finanzen', 'Legal & Finance', '⚖️', 5, true),
  ('it-digital', 'IT та digital', 'IT и digital', 'IT & Digital', 'IT & Digital', '💻', 6, true),
  ('moving-logistics', 'Переїзд і логістика', 'Переезд и логистика', 'Umzug & Logistik', 'Moving & Logistics', '📦', 7, true),
  ('cleaning-services', 'Прибирання', 'Уборка', 'Reinigung', 'Cleaning', '🧹', 8, true),
  ('care-services', 'Догляд за людьми', 'Уход за людьми', 'Pflege & Betreuung', 'Care Services', '👶', 9, true),
  ('translation-docs', 'Переклад і документи', 'Перевод и документы', 'Übersetzung & Dokumente', 'Translation & Documents', '📝', 10, true),
  ('events', 'Заходи та свята', 'Мероприятия и праздники', 'Veranstaltungen & Feste', 'Events & Celebrations', '🎉', 11, true),
  ('other-services', 'Інше', 'Другое', 'Sonstiges', 'Other', '🔧', 99, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order;

-- Step 2: Insert original 13 base categories as subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('cleaning', 'Прибирання', 'Уборка', 'Reinigung', 'Cleaning', '🧹',
    (SELECT id FROM categories WHERE slug = 'cleaning-services'), 801, true),
  ('plumber', 'Сантехнік', 'Сантехник', 'Klempner', 'Plumbing', '🚿',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 101, true),
  ('electrician', 'Електрик', 'Электрик', 'Elektriker', 'Electrical', '⚡',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 102, true),
  ('painter', 'Маляр', 'Маляр', 'Maler', 'Painting', '🎨',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 103, true),
  ('moving', 'Переїзд', 'Переезд', 'Umzug', 'Moving', '📦',
    (SELECT id FROM categories WHERE slug = 'moving-logistics'), 701, true),
  ('repair', 'Ремонт', 'Ремонт', 'Reparatur', 'Repair', '🔧',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 104, true),
  ('translation', 'Переклад', 'Перевод', 'Übersetzung', 'Translation', '📝',
    (SELECT id FROM categories WHERE slug = 'translation-docs'), 1001, true),
  ('beauty', 'Краса', 'Красота', 'Schönheit', 'Beauty', '💇',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 301, true),
  ('it', 'IT послуги', 'IT услуги', 'IT-Dienstleistungen', 'IT Services', '💻',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 601, true),
  ('tutoring', 'Репетиторство', 'Репетиторство', 'Nachhilfe', 'Tutoring', '📚',
    (SELECT id FROM categories WHERE slug = 'education'), 401, true),
  ('childcare', 'Няні та догляд', 'Уход за детьми', 'Kinderbetreuung', 'Childcare', '👶',
    (SELECT id FROM categories WHERE slug = 'care-services'), 901, true),
  ('legal', 'Юридичні послуги', 'Юридические услуги', 'Rechtsberatung', 'Legal Services', '⚖️',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 501, true),
  ('auto', 'Авто', 'Авто', 'Auto', 'Auto Services', '🚗',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 201, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Step 3: Add new expanded subcategories (Home & Repair)
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('tiler', 'Плиточник', 'Плиточник', 'Fliesenleger', 'Tiler', '🔲',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 105, true),
  ('carpenter', 'Столяр', 'Столяр', 'Tischler', 'Carpenter', '🪚',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 106, true),
  ('roofer', 'Покрівельник', 'Кровельщик', 'Dachdecker', 'Roofer', '🏗️',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 107, true),
  ('glazier', 'Склярник', 'Стекольщик', 'Glaser', 'Glazier', '🪟',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 108, true),
  ('interior-design', 'Дизайн інтер''єру', 'Дизайн интерьера', 'Innenarchitektur', 'Interior Design', '🎨',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 109, true),
  ('landscaping', 'Ландшафтний дизайн', 'Ландшафтный дизайн', 'Landschaftsbau', 'Landscaping', '🌿',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 110, true),
  ('heating-hvac', 'Опалення та кондиціонування', 'Отопление и кондиционирование', 'Heizung & Klima', 'Heating & HVAC', '🌡️',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 111, true),
  ('flooring', 'Підлога та паркет', 'Полы и паркет', 'Boden & Parkett', 'Flooring', '🪵',
    (SELECT id FROM categories WHERE slug = 'home-repair'), 112, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Auto subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('auto-mechanic', 'Автомеханік', 'Автомеханик', 'KFZ-Mechaniker', 'Auto Mechanic', '🔧',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 202, true),
  ('auto-electric', 'Автоелектрик', 'Автоэлектрик', 'KFZ-Elektriker', 'Auto Electrician', '⚡',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 203, true),
  ('tire-service', 'Шиномонтаж', 'Шиномонтаж', 'Reifenservice', 'Tire Service', '🛞',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 204, true),
  ('body-repair', 'Кузовний ремонт', 'Кузовной ремонт', 'Karosseriereparatur', 'Body Repair', '🚙',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 205, true),
  ('car-wash', 'Автомийка', 'Автомойка', 'Autowäsche', 'Car Wash', '🧽',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 206, true),
  ('tow-service', 'Евакуатор', 'Эвакуатор', 'Abschleppdienst', 'Tow Service', '🚛',
    (SELECT id FROM categories WHERE slug = 'auto-services'), 207, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Beauty & Health subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('hairdresser', 'Перукар', 'Парикмахер', 'Friseur', 'Hairdresser', '💇',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 302, true),
  ('cosmetologist', 'Косметолог', 'Косметолог', 'Kosmetikerin', 'Cosmetologist', '✨',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 303, true),
  ('manicure', 'Манікюр / педикюр', 'Маникюр / педикюр', 'Maniküre / Pediküre', 'Manicure / Pedicure', '💅',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 304, true),
  ('massage', 'Масажист', 'Массажист', 'Masseur/in', 'Massage Therapist', '💆',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 305, true),
  ('dentist', 'Стоматолог', 'Стоматолог', 'Zahnarzt', 'Dentist', '🦷',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 306, true),
  ('psychologist', 'Психолог', 'Психолог', 'Psychologe/in', 'Psychologist', '🧠',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 307, true),
  ('speech-therapist', 'Логопед', 'Логопед', 'Logopäde/in', 'Speech Therapist', '🗣️',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 308, true),
  ('physiotherapist', 'Фізіотерапевт', 'Физиотерапевт', 'Physiotherapeut/in', 'Physiotherapist', '🏃',
    (SELECT id FROM categories WHERE slug = 'beauty-health'), 309, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Education subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('language-tutor', 'Репетитор з мов', 'Репетитор по языкам', 'Sprachlehrer/in', 'Language Tutor', '🌍',
    (SELECT id FROM categories WHERE slug = 'education'), 402, true),
  ('math-tutor', 'Репетитор з математики', 'Репетитор по математике', 'Mathe-Nachhilfe', 'Math Tutor', '📐',
    (SELECT id FROM categories WHERE slug = 'education'), 403, true),
  ('music-teacher', 'Вчитель музики', 'Учитель музыки', 'Musiklehrer/in', 'Music Teacher', '🎵',
    (SELECT id FROM categories WHERE slug = 'education'), 404, true),
  ('driving-school', 'Автошкола', 'Автошкола', 'Fahrschule', 'Driving School', '🚗',
    (SELECT id FROM categories WHERE slug = 'education'), 405, true),
  ('exam-prep', 'Підготовка до іспитів', 'Подготовка к экзаменам', 'Prüfungsvorbereitung', 'Exam Preparation', '📝',
    (SELECT id FROM categories WHERE slug = 'education'), 406, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Legal & Finance subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('tax-advisor', 'Податковий консультант', 'Налоговый консультант', 'Steuerberater/in', 'Tax Advisor', '📊',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 502, true),
  ('accountant', 'Бухгалтер', 'Бухгалтер', 'Buchhalter/in', 'Accountant', '📑',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 503, true),
  ('insurance-agent', 'Страховий агент', 'Страховой агент', 'Versicherungsberater/in', 'Insurance Agent', '🛡️',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 504, true),
  ('immigration', 'Імміграційний консультант', 'Иммиграционный консультант', 'Einwanderungsberater/in', 'Immigration Consultant', '🛂',
    (SELECT id FROM categories WHERE slug = 'legal-finance'), 505, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- IT & Digital subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('computer-repair', 'Ремонт комп''ютерів', 'Ремонт компьютеров', 'PC-Reparatur', 'Computer Repair', '🖥️',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 602, true),
  ('web-development', 'Створення сайтів', 'Создание сайтов', 'Webentwicklung', 'Web Development', '🌐',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 603, true),
  ('seo-marketing', 'SEO та маркетинг', 'SEO и маркетинг', 'SEO & Marketing', 'SEO & Marketing', '📈',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 604, true),
  ('photographer', 'Фотограф', 'Фотограф', 'Fotograf/in', 'Photographer', '📷',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 605, true),
  ('videographer', 'Відеограф', 'Видеограф', 'Videograf/in', 'Videographer', '🎬',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 606, true),
  ('smm', 'SMM / соцмережі', 'SMM / соцсети', 'Social Media Management', 'Social Media', '📱',
    (SELECT id FROM categories WHERE slug = 'it-digital'), 607, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Moving & Logistics subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('cargo', 'Вантажоперевезення', 'Грузоперевозки', 'Gütertransport', 'Cargo Transport', '🚚',
    (SELECT id FROM categories WHERE slug = 'moving-logistics'), 702, true),
  ('courier', 'Кур''єр', 'Курьер', 'Kurier', 'Courier', '🏍️',
    (SELECT id FROM categories WHERE slug = 'moving-logistics'), 703, true),
  ('homeland-delivery', 'Доставка з батьківщини', 'Доставка с родины', 'Lieferung aus der Heimat', 'Homeland Delivery', '🌍',
    (SELECT id FROM categories WHERE slug = 'moving-logistics'), 704, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Cleaning subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('office-cleaning', 'Прибирання офісів', 'Уборка офисов', 'Büroreinigung', 'Office Cleaning', '🏢',
    (SELECT id FROM categories WHERE slug = 'cleaning-services'), 802, true),
  ('window-cleaning', 'Миття вікон', 'Мытье окон', 'Fensterreinigung', 'Window Cleaning', '🪟',
    (SELECT id FROM categories WHERE slug = 'cleaning-services'), 803, true),
  ('dry-cleaning', 'Хімчистка', 'Химчистка', 'Chemische Reinigung', 'Dry Cleaning', '👔',
    (SELECT id FROM categories WHERE slug = 'cleaning-services'), 804, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Care Services subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('elderly-care', 'Сиделка', 'Сиделка', 'Altenpflege', 'Elderly Care', '🧓',
    (SELECT id FROM categories WHERE slug = 'care-services'), 902, true),
  ('home-helper', 'Помічник по дому', 'Помощник по дому', 'Haushaltshilfe', 'Home Helper', '🏡',
    (SELECT id FROM categories WHERE slug = 'care-services'), 903, true),
  ('pet-care', 'Догляд за тваринами', 'Уход за животными', 'Tierbetreuung', 'Pet Care', '🐕',
    (SELECT id FROM categories WHERE slug = 'care-services'), 904, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Translation & Documents subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('interpretation', 'Усний переклад', 'Устный перевод', 'Dolmetschen', 'Interpretation', '🎤',
    (SELECT id FROM categories WHERE slug = 'translation-docs'), 1002, true),
  ('notarized-translation', 'Нотаріальний переклад', 'Нотариальный перевод', 'Beglaubigte Übersetzung', 'Notarized Translation', '📜',
    (SELECT id FROM categories WHERE slug = 'translation-docs'), 1003, true),
  ('document-help', 'Допомога з документами', 'Помощь с документами', 'Dokumentenhilfe', 'Document Assistance', '📋',
    (SELECT id FROM categories WHERE slug = 'translation-docs'), 1004, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Events & Celebrations subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('toastmaster', 'Тамада', 'Тамада', 'Moderator/in', 'Toastmaster / MC', '🎙️',
    (SELECT id FROM categories WHERE slug = 'events'), 1101, true),
  ('dj', 'DJ', 'DJ', 'DJ', 'DJ', '🎧',
    (SELECT id FROM categories WHERE slug = 'events'), 1102, true),
  ('event-decoration', 'Оформлення свят', 'Оформление праздников', 'Eventdekoration', 'Event Decoration', '🎈',
    (SELECT id FROM categories WHERE slug = 'events'), 1103, true),
  ('catering', 'Кейтерінг', 'Кейтеринг', 'Catering', 'Catering', '🍽️',
    (SELECT id FROM categories WHERE slug = 'events'), 1104, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- Other subcategories
INSERT INTO categories (slug, name_uk, name_ru, name_de, name_en, icon, parent_id, sort_order, is_active)
VALUES
  ('tailor', 'Пошив і ремонт одягу', 'Пошив и ремонт одежды', 'Schneiderei', 'Tailor / Alterations', '🧵',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9902, true),
  ('appliance-repair', 'Ремонт побутової техніки', 'Ремонт бытовой техники', 'Haushaltsgeräte-Reparatur', 'Appliance Repair', '🔌',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9903, true),
  ('shoe-repair', 'Ремонт взуття', 'Ремонт обуви', 'Schuhreparatur', 'Shoe Repair', '👞',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9904, true),
  ('locksmith', 'Замочник', 'Замочник', 'Schlüsseldienst', 'Locksmith', '🔑',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9905, true),
  ('other', 'Інше (запропонувати)', 'Другое (предложить)', 'Sonstiges (vorschlagen)', 'Other (suggest)', '💡',
    (SELECT id FROM categories WHERE slug = 'other-services'), 9999, true)
ON CONFLICT (slug) DO UPDATE SET
  name_uk = EXCLUDED.name_uk, name_ru = EXCLUDED.name_ru,
  name_de = EXCLUDED.name_de, name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon, parent_id = EXCLUDED.parent_id, sort_order = EXCLUDED.sort_order;

-- ============================================================
-- END OF CONSOLIDATED SETUP
-- ============================================================

COMMENT ON DATABASE postgres IS 'UkrHelp Platform - Complete database setup with all tables, indexes, RLS policies, functions, and seed data.';
