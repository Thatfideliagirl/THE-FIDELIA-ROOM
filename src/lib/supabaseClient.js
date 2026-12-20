import { createClient } from "@supabase/supabase-js";
import { makeSteadyFetch } from "./steadyFetch.js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && anonKey ? createClient(url, anonKey, { global: { fetch: makeSteadyFetch((...a) => fetch(...a)) } }) : null;
