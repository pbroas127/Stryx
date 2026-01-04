
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qdmboplpibfcdtaebuib.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFkbWJvcGxwaWJmY2R0YWVidWliIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1MDgxNzQsImV4cCI6MjA4MzA4NDE3NH0.wEvkWKp0L3XJV27S071ch57et_tzymqTBxaj2vCZR7M';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
