// Database type definitions for BGYCC platform

export interface Profile {
  id: string
  email: string
  full_name: string | null
  pathway: "leadership" | "public_speaking"
  assigned_leader: string | null
  status: "active" | "off" | "paused"
  verification_code: string | null
  is_leader: boolean
  is_admin: boolean
  email_confirmed_at: string | null
  created_at: string
  updated_at: string
}

export interface UserProgress {
  id: string
  user_id: string
  cycle_number: number
  day_number: number
  last_report_at: string | null
  started_at: string
  status: "in_progress" | "off" | "completed"
  restart_reason: string | null
  updated_at: string
}

export interface Report {
  id: string
  user_id: string
  progress_id: string
  cycle_number: number
  day_number: number
  content: string
  char_count: number
  typing_duration_ms: number | null
  paste_detected: boolean
  audio_url: string | null
  audio_duration_seconds: number | null
  is_flagged: boolean
  flag_reason: string | null
  created_at: string
  updated_at: string
}

export interface ReportDraft {
  id: string
  user_id: string
  content: string | null
  char_count: number
  typing_duration_ms: number
  created_at: string
  updated_at: string
}

export interface Feedback {
  id: string
  report_id: string
  author_id: string
  content: string
  char_count: number
  typing_duration_ms: number | null
  paste_detected: boolean
  created_at: string
}

export interface AccountabilityPartner {
  id: string
  user_id: string
  partner_id: string
  status: "active" | "inactive"
  created_at: string
}

export interface Pathway {
  id: string
  name: string
  description: string | null
  first_book_title: string
  requires_voice_notes: boolean
  min_voice_duration_seconds: number
  created_at: string
}

export interface VerificationCode {
  id: string
  user_id: string
  code: string
  expires_at: string
  used: boolean
  created_at: string
}

export interface AnalyticsEvent {
  id: string
  user_id: string
  event_type: string
  event_data: Record<string, any> | null
  created_at: string
}
