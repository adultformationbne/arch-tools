export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      admin_settings: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          setting_key: string
          setting_value: Json
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          setting_key: string
          setting_value: Json
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: Json
          updated_at?: string | null
        }
        Relationships: []
      }
      analytics_page_views: {
        Row: {
          country: string | null
          course_slug: string | null
          created_at: string
          device: string | null
          engaged_seconds: number
          host: string
          id: string
          path: string
          referrer_host: string | null
          route_id: string | null
          session_id: string
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          visitor_id: string
        }
        Insert: {
          country?: string | null
          course_slug?: string | null
          created_at?: string
          device?: string | null
          engaged_seconds?: number
          host: string
          id: string
          path: string
          referrer_host?: string | null
          route_id?: string | null
          session_id: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_id: string
        }
        Update: {
          country?: string | null
          course_slug?: string | null
          created_at?: string
          device?: string | null
          engaged_seconds?: number
          host?: string
          id?: string
          path?: string
          referrer_host?: string | null
          route_id?: string | null
          session_id?: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      analytics_video_views: {
        Row: {
          completed: boolean
          country: string | null
          course_slug: string | null
          created_at: string
          device: string | null
          duration_seconds: number | null
          host: string
          id: string
          material_id: string | null
          max_position_seconds: number
          page_view_id: string | null
          path: string
          play_seconds: number
          playback_id: string
          plays: number
          route_id: string | null
          seeks: number
          session_id: string
          updated_at: string
          user_id: string | null
          visitor_id: string
          watched_ranges: Json
          watched_seconds: number
        }
        Insert: {
          completed?: boolean
          country?: string | null
          course_slug?: string | null
          created_at?: string
          device?: string | null
          duration_seconds?: number | null
          host: string
          id: string
          material_id?: string | null
          max_position_seconds?: number
          page_view_id?: string | null
          path: string
          play_seconds?: number
          playback_id: string
          plays?: number
          route_id?: string | null
          seeks?: number
          session_id: string
          updated_at?: string
          user_id?: string | null
          visitor_id: string
          watched_ranges?: Json
          watched_seconds?: number
        }
        Update: {
          completed?: boolean
          country?: string | null
          course_slug?: string | null
          created_at?: string
          device?: string | null
          duration_seconds?: number | null
          host?: string
          id?: string
          material_id?: string | null
          max_position_seconds?: number
          page_view_id?: string | null
          path?: string
          play_seconds?: number
          playback_id?: string
          plays?: number
          route_id?: string | null
          seeks?: number
          session_id?: string
          updated_at?: string
          user_id?: string | null
          visitor_id?: string
          watched_ranges?: Json
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "analytics_video_views_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "courses_materials"
            referencedColumns: ["id"]
          }
        ]
      }
      auth_otp_tracker: {
        Row: {
          email: string
          expires_at: string
          sent_at: string
        }
        Insert: {
          email: string
          expires_at?: string
          sent_at?: string
        }
        Update: {
          email?: string
          expires_at?: string
          sent_at?: string
        }
        Relationships: []
      }
      cardpack_card_labels: {
        Row: {
          card_id: string
          id: string
          label_id: string
        }
        Insert: {
          card_id: string
          id?: string
          label_id: string
        }
        Update: {
          card_id?: string
          id?: string
          label_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cardpack_card_labels_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cardpack_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardpack_card_labels_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "cardpack_labels"
            referencedColumns: ["id"]
          },
        ]
      }
      cardpack_cards: {
        Row: {
          content: string
          created_at: string
          id: string
          pack_id: string
          sort_order: number
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          pack_id: string
          sort_order?: number
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          pack_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "cardpack_cards_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "cardpack_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      cardpack_labels: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          pack_id: string
          sort_order: number
        }
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          pack_id: string
          sort_order?: number
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          pack_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "cardpack_labels_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "cardpack_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      cardpack_packs: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      cohorts_hubs: {
        Row: {
          cohort_id: string
          created_at: string
          hub_id: string
        }
        Insert: {
          cohort_id: string
          created_at?: string
          hub_id: string
        }
        Update: {
          cohort_id?: string
          created_at?: string
          hub_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohorts_hubs_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohorts_hubs_hub_id_fkey"
            columns: ["hub_id"]
            isOneToOne: false
            referencedRelation: "courses_hubs"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          created_at: string | null
          description: string | null
          duration_weeks: number | null
          email_branding_config: Json | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          name: string
          public_title_page: Json | null
          settings: Json | null
          short_name: string | null
          slug: string
          status: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          duration_weeks?: number | null
          email_branding_config?: Json | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name: string
          public_title_page?: Json | null
          settings?: Json | null
          short_name?: string | null
          slug: string
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration_weeks?: number | null
          email_branding_config?: Json | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name?: string
          public_title_page?: Json | null
          settings?: Json | null
          short_name?: string | null
          slug?: string
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      courses_activity_log: {
        Row: {
          activity_type: string
          actor_name: string
          cohort_id: string
          created_at: string | null
          description: string
          enrollment_id: string | null
          id: string
          metadata: Json | null
        }
        Insert: {
          activity_type: string
          actor_name: string
          cohort_id: string
          created_at?: string | null
          description: string
          enrollment_id?: string | null
          id?: string
          metadata?: Json | null
        }
        Update: {
          activity_type?: string
          actor_name?: string
          cohort_id?: string
          created_at?: string | null
          description?: string
          enrollment_id?: string | null
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "cohort_activity_log_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_attendance: {
        Row: {
          attendance_type: string | null
          cohort_id: string
          created_at: string
          enrollment_id: string
          id: string
          marked_by: string
          notes: string | null
          present: boolean
          session_number: number
          updated_at: string
        }
        Insert: {
          attendance_type?: string | null
          cohort_id: string
          created_at?: string
          enrollment_id: string
          id?: string
          marked_by: string
          notes?: string | null
          present: boolean
          session_number: number
          updated_at?: string
        }
        Update: {
          attendance_type?: string | null
          cohort_id?: string
          created_at?: string
          enrollment_id?: string
          id?: string
          marked_by?: string
          notes?: string | null
          present?: boolean
          session_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_chat_messages: {
        Row: {
          cohort_id: string
          content: string
          created_at: string
          deleted_at: string | null
          hub_name: string | null
          id: string
          sender_id: string
          sender_name: string
          sender_role: string
        }
        Insert: {
          cohort_id: string
          content: string
          created_at?: string
          deleted_at?: string | null
          hub_name?: string | null
          id?: string
          sender_id: string
          sender_name: string
          sender_role: string
        }
        Update: {
          cohort_id?: string
          content?: string
          created_at?: string
          deleted_at?: string | null
          hub_name?: string | null
          id?: string
          sender_id?: string
          sender_name?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_chat_messages_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_chat_read_status: {
        Row: {
          cohort_id: string
          id: string
          last_read_at: string
          user_id: string
        }
        Insert: {
          cohort_id: string
          id?: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          cohort_id?: string
          id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_chat_read_status_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_chat_read_status_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_cohorts: {
        Row: {
          content_snapshot: Json | null
          created_at: string
          currency: string | null
          current_session: number
          email_preferences: Json | null
          end_date: string
          enrollment_closes_at: string | null
          enrollment_opens_at: string | null
          enrollment_type: string | null
          id: string
          max_enrollments: number | null
          module_id: string
          name: string
          price_cents: number | null
          self_paced: boolean
          start_date: string
          status: string
          stripe_price_id: string | null
          stripe_product_id: string | null
          updated_at: string
        }
        Insert: {
          content_snapshot?: Json | null
          created_at?: string
          currency?: string | null
          current_session?: number
          email_preferences?: Json | null
          end_date: string
          enrollment_closes_at?: string | null
          enrollment_opens_at?: string | null
          enrollment_type?: string | null
          id?: string
          max_enrollments?: number | null
          module_id: string
          name: string
          price_cents?: number | null
          self_paced?: boolean
          start_date: string
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Update: {
          content_snapshot?: Json | null
          created_at?: string
          currency?: string | null
          current_session?: number
          email_preferences?: Json | null
          end_date?: string
          enrollment_closes_at?: string | null
          enrollment_opens_at?: string | null
          enrollment_type?: string | null
          id?: string
          max_enrollments?: number | null
          module_id?: string
          name?: string
          price_cents?: number | null
          self_paced?: boolean
          start_date?: string
          status?: string
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohorts_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "courses_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_community_feed: {
        Row: {
          author_id: string
          author_name: string
          cohort_id: string
          content: string
          created_at: string
          email_notification_sent: boolean | null
          feed_type: string
          id: string
          image_url: string | null
          pinned: boolean | null
          reflection_response_id: string | null
          session_number: number | null
          title: string | null
          updated_at: string
        }
        Insert: {
          author_id: string
          author_name: string
          cohort_id: string
          content: string
          created_at?: string
          email_notification_sent?: boolean | null
          feed_type: string
          id?: string
          image_url?: string | null
          pinned?: boolean | null
          reflection_response_id?: string | null
          session_number?: number | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          author_name?: string
          cohort_id?: string
          content?: string
          created_at?: string
          email_notification_sent?: boolean | null
          feed_type?: string
          id?: string
          image_url?: string | null
          pinned?: boolean | null
          reflection_response_id?: string | null
          session_number?: number | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_feed_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_feed_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_feed_reflection_response_id_fkey"
            columns: ["reflection_response_id"]
            isOneToOne: false
            referencedRelation: "courses_reflection_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_enrollment_imports: {
        Row: {
          created_at: string | null
          error_rows: number | null
          filename: string
          id: string
          imported_by: string | null
          status: string | null
          successful_rows: number | null
          total_rows: number | null
        }
        Insert: {
          created_at?: string | null
          error_rows?: number | null
          filename: string
          id?: string
          imported_by?: string | null
          status?: string | null
          successful_rows?: number | null
          total_rows?: number | null
        }
        Update: {
          created_at?: string | null
          error_rows?: number | null
          filename?: string
          id?: string
          imported_by?: string | null
          status?: string | null
          successful_rows?: number | null
          total_rows?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "accf_user_imports_imported_by_fkey"
            columns: ["imported_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_enrollment_links: {
        Row: {
          bypass_enrollment_window: boolean
          code: string
          cohort_id: string
          created_at: string | null
          created_by: string | null
          enrollment_closes_at: string | null
          hub_id: string | null
          id: string
          is_active: boolean | null
          max_uses: number | null
          name: string | null
          price_cents: number | null
          show_hub_selector: boolean
          updated_at: string | null
          uses_count: number | null
        }
        Insert: {
          bypass_enrollment_window?: boolean
          code: string
          cohort_id: string
          created_at?: string | null
          created_by?: string | null
          enrollment_closes_at?: string | null
          hub_id?: string | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          name?: string | null
          price_cents?: number | null
          show_hub_selector?: boolean
          updated_at?: string | null
          uses_count?: number | null
        }
        Update: {
          bypass_enrollment_window?: boolean
          code?: string
          cohort_id?: string
          created_at?: string | null
          created_by?: string | null
          enrollment_closes_at?: string | null
          hub_id?: string | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          name?: string | null
          price_cents?: number | null
          show_hub_selector?: boolean
          updated_at?: string | null
          uses_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_enrollment_links_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_enrollment_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_enrollment_links_hub_id_fkey"
            columns: ["hub_id"]
            isOneToOne: false
            referencedRelation: "courses_hubs"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_enrollments: {
        Row: {
          assigned_admin_id: string | null
          claim_token: string | null
          cohort_id: string
          created_at: string | null
          current_session: number | null
          email: string
          enrolled_at: string | null
          enrollment_link_id: string | null
          error_message: string | null
          full_name: string
          hub_id: string | null
          id: string
          imported_by: string | null
          invitation_accepted_at: string | null
          last_login_at: string | null
          last_viewed_at: string | null
          login_count: number | null
          mailing_address: string | null
          notes: string | null
          parish_id: string | null
          parish_other: string | null
          payment_id: string | null
          payment_status: string | null
          phone: string | null
          referral_source: string | null
          role: string
          status: string
          stripe_customer_id: string | null
          updated_at: string | null
          user_profile_id: string | null
          view_count: number | null
          welcome_email_sent_at: string | null
          welcome_email_sent_by: string | null
        }
        Insert: {
          assigned_admin_id?: string | null
          claim_token?: string | null
          cohort_id: string
          created_at?: string | null
          current_session?: number | null
          email: string
          enrolled_at?: string | null
          enrollment_link_id?: string | null
          error_message?: string | null
          full_name: string
          hub_id?: string | null
          id?: string
          imported_by?: string | null
          invitation_accepted_at?: string | null
          last_login_at?: string | null
          last_viewed_at?: string | null
          login_count?: number | null
          mailing_address?: string | null
          notes?: string | null
          parish_id?: string | null
          parish_other?: string | null
          payment_id?: string | null
          payment_status?: string | null
          phone?: string | null
          referral_source?: string | null
          role: string
          status?: string
          stripe_customer_id?: string | null
          updated_at?: string | null
          user_profile_id?: string | null
          view_count?: number | null
          welcome_email_sent_at?: string | null
          welcome_email_sent_by?: string | null
        }
        Update: {
          assigned_admin_id?: string | null
          claim_token?: string | null
          cohort_id?: string
          created_at?: string | null
          current_session?: number | null
          email?: string
          enrolled_at?: string | null
          enrollment_link_id?: string | null
          error_message?: string | null
          full_name?: string
          hub_id?: string | null
          id?: string
          imported_by?: string | null
          invitation_accepted_at?: string | null
          last_login_at?: string | null
          last_viewed_at?: string | null
          login_count?: number | null
          mailing_address?: string | null
          notes?: string | null
          parish_id?: string | null
          parish_other?: string | null
          payment_id?: string | null
          payment_status?: string | null
          phone?: string | null
          referral_source?: string | null
          role?: string
          status?: string
          stripe_customer_id?: string | null
          updated_at?: string | null
          user_profile_id?: string | null
          view_count?: number | null
          welcome_email_sent_at?: string | null
          welcome_email_sent_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cohort_enrollments_assigned_admin_id_fkey"
            columns: ["assigned_admin_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_enrollments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_enrollments_hub_id_fkey"
            columns: ["hub_id"]
            isOneToOne: false
            referencedRelation: "courses_hubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_enrollments_imported_by_fkey"
            columns: ["imported_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohort_enrollments_user_profile_id_fkey"
            columns: ["user_profile_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_enrollments_enrollment_link_id_fkey"
            columns: ["enrollment_link_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollment_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_enrollments_parish_id_fkey"
            columns: ["parish_id"]
            isOneToOne: false
            referencedRelation: "parishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_enrollments_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "courses_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_enrollments_welcome_email_sent_by_fkey"
            columns: ["welcome_email_sent_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_hubs: {
        Row: {
          course_id: string
          created_at: string
          id: string
          location: string | null
          name: string
          slug: string | null
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          location?: string | null
          name: string
          slug?: string | null
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          location?: string | null
          name?: string
          slug?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_hubs_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_materials: {
        Row: {
          available_early: boolean
          content: string
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          min_role: string
          mux_asset_id: string | null
          mux_playback_id: string | null
          mux_status: string | null
          mux_upload_id: string | null
          pause_points: Json
          public_watch_enabled: boolean
          leader_download_enabled: boolean
          session_id: string
          title: string
          type: string
          updated_at: string | null
        }
        Insert: {
          available_early?: boolean
          content: string
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          min_role?: string
          mux_asset_id?: string | null
          mux_playback_id?: string | null
          mux_status?: string | null
          mux_upload_id?: string | null
          pause_points?: Json
          public_watch_enabled?: boolean
          leader_download_enabled?: boolean
          session_id: string
          title: string
          type: string
          updated_at?: string | null
        }
        Update: {
          available_early?: boolean
          content?: string
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          min_role?: string
          mux_asset_id?: string | null
          mux_playback_id?: string | null
          mux_status?: string | null
          mux_upload_id?: string | null
          pause_points?: Json
          public_watch_enabled?: boolean
          leader_download_enabled?: boolean
          session_id?: string
          title?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "module_materials_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "courses_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_materials_hub_visibility: {
        Row: {
          hub_id: string
          material_id: string
        }
        Insert: {
          hub_id: string
          material_id: string
        }
        Update: {
          hub_id?: string
          material_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_materials_hub_visibility_hub_id_fkey"
            columns: ["hub_id"]
            isOneToOne: false
            referencedRelation: "courses_hubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_materials_hub_visibility_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "courses_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_modules: {
        Row: {
          course_id: string | null
          description: string | null
          id: string
          name: string
          order_number: number
          public_page_content: Json | null
          section_name: string | null
        }
        Insert: {
          course_id?: string | null
          description?: string | null
          id?: string
          name: string
          order_number: number
          public_page_content?: Json | null
          section_name?: string | null
        }
        Update: {
          course_id?: string | null
          description?: string | null
          id?: string
          name?: string
          order_number?: number
          public_page_content?: Json | null
          section_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_payment_failures: {
        Row: {
          amount_cents: number | null
          card_brand: string | null
          card_country: string | null
          card_last4: string | null
          cohort_id: string | null
          cohort_name: string | null
          course_id: string | null
          course_name: string | null
          created_at: string
          currency: string | null
          decline_code: string | null
          email: string | null
          enrollment_link_id: string | null
          failure_code: string | null
          full_name: string | null
          hub_id: string | null
          id: string
          module_name: string | null
          network_status: string | null
          notified: boolean
          outcome_type: string | null
          raw: Json | null
          reason_category: string | null
          risk_level: string | null
          seller_message: string | null
          stripe_charge_id: string | null
          stripe_payment_intent_id: string | null
        }
        Insert: {
          amount_cents?: number | null
          card_brand?: string | null
          card_country?: string | null
          card_last4?: string | null
          cohort_id?: string | null
          cohort_name?: string | null
          course_id?: string | null
          course_name?: string | null
          created_at?: string
          currency?: string | null
          decline_code?: string | null
          email?: string | null
          enrollment_link_id?: string | null
          failure_code?: string | null
          full_name?: string | null
          hub_id?: string | null
          id?: string
          module_name?: string | null
          network_status?: string | null
          notified?: boolean
          outcome_type?: string | null
          raw?: Json | null
          reason_category?: string | null
          risk_level?: string | null
          seller_message?: string | null
          stripe_charge_id?: string | null
          stripe_payment_intent_id?: string | null
        }
        Update: {
          amount_cents?: number | null
          card_brand?: string | null
          card_country?: string | null
          card_last4?: string | null
          cohort_id?: string | null
          cohort_name?: string | null
          course_id?: string | null
          course_name?: string | null
          created_at?: string
          currency?: string | null
          decline_code?: string | null
          email?: string | null
          enrollment_link_id?: string | null
          failure_code?: string | null
          full_name?: string | null
          hub_id?: string | null
          id?: string
          module_name?: string | null
          network_status?: string | null
          notified?: boolean
          outcome_type?: string | null
          raw?: Json | null
          reason_category?: string | null
          risk_level?: string | null
          seller_message?: string | null
          stripe_charge_id?: string | null
          stripe_payment_intent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_payment_failures_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_payment_failures_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_payment_failures_enrollment_link_id_fkey"
            columns: ["enrollment_link_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollment_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_payment_failures_hub_id_fkey"
            columns: ["hub_id"]
            isOneToOne: false
            referencedRelation: "courses_hubs"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_payments: {
        Row: {
          amount_cents: number
          cohort_id: string
          created_at: string | null
          currency: string
          discount_amount_cents: number | null
          discount_code: string | null
          email: string
          enrollment_id: string | null
          enrollment_link_id: string | null
          failure_reason: string | null
          full_name: string | null
          id: string
          paid_at: string | null
          pending_data: Json | null
          status: string
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_invoice_url: string | null
          stripe_payment_intent_id: string | null
          superseded_by: string | null
          updated_at: string | null
          user_profile_id: string | null
        }
        Insert: {
          amount_cents: number
          cohort_id: string
          created_at?: string | null
          currency?: string
          discount_amount_cents?: number | null
          discount_code?: string | null
          email: string
          enrollment_id?: string | null
          enrollment_link_id?: string | null
          failure_reason?: string | null
          full_name?: string | null
          id?: string
          paid_at?: string | null
          pending_data?: Json | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_invoice_url?: string | null
          stripe_payment_intent_id?: string | null
          superseded_by?: string | null
          updated_at?: string | null
          user_profile_id?: string | null
        }
        Update: {
          amount_cents?: number
          cohort_id?: string
          created_at?: string | null
          currency?: string
          discount_amount_cents?: number | null
          discount_code?: string | null
          email?: string
          enrollment_id?: string | null
          enrollment_link_id?: string | null
          failure_reason?: string | null
          full_name?: string | null
          id?: string
          paid_at?: string | null
          pending_data?: Json | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_invoice_url?: string | null
          stripe_payment_intent_id?: string | null
          superseded_by?: string | null
          updated_at?: string | null
          user_profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_payments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_payments_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_payments_enrollment_link_id_fkey"
            columns: ["enrollment_link_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollment_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_payments_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "courses_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_payments_user_profile_id_fkey"
            columns: ["user_profile_id"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_quiz_attempts: {
        Row: {
          attempt_number: number
          cohort_id: string
          created_at: string
          enrollment_id: string
          id: string
          marked_at: string | null
          marked_by: string | null
          overall_feedback: string | null
          points_earned: number | null
          points_possible: number | null
          quiz_id: string
          reviewing_by: string | null
          reviewing_started_at: string | null
          score: number | null
          started_at: string
          status: Database["public"]["Enums"]["quiz_attempt_status"]
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          attempt_number?: number
          cohort_id: string
          created_at?: string
          enrollment_id: string
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          overall_feedback?: string | null
          points_earned?: number | null
          points_possible?: number | null
          quiz_id: string
          reviewing_by?: string | null
          reviewing_started_at?: string | null
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          attempt_number?: number
          cohort_id?: string
          created_at?: string
          enrollment_id?: string
          id?: string
          marked_at?: string | null
          marked_by?: string | null
          overall_feedback?: string | null
          points_earned?: number | null
          points_possible?: number | null
          quiz_id?: string
          reviewing_by?: string | null
          reviewing_started_at?: string | null
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_quiz_attempts_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_quiz_attempts_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "courses_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_quiz_options: {
        Row: {
          created_at: string
          id: string
          is_correct: boolean
          option_text: string
          order_index: number
          question_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_correct?: boolean
          option_text: string
          order_index?: number
          question_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_correct?: boolean
          option_text?: string
          order_index?: number
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_quiz_options_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "courses_quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_quiz_questions: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          order_index: number
          points: number
          question_text: string
          question_type: string
          quiz_id: string
          updated_at: string
          word_limit: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          order_index?: number
          points?: number
          question_text: string
          question_type: string
          quiz_id: string
          updated_at?: string
          word_limit?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          order_index?: number
          points?: number
          question_text?: string
          question_type?: string
          quiz_id?: string
          updated_at?: string
          word_limit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "courses_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_quiz_responses: {
        Row: {
          attempt_id: string
          correct_option_text: string | null
          created_at: string
          feedback: string | null
          id: string
          is_correct: boolean | null
          marked_at: string | null
          marked_by: string | null
          points_awarded: number | null
          question_id: string
          response_text: string | null
          selected_option_id: string | null
          selected_option_text: string | null
          updated_at: string
        }
        Insert: {
          attempt_id: string
          correct_option_text?: string | null
          created_at?: string
          feedback?: string | null
          id?: string
          is_correct?: boolean | null
          marked_at?: string | null
          marked_by?: string | null
          points_awarded?: number | null
          question_id: string
          response_text?: string | null
          selected_option_id?: string | null
          selected_option_text?: string | null
          updated_at?: string
        }
        Update: {
          attempt_id?: string
          correct_option_text?: string | null
          created_at?: string
          feedback?: string | null
          id?: string
          is_correct?: boolean | null
          marked_at?: string | null
          marked_by?: string | null
          points_awarded?: number | null
          question_id?: string
          response_text?: string | null
          selected_option_id?: string | null
          selected_option_text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_quiz_responses_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "courses_quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_quiz_responses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "courses_quiz_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_quiz_responses_selected_option_id_fkey"
            columns: ["selected_option_id"]
            isOneToOne: false
            referencedRelation: "courses_quiz_options"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_quizzes: {
        Row: {
          allow_retakes: boolean
          course_id: string
          created_at: string
          id: string
          instructions: string | null
          max_attempts: number | null
          mode: string
          pass_threshold: number | null
          published: boolean
          quiz_feedback_snippets: Json
          require_pass_to_advance: boolean
          session_id: string
          show_correct_answers: boolean
          title: string | null
          updated_at: string
        }
        Insert: {
          allow_retakes?: boolean
          course_id: string
          created_at?: string
          id?: string
          instructions?: string | null
          max_attempts?: number | null
          mode: string
          pass_threshold?: number | null
          published?: boolean
          quiz_feedback_snippets?: Json
          require_pass_to_advance?: boolean
          session_id: string
          show_correct_answers?: boolean
          title?: string | null
          updated_at?: string
        }
        Update: {
          allow_retakes?: boolean
          course_id?: string
          created_at?: string
          id?: string
          instructions?: string | null
          max_attempts?: number | null
          mode?: string
          pass_threshold?: number | null
          published?: boolean
          quiz_feedback_snippets?: Json
          require_pass_to_advance?: boolean
          session_id?: string
          show_correct_answers?: boolean
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_quizzes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "courses_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_reflection_questions: {
        Row: {
          created_at: string | null
          id: string
          question_text: string
          session_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          question_text: string
          session_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          question_text?: string
          session_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "module_reflection_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "courses_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_reflection_responses: {
        Row: {
          cohort_id: string
          created_at: string | null
          enrollment_id: string
          feedback: string | null
          id: string
          is_public: boolean | null
          marked_at: string | null
          marked_by: string | null
          question_id: string
          response_text: string
          reviewing_by: string | null
          reviewing_started_at: string | null
          status: Database["public"]["Enums"]["reflection_status"]
          submitted_at: string | null
          updated_at: string | null
        }
        Insert: {
          cohort_id: string
          created_at?: string | null
          enrollment_id: string
          feedback?: string | null
          id?: string
          is_public?: boolean | null
          marked_at?: string | null
          marked_by?: string | null
          question_id: string
          response_text: string
          reviewing_by?: string | null
          reviewing_started_at?: string | null
          status?: Database["public"]["Enums"]["reflection_status"]
          submitted_at?: string | null
          updated_at?: string | null
        }
        Update: {
          cohort_id?: string
          created_at?: string | null
          enrollment_id?: string
          feedback?: string | null
          id?: string
          is_public?: boolean | null
          marked_at?: string | null
          marked_by?: string | null
          question_id?: string
          response_text?: string
          reviewing_by?: string | null
          reviewing_started_at?: string | null
          status?: Database["public"]["Enums"]["reflection_status"]
          submitted_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_reflection_responses_reviewing_by_fkey"
            columns: ["reviewing_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reflection_responses_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reflection_responses_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reflection_responses_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reflection_responses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "courses_reflection_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      courses_sessions: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          learning_objectives: string[] | null
          module_id: string
          public_page_content: Json | null
          reflections_enabled: boolean
          section_name: string | null
          session_number: number
          title: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          learning_objectives?: string[] | null
          module_id: string
          public_page_content?: Json | null
          reflections_enabled?: boolean
          section_name?: string | null
          session_number: number
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          learning_objectives?: string[] | null
          module_id?: string
          public_page_content?: Json | null
          reflections_enabled?: boolean
          section_name?: string | null
          session_number?: number
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "module_sessions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "courses_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      dgr_assignment_rules: {
        Row: {
          action_message: string | null
          action_type: string
          action_value: string | null
          active: boolean | null
          condition_day_type: string | null
          condition_liturgical_day_contains: string | null
          condition_season: string | null
          condition_week_number: string | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          priority: number | null
          updated_at: string | null
        }
        Insert: {
          action_message?: string | null
          action_type: string
          action_value?: string | null
          active?: boolean | null
          condition_day_type?: string | null
          condition_liturgical_day_contains?: string | null
          condition_season?: string | null
          condition_week_number?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          priority?: number | null
          updated_at?: string | null
        }
        Update: {
          action_message?: string | null
          action_type?: string
          action_value?: string | null
          active?: boolean | null
          condition_day_type?: string | null
          condition_liturgical_day_contains?: string | null
          condition_season?: string | null
          condition_week_number?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          priority?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      dgr_contributors: {
        Row: {
          access_token: string | null
          active: boolean | null
          created_at: string | null
          email: string | null
          id: string
          is_guest: boolean | null
          last_visited_at: string | null
          name: string
          notes: string | null
          preferred_days: number[] | null
          schedule_pattern: Json | null
          title: string | null
          updated_at: string | null
          visit_count: number | null
          welcome_email_sent_at: string | null
          welcome_email_sent_by: string | null
        }
        Insert: {
          access_token?: string | null
          active?: boolean | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_guest?: boolean | null
          last_visited_at?: string | null
          name: string
          notes?: string | null
          preferred_days?: number[] | null
          schedule_pattern?: Json | null
          title?: string | null
          updated_at?: string | null
          visit_count?: number | null
          welcome_email_sent_at?: string | null
          welcome_email_sent_by?: string | null
        }
        Update: {
          access_token?: string | null
          active?: boolean | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_guest?: boolean | null
          last_visited_at?: string | null
          name?: string
          notes?: string | null
          preferred_days?: number[] | null
          schedule_pattern?: Json | null
          title?: string | null
          updated_at?: string | null
          visit_count?: number | null
          welcome_email_sent_at?: string | null
          welcome_email_sent_by?: string | null
        }
        Relationships: []
      }
      dgr_gospel_texts: {
        Row: {
          created_at: string
          reference: string
          reference_key: string
          source: string
          text: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          reference: string
          reference_key: string
          source: string
          text: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          reference?: string
          reference_key?: string
          source?: string
          text?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      dgr_promo_tiles: {
        Row: {
          active: boolean | null
          created_at: string | null
          expires_at: string | null
          id: number
          image_url: string | null
          link_url: string | null
          position: number
          starts_at: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          active?: boolean | null
          created_at?: string | null
          expires_at?: string | null
          id?: number
          image_url?: string | null
          link_url?: string | null
          position: number
          starts_at?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          created_at?: string | null
          expires_at?: string | null
          id?: number
          image_url?: string | null
          link_url?: string | null
          position?: number
          starts_at?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      dgr_schedule: {
        Row: {
          approved_at: string | null
          contributor_email: string | null
          contributor_id: string | null
          created_at: string | null
          date: string
          digest_notified_at: string | null
          gospel_quote: string | null
          gospel_reference: string | null
          gospel_text: string | null
          id: string
          liturgical_date: string | null
          published_at: string | null
          readings_data: Json | null
          reflection_content: string | null
          reflection_title: string | null
          reminder_history: Json | null
          status: Database["public"]["Enums"]["dgr_status"] | null
          submission_token: string | null
          submitted_at: string | null
          updated_at: string | null
        }
        Insert: {
          approved_at?: string | null
          contributor_email?: string | null
          contributor_id?: string | null
          created_at?: string | null
          date: string
          digest_notified_at?: string | null
          gospel_quote?: string | null
          gospel_reference?: string | null
          gospel_text?: string | null
          id?: string
          liturgical_date?: string | null
          published_at?: string | null
          readings_data?: Json | null
          reflection_content?: string | null
          reflection_title?: string | null
          reminder_history?: Json | null
          status?: Database["public"]["Enums"]["dgr_status"] | null
          submission_token?: string | null
          submitted_at?: string | null
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          contributor_email?: string | null
          contributor_id?: string | null
          created_at?: string | null
          date?: string
          digest_notified_at?: string | null
          gospel_quote?: string | null
          gospel_reference?: string | null
          gospel_text?: string | null
          id?: string
          liturgical_date?: string | null
          published_at?: string | null
          readings_data?: Json | null
          reflection_content?: string | null
          reflection_title?: string | null
          reminder_history?: Json | null
          status?: Database["public"]["Enums"]["dgr_status"] | null
          submission_token?: string | null
          submitted_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dgr_schedule_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "dgr_contributors"
            referencedColumns: ["id"]
          },
        ]
      }
      dgr_templates: {
        Row: {
          config: Json | null
          created_at: string | null
          created_by: string | null
          description: string | null
          html: string
          id: string
          is_active: boolean | null
          name: string
          template_key: string
          thumbnail_generated_at: string | null
          thumbnail_url: string | null
          variables: string[] | null
          version: number
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          html: string
          id?: string
          is_active?: boolean | null
          name: string
          template_key: string
          thumbnail_generated_at?: string | null
          thumbnail_url?: string | null
          variables?: string[] | null
          version: number
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          html?: string
          id?: string
          is_active?: boolean | null
          name?: string
          template_key?: string
          thumbnail_generated_at?: string | null
          thumbnail_url?: string | null
          variables?: string[] | null
          version?: number
        }
        Relationships: []
      }
      email_images: {
        Row: {
          context: string
          context_id: string | null
          created_at: string | null
          file_size: number | null
          height: number | null
          id: string
          mime_type: string | null
          original_filename: string | null
          public_url: string
          storage_path: string
          uploaded_by: string | null
          used_at: string | null
          width: number | null
        }
        Insert: {
          context: string
          context_id?: string | null
          created_at?: string | null
          file_size?: number | null
          height?: number | null
          id?: string
          mime_type?: string | null
          original_filename?: string | null
          public_url: string
          storage_path: string
          uploaded_by?: string | null
          used_at?: string | null
          width?: number | null
        }
        Update: {
          context?: string
          context_id?: string | null
          created_at?: string | null
          file_size?: number | null
          height?: number | null
          id?: string
          mime_type?: string | null
          original_filename?: string | null
          public_url?: string
          storage_path?: string
          uploaded_by?: string | null
          used_at?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "email_images_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          available_variables: Json | null
          body_template: string
          category: string
          context: string
          context_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          is_deletable: boolean | null
          name: string
          subject_template: string
          template_key: string
          trigger_event: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          available_variables?: Json | null
          body_template: string
          category: string
          context?: string
          context_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_deletable?: boolean | null
          name: string
          subject_template: string
          template_key: string
          trigger_event?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          available_variables?: Json | null
          body_template?: string
          category?: string
          context?: string
          context_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_deletable?: boolean | null
          name?: string
          subject_template?: string
          template_key?: string
          trigger_event?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_email_templates_course_id_fkey"
            columns: ["context_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_email_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lectionary: {
        Row: {
          admin_order: number | null
          created_at: string | null
          day: string | null
          first_reading: string | null
          gospel_reading: string | null
          id: number
          liturgical_day: string
          psalm: string | null
          second_reading: string | null
          time: string | null
          week: string | null
          year: string | null
        }
        Insert: {
          admin_order?: number | null
          created_at?: string | null
          day?: string | null
          first_reading?: string | null
          gospel_reading?: string | null
          id?: number
          liturgical_day: string
          psalm?: string | null
          second_reading?: string | null
          time?: string | null
          week?: string | null
          year?: string | null
        }
        Update: {
          admin_order?: number | null
          created_at?: string | null
          day?: string | null
          first_reading?: string | null
          gospel_reading?: string | null
          id?: number
          liturgical_day?: string
          psalm?: string | null
          second_reading?: string | null
          time?: string | null
          week?: string | null
          year?: string | null
        }
        Relationships: []
      }
      lectionary_readings: {
        Row: {
          admin_order: number
          created_at: string | null
          day_type: string
          first_reading: string | null
          gospel_reading: string
          id: string
          liturgical_day: string
          psalm: string | null
          second_reading: string | null
          time_period: string
          updated_at: string | null
          week_number: string
          year_cycle: string
        }
        Insert: {
          admin_order: number
          created_at?: string | null
          day_type: string
          first_reading?: string | null
          gospel_reading: string
          id?: string
          liturgical_day: string
          psalm?: string | null
          second_reading?: string | null
          time_period: string
          updated_at?: string | null
          week_number: string
          year_cycle: string
        }
        Update: {
          admin_order?: number
          created_at?: string | null
          day_type?: string
          first_reading?: string | null
          gospel_reading?: string
          id?: string
          liturgical_day?: string
          psalm?: string | null
          second_reading?: string | null
          time_period?: string
          updated_at?: string | null
          week_number?: string
          year_cycle?: string
        }
        Relationships: []
      }
      liturgical_calendar: {
        Row: {
          calendar_date: string
          created_at: string | null
          day_of_week: string
          id: string
          liturgical_name: string
          liturgical_rank: string
          liturgical_season: string
          liturgical_week: number | null
          year: number
        }
        Insert: {
          calendar_date: string
          created_at?: string | null
          day_of_week: string
          id?: string
          liturgical_name: string
          liturgical_rank: string
          liturgical_season: string
          liturgical_week?: number | null
          year: number
        }
        Update: {
          calendar_date?: string
          created_at?: string | null
          day_of_week?: string
          id?: string
          liturgical_name?: string
          liturgical_rank?: string
          liturgical_season?: string
          liturgical_week?: number | null
          year?: number
        }
        Relationships: []
      }
      liturgical_years: {
        Row: {
          created_at: string | null
          id: string
          sunday_cycle: string
          weekday_cycle: string
          year: number
        }
        Insert: {
          created_at?: string | null
          id?: string
          sunday_cycle: string
          weekday_cycle: string
          year: number
        }
        Update: {
          created_at?: string | null
          id?: string
          sunday_cycle?: string
          weekday_cycle?: string
          year?: number
        }
        Relationships: []
      }
      ordo_calendar: {
        Row: {
          calendar_date: string
          created_at: string | null
          liturgical_name: string
          liturgical_rank: string | null
          liturgical_season: string | null
          liturgical_week: number | null
          liturgical_year: number
          year_cycle: string | null
        }
        Insert: {
          calendar_date: string
          created_at?: string | null
          liturgical_name: string
          liturgical_rank?: string | null
          liturgical_season?: string | null
          liturgical_week?: number | null
          liturgical_year: number
          year_cycle?: string | null
        }
        Update: {
          calendar_date?: string
          created_at?: string | null
          liturgical_name?: string
          liturgical_rank?: string | null
          liturgical_season?: string | null
          liturgical_week?: number | null
          liturgical_year?: number
          year_cycle?: string | null
        }
        Relationships: []
      }
      ordo_lectionary_mapping: {
        Row: {
          calendar_date: string
          created_at: string | null
          id: number
          lectionary_id: number | null
          match_method: string | null
          match_type: string
        }
        Insert: {
          calendar_date: string
          created_at?: string | null
          id?: number
          lectionary_id?: number | null
          match_method?: string | null
          match_type: string
        }
        Update: {
          calendar_date?: string
          created_at?: string | null
          id?: number
          lectionary_id?: number | null
          match_method?: string | null
          match_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ordo_lectionary_mapping_calendar_date_fkey"
            columns: ["calendar_date"]
            isOneToOne: true
            referencedRelation: "ordo_calendar"
            referencedColumns: ["calendar_date"]
          },
          {
            foreignKeyName: "ordo_lectionary_mapping_lectionary_id_fkey"
            columns: ["lectionary_id"]
            isOneToOne: false
            referencedRelation: "lectionary"
            referencedColumns: ["admin_order"]
          },
        ]
      }
      parishes: {
        Row: {
          created_at: string | null
          diocese: string | null
          id: string
          is_active: boolean | null
          location: string | null
          name: string
        }
        Insert: {
          created_at?: string | null
          diocese?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          name: string
        }
        Update: {
          created_at?: string | null
          diocese?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          name?: string
        }
        Relationships: []
      }
      platform_email_log: {
        Row: {
          body: string
          cohort_id: string | null
          course_id: string | null
          created_at: string | null
          email_type: string
          enrollment_id: string | null
          error_message: string | null
          id: string
          metadata: Json | null
          recipient_email: string
          reference_id: string | null
          resend_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["email_status"] | null
          subject: string
          template_id: string | null
        }
        Insert: {
          body: string
          cohort_id?: string | null
          course_id?: string | null
          created_at?: string | null
          email_type: string
          enrollment_id?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          recipient_email: string
          reference_id?: string | null
          resend_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_status"] | null
          subject: string
          template_id?: string | null
        }
        Update: {
          body?: string
          cohort_id?: string | null
          course_id?: string | null
          created_at?: string | null
          email_type?: string
          enrollment_id?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          recipient_email?: string
          reference_id?: string | null
          resend_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_status"] | null
          subject?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_email_log_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "courses_cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_email_log_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_email_log_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "courses_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_email_log_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "email_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          from_email: string
          id: string
          logo_path: string
          organization: string
          platform_name: string
          reply_to_email: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          from_email?: string
          id?: string
          logo_path?: string
          organization?: string
          platform_name?: string
          reply_to_email?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          from_email?: string
          id?: string
          logo_path?: string
          organization?: string
          platform_name?: string
          reply_to_email?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "user_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_tasks: {
        Row: {
          config: Json | null
          created_at: string | null
          description: string | null
          enabled: boolean | null
          id: string
          last_run_at: string | null
          last_run_message: string | null
          last_run_status: string | null
          name: string
          run_on_weekdays: boolean | null
          run_on_weekends: boolean | null
          task_type: string
          timezone: string | null
          updated_at: string | null
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          last_run_at?: string | null
          last_run_message?: string | null
          last_run_status?: string | null
          name: string
          run_on_weekdays?: boolean | null
          run_on_weekends?: boolean | null
          task_type: string
          timezone?: string | null
          updated_at?: string | null
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          description?: string | null
          enabled?: boolean | null
          id?: string
          last_run_at?: string | null
          last_run_message?: string | null
          last_run_status?: string | null
          name?: string
          run_on_weekdays?: boolean | null
          run_on_weekends?: boolean | null
          task_type?: string
          timezone?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      stripe_events: {
        Row: {
          event_type: string
          id: string
          payload: Json | null
          processed_at: string | null
          stripe_event_id: string
        }
        Insert: {
          event_type: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          stripe_event_id: string
        }
        Update: {
          event_type?: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          stripe_event_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          address: string | null
          assigned_course_ids: Json | null
          avatar_url: string | null
          bio: string | null
          completed_cohorts: Json | null
          created_at: string | null
          display_name: string | null
          email: string
          first_name: string | null
          full_name: string | null
          id: string
          last_name: string | null
          modules: string[]
          organization: string | null
          parish_community: string | null
          parish_id: string | null
          parish_other: string | null
          parish_role: string | null
          phone: string | null
          profile_completed_at: string | null
          referral_source: string | null
          stripe_customer_id: string | null
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          assigned_course_ids?: Json | null
          avatar_url?: string | null
          bio?: string | null
          completed_cohorts?: Json | null
          created_at?: string | null
          display_name?: string | null
          email: string
          first_name?: string | null
          full_name?: string | null
          id?: string
          last_name?: string | null
          modules?: string[]
          organization?: string | null
          parish_community?: string | null
          parish_id?: string | null
          parish_other?: string | null
          parish_role?: string | null
          phone?: string | null
          profile_completed_at?: string | null
          referral_source?: string | null
          stripe_customer_id?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          assigned_course_ids?: Json | null
          avatar_url?: string | null
          bio?: string | null
          completed_cohorts?: Json | null
          created_at?: string | null
          display_name?: string | null
          email?: string
          first_name?: string | null
          full_name?: string | null
          id?: string
          last_name?: string | null
          modules?: string[]
          organization?: string | null
          parish_community?: string | null
          parish_id?: string | null
          parish_other?: string | null
          parish_role?: string | null
          phone?: string | null
          profile_completed_at?: string | null
          referral_source?: string | null
          stripe_customer_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_parish_id_fkey"
            columns: ["parish_id"]
            isOneToOne: false
            referencedRelation: "parishes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_template_version: { Args: { p_id: string }; Returns: Json }
      analytics_overview: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      analytics_record_video_view: { Args: { p: Json }; Returns: undefined }
      assign_contributor_to_date: {
        Args: { target_date: string }
        Returns: string
      }
      calculate_current_session: {
        Args: { p_frequency: string; p_start_date: string }
        Returns: number
      }
      check_assignment_rules: {
        Args: { target_date: string }
        Returns: {
          is_blocked: boolean
          rule_message: string
          rule_name: string
          specific_contributor_id: string
        }[]
      }
      complete_checkout_and_enroll: {
        Args: {
          p_discount_amount_cents?: number
          p_discount_code?: string
          p_stripe_customer_id?: string
          p_stripe_payment_intent_id?: string
          p_stripe_session_id: string
        }
        Returns: Json
      }
      complete_checkout_and_enroll_batch: {
        Args: {
          p_discount_amount_cents?: number
          p_discount_code?: string
          p_stripe_customer_id?: string
          p_stripe_payment_intent_id?: string
          p_stripe_session_id: string
        }
        Returns: Json
      }
      detect_chapter_sections: {
        Args: { p_book_id?: string }
        Returns: {
          block_count: number
          chapter_id: string
          chapter_title: string
          section_name: string
          section_order: number
          section_type: string
          start_block_id: string
        }[]
      }
      generate_contributor_access_token: { Args: never; Returns: string }
      generate_invite_code: { Args: never; Returns: string }
      generate_submission_token: { Args: never; Returns: string }
      get_active_promo_tiles: {
        Args: never
        Returns: {
          image_url: string
          link_url: string
          position: number
          title: string
        }[]
      }
      get_book_by_chapters: {
        Args: { book_id_param?: string }
        Returns: {
          blocks: Json
          book_id: string
          chapter_id: string
          chapter_number: number
          chapter_title: string
          document_title: string
        }[]
      }
      get_complete_book: {
        Args: { book_id_param?: string }
        Returns: {
          blocks: Json
          book_id: string
          created_at: string
          document_title: string
          version: string
        }[]
      }
      get_contributor_assigned_dates: {
        Args: { contributor_uuid: string; months_ahead?: number }
        Returns: {
          date: string
          gospel_quote: string
          has_content: boolean
          liturgical_date: string
          readings_data: Json
          reflection_content: string
          reflection_title: string
          schedule_id: string
          status: string
        }[]
      }
      get_course_email_variables: {
        Args: never
        Returns: {
          category: string
          description: string
          variable_name: string
        }[]
      }
      get_lectionary_readings_for_date: {
        Args: { target_date: string }
        Returns: {
          day_type: string
          first_reading: string
          gospel_reading: string
          liturgical_day: string
          psalm: string
          second_reading: string
          time_period: string
          year_cycle: string
        }[]
      }
      get_next_template_version: {
        Args: { p_template_key: string }
        Returns: number
      }
      get_readings_for_date: {
        Args: { target_date: string }
        Returns: {
          calendar_date: string
          first_reading: string
          gospel_reading: string
          liturgical_day: string
          liturgical_rank: string
          liturgical_season: string
          liturgical_week: number
          psalm: string
          second_reading: string
          year_cycle: string
        }[]
      }
      get_session_week: {
        Args: { p_frequency: string; p_session: number; p_start_date: string }
        Returns: string
      }
      get_user_cohorts: { Args: never; Returns: string[] }
      get_user_modules: { Args: { user_id: string }; Returns: string[] }
      has_module:
        | { Args: { module_name: string }; Returns: boolean }
        | { Args: { module: string; user_id: string }; Returns: boolean }
      has_module_access: {
        Args: { module_name: string; user_id: string }
        Returns: boolean
      }
      has_module_prefix: {
        Args: { module_prefix: string; user_id: string }
        Returns: boolean
      }
      increment_enrollment_link_uses: {
        Args: { link_id: string }
        Returns: undefined
      }
      is_admin_user: { Args: { user_id: string }; Returns: boolean }
      is_platform_admin: { Args: never; Returns: boolean }
      safe_create_enrollment: {
        Args: {
          p_claim_token?: string
          p_cohort_id: string
          p_email?: string
          p_enrollment_link_id?: string
          p_full_name?: string
          p_hub_id?: string
          p_mailing_address?: string
          p_parish_id?: string
          p_parish_other?: string
          p_payment_id?: string
          p_payment_status?: string
          p_phone?: string
          p_referral_source?: string
          p_role?: string
          p_status?: string
          p_user_profile_id?: string
        }
        Returns: Json
      }
    }
    Enums: {
      dgr_status: "pending" | "submitted" | "approved" | "published"
      email_status: "pending" | "sent" | "failed"
      quiz_attempt_status:
        | "in_progress"
        | "submitted"
        | "passed"
        | "failed"
        | "pending_review"
        | "reviewing"
      reflection_status:
        | "draft"
        | "submitted"
        | "under_review"
        | "passed"
        | "needs_revision"
        | "resubmitted"
      user_role:
        | "admin"
        | "editor"
        | "contributor"
        | "viewer"
        | "accf_admin"
        | "accf_student"
        | "hub_coordinator"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      dgr_status: ["pending", "submitted", "approved", "published"],
      email_status: ["pending", "sent", "failed"],
      quiz_attempt_status: [
        "in_progress",
        "submitted",
        "passed",
        "failed",
        "pending_review",
        "reviewing",
      ],
      reflection_status: [
        "draft",
        "submitted",
        "under_review",
        "passed",
        "needs_revision",
        "resubmitted",
      ],
      user_role: [
        "admin",
        "editor",
        "contributor",
        "viewer",
        "accf_admin",
        "accf_student",
        "hub_coordinator",
      ],
    },
  },
} as const
