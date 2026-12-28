/** The passport, and where it matters the current status, a route is for. */
export function RouteFor({ passport, status }: { passport: string; status?: string }) {
  return status ? (
    <span>
      Passport: {passport}. Status: {status}.
    </span>
  ) : (
    <span>Passport: {passport}.</span>
  );
}

/** "Single permit, decided within 60 days." */
export function RouteProcedure({ name, days }: { name: string; days?: number | null }) {
  return days ? (
    <span>
      <strong>{name}</strong>, decided within {days} days.
    </span>
  ) : (
    <strong>{name}.</strong>
  );
}
