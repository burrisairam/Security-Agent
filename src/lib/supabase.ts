import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

function makeMockSupabase() {
  // Minimal mock implementing methods used across the app so the UI can run
  const mockSession = {
    access_token: 'dev-token',
    user: { id: 'local-user' },
  };

  return {
    auth: {
      getSession: async () => ({ data: { session: mockSession } }),
      onAuthStateChange: (_cb: any) => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: async () => ({ error: null }),
      // signInWithPassword / signUp are used in Auth components but we won't render those when mocking
      signInWithPassword: async () => ({ data: { session: mockSession }, error: null }),
      signUp: async () => ({ data: { user: { id: mockSession.user.id } }, error: null }),
    },
    from: (_table: string) => ({
      select: (_cols?: string) => ({
        eq: (_col: string, _val: any) => ({
          single: async () => ({ data: { role: 'admin' } }),
        }),
      }),
    }),
  } as any;
}

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : makeMockSupabase();

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          role: 'user' | 'admin' | 'host';
          created_at: string;
          updated_at: string;
        };
      };
      videos: {
        Row: {
          id: string;
          uploaded_by: string;
          title: string;
          description: string | null;
          file_path: string;
          file_size: number;
          duration: number;
          status: 'pending' | 'processing' | 'completed' | 'failed';
          uploaded_at: string;
          processed_at: string | null;
        };
      };
      events: {
        Row: {
          id: string;
          video_id: string;
          incident_type: 'drinking' | 'smoking' | 'fighting' | 'vandalism' | 'theft' | 'suspicious' | 'other';
          confidence: number;
          timestamp_in_video: number;
          bounding_box: any;
          severity: 'low' | 'medium' | 'high' | 'critical';
          description: string | null;
          detected_at: string;
        };
      };
      responses: {
        Row: {
          id: string;
          event_id: string;
          responded_by: string | null;
          action_taken: 'viewed' | 'investigating' | 'resolved';
          notes: string | null;
          resolved: boolean;
          responded_at: string;
        };
      };
    };
  };
}
