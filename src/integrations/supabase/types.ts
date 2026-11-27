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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      tender_capability_profiles: {
        Row: { organization_id: string; profile: Json; updated_at: string }
        Insert: { organization_id: string; profile?: Json; updated_at?: string }
        Update: { organization_id?: string; profile?: Json; updated_at?: string }
        Relationships: [{ foreignKeyName: "tender_capability_profiles_organization_id_fkey"; columns: ["organization_id"]; isOneToOne: true; referencedRelation: "organizations"; referencedColumns: ["id"] }]
      }
      ai_release_gate: {
        Row: { id: boolean; mode: string; consumed: boolean; consumed_at: string | null }
        Insert: never
        Update: never
        Relationships: []
      }
      business_tasks: {
        Row: { assigned_user_id:string|null; id:string; organization_id:string; department:string; title:string; description:string; source_reference:string; due_date:string|null; status:string; created_by:string; created_at:string; updated_at:string; review_note:string; reviewed_by:string|null; reviewed_at:string|null }
        Insert: { assigned_user_id?:string|null; id?:string; organization_id:string; department:string; title:string; description?:string; source_reference?:string; due_date?:string|null; created_by:string }
        Update: { assigned_user_id?:string|null; department?:string; title?:string; description?:string; source_reference?:string; due_date?:string|null; status?:string; review_note?:string }
        Relationships: [{ foreignKeyName:"business_tasks_organization_id_fkey"; columns:["organization_id"]; isOneToOne:false; referencedRelation:"organizations"; referencedColumns:["id"] }]
      }
      business_task_events: {
        Row: { id:number; task_id:string; organization_id:string; actor_id:string; from_status:string|null; to_status:string; created_at:string }
        Insert: never
        Update: never
        Relationships: []
      }
      access_grants: {
        Row: {
          action: string
          created_at: string
          granted_by: string
          id: string
          organization_id: string
          project_id: string | null
          tool: string
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string
          granted_by: string
          id?: string
          organization_id: string
          project_id?: string | null
          tool: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          granted_by?: string
          id?: string
          organization_id?: string
          project_id?: string | null
          tool?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "access_grants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_grants_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_grants_user_id_organization_id_fkey"
            columns: ["user_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "user_roles"
            referencedColumns: ["user_id", "organization_id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          completed_at: string | null
          created_at: string
          feature: string
          id: string
          input_tokens: number | null
          output_tokens: number | null
          reserved_tokens: number
          status: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          feature: string
          id?: string
          input_tokens?: number | null
          output_tokens?: number | null
          reserved_tokens: number
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          feature?: string
          id?: string
          input_tokens?: number | null
          output_tokens?: number | null
          reserved_tokens?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          detail: Json
          entity: string
          entity_id: string | null
          id: number
          organization_id: string | null
          target_user_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          detail?: Json
          entity: string
          entity_id?: string | null
          id?: never
          organization_id?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          detail?: Json
          entity?: string
          entity_id?: string | null
          id?: never
          organization_id?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      commercial_orders: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          provider: string | null
          provider_order_id: string | null
          provider_payment_id: string | null
          service_code: string
          status: string
          user_id: string
        }
        Insert: {
          amount_minor: number
          created_at?: string
          currency: string
          id?: string
          paid_at?: string | null
          provider?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          service_code: string
          status?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          provider?: string | null
          provider_order_id?: string | null
          provider_payment_id?: string | null
          service_code?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_orders_service_code_fkey"
            columns: ["service_code"]
            isOneToOne: false
            referencedRelation: "service_catalogue"
            referencedColumns: ["code"]
          },
        ]
      }
      commercial_settings: {
        Row: {
          checkout_enabled: boolean
          id: boolean
          registration_enabled: boolean
        }
        Insert: {
          checkout_enabled?: boolean
          id?: boolean
          registration_enabled?: boolean
        }
        Update: {
          checkout_enabled?: boolean
          id?: boolean
          registration_enabled?: boolean
        }
        Relationships: []
      }
      enquiries: {
        Row: {
          created_at: string
          division: string | null
          email: string
          id: string
          message: string
          name: string
          organisation: string | null
        }
        Insert: {
          created_at?: string
          division?: string | null
          email: string
          id?: string
          message: string
          name: string
          organisation?: string | null
        }
        Update: {
          created_at?: string
          division?: string | null
          email?: string
          id?: string
          message?: string
          name?: string
          organisation?: string | null
        }
        Relationships: []
      }
      org_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          id: string
          invited_by: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          id?: string
          invited_by: string
          organization_id: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_by?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "org_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_records: {
        Row: {
          amount: number | null
          category: string | null
          created_at: string
          created_by: string
          currency: string | null
          id: string
          notes: string | null
          organization_id: string
          party: string | null
          project_id: string | null
          record_date: string | null
          reference: string | null
          status: string
          title: string
          updated_at: string
          wing: string
        }
        Insert: {
          amount?: number | null
          category?: string | null
          created_at?: string
          created_by: string
          currency?: string | null
          id?: string
          notes?: string | null
          organization_id: string
          party?: string | null
          project_id?: string | null
          record_date?: string | null
          reference?: string | null
          status?: string
          title: string
          updated_at?: string
          wing: string
        }
        Update: {
          amount?: number | null
          category?: string | null
          created_at?: string
          created_by?: string
          currency?: string | null
          id?: string
          notes?: string | null
          organization_id?: string
          party?: string | null
          project_id?: string | null
          record_date?: string | null
          reference?: string | null
          status?: string
          title?: string
          updated_at?: string
          wing?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_records_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          name: string
          slug: string
          status: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name: string
          slug: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          name?: string
          slug?: string
          status?: string
        }
        Relationships: []
      }
      platform_owner: {
        Row: {
          bound_at: string | null
          email: string
          id: boolean
          provisioned_at: string
          user_id: string | null
        }
        Insert: {
          bound_at?: string | null
          email: string
          id?: boolean
          provisioned_at?: string
          user_id?: string | null
        }
        Update: {
          bound_at?: string | null
          email?: string
          id?: boolean
          provisioned_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          ai_daily_requests_per_user: number
          ai_enabled: boolean
          ai_max_output_tokens: number
          ai_monthly_token_cap: number
          ai_requests_per_minute: number
          id: boolean
          updated_at: string
        }
        Insert: {
          ai_daily_requests_per_user?: number
          ai_enabled?: boolean
          ai_max_output_tokens?: number
          ai_monthly_token_cap?: number
          ai_requests_per_minute?: number
          id?: boolean
          updated_at?: string
        }
        Update: {
          ai_daily_requests_per_user?: number
          ai_enabled?: boolean
          ai_max_output_tokens?: number
          ai_monthly_token_cap?: number
          ai_requests_per_minute?: number
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          email: string
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          organization_id: string
          status: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          organization_id: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          organization_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      service_catalogue: {
        Row: {
          code: string
          cost_minor: number | null
          currency: string
          label: string
          price_minor: number | null
          updated_at: string
        }
        Insert: {
          code: string
          cost_minor?: number | null
          currency?: string
          label: string
          price_minor?: number | null
          updated_at?: string
        }
        Update: {
          code?: string
          cost_minor?: number | null
          currency?: string
          label?: string
          price_minor?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      service_enquiries: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          assigned_org_id: string | null
          created_at: string
          details: string
          email: string | null
          id: string
          location: string
          name: string
          owner_notes: string | null
          phone: string
          service_type: string
          start_date: string | null
          status: string
          workers_needed: number | null
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          assigned_org_id?: string | null
          created_at?: string
          details: string
          email?: string | null
          id?: string
          location: string
          name: string
          owner_notes?: string | null
          phone: string
          service_type: string
          start_date?: string | null
          status?: string
          workers_needed?: number | null
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          assigned_org_id?: string | null
          created_at?: string
          details?: string
          email?: string | null
          id?: string
          location?: string
          name?: string
          owner_notes?: string | null
          phone?: string
          service_type?: string
          start_date?: string | null
          status?: string
          workers_needed?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_enquiries_assigned_org_id_fkey"
            columns: ["assigned_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      session_revocations: {
        Row: {
          reason: string | null
          revoked_at: string
          revoked_by: string | null
          user_id: string
        }
        Insert: {
          reason?: string | null
          revoked_at?: string
          revoked_by?: string | null
          user_id: string
        }
        Update: {
          reason?: string | null
          revoked_at?: string
          revoked_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      tenders: {
        Row: {
          buyer: string | null
          country: string | null
          created_at: string
          created_by: string
          currency: string | null
          deadline_at: string | null
          deadline_timezone: string
          decision: Database["public"]["Enums"]["bid_decision"]
          eligibility: Json
          estimated_value: number | null
          id: string
          import_id: string | null
          import_row: number | null
          notes: string | null
          organization_id: string
          owner_id: string | null
          reference_no: string | null
          source_url: string | null
          title: string
          updated_at: string
        }
        Insert: {
          buyer?: string | null
          country?: string | null
          created_at?: string
          created_by: string
          currency?: string | null
          deadline_at?: string | null
          deadline_timezone?: string
          decision?: Database["public"]["Enums"]["bid_decision"]
          eligibility?: Json
          estimated_value?: number | null
          id?: string
          import_id?: string | null
          import_row?: number | null
          notes?: string | null
          organization_id: string
          owner_id?: string | null
          reference_no?: string | null
          source_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          buyer?: string | null
          country?: string | null
          created_at?: string
          created_by?: string
          currency?: string | null
          deadline_at?: string | null
          deadline_timezone?: string
          decision?: Database["public"]["Enums"]["bid_decision"]
          eligibility?: Json
          estimated_value?: number | null
          id?: string
          import_id?: string | null
          import_row?: number | null
          notes?: string | null
          organization_id?: string
          owner_id?: string | null
          reference_no?: string | null
          source_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ai_complete: {
        Args: {
          _id: string
          _input_tokens: number
          _ok: boolean
          _output_tokens: number
        }
        Returns: undefined
      }
      ai_complete_server: {
        Args: {
          _id: string
          _input_tokens: number
          _ok: boolean
          _output_tokens: number
          _user_id: string
        }
        Returns: undefined
      }
      ai_reserve: { Args: { _feature: string }; Returns: string }
      ai_reserve_budget: { Args: { _user_id: string; _feature: string; _model: string }; Returns: string }
      ai_budget_status: { Args: { _model: string }; Returns: Json }
      ai_reserve_server: {
        Args: { _feature: string; _user_id: string }
        Returns: string
      }
      bootstrap_session: { Args: never; Returns: undefined }
      current_user_is_member: { Args: { _org_id: string }; Returns: boolean }
      current_user_shares_org: { Args: { _other: string }; Returns: boolean }
      has_access: {
        Args: {
          _action: string
          _org_id: string
          _project_id?: string
          _tool: string
        }
        Returns: boolean
      }
      individual_verification: { Args: never; Returns: Json }
      is_platform_owner: { Args: never; Returns: boolean }
      revoke_user_sessions: {
        Args: { _reason?: string; _user_id: string }
        Returns: undefined
      }
      session_is_live: { Args: never; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "partner" | "staff"
      bid_decision: "undecided" | "bid" | "no_bid"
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
      app_role: ["admin", "partner", "staff"],
      bid_decision: ["undecided", "bid", "no_bid"],
    },
  },
} as const
