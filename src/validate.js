import { UserError } from './errors.js';

export function text(value, field, { min = 0, max = 200, message } = {}) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length < min) throw new UserError(message ?? `Bitte ausfüllen: ${field}`, { field });
  if (clean.length > max) throw new UserError(`Zu lang (höchstens ${max} Zeichen): ${field}`, { field });
  return clean;
}

export function integer(value, field, { min, max }) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new UserError(`Ungültiger Wert: ${field}`, { field });
  }
  return value;
}

export function oneOf(value, field, allowed) {
  if (!allowed.includes(value)) throw new UserError(`Ungültige Auswahl: ${field}`, { field });
  return value;
}
