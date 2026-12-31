// Pure procedural military & naval audio score/schedule definitions (no DOM, no WebAudio, no Math.random).
// Grounded in US Army AR 600-25 bugle calls & US Navy OPNAVINST 3120.32D (1MC, Ship's Bells, Boatswain's Pipe).
import { currentNavyWatch } from './mil_ops.js';

// Authentic bugle harmonic-series calls (Bb/C bugle intervals: G4=392, C5=523.25, E5=659.25, G5=783.99, C6=1046.5)
// Each entry: [freqHz, startSec, durSec, gainScale]
export const BUGLE_CALLS = {
  reveille: [
    [392, 0.00, 0.16, 1.0], [523.25, 0.18, 0.16, 1.0], [659.25, 0.36, 0.16, 1.05], [523.25, 0.54, 0.16, 1.0],
    [783.99, 0.72, 0.34, 1.1], [659.25, 1.10, 0.16, 1.0], [523.25, 1.28, 0.16, 1.0], [659.25, 1.46, 0.16, 1.0],
    [783.99, 1.64, 0.32, 1.1], [659.25, 2.00, 0.18, 1.0], [523.25, 2.20, 0.50, 1.05],
  ],
  mess: [
    [392, 0.00, 0.14, 0.95], [523.25, 0.16, 0.14, 1.0], [659.25, 0.32, 0.24, 1.0],
    [523.25, 0.58, 0.14, 0.95], [659.25, 0.74, 0.14, 1.0], [783.99, 0.90, 0.38, 1.05],
    [659.25, 1.32, 0.16, 0.95], [523.25, 1.50, 0.40, 1.0],
  ],
  retreat: [
    [659.25, 0.00, 0.36, 1.0], [523.25, 0.40, 0.20, 0.95], [659.25, 0.64, 0.36, 1.0],
    [783.99, 1.04, 0.52, 1.08], [659.25, 1.60, 0.26, 1.0], [523.25, 1.90, 0.42, 1.0],
    [392.00, 2.36, 0.32, 0.95], [523.25, 2.72, 0.68, 1.05],
  ],
  taps: [
    [392.00, 0.00, 0.48, 0.82], [392.00, 0.54, 0.28, 0.80], [523.25, 0.88, 0.95, 0.92],
    [392.00, 1.92, 0.44, 0.82], [523.25, 2.42, 0.30, 0.85], [659.25, 2.78, 1.05, 0.95],
    [392.00, 3.92, 0.36, 0.82], [523.25, 4.34, 0.32, 0.85], [659.25, 4.72, 0.48, 0.90],
    [523.25, 5.26, 0.48, 0.86], [392.00, 5.80, 0.95, 0.78],
  ],
  colors: [
    [523.25, 0.00, 0.22, 1.0], [659.25, 0.25, 0.22, 1.05], [783.99, 0.50, 0.44, 1.1],
    [659.25, 0.98, 0.20, 1.0], [783.99, 1.22, 0.22, 1.05], [1046.5, 1.48, 0.62, 1.1],
  ],
};

// Map military/naval zone + clock hour to scheduled base audio events (bugle, 1MC, boatswain pipe)
// Returns null if no scheduled transition occurs in this 6-minute window, or an event descriptor.
export function scheduledBaseCall(zone, hour) {
  if (zone !== 'fort' && zone !== 'navyyard' && zone !== 'navalacademy' && zone !== 'afacademy') return null;
  const h = ((hour % 24) + 24) % 24;
  const min = Math.floor(h * 60);

  // Army & Air Force scheduled bugle calls (AR 600-25)
  if (zone === 'fort' || zone === 'afacademy') {
    const post = zone === 'fort' ? 'Fort Steadfast PA' : 'Air Force Academy PA';
    if (min >= 360 && min < 366) return { key: 'reveille', bugle: 'reveille', pa: '[' + post + '] First Call for Reveille — all companies fall in on the parade ground.' };
    if (min >= 450 && min < 456) return { key: 'mess_am', bugle: 'mess', pa: '[' + post + '] Mess Call — morning chow is served.' };
    if (min >= 690 && min < 696) return { key: 'mess_noon', bugle: 'mess', pa: '[' + post + '] Noon Mess Call.' };
    if (min >= 1020 && min < 1026) return { key: 'retreat', bugle: 'retreat', pa: '[' + post + '] Sounding Retreat and To the Color — render honors.' };
    if (min >= 1320 && min < 1326) return { key: 'taps', bugle: 'taps', pa: '[' + post + '] Taps — lights out; Night Guard and Staff Duty hold the post.' };
    return null;
  }

  // Navy Yard & Naval Academy: 1MC, Boatswain's Pipe, Colors, and 4-hour Watch Reliefs (OPNAVINST 3120.32D)
  const post = zone === 'navyyard' ? 'Esopus Navy Yard 1MC' : 'Naval Academy Quarterdeck 1MC';
  if (min >= 360 && min < 366) return { key: 'navy_reveille', pipe: 'all_hands', bugle: 'reveille', pa: '[' + post + '] Reveille, Reveille — all hands heave out and trice up.' };
  if (min >= 480 && min < 486) return { key: 'navy_colors', pipe: 'attention', bugle: 'colors', pa: '[' + post + '] 0800 Colors — Forenoon Watch is set; Officer of the Deck has the quarterdeck.' };
  if (min >= 720 && min < 726) return { key: 'navy_afternoon', pipe: 'watch', pa: '[' + post + '] Eight bells — Afternoon Watch relieve the deck and engineering stations.' };
  if (min >= 960 && min < 966) return { key: 'navy_dog1', pipe: 'watch', pa: '[' + post + '] Eight bells — First Dog Watch set; Liberty Launch No. 3 boarding at Pier 1.' };
  if (min >= 1020 && min < 1026) return { key: 'navy_retreat', pipe: 'attention', bugle: 'retreat', pa: '[' + post + '] Evening Colors — haul down the ensign.' };
  if (min >= 1080 && min < 1086) return { key: 'navy_dog2', pipe: 'watch', pa: '[' + post + '] Four bells — Second Dog Watch relieve the quarterdeck.' };
  if (min >= 1200 && min < 1206) return { key: 'navy_first', pipe: 'watch', pa: '[' + post + '] Eight bells — First Watch set; darken ship and secure wet slip.' };
  if (min >= 1320 && min < 1326) return { key: 'navy_taps', bugle: 'taps', pa: '[' + post + '] Taps — silence about the decks; Midwatch section standby.' };
  if (min >= 0 && min < 6) return { key: 'navy_mid', pipe: 'watch', pa: '[' + post + '] Eight bells — Midwatch relieve the quarterdeck and harbor sentries.' };
  if (min >= 240 && min < 246) return { key: 'navy_morning', pipe: 'watch', pa: '[' + post + '] Eight bells — Morning Watch set (' + currentNavyWatch(h).name + ').' };
  return null;
}

// Whether marching/cadence footsteps should play in this zone & hour
export function isMarchingHour(zone, hour) {
  const h = ((hour % 24) + 24) % 24;
  if (zone === 'fort') return (h >= 6.5 && h < 8.5) || (h >= 13.0 && h < 14.5);
  if (zone === 'afacademy') return (h >= 6.5 && h < 8.0) || (h >= 12.0 && h < 13.0);
  if (zone === 'navalacademy') return (h >= 7.0 && h < 8.5) || (h >= 12.0 && h < 13.0);
  return false;
}
