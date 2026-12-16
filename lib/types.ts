export type UserRole = 'ADMIN' | 'REFEREE';
export type EventType = 'TEAM' | 'INDIVIDUAL';
export type ScoringType =
  | 'POINTS_BASED'
  | 'WINNER_BASED'
  | 'TIME_BASED'
  | 'DISTANCE_BASED'
  | 'SETS_BASED';
export type TournamentFormat =
  | 'KNOCKOUT'
  | 'ROUND_ROBIN'
  | 'LEAGUE'
  | 'HEAT_FINAL'
  | 'SINGLE_MATCH';
export type MatchStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
export type EventStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'CANCELLED';

export interface Profile {
  id: string;
  full_name: string;
  username: string | null;
  email: string;
  role: UserRole;
  phone: string | null;
  assigned_sport_specialty: string | null;
  is_active: boolean;
  created_at: string;
}

export interface SportsDaySettings {
  id?: string;
  sports_day_name: string;
  college_name: string;
  edition_year: number;
  tagline: string;
  is_live_banner_active: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  is_active: boolean;
  created_at: string;
}

export interface Team {
  id: string;
  name: string;
  short_code: string | null;
  department_or_house: string | null;
  description?: string;
  seed_number?: number | null;
  event_teams?: Array<{ event_id: string; event: { id: string; name: string; category: string } }>;
}

export interface SportEvent {
  id: string;
  name: string;
  description: string;
  category: string;
  event_type: EventType;
  scoring_type: ScoringType;
  tournament_format: TournamentFormat;
  max_participants: number;
  event_date: string;
  venue: string;
  status: EventStatus;
  is_published: boolean;
  team_count?: number;
  event_teams?: Array<{
    team_id: string;
    seed_number: number | null;
    team: Team;
  }>;
}

export interface MatchResultDetails {
  sets?: Array<{ setNumber: number; scoreA: number; scoreB: number }>;
  timeA?: string;
  timeB?: string;
  attemptsA?: number[];
  attemptsB?: number[];
  bestDistanceA?: number;
  bestDistanceB?: number;
  unit?: string;
  selectedWinnerSide?: 'A' | 'B' | 'TIE';
  notes?: string;
}

export interface Match {
  id: string;
  event_id: string;
  team_a_id: string | null;
  team_b_id: string | null;
  referee_id: string | null;
  round_name: string;
  round_order: number;
  match_number: number;
  scheduled_at: string;
  venue: string;
  status: MatchStatus;
  started_at: string | null;
  completed_at: string | null;
  winner_team_id: string | null;
  runner_up_team_id: string | null;
  is_tie: boolean;
  tie_resolution_required: boolean;
  score_a: number;
  score_b: number;
  winning_margin: string | null;
  next_match_id: string | null;
  next_match_slot: 'A' | 'B' | null;
  event: {
    id: string;
    name: string;
    category: string;
    event_type: EventType;
    scoring_type: ScoringType;
    tournament_format: TournamentFormat;
    event_date: string;
    venue: string;
    status: EventStatus;
  } | null;
  team_a: Team | null;
  team_b: Team | null;
  winner_team: Team | null;
  runner_up_team: Team | null;
  referee?: Profile | null;
  match_result: {
    id: string;
    scoring_type: ScoringType;
    details: MatchResultDetails;
    notes: string | null;
    corrected_at: string | null;
    updated_at: string;
  } | null;
}

export interface ScoreLog {
  id: string;
  match_id: string;
  referee_id: string | null;
  previous_score_a: number;
  previous_score_b: number;
  new_score_a: number;
  new_score_b: number;
  action_type: string;
  reason: string | null;
  created_at: string;
  referee?: { id: string; full_name: string; username: string | null; role: string } | null;
}

export interface ActivityLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  actor?: { id: string; full_name: string; username: string | null; role: string } | null;
}

export interface AdminDashboardData {
  settings: SportsDaySettings | null;
  overview: {
    totalEvents: number;
    totalTeams: number;
    totalMatches: number;
    liveMatches: number;
    upcomingMatches: number;
    completedMatches: number;
    totalReferees: number;
  };
  dailySummary: {
    date: string;
    eventsScheduledToday: number;
    eventsCompletedToday: number;
    matchesCurrentlyLive: number;
    upcomingMatches: number;
    resultsSubmittedToday: number;
  };
  liveMonitoring: Match[];
  recentResults: Match[];
}

export interface GeneratedFixtureDraft {
  id: string;
  event_id: string;
  team_a_id: string | null;
  team_b_id: string | null;
  referee_id?: string | null;
  round_name: string;
  round_order: number;
  match_number: number;
  scheduled_at: string;
  venue: string;
  next_match_id?: string | null;
  next_match_slot?: 'A' | 'B' | null;
}
