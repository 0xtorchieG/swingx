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
          profile_id: string | null;
          person_id: string | null;
          role: Database["public"]["Enums"]["organization_role"];
          membership_status: Database["public"]["Enums"]["membership_status"];
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          profile_id?: string | null;
          person_id?: string | null;
          role?: Database["public"]["Enums"]["organization_role"];
          membership_status?: Database["public"]["Enums"]["membership_status"];
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          profile_id?: string | null;
          person_id?: string | null;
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
          {
            foreignKeyName: "organization_members_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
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
      agent_runs: {
        Row: {
          id: string;
          organization_id: string;
          agent_id: string;
          tool_name: string | null;
          attempt: Json;
          outcome: Json | null;
          status: Database["public"]["Enums"]["agent_run_status"];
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
          status?: Database["public"]["Enums"]["agent_run_status"];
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
          status?: Database["public"]["Enums"]["agent_run_status"];
          error_message?: string | null;
          approval_required?: boolean;
          approval_id?: string | null;
          started_at?: string;
          completed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agent_runs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agent_runs_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "agents";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agent_runs_approval_id_fkey";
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
      people: {
        Row: {
          id: string;
          display_name: string;
          first_name: string;
          last_name: string;
          bio: string | null;
          joined_at: string | null;
          membership_status: Database["public"]["Enums"]["membership_status"];
          is_demo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          display_name: string;
          first_name: string;
          last_name: string;
          bio?: string | null;
          joined_at?: string | null;
          membership_status?: Database["public"]["Enums"]["membership_status"];
          is_demo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          first_name?: string;
          last_name?: string;
          bio?: string | null;
          joined_at?: string | null;
          membership_status?: Database["public"]["Enums"]["membership_status"];
          is_demo?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      actors: {
        Row: {
          id: string;
          organization_id: string;
          actor_type: Database["public"]["Enums"]["participant_type"];
          person_id: string | null;
          agent_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          actor_type: Database["public"]["Enums"]["participant_type"];
          person_id?: string | null;
          agent_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          actor_type?: Database["public"]["Enums"]["participant_type"];
          person_id?: string | null;
          agent_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "actors_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "actors_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "actors_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: true;
            referencedRelation: "agents";
            referencedColumns: ["id"];
          },
        ];
      };
      organizational_roles: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          slug: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          slug: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organizational_roles_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organizational_role_assignments: {
        Row: {
          id: string;
          organization_id: string;
          role_id: string;
          person_id: string;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          role_id: string;
          person_id: string;
          assigned_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          role_id?: string;
          person_id?: string;
          assigned_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organizational_role_assignments_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organizational_role_assignments_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "organizational_roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organizational_role_assignments_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      groups: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          slug: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          slug: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "groups_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      group_memberships: {
        Row: {
          id: string;
          organization_id: string;
          group_id: string;
          person_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          group_id: string;
          person_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          group_id?: string;
          person_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_memberships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_memberships_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_memberships_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      skills: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          slug: string;
          kind: Database["public"]["Enums"]["skill_kind"];
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          slug: string;
          kind: Database["public"]["Enums"]["skill_kind"];
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          slug?: string;
          kind?: Database["public"]["Enums"]["skill_kind"];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skills_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      person_skills: {
        Row: {
          id: string;
          organization_id: string;
          person_id: string;
          skill_id: string;
          proficiency: Database["public"]["Enums"]["proficiency_level"] | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          person_id: string;
          skill_id: string;
          proficiency?: Database["public"]["Enums"]["proficiency_level"] | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          person_id?: string;
          skill_id?: string;
          proficiency?: Database["public"]["Enums"]["proficiency_level"] | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "person_skills_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "person_skills_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "person_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      person_availability: {
        Row: {
          id: string;
          person_id: string;
          weekday: Database["public"]["Enums"]["weekday"];
          start_time: string | null;
          end_time: string | null;
          is_available: boolean;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          person_id: string;
          weekday: Database["public"]["Enums"]["weekday"];
          start_time?: string | null;
          end_time?: string | null;
          is_available?: boolean;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          person_id?: string;
          weekday?: Database["public"]["Enums"]["weekday"];
          start_time?: string | null;
          end_time?: string | null;
          is_available?: boolean;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "person_availability_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      social_relationships: {
        Row: {
          id: string;
          organization_id: string;
          source_actor_id: string;
          target_actor_id: string;
          relationship_type: Database["public"]["Enums"]["social_relationship_type"];
          strength: number | null;
          description: string | null;
          status: Database["public"]["Enums"]["social_relationship_status"];
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          source_actor_id: string;
          target_actor_id: string;
          relationship_type: Database["public"]["Enums"]["social_relationship_type"];
          strength?: number | null;
          description?: string | null;
          status?: Database["public"]["Enums"]["social_relationship_status"];
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          source_actor_id?: string;
          target_actor_id?: string;
          relationship_type?: Database["public"]["Enums"]["social_relationship_type"];
          strength?: number | null;
          description?: string | null;
          status?: Database["public"]["Enums"]["social_relationship_status"];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "social_relationships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "social_relationships_source_actor_id_fkey";
            columns: ["source_actor_id"];
            isOneToOne: false;
            referencedRelation: "actors";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "social_relationships_target_actor_id_fkey";
            columns: ["target_actor_id"];
            isOneToOne: false;
            referencedRelation: "actors";
            referencedColumns: ["id"];
          },
        ];
      };
      collaborations: {
        Row: {
          id: string;
          organization_id: string;
          initiative_id: string | null;
          workflow_id: string;
          objective: string;
          status: Database["public"]["Enums"]["collaboration_status"];
          participating_agent_ids: string[];
          current_step_key: string | null;
          final_result: Json | null;
          error_message: string | null;
          created_at: string;
          started_at: string | null;
          completed_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          initiative_id?: string | null;
          workflow_id: string;
          objective: string;
          status?: Database["public"]["Enums"]["collaboration_status"];
          participating_agent_ids: string[];
          current_step_key?: string | null;
          final_result?: Json | null;
          error_message?: string | null;
          created_at?: string;
          started_at?: string | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          initiative_id?: string | null;
          workflow_id?: string;
          objective?: string;
          status?: Database["public"]["Enums"]["collaboration_status"];
          participating_agent_ids?: string[];
          current_step_key?: string | null;
          final_result?: Json | null;
          error_message?: string | null;
          created_at?: string;
          started_at?: string | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collaborations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collaborations_initiative_id_fkey";
            columns: ["initiative_id"];
            isOneToOne: false;
            referencedRelation: "initiatives";
            referencedColumns: ["id"];
          },
        ];
      };
      collaboration_steps: {
        Row: {
          id: string;
          collaboration_id: string;
          organization_id: string;
          step_key: string;
          step_index: number;
          title: string;
          agent_definition_id: string;
          agent_run_id: string | null;
          status: Database["public"]["Enums"]["collaboration_step_status"];
          input: Json | null;
          response_text: string | null;
          tool_activity: Json;
          error_message: string | null;
          attempt_count: number;
          started_at: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          collaboration_id: string;
          organization_id: string;
          step_key: string;
          step_index: number;
          title: string;
          agent_definition_id: string;
          agent_run_id?: string | null;
          status?: Database["public"]["Enums"]["collaboration_step_status"];
          input?: Json | null;
          response_text?: string | null;
          tool_activity?: Json;
          error_message?: string | null;
          attempt_count?: number;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          collaboration_id?: string;
          organization_id?: string;
          step_key?: string;
          step_index?: number;
          title?: string;
          agent_definition_id?: string;
          agent_run_id?: string | null;
          status?: Database["public"]["Enums"]["collaboration_step_status"];
          input?: Json | null;
          response_text?: string | null;
          tool_activity?: Json;
          error_message?: string | null;
          attempt_count?: number;
          started_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collaboration_steps_collaboration_id_fkey";
            columns: ["collaboration_id"];
            isOneToOne: false;
            referencedRelation: "collaborations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collaboration_steps_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collaboration_steps_agent_run_id_fkey";
            columns: ["agent_run_id"];
            isOneToOne: false;
            referencedRelation: "agent_runs";
            referencedColumns: ["id"];
          },
        ];
      };
      collaboration_artifacts: {
        Row: {
          id: string;
          collaboration_id: string;
          organization_id: string;
          step_id: string;
          artifact_type: string;
          contributing_agent_id: string;
          payload: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          collaboration_id: string;
          organization_id: string;
          step_id: string;
          artifact_type: string;
          contributing_agent_id: string;
          payload: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          collaboration_id?: string;
          organization_id?: string;
          step_id?: string;
          artifact_type?: string;
          contributing_agent_id?: string;
          payload?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collaboration_artifacts_collaboration_id_fkey";
            columns: ["collaboration_id"];
            isOneToOne: false;
            referencedRelation: "collaborations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collaboration_artifacts_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collaboration_artifacts_step_id_fkey";
            columns: ["step_id"];
            isOneToOne: false;
            referencedRelation: "collaboration_steps";
            referencedColumns: ["id"];
          },
        ];
      };
      collaboration_work_items: {
        Row: {
          id: string;
          collaboration_id: string;
          organization_id: string;
          step_id: string | null;
          title: string;
          description: string;
          suggested_person_name: string | null;
          suggested_agent_definition_id: string | null;
          rationale: string;
          dependencies: string[];
          status: Database["public"]["Enums"]["collaboration_work_item_status"];
          created_at: string;
        };
        Insert: {
          id?: string;
          collaboration_id: string;
          organization_id: string;
          step_id?: string | null;
          title: string;
          description: string;
          suggested_person_name?: string | null;
          suggested_agent_definition_id?: string | null;
          rationale: string;
          dependencies?: string[];
          status?: Database["public"]["Enums"]["collaboration_work_item_status"];
          created_at?: string;
        };
        Update: {
          id?: string;
          collaboration_id?: string;
          organization_id?: string;
          step_id?: string | null;
          title?: string;
          description?: string;
          suggested_person_name?: string | null;
          suggested_agent_definition_id?: string | null;
          rationale?: string;
          dependencies?: string[];
          status?: Database["public"]["Enums"]["collaboration_work_item_status"];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collaboration_work_items_collaboration_id_fkey";
            columns: ["collaboration_id"];
            isOneToOne: false;
            referencedRelation: "collaborations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collaboration_work_items_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collaboration_work_items_step_id_fkey";
            columns: ["step_id"];
            isOneToOne: false;
            referencedRelation: "collaboration_steps";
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
      skill_kind: "expertise" | "interest";
      proficiency_level: "novice" | "intermediate" | "advanced" | "expert";
      weekday:
        | "monday"
        | "tuesday"
        | "wednesday"
        | "thursday"
        | "friday"
        | "saturday"
        | "sunday";
      social_relationship_type:
        | "FRIENDS_WITH"
        | "MENTORS"
        | "COACHES"
        | "TRAINS_WITH"
        | "COLLABORATES_WITH"
        | "BOAT_MATES_WITH"
        | "INTRODUCED_BY";
      social_relationship_status: "active" | "inactive";
      approval_status: "pending" | "approved" | "rejected" | "cancelled";
      agent_run_status:
        | "queued"
        | "running"
        | "succeeded"
        | "failed"
        | "awaiting_approval"
        | "cancelled";
      collaboration_status:
        | "pending"
        | "running"
        | "failed"
        | "completed"
        | "cancelled";
      collaboration_step_status:
        | "pending"
        | "running"
        | "completed"
        | "failed"
        | "skipped";
      collaboration_work_item_status: "proposed";
    };
    CompositeTypes: Record<string, never>;
  };
}

export type PublicTables = Database["public"]["Tables"];
export type PublicEnums = Database["public"]["Enums"];
export type TableRow<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type TableInsert<T extends keyof PublicTables> = PublicTables[T]["Insert"];
export type TableUpdate<T extends keyof PublicTables> = PublicTables[T]["Update"];
