
export interface Device {
  id: number;
  name: string;
  power: number;
  isOn: boolean;
}

export interface EnergyDataPoint {
  time: string;
  usage: number;
}

export interface Anomaly {
  text: string;
  severity: 'low' | 'medium' | 'high';
}

export interface Suggestion {
  text: string;
}

export interface GeminiResponse {
  forecast: { usage: number }[];
  anomalies: Anomaly[];
  suggestions: Suggestion[];
}
