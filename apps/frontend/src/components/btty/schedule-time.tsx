'use client';
import React from 'react';
import { zonedAlternatives } from './time';
export const resolveScheduleTime = (
  wall: string,
  zone: string,
  chosen?: string
) => {
  const choices = zonedAlternatives(wall, zone);
  return chosen && choices.includes(chosen) ? chosen : choices[0];
};
export function ScheduleTime({
  value,
  zone,
  resolved,
  onChange,
}: {
  value: string;
  zone: string;
  resolved?: string;
  onChange: (wall: string, iso?: string) => void;
}) {
  let choices: string[] = [];
  try {
    if (value) choices = zonedAlternatives(value, zone);
  } catch {}
  return (
    <>
      <input
        type="datetime-local"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {choices.length > 1 && (
        <select
          aria-label="Повторяющийся час: выберите смещение UTC"
          value={resolved && choices.includes(resolved) ? resolved : choices[0]}
          onChange={(e) => onChange(value, e.target.value)}
        >
          {choices.map((iso) => (
            <option key={iso} value={iso}>
              Повторяющийся час · UTC{iso.slice(-6)}
            </option>
          ))}
        </select>
      )}
    </>
  );
}
