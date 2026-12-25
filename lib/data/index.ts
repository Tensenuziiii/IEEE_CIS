"use client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { localRepository } from "./local";
import { supabaseRepository } from "./supabase";
import type { DataRepository } from "./types";

/** The active data source: Supabase when env vars are set, otherwise mock data + localStorage. */
export const repo: DataRepository = isSupabaseConfigured ? supabaseRepository : localRepository;
export type { DataRepository };
