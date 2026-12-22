import ICAL from './vendor/ical.js';
import { parseCalendar } from './planner-ical.js';

self.onmessage = ({data}) => {
  try { self.postMessage(parseCalendar(ICAL,data)); }
  catch { self.postMessage(null); }
};
