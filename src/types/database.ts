export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      consumables: {
        Row: {
          created_at: string;
          current_stock: number;
          daily_burn_rate: number;
          id: string;
          image_url: string | null;
          lead_time_days: number;
          name: string;
          safety_buffer_days: number;
          sku: string;
          supplier: string;
          unit_cost_sar: number;
          updated_at: string;
          urgent_freight_premium_sar: number;
        };
        Insert: {
          created_at?: string;
          current_stock?: number;
          daily_burn_rate?: number;
          id: string;
          image_url?: string | null;
          lead_time_days?: number;
          name: string;
          safety_buffer_days?: number;
          sku: string;
          supplier: string;
          unit_cost_sar?: number;
          updated_at?: string;
          urgent_freight_premium_sar?: number;
        };
        Update: {
          created_at?: string;
          current_stock?: number;
          daily_burn_rate?: number;
          id?: string;
          image_url?: string | null;
          lead_time_days?: number;
          name?: string;
          safety_buffer_days?: number;
          sku?: string;
          supplier?: string;
          unit_cost_sar?: number;
          updated_at?: string;
          urgent_freight_premium_sar?: number;
        };
        Relationships: [];
      };
      shipments: {
        Row: {
          actual_cost: number;
          actual_or_eta: string;
          carrier: string;
          category: string;
          created_at: string;
          delay_reason: string | null;
          destination: string;
          direction: string;
          display_date: string | null;
          id: string;
          is_urgent_purchase: boolean;
          items_summary: string;
          origin: string;
          partner: string;
          planned_arrival: string;
          planned_cost: number;
          reference: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          actual_cost?: number;
          actual_or_eta: string;
          carrier: string;
          category: string;
          created_at?: string;
          delay_reason?: string | null;
          destination: string;
          direction: string;
          display_date?: string | null;
          id: string;
          is_urgent_purchase?: boolean;
          items_summary: string;
          origin: string;
          partner: string;
          planned_arrival: string;
          planned_cost?: number;
          reference: string;
          status: string;
          updated_at?: string;
        };
        Update: {
          actual_cost?: number;
          actual_or_eta?: string;
          carrier?: string;
          category?: string;
          created_at?: string;
          delay_reason?: string | null;
          destination?: string;
          direction?: string;
          display_date?: string | null;
          id?: string;
          is_urgent_purchase?: boolean;
          items_summary?: string;
          origin?: string;
          partner?: string;
          planned_arrival?: string;
          planned_cost?: number;
          reference?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
