
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pnefoudagcyfcbkknfmk.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBuZWZvdWRhZ2N5ZmNia2tuZm1rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MTQ5NjAsImV4cCI6MjA4MzE5MDk2MH0.r_O_jBQaoj2VTtkBuBWZSBOwJ2Q47g0VQ16cCZcE-zA';

export const supabase = createClient(supabaseUrl, supabaseKey);
