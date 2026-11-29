// Map starts here. Change to the centre of your pilot community.
export const DEFAULT_CENTER = [-1.286, 36.82];

export const INCIDENT_TYPES = [
  { value: 'theft', label: 'Theft' },
  { value: 'mugging', label: 'Mugging' },
  { value: 'burglary', label: 'Burglary' },
  { value: 'assault', label: 'Assault' },
  { value: 'vandalism', label: 'Vandalism' },
  { value: 'suspicious_activity', label: 'Suspicious activity' },
  { value: 'other', label: 'Other' },
];

export const label = (value) => INCIDENT_TYPES.find((t) => t.value === value)?.label || value;