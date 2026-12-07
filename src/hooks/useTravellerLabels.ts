import { useEffect, useState } from 'react';
import { onTravellerLabelsChange, travellerLabels, type TravellerLabels } from '../edition';

/** The two voters' labels on this device, kept current when they are renamed. */
export function useTravellerLabels(): TravellerLabels {
  const [labels, setLabels] = useState(travellerLabels);
  useEffect(() => onTravellerLabelsChange(() => setLabels(travellerLabels())), []);
  return labels;
}
