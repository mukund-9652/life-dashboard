export type WeatherIcon = 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

/** Maps a WMO weather code, as used by Open-Meteo, to words and an icon. */
export function describeWeather(code: number): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: 'Clear', icon: 'clear' };
  if (code === 1) return { label: 'Mostly clear', icon: 'clear' };
  if (code === 2) return { label: 'Partly cloudy', icon: 'cloud' };
  if (code === 3) return { label: 'Overcast', icon: 'cloud' };
  if (code <= 48) return { label: 'Fog', icon: 'fog' };
  if (code <= 57) return { label: 'Drizzle', icon: 'rain' };
  if (code <= 67) return { label: 'Rain', icon: 'rain' };
  if (code <= 77) return { label: 'Snow', icon: 'snow' };
  if (code <= 82) return { label: 'Rain showers', icon: 'rain' };
  if (code <= 86) return { label: 'Snow showers', icon: 'snow' };
  return { label: 'Thunderstorm', icon: 'storm' };
}
