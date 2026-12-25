/**
 * Banner message match (C15e): `?angle=gov|fridge|blackout|kit|hackers|alert|parents` on /, /uk
 * and /us picks the hero, and the angle is kept in the tab's session storage
 * so every later funnel event says which banner angle the visit came from.
 * Only these fixed values are read or sent; anything else is ignored.
 */
export const ANGLES = ["gov", "fridge", "blackout", "kit", "hackers", "alert", "parents"] as const;
export type Angle = (typeof ANGLES)[number];

export const ANGLE_STORAGE_KEY = "amiready.analytics.angle.v1";

export function angleOf(search: string): Angle | null {
  const value = new URLSearchParams(search).get("angle")?.trim().toLowerCase();
  return (ANGLES as readonly string[]).includes(value ?? "") ? (value as Angle) : null;
}

export function rememberAngle(search: string): Angle | null {
  const angle = angleOf(search);
  if (angle) {
    try {
      sessionStorage.setItem(ANGLE_STORAGE_KEY, angle);
    } catch {
      // Not kept for later pages; harmless.
    }
  }
  return angle;
}

/** The angle of this visit: the address first, then the one kept for the tab. */
export function currentAngle(): Angle | null {
  if (typeof window === "undefined") return null;
  const fromUrl = angleOf(window.location.search);
  if (fromUrl) return fromUrl;
  try {
    const stored = sessionStorage.getItem(ANGLE_STORAGE_KEY);
    return (ANGLES as readonly string[]).includes(stored ?? "") ? (stored as Angle) : null;
  } catch {
    return null;
  }
}
