export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          full_name: string | null
          phone: string | null
          avatar_url: string | null
          city: string | null
          country: string
          language: string
          is_provider: boolean
          telegram_id: number | null
          telegram_username: string | null
          notifications_email: boolean
          notifications_push: boolean
          notifications_telegram: boolean
          last_seen: string | null
          preferred_service_language: string | null
          onboarding_completed: boolean
          preferred_categories: number[]
          is_admin: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          email: string
          full_name?: string | null
          phone?: string | null
          avatar_url?: string | null
          city?: string | null
          country?: string
          language?: string
          is_provider?: boolean
          telegram_id?: number | null
          telegram_username?: string | null
          notifications_email?: boolean
          notifications_push?: boolean
          notifications_telegram?: boolean
          last_seen?: string | null
          preferred_service_language?: string | null
          onboarding_completed?: boolean
          preferred_categories?: number[]
          is_admin?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          phone?: string | null
          avatar_url?: string | null
          city?: string | null
          country?: string
          language?: string
          is_provider?: boolean
          telegram_id?: number | null
          telegram_username?: string | null
          notifications_email?: boolean
          notifications_push?: boolean
          notifications_telegram?: boolean
          last_seen?: string | null
          preferred_service_language?: string | null
          onboarding_completed?: boolean
          preferred_categories?: number[]
          is_admin?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: number
          slug: string
          name_uk: string
          name_ru: string
          name_de: string
          name_en: string | null
          icon: string | null
          parent_id: number | null
          sort_order: number
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: number
          slug: string
          name_uk: string
          name_ru: string
          name_de: string
          name_en?: string | null
          icon?: string | null
          parent_id?: number | null
          sort_order?: number
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: number
          slug?: string
          name_uk?: string
          name_ru?: string
          name_de?: string
          name_en?: string | null
          icon?: string | null
          parent_id?: number | null
          sort_order?: number
          is_active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      providers: {
        Row: {
          id: string
          user_id: string
          category_id: number
          title: string
          description: string | null
          city: string
          service_areas: string[] | null
          price_from: number | null
          price_to: number | null
          price_unit: string
          portfolio_urls: string[] | null
          is_verified: boolean
          is_active: boolean
          has_gewerbe: boolean
          has_transport: boolean
          can_invoice: boolean
          rating: number
          reviews_count: number
          views_count: number
          response_time_hours: number | null
          // Verification fields
          verification_status: 'none' | 'pending' | 'approved' | 'rejected' | null
          gewerbe_url: string | null
          id_url: string | null
          verification_submitted_at: string | null
          verification_reviewed_at: string | null
          verification_rejection_reason: string | null
          // Passport verification fields
          passport_first_name: string | null
          passport_last_name: string | null
          passport_dob: string | null
          passport_number: string | null
          passport_photo_url: string | null
          passport_hash: string | null
          ocr_extracted_text: string | null
          ocr_match_score: number | null
          ocr_field_scores: Json | null
          latitude: number | null
          longitude: number | null
          service_radius: number
          suggested_category: string | null
          google_place_id: string | null
          google_rating: number | null
          google_reviews_count: number
          languages_spoken: string[]
          country: string
          skills: string[]
          search_vector: string | null
          last_activity_at: string | null
          about_me: string | null
          video_url: string | null
          certificates: string[]
          faq: Json
          accepts_bookings: boolean
          working_hours: Json | null
          subscription_plan: 'free' | 'pro' | 'business'
          stripe_account_id: string | null
          stripe_onboarding_complete: boolean
          is_promoted: boolean
          promotion_boost: number
          currency: string
          verification_type: string | null
          verification_number: string | null
          verification_document_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          category_id: number
          title: string
          description?: string | null
          city: string
          country?: string
          languages_spoken?: string[]
          service_areas?: string[] | null
          price_from?: number | null
          price_to?: number | null
          price_unit?: string
          portfolio_urls?: string[] | null
          is_verified?: boolean
          is_active?: boolean
          has_gewerbe?: boolean
          has_transport?: boolean
          can_invoice?: boolean
          rating?: number
          reviews_count?: number
          views_count?: number
          response_time_hours?: number | null
          verification_status?: 'none' | 'pending' | 'approved' | 'rejected' | null
          gewerbe_url?: string | null
          id_url?: string | null
          verification_submitted_at?: string | null
          verification_reviewed_at?: string | null
          verification_rejection_reason?: string | null
          passport_first_name?: string | null
          passport_last_name?: string | null
          passport_dob?: string | null
          passport_number?: string | null
          passport_photo_url?: string | null
          passport_hash?: string | null
          ocr_extracted_text?: string | null
          ocr_match_score?: number | null
          ocr_field_scores?: Json | null
          latitude?: number | null
          longitude?: number | null
          service_radius?: number
          suggested_category?: string | null
          skills?: string[]
          about_me?: string | null
          video_url?: string | null
          certificates?: string[]
          faq?: Json
          accepts_bookings?: boolean
          working_hours?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          category_id?: number
          title?: string
          description?: string | null
          city?: string
          country?: string
          languages_spoken?: string[]
          service_areas?: string[] | null
          price_from?: number | null
          price_to?: number | null
          price_unit?: string
          portfolio_urls?: string[] | null
          is_verified?: boolean
          is_active?: boolean
          has_gewerbe?: boolean
          has_transport?: boolean
          can_invoice?: boolean
          rating?: number
          reviews_count?: number
          views_count?: number
          response_time_hours?: number | null
          verification_status?: 'none' | 'pending' | 'approved' | 'rejected' | null
          gewerbe_url?: string | null
          id_url?: string | null
          verification_submitted_at?: string | null
          verification_reviewed_at?: string | null
          verification_rejection_reason?: string | null
          passport_first_name?: string | null
          passport_last_name?: string | null
          passport_dob?: string | null
          passport_number?: string | null
          passport_photo_url?: string | null
          passport_hash?: string | null
          ocr_extracted_text?: string | null
          ocr_match_score?: number | null
          ocr_field_scores?: Json | null
          latitude?: number | null
          longitude?: number | null
          service_radius?: number
          suggested_category?: string | null
          skills?: string[]
          last_activity_at?: string | null
          about_me?: string | null
          video_url?: string | null
          certificates?: string[]
          faq?: Json
          accepts_bookings?: boolean
          working_hours?: Json | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      requests: {
        Row: {
          id: string
          user_id: string
          category_id: number
          title: string
          description: string
          city: string
          address: string | null
          budget_from: number | null
          budget_to: number | null
          deadline: string | null
          images: string[] | null
          status: 'open' | 'in_progress' | 'completed' | 'cancelled'
          is_urgent: boolean
          is_quick: boolean
          require_verified: boolean
          responses_count: number
          views_count: number
          preferred_languages: string[]
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          category_id: number
          title: string
          description: string
          city: string
          address?: string | null
          budget_from?: number | null
          budget_to?: number | null
          deadline?: string | null
          images?: string[] | null
          status?: 'open' | 'in_progress' | 'completed' | 'cancelled'
          is_urgent?: boolean
          is_quick?: boolean
          require_verified?: boolean
          responses_count?: number
          views_count?: number
          preferred_languages?: string[]
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          category_id?: number
          title?: string
          description?: string
          city?: string
          address?: string | null
          budget_from?: number | null
          budget_to?: number | null
          deadline?: string | null
          images?: string[] | null
          status?: 'open' | 'in_progress' | 'completed' | 'cancelled'
          is_urgent?: boolean
          is_quick?: boolean
          require_verified?: boolean
          responses_count?: number
          views_count?: number
          preferred_languages?: string[]
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      responses: {
        Row: {
          id: string
          request_id: string
          provider_id: string
          message: string
          price: number | null
          estimated_time: string | null
          is_accepted: boolean
          created_at: string
        }
        Insert: {
          id?: string
          request_id: string
          provider_id: string
          message: string
          price?: number | null
          estimated_time?: string | null
          is_accepted?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          request_id?: string
          provider_id?: string
          message?: string
          price?: number | null
          estimated_time?: string | null
          is_accepted?: boolean
          created_at?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          id: string
          participant_1: string
          participant_2: string
          request_id: string | null
          last_message: string | null
          last_message_at: string | null
          unread_count_1: number
          unread_count_2: number
          archived_by_1: boolean
          archived_by_2: boolean
          created_at: string
        }
        Insert: {
          id?: string
          participant_1: string
          participant_2: string
          request_id?: string | null
          last_message?: string | null
          last_message_at?: string | null
          unread_count_1?: number
          unread_count_2?: number
          archived_by_1?: boolean
          archived_by_2?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          participant_1?: string
          participant_2?: string
          request_id?: string | null
          last_message?: string | null
          last_message_at?: string | null
          unread_count_1?: number
          unread_count_2?: number
          archived_by_1?: boolean
          archived_by_2?: boolean
          created_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string
          content: string
          image_url: string | null
          images: string[] | null
          is_read: boolean
          reply_to_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          sender_id: string
          content: string
          image_url?: string | null
          images?: string[] | null
          is_read?: boolean
          reply_to_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          conversation_id?: string
          sender_id?: string
          content?: string
          image_url?: string | null
          images?: string[] | null
          is_read?: boolean
          reply_to_id?: string | null
          created_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          id: string
          provider_id: string
          user_id: string
          request_id: string | null
          rating: number
          comment: string | null
          service_type: string | null
          tags: string[] | null
          images: string[] | null
          is_verified: boolean
          provider_response: string | null
          provider_response_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          provider_id: string
          user_id: string
          request_id?: string | null
          rating: number
          comment?: string | null
          service_type?: string | null
          tags?: string[] | null
          images?: string[] | null
          is_verified?: boolean
          provider_response?: string | null
          provider_response_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          provider_id?: string
          user_id?: string
          request_id?: string | null
          rating?: number
          comment?: string | null
          service_type?: string | null
          tags?: string[] | null
          images?: string[] | null
          is_verified?: boolean
          provider_response?: string | null
          provider_response_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          user_id: string
          provider_id: string
          created_at: string
        }
        Insert: {
          user_id: string
          provider_id: string
          created_at?: string
        }
        Update: {
          user_id?: string
          provider_id?: string
          created_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string | null
          type: string
          title: string
          message: string
          link: string | null
          data: Json | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          type: string
          title: string
          message: string
          link?: string | null
          data?: Json | null
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          type?: string
          title?: string
          message?: string
          link?: string | null
          data?: Json | null
          is_read?: boolean
          created_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          id: string
          reporter_id: string
          review_id: string
          reason: string
          description: string | null
          status: 'pending' | 'reviewed' | 'resolved' | 'dismissed'
          admin_notes: string | null
          reported_type: string | null
          reported_id: string | null
          created_at: string
          reviewed_at: string | null
          resolved_at: string | null
        }
        Insert: {
          id?: string
          reporter_id: string
          review_id: string
          reason: string
          description?: string | null
          status?: 'pending' | 'reviewed' | 'resolved' | 'dismissed'
          admin_notes?: string | null
          reported_type?: string | null
          reported_id?: string | null
          created_at?: string
          reviewed_at?: string | null
          resolved_at?: string | null
        }
        Update: {
          id?: string
          reporter_id?: string
          review_id?: string
          reason?: string
          description?: string | null
          status?: 'pending' | 'reviewed' | 'resolved' | 'dismissed'
          admin_notes?: string | null
          reported_type?: string | null
          reported_id?: string | null
          created_at?: string
          reviewed_at?: string | null
          resolved_at?: string | null
        }
        Relationships: []
      }
      bookings: {
        Row: {
          id: string
          provider_id: string
          user_id: string
          booking_date: string
          time_slot: string | null
          service_description: string | null
          status: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          notes: string | null
          total_price: number | null
          created_at: string
          updated_at: string
          confirmed_at: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cancellation_reason: string | null
          reminder_sent_at: string | null
          escrow_id: string | null
        }
        Insert: {
          id?: string
          provider_id: string
          user_id: string
          booking_date: string
          time_slot?: string | null
          service_description?: string | null
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          notes?: string | null
          total_price?: number | null
          created_at?: string
          updated_at?: string
          confirmed_at?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancellation_reason?: string | null
          reminder_sent_at?: string | null
          escrow_id?: string | null
        }
        Update: {
          id?: string
          provider_id?: string
          user_id?: string
          booking_date?: string
          time_slot?: string | null
          service_description?: string | null
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed'
          notes?: string | null
          total_price?: number | null
          created_at?: string
          updated_at?: string
          confirmed_at?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancellation_reason?: string | null
          reminder_sent_at?: string | null
          escrow_id?: string | null
        }
        Relationships: []
      }
      provider_availability: {
        Row: {
          id: string
          provider_id: string
          date: string
          is_available: boolean
          time_slots: Json | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          provider_id: string
          date: string
          is_available?: boolean
          time_slots?: Json | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          provider_id?: string
          date?: string
          is_available?: boolean
          time_slots?: Json | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      provider_portfolio_pairs: {
        Row: {
          id: string
          provider_id: string
          before_image_url: string
          after_image_url: string
          caption: string | null
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          provider_id: string
          before_image_url: string
          after_image_url: string
          caption?: string | null
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          provider_id?: string
          before_image_url?: string
          after_image_url?: string
          caption?: string | null
          sort_order?: number
          created_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          id: string
          user_id: string
          endpoint: string
          p256dh: string
          auth: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          endpoint: string
          p256dh: string
          auth: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          endpoint?: string
          p256dh?: string
          auth?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          value: string
          updated_at: string
        }
        Insert: {
          key: string
          value: string
          updated_at?: string
        }
        Update: {
          key?: string
          value?: string
          updated_at?: string
        }
        Relationships: []
      }
      pages: {
        Row: {
          id: string
          slug: string
          title_uk: string
          title_de: string
          title_ru: string
          title_en: string
          content_uk: string
          content_de: string
          content_ru: string
          content_en: string
          is_published: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: string
          slug: string
          title_uk?: string
          title_de?: string
          title_ru?: string
          title_en?: string
          content_uk?: string
          content_de?: string
          content_ru?: string
          content_en?: string
          is_published?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          slug?: string
          title_uk?: string
          title_de?: string
          title_ru?: string
          title_en?: string
          content_uk?: string
          content_de?: string
          content_ru?: string
          content_en?: string
          is_published?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          id: string
          name: string
          subject_uk: string
          subject_de: string
          subject_ru: string
          subject_en: string
          body_uk: string
          body_de: string
          body_ru: string
          body_en: string
          variables: string[]
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          subject_uk?: string
          subject_de?: string
          subject_ru?: string
          subject_en?: string
          body_uk?: string
          body_de?: string
          body_ru?: string
          body_en?: string
          variables?: string[]
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          subject_uk?: string
          subject_de?: string
          subject_ru?: string
          subject_en?: string
          body_uk?: string
          body_de?: string
          body_ru?: string
          body_en?: string
          variables?: string[]
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      escrow_transactions: {
        Row: {
          id: string
          request_id: string | null
          booking_id: string | null
          response_id: string | null
          client_id: string
          provider_id: string
          amount: number
          currency: string
          status: 'pending' | 'funded' | 'released' | 'disputed' | 'refunded' | 'cancelled'
          description: string | null
          funded_at: string | null
          released_at: string | null
          disputed_at: string | null
          refunded_at: string | null
          cancelled_at: string | null
          auto_release_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          request_id?: string | null
          booking_id?: string | null
          response_id?: string | null
          client_id: string
          provider_id: string
          amount: number
          currency?: string
          status?: 'pending' | 'funded' | 'released' | 'disputed' | 'refunded' | 'cancelled'
          description?: string | null
          funded_at?: string | null
          released_at?: string | null
          disputed_at?: string | null
          refunded_at?: string | null
          cancelled_at?: string | null
          auto_release_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          request_id?: string | null
          booking_id?: string | null
          response_id?: string | null
          client_id?: string
          provider_id?: string
          amount?: number
          currency?: string
          status?: 'pending' | 'funded' | 'released' | 'disputed' | 'refunded' | 'cancelled'
          description?: string | null
          funded_at?: string | null
          released_at?: string | null
          disputed_at?: string | null
          refunded_at?: string | null
          cancelled_at?: string | null
          auto_release_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      disputes: {
        Row: {
          id: string
          escrow_id: string
          opened_by: string
          reason: string
          description: string | null
          evidence_urls: string[]
          status: 'open' | 'under_review' | 'resolved_client' | 'resolved_provider' | 'resolved_split' | 'closed'
          resolution: string | null
          resolution_amount: number | null
          admin_id: string | null
          admin_notes: string | null
          resolved_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          escrow_id: string
          opened_by: string
          reason: string
          description?: string | null
          evidence_urls?: string[]
          status?: 'open' | 'under_review' | 'resolved_client' | 'resolved_provider' | 'resolved_split' | 'closed'
          resolution?: string | null
          resolution_amount?: number | null
          admin_id?: string | null
          admin_notes?: string | null
          resolved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          escrow_id?: string
          opened_by?: string
          reason?: string
          description?: string | null
          evidence_urls?: string[]
          status?: 'open' | 'under_review' | 'resolved_client' | 'resolved_provider' | 'resolved_split' | 'closed'
          resolution?: string | null
          resolution_amount?: number | null
          admin_id?: string | null
          admin_notes?: string | null
          resolved_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      google_reviews: {
        Row: {
          id: string
          provider_id: string
          google_review_id: string
          author_name: string
          author_photo_url: string | null
          rating: number
          text: string | null
          time: string
          language: string | null
          imported_at: string
        }
        Insert: {
          id?: string
          provider_id: string
          google_review_id: string
          author_name: string
          author_photo_url?: string | null
          rating: number
          text?: string | null
          time: string
          language?: string | null
          imported_at?: string
        }
        Update: {
          id?: string
          provider_id?: string
          google_review_id?: string
          author_name?: string
          author_photo_url?: string | null
          rating?: number
          text?: string | null
          time?: string
          language?: string | null
          imported_at?: string
        }
        Relationships: []
      }
      user_contacts: {
        Row: {
          id: string
          user_id: string
          contact_id: string
          source: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          contact_id: string
          source?: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          contact_id?: string
          source?: string
          created_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          id: string
          referrer_id: string
          referred_id: string
          provider_id: string
          message: string | null
          created_at: string
        }
        Insert: {
          id?: string
          referrer_id: string
          referred_id: string
          provider_id: string
          message?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          referrer_id?: string
          referred_id?: string
          provider_id?: string
          message?: string | null
          created_at?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          id: string
          template_id: string | null
          recipient_email: string
          subject: string
          status: string
          error: string | null
          sent_at: string
          sent_by: string | null
        }
        Insert: {
          id?: string
          template_id?: string | null
          recipient_email: string
          subject: string
          status?: string
          error?: string | null
          sent_at?: string
          sent_by?: string | null
        }
        Update: {
          id?: string
          template_id?: string | null
          recipient_email?: string
          subject?: string
          status?: string
          error?: string | null
          sent_at?: string
          sent_by?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          id: string
          user_id: string
          provider_id: string | null
          plan: 'free' | 'pro' | 'business'
          status: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete'
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          stripe_price_id: string | null
          current_period_start: string | null
          current_period_end: string | null
          cancel_at_period_end: boolean
          trial_end: string | null
          metadata: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          provider_id?: string | null
          plan?: 'free' | 'pro' | 'business'
          status?: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete'
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          stripe_price_id?: string | null
          current_period_start?: string | null
          current_period_end?: string | null
          cancel_at_period_end?: boolean
          trial_end?: string | null
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          provider_id?: string | null
          plan?: 'free' | 'pro' | 'business'
          status?: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete'
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          stripe_price_id?: string | null
          current_period_start?: string | null
          current_period_end?: string | null
          cancel_at_period_end?: boolean
          trial_end?: string | null
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      promoted_listings: {
        Row: {
          id: string
          provider_id: string
          status: 'active' | 'paused' | 'expired' | 'pending'
          budget_weekly: number
          spent_total: number
          impressions: number
          clicks: number
          stripe_payment_intent_id: string | null
          start_date: string
          end_date: string | null
          auto_renew: boolean
          target_categories: string[] | null
          target_cities: string[] | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          provider_id: string
          status?: 'active' | 'paused' | 'expired' | 'pending'
          budget_weekly?: number
          spent_total?: number
          impressions?: number
          clicks?: number
          stripe_payment_intent_id?: string | null
          start_date?: string
          end_date?: string | null
          auto_renew?: boolean
          target_categories?: string[] | null
          target_cities?: string[] | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          provider_id?: string
          status?: 'active' | 'paused' | 'expired' | 'pending'
          budget_weekly?: number
          spent_total?: number
          impressions?: number
          clicks?: number
          stripe_payment_intent_id?: string | null
          start_date?: string
          end_date?: string | null
          auto_renew?: boolean
          target_categories?: string[] | null
          target_cities?: string[] | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          id: string
          user_id: string
          type: string
          amount: number
          currency: string
          status: 'pending' | 'succeeded' | 'failed' | 'refunded'
          stripe_payment_intent_id: string | null
          stripe_invoice_id: string | null
          description: string | null
          metadata: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          type: string
          amount: number
          currency?: string
          status?: 'pending' | 'succeeded' | 'failed' | 'refunded'
          stripe_payment_intent_id?: string | null
          stripe_invoice_id?: string | null
          description?: string | null
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          type?: string
          amount?: number
          currency?: string
          status?: 'pending' | 'succeeded' | 'failed' | 'refunded'
          stripe_payment_intent_id?: string | null
          stripe_invoice_id?: string | null
          description?: string | null
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      response_limits: {
        Row: {
          id: string
          provider_id: string
          month: string
          responses_used: number
          responses_limit: number
          created_at: string
        }
        Insert: {
          id?: string
          provider_id: string
          month: string
          responses_used?: number
          responses_limit?: number
          created_at?: string
        }
        Update: {
          id?: string
          provider_id?: string
          month?: string
          responses_used?: number
          responses_limit?: number
          created_at?: string
        }
        Relationships: []
      }
      legal_pages: {
        Row: {
          id: string
          country: string
          type: string
          language: string
          title: string
          content: string
          version: number
          published_at: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          country: string
          type: string
          language?: string
          title: string
          content: string
          version?: number
          published_at?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          country?: string
          type?: string
          language?: string
          title?: string
          content?: string
          version?: number
          published_at?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_consents: {
        Row: {
          id: string
          user_id: string
          consent_type: string
          version: number
          country: string
          consented_at: string
          ip_address: string | null
        }
        Insert: {
          id?: string
          user_id: string
          consent_type: string
          version: number
          country: string
          consented_at?: string
          ip_address?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          consent_type?: string
          version?: number
          country?: string
          consented_at?: string
          ip_address?: string | null
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          id: string
          user_id: string
          code: string
          type: string
          uses_count: number
          max_uses: number | null
          reward_type: string
          reward_value: number
          is_active: boolean
          created_at: string
          expires_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          code: string
          type?: string
          uses_count?: number
          max_uses?: number | null
          reward_type?: string
          reward_value?: number
          is_active?: boolean
          created_at?: string
          expires_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          code?: string
          type?: string
          uses_count?: number
          max_uses?: number | null
          reward_type?: string
          reward_value?: number
          is_active?: boolean
          created_at?: string
          expires_at?: string | null
        }
        Relationships: []
      }
      referral_signups: {
        Row: {
          id: string
          referral_code_id: string
          referred_user_id: string
          referrer_user_id: string
          status: string
          referrer_rewarded: boolean
          referred_rewarded: boolean
          created_at: string
          activated_at: string | null
        }
        Insert: {
          id?: string
          referral_code_id: string
          referred_user_id: string
          referrer_user_id: string
          status?: string
          referrer_rewarded?: boolean
          referred_rewarded?: boolean
          created_at?: string
          activated_at?: string | null
        }
        Update: {
          id?: string
          referral_code_id?: string
          referred_user_id?: string
          referrer_user_id?: string
          status?: string
          referrer_rewarded?: boolean
          referred_rewarded?: boolean
          created_at?: string
          activated_at?: string | null
        }
        Relationships: []
      }
      seo_landing_pages: {
        Row: {
          id: string
          slug: string
          country: string
          city: string | null
          category_id: number | null
          language: string | null
          title: string
          meta_description: string | null
          h1: string
          content: string | null
          providers_count: number
          is_published: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          slug: string
          country: string
          city?: string | null
          category_id?: number | null
          language?: string | null
          title: string
          meta_description?: string | null
          h1: string
          content?: string | null
          providers_count?: number
          is_published?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          slug?: string
          country?: string
          city?: string | null
          category_id?: number | null
          language?: string | null
          title?: string
          meta_description?: string | null
          h1?: string
          content?: string | null
          providers_count?: number
          is_published?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          id: string
          slug: string
          title: string
          excerpt: string | null
          content: string
          cover_image_url: string | null
          author_id: string | null
          language: string
          tags: string[]
          is_published: boolean
          published_at: string | null
          views_count: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          slug: string
          title: string
          excerpt?: string | null
          content: string
          cover_image_url?: string | null
          author_id?: string | null
          language?: string
          tags?: string[]
          is_published?: boolean
          published_at?: string | null
          views_count?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          slug?: string
          title?: string
          excerpt?: string | null
          content?: string
          cover_image_url?: string | null
          author_id?: string | null
          language?: string
          tags?: string[]
          is_published?: boolean
          published_at?: string | null
          views_count?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_category_suggestions: {
        Row: {
          id: string
          request_id: string | null
          input_text: string
          suggested_category_id: number | null
          confidence: number | null
          accepted: boolean | null
          created_at: string
        }
        Insert: {
          id?: string
          request_id?: string | null
          input_text: string
          suggested_category_id?: number | null
          confidence?: number | null
          accepted?: boolean | null
          created_at?: string
        }
        Update: {
          id?: string
          request_id?: string | null
          input_text?: string
          suggested_category_id?: number | null
          confidence?: number | null
          accepted?: boolean | null
          created_at?: string
        }
        Relationships: []
      }
      pricing_suggestions: {
        Row: {
          id: string
          category_id: number
          city: string
          country: string
          avg_price_from: number | null
          avg_price_to: number | null
          median_price: number | null
          sample_size: number
          calculated_at: string
        }
        Insert: {
          id?: string
          category_id: number
          city: string
          country?: string
          avg_price_from?: number | null
          avg_price_to?: number | null
          median_price?: number | null
          sample_size?: number
          calculated_at?: string
        }
        Update: {
          id?: string
          category_id?: number
          city?: string
          country?: string
          avg_price_from?: number | null
          avg_price_to?: number | null
          median_price?: number | null
          sample_size?: number
          calculated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_distance: {
        Args: {
          lat1: number
          lon1: number
          lat2: number
          lon2: number
        }
        Returns: number
      }
      providers_within_radius: {
        Args: {
          user_lat: number
          user_lon: number
          radius_km: number
        }
        Returns: Database['public']['Tables']['providers']['Row'][]
      }
    }
    Enums: {
      [_ in never]: never
    }
  }
}

// Utility types
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type Insertable<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type Updatable<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']

// Commonly used types
export type User = Tables<'users'>
export type Category = Tables<'categories'>
export type Provider = Tables<'providers'>
export type Request = Tables<'requests'>
export type Response = Tables<'responses'>
export type Conversation = Tables<'conversations'>
export type Message = Tables<'messages'>
export type Review = Tables<'reviews'>
export type Notification = Tables<'notifications'>
export type Favorite = Tables<'favorites'>
export type Report = Tables<'reports'>
export type Booking = Tables<'bookings'>
export type ProviderAvailability = Tables<'provider_availability'>
export type ProviderPortfolioPair = Tables<'provider_portfolio_pairs'>
export type PushSubscription = Tables<'push_subscriptions'>
export type Page = Tables<'pages'>
export type EmailTemplate = Tables<'email_templates'>
export type EmailLog = Tables<'email_log'>
export type EscrowTransaction = Tables<'escrow_transactions'>
export type Dispute = Tables<'disputes'>
export type GoogleReview = Tables<'google_reviews'>
export type UserContact = Tables<'user_contacts'>
export type Referral = Tables<'referrals'>
export type Subscription = Tables<'subscriptions'>
export type PromotedListing = Tables<'promoted_listings'>
export type Payment = Tables<'payments'>
export type ResponseLimit = Tables<'response_limits'>
export type LegalPage = Tables<'legal_pages'>
export type UserConsent = Tables<'user_consents'>

// Extended types with relations
export type ProviderWithUser = Provider & {
  users: User | null
  categories: Category | null
}

export type RequestWithRelations = Request & {
  users: User | null
  categories: Category | null
}

export type ReviewWithUser = Review & {
  users: User | null
}

export type ConversationWithParticipants = Conversation & {
  participant_1_user?: User
  participant_2_user?: User
}

export type BookingWithRelations = Booking & {
  provider: Provider | null
  user: User | null
}
