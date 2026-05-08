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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          order_id: string
          read_by_customer: boolean
          read_by_store: boolean
          sender: Database["public"]["Enums"]["chat_sender"]
          sender_user_id: string | null
          store_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          order_id: string
          read_by_customer?: boolean
          read_by_store?: boolean
          sender: Database["public"]["Enums"]["chat_sender"]
          sender_user_id?: string | null
          store_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          order_id?: string
          read_by_customer?: boolean
          read_by_store?: boolean
          sender?: Database["public"]["Enums"]["chat_sender"]
          sender_user_id?: string | null
          store_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_zones: {
        Row: {
          created_at: string
          est_minutes: number
          fee: number
          id: string
          label: string
          max_km: number
          position: number
          store_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          est_minutes?: number
          fee?: number
          id?: string
          label: string
          max_km: number
          position?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          est_minutes?: number
          fee?: number
          id?: string
          label?: string
          max_km?: number
          position?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_categories: {
        Row: {
          created_at: string
          id: string
          is_paused: boolean
          name: string
          position: number
          schedule: Json | null
          store_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_paused?: boolean
          name: string
          position?: number
          schedule?: Json | null
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_paused?: boolean
          name?: string
          position?: number
          schedule?: Json | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_categories_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_available: boolean
          is_paused: boolean
          is_popular: boolean
          name: string
          position: number
          price: number
          promo_price: number | null
          schedule: Json | null
          store_id: string
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          is_paused?: boolean
          is_popular?: boolean
          name: string
          position?: number
          price?: number
          promo_price?: number | null
          schedule?: Json | null
          store_id: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          is_paused?: boolean
          is_popular?: boolean
          name?: string
          position?: number
          price?: number
          promo_price?: number | null
          schedule?: Json | null
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      modifier_group_templates: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          max_select: number
          min_select: number
          name: string
          position: number
          store_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean
          max_select?: number
          min_select?: number
          name: string
          position?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          max_select?: number
          min_select?: number
          name?: string
          position?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      modifier_groups: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          item_id: string
          max_select: number
          min_select: number
          name: string
          position: number
          store_id: string
          template_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean
          item_id: string
          max_select?: number
          min_select?: number
          name: string
          position?: number
          store_id: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          item_id?: string
          max_select?: number
          min_select?: number
          name?: string
          position?: number
          store_id?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modifier_groups_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modifier_groups_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      modifier_templates: {
        Row: {
          created_at: string
          group_template_id: string
          id: string
          name: string
          position: number
          price_delta: number
          store_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_template_id: string
          id?: string
          name: string
          position?: number
          price_delta?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_template_id?: string
          id?: string
          name?: string
          position?: number
          price_delta?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modifier_templates_group_template_id_fkey"
            columns: ["group_template_id"]
            isOneToOne: false
            referencedRelation: "modifier_group_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      modifiers: {
        Row: {
          created_at: string
          group_id: string
          id: string
          is_available: boolean
          is_paused: boolean
          name: string
          position: number
          price_delta: number
          store_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          is_available?: boolean
          is_paused?: boolean
          name: string
          position?: number
          price_delta?: number
          store_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          is_available?: boolean
          is_paused?: boolean
          name?: string
          position?: number
          price_delta?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modifiers_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "modifier_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modifiers_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          item_id: string | null
          line_total: number
          modifiers: Json | null
          name: string
          notes: string | null
          order_id: string
          quantity: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          id?: string
          item_id?: string | null
          line_total: number
          modifiers?: Json | null
          name: string
          notes?: string | null
          order_id: string
          quantity: number
          unit_price: number
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string | null
          line_total?: number
          modifiers?: Json | null
          name?: string
          notes?: string | null
          order_id?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          note: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string
          status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          cancel_reason: string | null
          canceled_at: string | null
          change_for: number | null
          code: string
          created_at: string
          customer_name: string
          customer_phone: string
          customer_user_id: string | null
          delivered_at: string | null
          delivery_address: string
          delivery_complement: string | null
          delivery_fee: number
          delivery_notes: string | null
          discount: number
          distance_km: number | null
          driver_user_id: string | null
          estimated_minutes: number | null
          geocode_accuracy: string | null
          geocode_lat: number | null
          geocode_lng: number | null
          id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          picked_up_at: string | null
          rating_done: boolean
          ready_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          cancel_reason?: string | null
          canceled_at?: string | null
          change_for?: number | null
          code?: string
          created_at?: string
          customer_name: string
          customer_phone: string
          customer_user_id?: string | null
          delivered_at?: string | null
          delivery_address: string
          delivery_complement?: string | null
          delivery_fee?: number
          delivery_notes?: string | null
          discount?: number
          distance_km?: number | null
          driver_user_id?: string | null
          estimated_minutes?: number | null
          geocode_accuracy?: string | null
          geocode_lat?: number | null
          geocode_lng?: number | null
          id?: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          picked_up_at?: string | null
          rating_done?: boolean
          ready_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          store_id: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          cancel_reason?: string | null
          canceled_at?: string | null
          change_for?: number | null
          code?: string
          created_at?: string
          customer_name?: string
          customer_phone?: string
          customer_user_id?: string | null
          delivered_at?: string | null
          delivery_address?: string
          delivery_complement?: string | null
          delivery_fee?: number
          delivery_notes?: string | null
          discount?: number
          distance_km?: number | null
          driver_user_id?: string | null
          estimated_minutes?: number | null
          geocode_accuracy?: string | null
          geocode_lat?: number | null
          geocode_lng?: number | null
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          picked_up_at?: string | null
          rating_done?: boolean
          ready_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          store_id?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          store_id: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          store_id: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          store_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_name: string
          customer_user_id: string | null
          id: string
          order_id: string
          rating: number
          store_id: string
          updated_at: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          customer_name: string
          customer_user_id?: string | null
          id?: string
          order_id: string
          rating: number
          store_id: string
          updated_at?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_name?: string
          customer_user_id?: string | null
          id?: string
          order_id?: string
          rating?: number
          store_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_drivers: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          phone: string | null
          store_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          store_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          store_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      store_owners: {
        Row: {
          created_at: string
          store_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          store_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          store_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_owners_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      stores: {
        Row: {
          accent_color: string
          accepted_payment_methods: string[]
          address: string | null
          auto_accept: boolean
          auto_print: boolean
          banner_url: string | null
          created_at: string
          cuisine: string | null
          default_prep_minutes: number
          delivery_fee: number
          delivery_mode: string
          delivery_radius_km: number
          description: string | null
          font_family: string
          geocode_lat: number | null
          geocode_lng: number | null
          hours: Json
          id: string
          is_active: boolean
          is_paused: boolean
          logo_url: string | null
          menu_layout: string
          min_order: number
          name: string
          phone: string | null
          printer_mode: string
          printer_name: string | null
          slug: string
          theme_mode: string
          updated_at: string
        }
        Insert: {
          accent_color?: string
          accepted_payment_methods?: string[]
          address?: string | null
          auto_accept?: boolean
          auto_print?: boolean
          banner_url?: string | null
          created_at?: string
          cuisine?: string | null
          default_prep_minutes?: number
          delivery_fee?: number
          delivery_mode?: string
          delivery_radius_km?: number
          description?: string | null
          font_family?: string
          geocode_lat?: number | null
          geocode_lng?: number | null
          hours?: Json
          id?: string
          is_active?: boolean
          is_paused?: boolean
          logo_url?: string | null
          menu_layout?: string
          min_order?: number
          name: string
          phone?: string | null
          printer_mode?: string
          printer_name?: string | null
          slug: string
          theme_mode?: string
          updated_at?: string
        }
        Update: {
          accent_color?: string
          accepted_payment_methods?: string[]
          address?: string | null
          auto_accept?: boolean
          auto_print?: boolean
          banner_url?: string | null
          created_at?: string
          cuisine?: string | null
          default_prep_minutes?: number
          delivery_fee?: number
          delivery_mode?: string
          delivery_radius_km?: number
          description?: string | null
          font_family?: string
          geocode_lat?: number | null
          geocode_lng?: number | null
          hours?: Json
          id?: string
          is_active?: boolean
          is_paused?: boolean
          logo_url?: string | null
          menu_layout?: string
          min_order?: number
          name?: string
          phone?: string | null
          printer_mode?: string
          printer_name?: string | null
          slug?: string
          theme_mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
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
        Relationships: []
      }
    }
    Views: {
      store_ratings: {
        Row: {
          average: number | null
          store_id: string | null
          total: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      auto_complete_orders: { Args: never; Returns: number }
      can_read_order: {
        Args: { _order_id: string; _user_id: string }
        Returns: boolean
      }
      create_order_with_items:
        | {
            Args: {
              _auto_accept: boolean
              _change_for: number
              _customer_name: string
              _customer_phone: string
              _delivery_address: string
              _delivery_complement: string
              _delivery_fee: number
              _delivery_notes: string
              _discount: number
              _estimated_minutes: number
              _items: Json
              _payment_method: string
              _store_id: string
              _subtotal: number
              _total: number
            }
            Returns: {
              code: string
              id: string
            }[]
          }
        | {
            Args: {
              _auto_accept: boolean
              _change_for: number
              _customer_name: string
              _customer_phone: string
              _delivery_address: string
              _delivery_complement: string
              _delivery_fee: number
              _delivery_notes: string
              _discount: number
              _estimated_minutes: number
              _geocode_lat?: number
              _geocode_lng?: number
              _items: Json
              _payment_method: string
              _store_id: string
              _subtotal: number
              _total: number
            }
            Returns: {
              code: string
              id: string
            }[]
          }
      generate_order_code: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_store_driver: {
        Args: { _store_id: string; _user_id: string }
        Returns: boolean
      }
      is_store_owner: {
        Args: { _store_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "store_owner" | "driver"
      chat_sender: "customer" | "store" | "system" | "driver"
      order_status:
        | "pending"
        | "accepted"
        | "preparing"
        | "ready"
        | "on_the_way"
        | "delivered"
        | "canceled"
        | "rejected"
        | "picked_up"
      payment_method: "cash" | "pix" | "card_on_delivery" | "online"
      payment_status: "pending" | "paid" | "refunded" | "failed"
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
      app_role: ["admin", "store_owner", "driver"],
      chat_sender: ["customer", "store", "system", "driver"],
      order_status: [
        "pending",
        "accepted",
        "preparing",
        "ready",
        "on_the_way",
        "delivered",
        "canceled",
        "rejected",
        "picked_up",
      ],
      payment_method: ["cash", "pix", "card_on_delivery", "online"],
      payment_status: ["pending", "paid", "refunded", "failed"],
    },
  },
} as const
