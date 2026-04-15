export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          phone: string | null;
          avatar_url: string | null;
          city: string | null;
          country: string;
          language: string;
          is_provider: boolean;
          onboarding_completed: boolean | null;
          telegram_id: number | null;
          telegram_username: string | null;
          notifications_email: boolean;
          notifications_push: boolean;
          notifications_telegram: boolean;
          last_seen: string | null;
          is_admin: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          full_name?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          city?: string | null;
          country?: string;
          language?: string;
          is_provider?: boolean;
          onboarding_completed?: boolean | null;
          telegram_id?: number | null;
          telegram_username?: string | null;
          notifications_email?: boolean;
          notifications_push?: boolean;
          notifications_telegram?: boolean;
          last_seen?: string | null;
          is_admin?: boolean;
        };
        Update: {
          full_name?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          city?: string | null;
          language?: string;
          is_provider?: boolean;
          onboarding_completed?: boolean | null;
          notifications_email?: boolean;
          notifications_push?: boolean;
          notifications_telegram?: boolean;
          last_seen?: string | null;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: number;
          slug: string;
          name_uk: string;
          name_ru: string;
          name_de: string;
          name_en: string | null;
          icon: string | null;
          parent_id: number | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          slug: string;
          name_uk: string;
          name_ru: string;
          name_de: string;
          name_en?: string | null;
          icon?: string | null;
          parent_id?: number | null;
          sort_order?: number;
          is_active?: boolean;
        };
        Update: {
          slug?: string;
          name_uk?: string;
          name_ru?: string;
          name_de?: string;
          name_en?: string | null;
          icon?: string | null;
          sort_order?: number;
          is_active?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      providers: {
        Row: {
          id: string;
          user_id: string;
          category_id: number;
          title: string;
          description: string | null;
          city: string;
          country: string | null;
          service_areas: string[] | null;
          languages_spoken: string[] | null;
          price_from: number | null;
          price_to: number | null;
          price_unit: string;
          portfolio_urls: string[] | null;
          about_me: string | null;
          skills: string[] | null;
          native_languages: string[] | null;
          video_url: string | null;
          is_verified: boolean;
          is_active: boolean;
          has_gewerbe: boolean;
          has_transport: boolean;
          can_invoice: boolean;
          rating: number;
          reviews_count: number;
          views_count: number;
          response_time_hours: number | null;
          verification_status: 'none' | 'pending' | 'approved' | 'rejected' | null;
          gewerbe_url: string | null;
          id_url: string | null;
          verification_submitted_at: string | null;
          verification_reviewed_at: string | null;
          verification_rejection_reason: string | null;
          latitude: number | null;
          longitude: number | null;
          accepts_bookings: boolean;
          working_hours: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          category_id: number;
          title: string;
          description?: string | null;
          city: string;
          country?: string | null;
          service_areas?: string[] | null;
          languages_spoken?: string[] | null;
          price_from?: number | null;
          price_to?: number | null;
          price_unit?: string;
          portfolio_urls?: string[] | null;
          about_me?: string | null;
          skills?: string[] | null;
          native_languages?: string[] | null;
          video_url?: string | null;
          is_verified?: boolean;
          is_active?: boolean;
          has_gewerbe?: boolean;
          has_transport?: boolean;
          can_invoice?: boolean;
          latitude?: number | null;
          longitude?: number | null;
          accepts_bookings?: boolean;
          working_hours?: Json | null;
          gewerbe_url?: string | null;
          id_url?: string | null;
          verification_status?: string | null;
          verification_submitted_at?: string | null;
          verification_rejection_reason?: string | null;
        };
        Update: {
          category_id?: number;
          title?: string;
          description?: string | null;
          city?: string;
          country?: string | null;
          service_areas?: string[] | null;
          languages_spoken?: string[] | null;
          price_from?: number | null;
          price_to?: number | null;
          price_unit?: string;
          portfolio_urls?: string[] | null;
          about_me?: string | null;
          skills?: string[] | null;
          native_languages?: string[] | null;
          video_url?: string | null;
          is_active?: boolean;
          has_gewerbe?: boolean;
          has_transport?: boolean;
          can_invoice?: boolean;
          latitude?: number | null;
          longitude?: number | null;
          accepts_bookings?: boolean;
          working_hours?: Json | null;
          gewerbe_url?: string | null;
          id_url?: string | null;
          verification_status?: string | null;
          verification_submitted_at?: string | null;
          verification_rejection_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'providers_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'providers_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      requests: {
        Row: {
          id: string;
          user_id: string;
          category_id: number;
          title: string;
          description: string;
          city: string;
          address: string | null;
          budget_from: number | null;
          budget_to: number | null;
          deadline: string | null;
          images: string[] | null;
          status: 'open' | 'in_progress' | 'completed' | 'cancelled';
          is_urgent: boolean;
          responses_count: number;
          views_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          category_id: number;
          title: string;
          description: string;
          city: string;
          address?: string | null;
          budget_from?: number | null;
          budget_to?: number | null;
          deadline?: string | null;
          images?: string[] | null;
          status?: 'open' | 'in_progress' | 'completed' | 'cancelled';
          is_urgent?: boolean;
        };
        Update: {
          title?: string;
          description?: string;
          city?: string;
          address?: string | null;
          budget_from?: number | null;
          budget_to?: number | null;
          deadline?: string | null;
          images?: string[] | null;
          status?: 'open' | 'in_progress' | 'completed' | 'cancelled';
          is_urgent?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'requests_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'requests_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      responses: {
        Row: {
          id: string;
          request_id: string;
          provider_id: string;
          message: string;
          price: number | null;
          estimated_time: string | null;
          is_accepted: boolean;
          created_at: string;
        };
        Insert: {
          request_id: string;
          provider_id: string;
          message: string;
          price?: number | null;
          estimated_time?: string | null;
          is_accepted?: boolean;
        };
        Update: {
          message?: string;
          price?: number | null;
          estimated_time?: string | null;
          is_accepted?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'responses_request_id_fkey';
            columns: ['request_id'];
            isOneToOne: false;
            referencedRelation: 'requests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'responses_provider_id_fkey';
            columns: ['provider_id'];
            isOneToOne: false;
            referencedRelation: 'providers';
            referencedColumns: ['id'];
          },
        ];
      };
      conversations: {
        Row: {
          id: string;
          participant_1: string;
          participant_2: string;
          request_id: string | null;
          last_message: string | null;
          last_message_at: string | null;
          unread_count_1: number;
          unread_count_2: number;
          archived_by_1: boolean;
          archived_by_2: boolean;
          created_at: string;
        };
        Insert: {
          participant_1: string;
          participant_2: string;
          request_id?: string | null;
          last_message?: string | null;
          last_message_at?: string | null;
        };
        Update: {
          last_message?: string | null;
          last_message_at?: string | null;
          unread_count_1?: number;
          unread_count_2?: number;
          archived_by_1?: boolean;
          archived_by_2?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'conversations_participant_1_fkey';
            columns: ['participant_1'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'conversations_participant_2_fkey';
            columns: ['participant_2'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string;
          content: string;
          image_url: string | null;
          images: string[] | null;
          is_read: boolean;
          reply_to_id: string | null;
          created_at: string;
        };
        Insert: {
          conversation_id: string;
          sender_id: string;
          content: string;
          image_url?: string | null;
          images?: string[] | null;
          is_read?: boolean;
          reply_to_id?: string | null;
        };
        Update: {
          content?: string;
          is_read?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_conversation_id_fkey';
            columns: ['conversation_id'];
            isOneToOne: false;
            referencedRelation: 'conversations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      reviews: {
        Row: {
          id: string;
          provider_id: string;
          user_id: string;
          request_id: string | null;
          rating: number;
          comment: string | null;
          service_type: string | null;
          tags: string[] | null;
          images: string[] | null;
          is_verified: boolean;
          provider_response: string | null;
          provider_response_at: string | null;
          created_at: string;
        };
        Insert: {
          provider_id: string;
          user_id: string;
          request_id?: string | null;
          rating: number;
          comment?: string | null;
          service_type?: string | null;
          tags?: string[] | null;
          images?: string[] | null;
        };
        Update: {
          rating?: number;
          comment?: string | null;
          tags?: string[] | null;
          images?: string[] | null;
          provider_response?: string | null;
          provider_response_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'reviews_provider_id_fkey';
            columns: ['provider_id'];
            isOneToOne: false;
            referencedRelation: 'providers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reviews_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      favorites: {
        Row: {
          user_id: string;
          provider_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          provider_id: string;
        };
        Update: {};
        Relationships: [
          {
            foreignKeyName: 'favorites_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'favorites_provider_id_fkey';
            columns: ['provider_id'];
            isOneToOne: false;
            referencedRelation: 'providers';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string | null;
          type: string;
          title: string;
          message: string;
          link: string | null;
          data: Json | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          user_id?: string | null;
          type: string;
          title: string;
          message: string;
          link?: string | null;
          data?: Json | null;
          is_read?: boolean;
        };
        Update: {
          is_read?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      bookings: {
        Row: {
          id: string;
          provider_id: string;
          user_id: string;
          booking_date: string;
          time_slot: string | null;
          service_description: string | null;
          status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
          notes: string | null;
          total_price: number | null;
          created_at: string;
          updated_at: string;
          confirmed_at: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          cancellation_reason: string | null;
          reminder_sent_at: string | null;
        };
        Insert: {
          provider_id: string;
          user_id: string;
          booking_date: string;
          time_slot?: string | null;
          service_description?: string | null;
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed';
          notes?: string | null;
          total_price?: number | null;
        };
        Update: {
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed';
          notes?: string | null;
          total_price?: number | null;
          confirmed_at?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          cancellation_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bookings_provider_id_fkey';
            columns: ['provider_id'];
            isOneToOne: false;
            referencedRelation: 'providers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bookings_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      provider_availability: {
        Row: {
          id: string;
          provider_id: string;
          date: string;
          is_available: boolean;
          time_slots: Json | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          provider_id: string;
          date: string;
          is_available?: boolean;
          time_slots?: Json | null;
          notes?: string | null;
        };
        Update: {
          is_available?: boolean;
          time_slots?: Json | null;
          notes?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'provider_availability_provider_id_fkey';
            columns: ['provider_id'];
            isOneToOne: false;
            referencedRelation: 'providers';
            referencedColumns: ['id'];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
        };
        Update: {
          endpoint?: string;
          p256dh?: string;
          auth?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_subscriptions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      blog_posts: {
        Row: {
          id: string;
          slug: string;
          title: string;
          excerpt: string | null;
          content: string;
          cover_image_url: string | null;
          author_id: string | null;
          language: string;
          tags: string[];
          is_published: boolean;
          published_at: string | null;
          views_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          excerpt?: string | null;
          content: string;
          cover_image_url?: string | null;
          author_id?: string | null;
          language?: string;
          tags?: string[];
          is_published?: boolean;
          published_at?: string | null;
          views_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          title?: string;
          excerpt?: string | null;
          content?: string;
          cover_image_url?: string | null;
          author_id?: string | null;
          language?: string;
          tags?: string[];
          is_published?: boolean;
          published_at?: string | null;
          views_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      calculate_distance: {
        Args: { lat1: number; lon1: number; lat2: number; lon2: number };
        Returns: number;
      };
      providers_within_radius: {
        Args: { user_lat: number; user_lon: number; radius_km: number };
        Returns: Database['public']['Tables']['providers']['Row'][];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type Insertable<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type Updatable<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];

export type User = Tables<'users'>;
export type Category = Tables<'categories'>;
export type Provider = Tables<'providers'>;
export type Request = Tables<'requests'>;
export type Response = Tables<'responses'>;
export type Conversation = Tables<'conversations'>;
export type Message = Tables<'messages'>;
export type Review = Tables<'reviews'>;
export type Notification = Tables<'notifications'>;
export type Favorite = Tables<'favorites'>;
export type Booking = Tables<'bookings'>;
export type ProviderAvailability = Tables<'provider_availability'>;

export type Language = 'uk' | 'de' | 'ru' | 'en' | 'tr' | 'pl' | 'ar' | 'ro';

export type ProviderWithUser = Provider & {
  users: User | null;
  categories: Category | null;
  /** Pre-translated description keyed by language code (en/uk/ru/de). Added by migration 20260219000001. */
  description_translations?: Record<string, string> | null;
};

export type RequestWithRelations = Request & {
  users: User | null;
  categories: Category | null;
};

export type ReviewWithUser = Review & {
  users: User | null;
};

export type ConversationWithParticipants = Conversation & {
  participant_1_user?: User;
  participant_2_user?: User;
};

export type BookingWithRelations = Booking & {
  providers?: ProviderWithUser | null;
  users?: User | null;
};
