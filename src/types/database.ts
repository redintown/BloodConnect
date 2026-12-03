// Generated from the disposable migrated schema. Run npm run db:types.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_banks: {
        Row: {
          address: string
          created_at: string
          emergency_hours: string | null
          id: string
          location: unknown
          name: string
          phone: string
          rejection_reason: string | null
          updated_at: string
          user_id: string | null
          verification_notes: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          emergency_hours?: string | null
          id?: string
          location?: unknown
          name: string
          phone: string
          rejection_reason?: string | null
          updated_at?: string
          user_id?: string | null
          verification_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          address?: string
          created_at?: string
          emergency_hours?: string | null
          id?: string
          location?: unknown
          name?: string
          phone?: string
          rejection_reason?: string | null
          updated_at?: string
          user_id?: string | null
          verification_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blood_banks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blood_banks_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_inventory: {
        Row: {
          blood_bank_id: string | null
          blood_group: Database["public"]["Enums"]["blood_group"]
          hospital_id: string | null
          id: string
          units_available: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blood_bank_id?: string | null
          blood_group: Database["public"]["Enums"]["blood_group"]
          hospital_id?: string | null
          id?: string
          units_available?: number
          updated_at?: string
        }
        Update: {
          blood_bank_id?: string | null
          blood_group?: Database["public"]["Enums"]["blood_group"]
          hospital_id?: string | null
          id?: string
          units_available?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blood_inventory_blood_bank_id_fkey"
            columns: ["blood_bank_id"]
            isOneToOne: false
            referencedRelation: "blood_banks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blood_inventory_hospital_id_fkey"
            columns: ["hospital_id"]
            isOneToOne: false
            referencedRelation: "hospitals"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_request_matches: {
        Row: {
          blood_request_id: string
          coordination_review_at: string | null
          created_at: string
          distance_meters: number | null
          donor_id: string
          id: string
          notified_at: string | null
          responded_at: string | null
          score: number | null
          status: Database["public"]["Enums"]["donor_response_status"]
        }
        ComputedFields: never
        Insert: {
          blood_request_id: string
          coordination_review_at?: string | null
          created_at?: string
          distance_meters?: number | null
          donor_id: string
          id?: string
          notified_at?: string | null
          responded_at?: string | null
          score?: number | null
          status?: Database["public"]["Enums"]["donor_response_status"]
        }
        Update: {
          blood_request_id?: string
          coordination_review_at?: string | null
          created_at?: string
          distance_meters?: number | null
          donor_id?: string
          id?: string
          notified_at?: string | null
          responded_at?: string | null
          score?: number | null
          status?: Database["public"]["Enums"]["donor_response_status"]
        }
        Relationships: [
          {
            foreignKeyName: "blood_request_matches_blood_request_id_fkey"
            columns: ["blood_request_id"]
            isOneToOne: false
            referencedRelation: "blood_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blood_request_matches_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "donor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blood_request_matches_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "donor_public_view"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_requests: {
        Row: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          contact_name: string
          contact_phone: string
          created_at: string
          expires_at: string | null
          hospital_id: string | null
          hospital_name_freeform: string | null
          id: string
          is_emergency: boolean
          location: unknown
          notes: string | null
          quantity_units: number
          requester_id: string
          required_by: string | null
          status: Database["public"]["Enums"]["blood_request_status"]
          updated_at: string
          urgency: Database["public"]["Enums"]["request_urgency"]
        }
        ComputedFields: never
        Insert: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          contact_name: string
          contact_phone: string
          created_at?: string
          expires_at?: string | null
          hospital_id?: string | null
          hospital_name_freeform?: string | null
          id?: string
          is_emergency?: boolean
          location: unknown
          notes?: string | null
          quantity_units: number
          requester_id: string
          required_by?: string | null
          status?: Database["public"]["Enums"]["blood_request_status"]
          updated_at?: string
          urgency: Database["public"]["Enums"]["request_urgency"]
        }
        Update: {
          blood_group?: Database["public"]["Enums"]["blood_group"]
          contact_name?: string
          contact_phone?: string
          created_at?: string
          expires_at?: string | null
          hospital_id?: string | null
          hospital_name_freeform?: string | null
          id?: string
          is_emergency?: boolean
          location?: unknown
          notes?: string | null
          quantity_units?: number
          requester_id?: string
          required_by?: string | null
          status?: Database["public"]["Enums"]["blood_request_status"]
          updated_at?: string
          urgency?: Database["public"]["Enums"]["request_urgency"]
        }
        Relationships: [
          {
            foreignKeyName: "blood_requests_hospital_id_fkey"
            columns: ["hospital_id"]
            isOneToOne: false
            referencedRelation: "hospitals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blood_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      donations: {
        Row: {
          blood_request_id: string | null
          blood_request_match_id: string | null
          donated_at: string
          donor_id: string
          id: string
          notes: string | null
          quantity_ml: number | null
        }
        ComputedFields: never
        Insert: {
          blood_request_id?: string | null
          blood_request_match_id?: string | null
          donated_at?: string
          donor_id: string
          id?: string
          notes?: string | null
          quantity_ml?: number | null
        }
        Update: {
          blood_request_id?: string | null
          blood_request_match_id?: string | null
          donated_at?: string
          donor_id?: string
          id?: string
          notes?: string | null
          quantity_ml?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "donations_blood_request_id_fkey"
            columns: ["blood_request_id"]
            isOneToOne: false
            referencedRelation: "blood_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_blood_request_match_id_fkey"
            columns: ["blood_request_match_id"]
            isOneToOne: false
            referencedRelation: "blood_request_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "donor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: false
            referencedRelation: "donor_public_view"
            referencedColumns: ["id"]
          },
        ]
      }
      donor_availability: {
        Row: {
          donor_id: string
          emergency_radius_km: number
          emergency_response_enabled: boolean
          id: string
          is_available: boolean
          is_available_at_night: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          donor_id: string
          emergency_radius_km?: number
          emergency_response_enabled?: boolean
          id?: string
          is_available?: boolean
          is_available_at_night?: boolean
          updated_at?: string
        }
        Update: {
          donor_id?: string
          emergency_radius_km?: number
          emergency_response_enabled?: boolean
          id?: string
          is_available?: boolean
          is_available_at_night?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "donor_availability_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: true
            referencedRelation: "donor_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donor_availability_donor_id_fkey"
            columns: ["donor_id"]
            isOneToOne: true
            referencedRelation: "donor_public_view"
            referencedColumns: ["id"]
          },
        ]
      }
      donor_profiles: {
        Row: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          created_at: string
          id: string
          is_eligible: boolean
          last_donation_date: string | null
          location: unknown
          location_updated_at: string | null
          rejection_reason: string | null
          updated_at: string
          user_id: string
          verification_notes: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          created_at?: string
          id?: string
          is_eligible?: boolean
          last_donation_date?: string | null
          location?: unknown
          location_updated_at?: string | null
          rejection_reason?: string | null
          updated_at?: string
          user_id: string
          verification_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          blood_group?: Database["public"]["Enums"]["blood_group"]
          created_at?: string
          id?: string
          is_eligible?: boolean
          last_donation_date?: string | null
          location?: unknown
          location_updated_at?: string | null
          rejection_reason?: string | null
          updated_at?: string
          user_id?: string
          verification_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donor_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donor_profiles_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_event_targets: {
        Row: {
          created_at: string
          distance_meters: number | null
          emergency_event_id: string
          id: string
          notes: string | null
          organization_id: string
          organization_type: string
          responded_at: string | null
          status: Database["public"]["Enums"]["org_escalation_response"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distance_meters?: number | null
          emergency_event_id: string
          id?: string
          notes?: string | null
          organization_id: string
          organization_type: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["org_escalation_response"]
        }
        Update: {
          created_at?: string
          distance_meters?: number | null
          emergency_event_id?: string
          id?: string
          notes?: string | null
          organization_id?: string
          organization_type?: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["org_escalation_response"]
        }
        Relationships: [
          {
            foreignKeyName: "emergency_event_targets_emergency_event_id_fkey"
            columns: ["emergency_event_id"]
            isOneToOne: false
            referencedRelation: "emergency_events"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_events: {
        Row: {
          blood_request_id: string
          id: string
          level: Database["public"]["Enums"]["escalation_level"]
          metadata: NonNullable<Json>
          notes: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["emergency_event_status"]
          triggered_at: string
        }
        ComputedFields: never
        Insert: {
          blood_request_id: string
          id?: string
          level: Database["public"]["Enums"]["escalation_level"]
          metadata?: NonNullable<Json>
          notes?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["emergency_event_status"]
          triggered_at?: string
        }
        Update: {
          blood_request_id?: string
          id?: string
          level?: Database["public"]["Enums"]["escalation_level"]
          metadata?: NonNullable<Json>
          notes?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["emergency_event_status"]
          triggered_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_events_blood_request_id_fkey"
            columns: ["blood_request_id"]
            isOneToOne: false
            referencedRelation: "blood_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      hospitals: {
        Row: {
          address: string
          created_at: string
          has_24h_emergency: boolean
          id: string
          location: unknown
          name: string
          phone: string
          rejection_reason: string | null
          updated_at: string
          user_id: string | null
          verification_notes: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          has_24h_emergency?: boolean
          id?: string
          location?: unknown
          name: string
          phone: string
          rejection_reason?: string | null
          updated_at?: string
          user_id?: string | null
          verification_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          address?: string
          created_at?: string
          has_24h_emergency?: boolean
          id?: string
          location?: unknown
          name?: string
          phone?: string
          rejection_reason?: string | null
          updated_at?: string
          user_id?: string | null
          verification_notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hospitals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hospitals_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          blood_request_id: string | null
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"] | null
          match_id: string | null
          payload: Json | null
          read_at: string | null
          recipient_id: string
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
        }
        ComputedFields: never
        Insert: {
          blood_request_id?: string | null
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"] | null
          match_id?: string | null
          payload?: Json | null
          read_at?: string | null
          recipient_id: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
        }
        Update: {
          blood_request_id?: string | null
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"] | null
          match_id?: string | null
          payload?: Json | null
          read_at?: string | null
          recipient_id?: string
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_blood_request_id_fkey"
            columns: ["blood_request_id"]
            isOneToOne: false
            referencedRelation: "blood_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "blood_request_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      phase0_cron_lease: {
        Row: {
          expires_at: string
          holder: string
          job: string
          last_request_id: string | null
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          holder: string
          job: string
          last_request_id?: string | null
        }
        Update: {
          expires_at?: string
          holder?: string
          job?: string
          last_request_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reported_user_id: string | null
          reporter_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reported_user_id?: string | null
          reporter_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reported_user_id?: string | null
          reporter_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      donor_public_view: {
        Row: {
          blood_group: Database["public"]["Enums"]["blood_group"] | null
          id: string | null
          is_available: boolean | null
          is_available_at_night: boolean | null
          is_eligible: boolean | null
          verification_status:
            | Database["public"]["Enums"]["verification_status"]
            | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_blood_request_match: {
        Args: { p_donor_user_id: string; p_match_id: string }
        Returns: undefined
      }
      acquire_escalation_cron_lease: {
        Args: { p_holder: string }
        Returns: boolean
      }
      adjust_own_inventory: {
        Args: {
          p_blood_group: Database["public"]["Enums"]["blood_group"]
          p_delta: number
          p_organization_type: string
          p_reason?: string
        }
        Returns: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          inventory_id: string
          new_units: number
          old_units: number
          units_available: number
          updated_at: string
        }[]
      }
      confirm_coordinated_donation: {
        Args: {
          p_match_id: string
          p_request_id: string
          p_requester_id: string
        }
        Returns: string
      }
      confirm_donation_received: {
        Args: { p_request_id: string; p_requester_id: string }
        Returns: string
      }
      create_own_blood_bank_profile: {
        Args: {
          p_address: string
          p_emergency_hours?: string
          p_lat: number
          p_lng: number
          p_name: string
          p_phone: string
        }
        Returns: string
      }
      create_own_blood_request: {
        Args: {
          p_blood_group: Database["public"]["Enums"]["blood_group"]
          p_contact_name: string
          p_contact_phone: string
          p_expires_at?: string
          p_hospital_id?: string
          p_hospital_name_freeform?: string
          p_is_emergency?: boolean
          p_lat: number
          p_lng: number
          p_notes?: string
          p_quantity_units: number
          p_required_by?: string
          p_urgency: Database["public"]["Enums"]["request_urgency"]
        }
        Returns: string
      }
      create_own_hospital_profile: {
        Args: {
          p_address: string
          p_has_24h_emergency?: boolean
          p_lat: number
          p_lng: number
          p_name: string
          p_phone: string
        }
        Returns: string
      }
      dearmor: { Args: { "": string }; Returns: string }
      decline_blood_request_match: {
        Args: { p_donor_user_id: string; p_match_id: string }
        Returns: undefined
      }
      donor_donation_interval_met: {
        Args: { p_last_donation: string }
        Returns: boolean
      }
      enable_own_donor_role: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      expire_due_blood_requests: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      find_emergency_response_candidates: {
        Args: {
          p_lat: number
          p_lng: number
          p_max_radius_meters?: number
          p_requester_id: string
        }
        Returns: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          distance_meters: number
          donor_id: string
          emergency_radius_km: number
          emergency_response_enabled: boolean
          is_available: boolean
          is_eligible: boolean
          user_id: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }[]
      }
      find_nearby_escalation_organizations: {
        Args: { p_radius_meters?: number; p_request_id: string }
        Returns: {
          distance_meters: number
          name: string
          organization_id: string
          organization_type: string
          user_id: string
        }[]
      }
      find_nearby_match_candidates: {
        Args: {
          p_lat: number
          p_lng: number
          p_radius_meters: number
          p_requester_id: string
        }
        Returns: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          distance_meters: number
          donor_id: string
          is_available: boolean
          is_available_at_night: boolean
          is_eligible: boolean
          verification_status: Database["public"]["Enums"]["verification_status"]
        }[]
      }
      fips_mode: { Args: Record<PropertyKey, never>; Returns: boolean }
      gen_random_uuid: { Args: Record<PropertyKey, never>; Returns: string }
      gen_salt: { Args: { "": string }; Returns: string }
      get_active_donor_coordination_contact: {
        Args: { p_match_id: string; p_viewer_id: string }
        Returns: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          contact_name: string
          contact_phone: string
          distance_meters: number
          donor_blood_group: Database["public"]["Enums"]["blood_group"]
          donor_name: string
          donor_phone: string
          hospital_name: string
          notes: string
          quantity_units: number
          request_id: string
          request_status: Database["public"]["Enums"]["blood_request_status"]
          required_by: string
          review_required: boolean
          urgency: Database["public"]["Enums"]["request_urgency"]
          viewer_is_requester: boolean
        }[]
      }
      is_whole_blood_compatible: {
        Args: {
          p_donor: Database["public"]["Enums"]["blood_group"]
          p_recipient: Database["public"]["Enums"]["blood_group"]
        }
        Returns: boolean
      }
      load_escalation_cron_batch: {
        Args: { p_holder: string }
        Returns: {
          blood_group: Database["public"]["Enums"]["blood_group"]
          contact_name: string
          contact_phone: string
          created_at: string
          expires_at: string | null
          hospital_id: string | null
          hospital_name_freeform: string | null
          id: string
          is_emergency: boolean
          location: unknown
          notes: string | null
          quantity_units: number
          requester_id: string
          required_by: string | null
          status: Database["public"]["Enums"]["blood_request_status"]
          updated_at: string
          urgency: Database["public"]["Enums"]["request_urgency"]
        }[]
        SetofOptions: {
          from: "*"
          to: "blood_requests"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      mark_donor_on_the_way: {
        Args: { p_donor_user_id: string; p_match_id: string }
        Returns: undefined
      }
      mark_own_notification_read: {
        Args: { p_notification_id: string }
        Returns: undefined
      }
      own_blood_bank_location: {
        Args: Record<PropertyKey, never>
        Returns: {
          latitude: number
          longitude: number
        }[]
      }
      own_donor_location: {
        Args: Record<PropertyKey, never>
        Returns: {
          latitude: number
          longitude: number
        }[]
      }
      own_hospital_location: {
        Args: Record<PropertyKey, never>
        Returns: {
          latitude: number
          longitude: number
        }[]
      }
      own_request_location: {
        Args: { p_request_id: string }
        Returns: {
          latitude: number
          longitude: number
        }[]
      }
      pgp_armor_headers: {
        Args: { "": string }
        Returns: Record<string, unknown>[]
      }
      process_donor_coordination_inactivity: {
        Args: Record<PropertyKey, never>
        Returns: {
          expired: number
          reopened: number
          reviewed: number
        }[]
      }
      publish_emergency_escalation: {
        Args: {
          p_manual: boolean
          p_prior_event_id?: string
          p_radius_meters: number
          p_reason: string
          p_request_id: string
          p_summary: Json
        }
        Returns: {
          blood_request_id: string
          id: string
          level: Database["public"]["Enums"]["escalation_level"]
          metadata: NonNullable<Json>
          notes: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["emergency_event_status"]
          triggered_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "emergency_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      reconcile_closed_request_escalations: {
        Args: { p_request_ids?: string[] }
        Returns: number
      }
      recover_donor_coordination: {
        Args: { p_actor_id?: string; p_match_id: string; p_mode: string }
        Returns: string
      }
      release_escalation_cron_lease: {
        Args: { p_holder: string }
        Returns: undefined
      }
      require_own_app_role: {
        Args: { p_role: Database["public"]["Enums"]["app_role"] }
        Returns: undefined
      }
      respond_to_escalation_target: {
        Args: {
          p_notes?: string
          p_response: Database["public"]["Enums"]["org_escalation_response"]
          p_target_id: string
        }
        Returns: undefined
      }
      save_escalation_cron_cursor: {
        Args: { p_holder: string; p_request_id?: string }
        Returns: undefined
      }
      search_public_blood_availability: {
        Args: {
          p_blood_group: Database["public"]["Enums"]["blood_group"]
          p_lat: number
          p_lng: number
          p_organization_type?: string
          p_radius_km?: number
        }
        Returns: {
          address: string
          availability: string
          distance_km_rounded: number
          emergency_hours: string
          has_24h_emergency: boolean
          inventory_updated_at: string
          name: string
          organization_id: string
          organization_type: string
          phone: string
        }[]
      }
      set_own_donor_location: {
        Args: { p_lat?: number; p_lng?: number }
        Returns: undefined
      }
      set_own_request_location: {
        Args: { p_lat: number; p_lng: number; p_request_id: string }
        Returns: undefined
      }
      submit_own_blood_bank_verification: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      submit_own_donor_verification: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      submit_own_hospital_verification: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      submit_own_organization_application: {
        Args: {
          p_address: string
          p_lat: number
          p_lng: number
          p_name: string
          p_phone: string
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: string
      }
      update_own_blood_bank_profile: {
        Args: {
          p_address: string
          p_emergency_hours?: string
          p_lat: number
          p_lng: number
          p_name: string
          p_phone: string
        }
        Returns: undefined
      }
      update_own_hospital_profile: {
        Args: {
          p_address: string
          p_has_24h_emergency?: boolean
          p_lat: number
          p_lng: number
          p_name: string
          p_phone: string
        }
        Returns: undefined
      }
      uuid_generate_v1: { Args: Record<PropertyKey, never>; Returns: string }
      uuid_generate_v1mc: { Args: Record<PropertyKey, never>; Returns: string }
      uuid_generate_v3: {
        Args: { name: string; namespace: string }
        Returns: string
      }
      uuid_generate_v4: { Args: Record<PropertyKey, never>; Returns: string }
      uuid_generate_v5: {
        Args: { name: string; namespace: string }
        Returns: string
      }
      uuid_nil: { Args: Record<PropertyKey, never>; Returns: string }
      uuid_ns_dns: { Args: Record<PropertyKey, never>; Returns: string }
      uuid_ns_oid: { Args: Record<PropertyKey, never>; Returns: string }
      uuid_ns_url: { Args: Record<PropertyKey, never>; Returns: string }
      uuid_ns_x500: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      app_role: "REQUESTER" | "DONOR" | "HOSPITAL" | "BLOOD_BANK" | "ADMIN"
      blood_group:
        | "A_POS"
        | "A_NEG"
        | "B_POS"
        | "B_NEG"
        | "AB_POS"
        | "AB_NEG"
        | "O_POS"
        | "O_NEG"
      blood_request_status:
        | "PENDING"
        | "MATCHING"
        | "DONOR_CONTACTED"
        | "DONOR_ACCEPTED"
        | "DONOR_ON_THE_WAY"
        | "COMPLETED"
        | "CANCELLED"
        | "EXPIRED"
        | "NO_MATCH_FOUND"
      donor_response_status:
        | "MATCHED"
        | "NOTIFIED"
        | "VIEWED"
        | "ACCEPTED"
        | "DECLINED"
        | "EXPIRED"
      emergency_event_status: "OPEN" | "RESOLVED" | "CANCELLED"
      escalation_level:
        | "NEARBY_DONORS"
        | "WIDER_RADIUS"
        | "BLOOD_BANKS_HOSPITALS"
        | "ADMIN_INTERVENTION"
      notification_channel: "WEB_PUSH" | "SMS" | "EMAIL" | "WHATSAPP" | "IN_APP"
      notification_kind:
        | "MATCH_NOTIFY"
        | "EMERGENCY_RESPONSE"
        | "ESCALATION_ORG"
        | "ESCALATION_ADMIN"
        | "ESCALATION_REQUESTER"
        | "ESCALATION_REQUESTER_ORG_RESPONSE"
        | "ESCALATION_REQUESTER_ADMIN"
        | "ORG_VERIFICATION"
        | "DONOR_VERIFICATION"
      notification_status: "QUEUED" | "SENT" | "DELIVERED" | "FAILED"
      org_escalation_response:
        | "PENDING"
        | "ACKNOWLEDGED"
        | "CAN_SUPPLY"
        | "CANNOT_HELP"
      request_urgency: "CRITICAL" | "HIGH" | "MODERATE"
      verification_status: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["REQUESTER", "DONOR", "HOSPITAL", "BLOOD_BANK", "ADMIN"],
      blood_group: [
        "A_POS",
        "A_NEG",
        "B_POS",
        "B_NEG",
        "AB_POS",
        "AB_NEG",
        "O_POS",
        "O_NEG",
      ],
      blood_request_status: [
        "PENDING",
        "MATCHING",
        "DONOR_CONTACTED",
        "DONOR_ACCEPTED",
        "DONOR_ON_THE_WAY",
        "COMPLETED",
        "CANCELLED",
        "EXPIRED",
        "NO_MATCH_FOUND",
      ],
      donor_response_status: [
        "MATCHED",
        "NOTIFIED",
        "VIEWED",
        "ACCEPTED",
        "DECLINED",
        "EXPIRED",
      ],
      emergency_event_status: ["OPEN", "RESOLVED", "CANCELLED"],
      escalation_level: [
        "NEARBY_DONORS",
        "WIDER_RADIUS",
        "BLOOD_BANKS_HOSPITALS",
        "ADMIN_INTERVENTION",
      ],
      notification_channel: ["WEB_PUSH", "SMS", "EMAIL", "WHATSAPP", "IN_APP"],
      notification_kind: [
        "MATCH_NOTIFY",
        "EMERGENCY_RESPONSE",
        "ESCALATION_ORG",
        "ESCALATION_ADMIN",
        "ESCALATION_REQUESTER",
        "ESCALATION_REQUESTER_ORG_RESPONSE",
        "ESCALATION_REQUESTER_ADMIN",
        "ORG_VERIFICATION",
        "DONOR_VERIFICATION",
      ],
      notification_status: ["QUEUED", "SENT", "DELIVERED", "FAILED"],
      org_escalation_response: [
        "PENDING",
        "ACKNOWLEDGED",
        "CAN_SUPPLY",
        "CANNOT_HELP",
      ],
      request_urgency: ["CRITICAL", "HIGH", "MODERATE"],
      verification_status: ["UNVERIFIED", "PENDING", "VERIFIED", "REJECTED"],
    },
  },
} as const
