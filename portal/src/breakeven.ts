export interface Investment {
  people: number;
  /** Share of those people who will really use it, from 0 to 100. */
  adoption: number;
  weeks: number;
  setupHours: number;
  weeklyHours: number;
}

/** Minutes each person must save per week for the tool to pay for itself. Undefined while a number is missing. */
export function minutesToPayOff(input: Partial<Investment>): number | undefined {
  const { people, adoption, weeks, setupHours, weeklyHours } = input;
  if (!(people! > 0) || !(adoption! > 0) || !(weeks! > 0) || !(setupHours! >= 0) || !(weeklyHours! >= 0))
    return undefined;
  if (adoption! > 100 || weeks! > 53) return undefined;
  return ((setupHours! + weeklyHours! * weeks!) * 60) / (people! * (adoption! / 100) * weeks!);
}

/** `2 horas e 5 minutos`, `40 segundos`. */
export function duration(minutes: number): string {
  if (minutes < 1) {
    const seconds = Math.max(1, Math.ceil(minutes * 60));
    return seconds === 60 ? '1 minuto' : `${seconds} ${seconds === 1 ? 'segundo' : 'segundos'}`;
  }
  const total = Math.ceil(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const parts = [
    hours && `${hours} ${hours === 1 ? 'hora' : 'horas'}`,
    rest && `${rest} ${rest === 1 ? 'minuto' : 'minutos'}`,
  ].filter(Boolean);
  return parts.join(' e ');
}
