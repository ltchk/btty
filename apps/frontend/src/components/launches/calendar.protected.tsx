'use client';
import { createContext } from 'react';
// A protected calendar never falls back to native posts writers or public links.
export type ProtectedCalendarActions = {
  timeZone: string;
  readonly: boolean;
  open: (post: any, duplicate?: boolean) => Promise<void> | void;
  cancel: (post: any) => Promise<void> | void;
  move: (post: any, date: any) => Promise<void> | void;
  create: () => void;
};
export const ProtectedCalendar = createContext<ProtectedCalendarActions | null>(
  null
);
