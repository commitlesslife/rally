"use client";

/**
 * Per-device plan credentials. Stored in localStorage so they survive closing
 * the tab (sessionStorage lost the host's control of the plan).
 */
const hostKey = (shareToken: string) => `rally_host_${shareToken}`;
const participantKey = (shareToken: string) => `rally_participant_${shareToken}`;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    sessionStorage.removeItem(key);
  } catch {
    // Storage unavailable (private mode): the session just won't persist.
  }
}

export const planSession = {
  getHostToken: (shareToken: string) => read(hostKey(shareToken)),
  setHostToken: (shareToken: string, token: string | null) => write(hostKey(shareToken), token),
  getParticipantToken: (shareToken: string) => read(participantKey(shareToken)),
  setParticipantToken: (shareToken: string, token: string | null) =>
    write(participantKey(shareToken), token),
  clear(shareToken: string) {
    write(hostKey(shareToken), null);
    write(participantKey(shareToken), null);
  },
};
