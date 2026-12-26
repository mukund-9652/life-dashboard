export interface User {
  name: string;
  email: string;
  picture: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end: string;
  all_day: boolean;
  location: string;
  link: string;
  meet_link: string;
}

export interface Email {
  id: string;
  sender: string;
  subject: string;
  snippet: string;
  received_at: string;
  important: boolean;
  link: string;
}

export interface Inbox {
  unread_count: number;
  emails: Email[];
}

export type Priority = 'high' | 'medium' | 'low';

export interface Task {
  id: string;
  title: string;
  list: string;
  due: string | null;
  overdue: boolean;
  priority: Priority;
  priority_chosen: boolean;
  link: string;
}

export interface Weather {
  location: string;
  temperature: number;
  feels_like: number;
  code: number;
  is_day: boolean;
  high: number;
  low: number;
  rain_chance: number | null;
}
