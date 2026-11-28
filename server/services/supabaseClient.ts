import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { serverConfig } from '../config.ts';

let adminClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!serverConfig.supabase.isConfigured) {
    return null;
  }
  if (!adminClient) {
    adminClient = createClient(
      serverConfig.supabase.url,
      serverConfig.supabase.serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }
  return adminClient;
}
