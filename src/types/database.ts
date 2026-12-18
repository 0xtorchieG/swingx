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
      organizations: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          purpose: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          purpose?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          purpose?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      organization_members: {
        Row: {
          id: string;
          organization_id: string;
          profile_id: string;
          role: Database["public"]["Enums"]["organization_role"];
          membership_status: Database["public"]["Enums"]["membership_status"];
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          profile_id: string;
          role?: Database["public"]["Enums"]["organization_role"];
          membership_status?: Database["public"]["Enums"]["membership_status"];
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          profile_id?: string;
          role?: Database["public"]["Enums"]["organization_role"];
          membership_status?: Database["public"]["Enums"]["membership_status"];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_members_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      agents: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          description: string | null;
          purpose: string | null;
          agent_type: string;
          status: Database["public"]["Enums"]["agent_status"];
          configuration: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          description?: string | null;
          purpose?: string | null;
          agent_type: string;
          status?: Database["public"]["Enums"]["agent_status"];
          configuration?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          description?: string | null;
          purpose?: string | null;
          agent_type?: string;
          status?: Database["public"]["Enums"]["agent_status"];
          configuration?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agents_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          id: string;
          organization_id: string;
          title: string;
          description: string | null;
          status: Database["public"]["Enums"]["goal_status"];
          priority: Database["public"]["Enums"]["priority_level"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          title: string;
          description?: string | null;
          status?: Database["public"]["Enums"]["goal_status"];
          priority?: Database["public"]["Enums"]["priority_level"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          title?: string;
          description?: string | null;
          status?: Database["public"]["Enums"]["goal_status"];
          priority?: Database["public"]["Enums"]["priority_level"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      initiatives: {
        Row: {
          id: string;
          organization_id: string;
          goal_id: string | null;
          title: string;
          description: string | null;
          status: Database["public"]["Enums"]["initiative_status"];
          start_date: string | null;
          target_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          goal_id?: string | null;
          title: string;
          description?: string | null;
          status?: Database["public"]["Enums"]["initiative_status"];
          start_date?: string | null;
          target_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          goal_id?: string | null;
          title?: string;
          description?: string | null;
          status?: Database["public"]["Enums"]["initiative_status"];
          start_date?: string | null;
          target_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "initiatives_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "initiatives_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          organization_id: string;
          initiative_id: string | null;
          goal_id: string | null;
          title: string;
          description: string | null;
          status: Database["public"]["Enums"]["task_status"];
          priority: Database["public"]["Enums"]["priority_level"];
          assignee_type: Database["public"]["Enums"]["participant_type"] | null;
          assignee_id: string | null;
          created_by_type: Database["public"]["Enums"]["participant_type"] | null;
          created_by_id: string | null;
          due_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          initiative_id?: string | null;
          goal_id?: string | null;
          title: string;
          description?: string | null;
          status?: Database["public"]["Enums"]["task_status"];
          priority?: Database["public"]["Enums"]["priority_level"];
          assignee_type?: Database["public"]["Enums"]["participant_type"] | null;
          assignee_id?: string | null;
          created_by_type?: Database["public"]["Enums"]["participant_type"] | null;
          created_by_id?: string | null;
          due_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          initiative_id?: string | null;
          goal_id?: string | null;
          title?: string;
          description?: string | null;
          status?: Database["public"]["Enums"]["task_status"];
          priority?: Database["public"]["Enums"]["priority_level"];
          assignee_type?: Database["public"]["Enums"]["participant_type"] | null;
          assignee_id?: string | null;
          created_by_type?: Database["public"]["Enums"]["participant_type"] | null;
          created_by_id?: string | null;
          due_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_initiative_id_fkey";
            columns: ["initiative_id"];
            isOneToOne: false;
            referencedRelation: "initiatives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
        ];
      };
      approvals: {
        Row: {
          id: string;
          organization_id: string;
          agent_id: string | null;
          requested_by_type: Database["public"]["Enums"]["participant_type"];
          requested_by_id: string | null;
          action_type: string;
          action_payload: Json;
          status: Database["public"]["Enums"]["approval_status"];
          reviewed_by: string | null;
          reviewed_at: string | null;
          decision_note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          agent_id?: string | null;
          requested_by_type: Database["public"]["Enums"]["participant_type"];
          requested_by_id?: string | null;
          action_type: string;
          action_payload?: Json;
          status?: Database["public"]["Enums"]["approval_status"];
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          decision_note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          agent_id?: string | null;
          requested_by_type?: Database["public"]["Enums"]["participant_type"];
          requested_by_id?: string | null;
          action_type?: string;
          action_payload?: Json;
          status?: Database["public"]["Enums"]["approval_status"];
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          decision_note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "approvals_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "approvals_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "agents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "approvals_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      agent_executions: {
        Row: {
          id: string;
          organization_id: string;
          agent_id: string;
          tool_name: string | null;
          attempt: Json;
          outcome: Json | null;
          status: Database["public"]["Enums"]["agent_execution_status"];
          error_message: string | null;
          approval_required: boolean;
          approval_id: string | null;
          started_at: string;
          completed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          agent_id: string;
          tool_name?: string | null;
          attempt?: Json;
          outcome?: Json | null;
          status?: Database["public"]["Enums"]["agent_execution_status"];
          error_message?: string | null;
          approval_required?: boolean;
          approval_id?: string | null;
          started_at?: string;
          completed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          agent_id?: string;
          tool_name?: string | null;
          attempt?: Json;
          outcome?: Json | null;
          status?: Database["public"]["Enums"]["agent_execution_status"];
          error_message?: string | null;
          approval_required?: boolean;
          approval_id?: string | null;
          started_at?: string;
          completed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agent_executions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agent_executions_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "agents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agent_executions_approval_id_fkey";
            columns: ["approval_id"];
            isOneToOne: false;
            referencedRelation: "approvals";
            referencedColumns: ["id"];
          },
        ];
      };
      activities: {
        Row: {
          id: string;
          organization_id: string;
          actor_type: Database["public"]["Enums"]["participant_type"];
          actor_id: string | null;
          activity_type: string;
          summary: string;
          entity_type: string | null;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          actor_type: Database["public"]["Enums"]["participant_type"];
          actor_id?: string | null;
          activity_type: string;
          summary: string;
          entity_type?: string | null;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          actor_type?: Database["public"]["Enums"]["participant_type"];
          actor_id?: string | null;
          activity_type?: string;
          summary?: string;
          entity_type?: string | null;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activities_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_organization_member: {
        Args: { organization_id: string };
        Returns: boolean;
      };
      is_organization_admin: {
        Args: { organization_id: string };
        Returns: boolean;
      };
    };
    Enums: {
      organization_role: "owner" | "admin" | "member";
      membership_status: "invited" | "active" | "inactive";
      agent_status: "active" | "inactive" | "paused";
      goal_status: "draft" | "active" | "completed" | "cancelled";
      priority_level: "low" | "medium" | "high" | "urgent";
      initiative_status:
        | "draft"
        | "planned"
        | "active"
        | "completed"
        | "cancelled";
      task_status:
        | "todo"
        | "in_progress"
        | "blocked"
        | "completed"
        | "cancelled";
      participant_type: "human" | "agent";
      approval_status: "pending" | "approved" | "rejected" | "cancelled";
      agent_execution_status:
        | "queued"
        | "running"
        | "succeeded"
        | "failed"
        | "awaiting_approval"
        | "cancelled";
    };
    CompositeTypes: Record<string, never>;
  };
}

export type PublicTables = Database["public"]["Tables"];
export type PublicEnums = Database["public"]["Enums"];
export type TableRow<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type TableInsert<T extends keyof PublicTables> = PublicTables[T]["Insert"];
export type TableUpdate<T extends keyof PublicTables> = PublicTables[T]["Update"];
