/** Where well-known places are, for plans saved without their own coordinates. */
const locationCoordinates: Record<string, [number, number]> = {
  // Guangzhou
  'Arrival at CAN': [23.3924, 113.2988],
  'Beijing Road Pedestrian Street': [23.1252, 113.2644],
  'Shamian Island': [23.1075, 113.2425],
  'Chen Clan Ancestral Hall': [23.1319, 113.2478],
  'Yuexiu Park': [23.1417, 113.2644],
  'Dongshankou': [23.1233, 113.2889],
  'Huacheng Square': [23.1189, 113.3197],
  'Nanyue King Museum': [23.1394, 113.2561],
  'Sacred Heart Cathedral': [23.1165, 113.2561],
  'Yong Qing Fang': [23.1150, 113.2389],
  'Liwan Lake Park': [23.1217, 113.2333],
  'Dim Sum Dinner': [23.1200, 113.2500], // Approx near Shangxiajiu
  'Lunch: Roast Goose': [23.1250, 113.2600],
  'Claypot Rice': [23.1150, 113.2550],
  'Pearl River Night Cruise': [23.1100, 113.2800],
  
  // Shenzhen
  'Lianhuashan Park': [22.5539, 114.0579],
  'Shenzhen Bay Park': [22.5200, 113.9458],
  'Sea World': [22.4828, 113.9161],
  'Talent Park': [22.5161, 113.9458],
  'Dafen Oil Painting Village': [22.6167, 114.1333],
  'Nantou Ancient City': [22.5333, 113.9167],
  'OCT Harbour': [22.5250, 113.9833],
  'Huaqiangbei': [22.5431, 114.0858],
  'MixC World': [22.5408, 113.9533],
  'O·POWER Culture & Art Center': [22.5333, 113.9833],
  'Civic Center Light Show': [22.5431, 114.0579],
  'Coconut Chicken Hotpot': [22.5400, 114.0500],
  
  // Chongqing
  'Arrival at CKG': [29.7192, 106.6333],
  'Hongya Cave': [29.5630, 106.5772],
  'Liziba Station': [29.5531, 106.5333],
  'Eling Park (Testbed 2)': [29.5531, 106.5333],
  'Kuixing Building': [29.5611, 106.5722],
  'Raffles City': [29.5630, 106.5861],
  'Ciqikou Ancient Town': [29.5833, 106.4500],
  'White Elephant Street': [29.5583, 106.5833],
  'Yangtze River Cableway': [29.5583, 106.5778],
  'Graffiti Street': [29.5167, 106.5167],
  'Transportation Tea House': [29.5167, 106.5167],
  'Shibati (18 Steps)': [29.5556, 106.5722],
  'Nanshan Hotpot': [29.5500, 106.6000],
  'Huguang Guild Hall': [29.5611, 106.5889],
  'Longmenhao Old Street': [29.5583, 106.5889],
  'Jiefangbei': [29.5572, 106.5772],
  'Chongqing Hotpot': [29.5572, 106.5772],
  
  // Chengdu
  'Taikoo Li & IFS': [30.6561, 104.0811],
  'Panda Base': [30.7333, 104.1461],
  'Wenshu Monastery': [30.6761, 104.0736],
  'Du Fu Thatched Cottage': [30.6611, 104.0286],
  'Wu Hou Shrine': [30.6450, 104.0450],
  'Jinli Ancient Street': [30.6450, 104.0450],
  'People\'s Park': [30.6583, 104.0556],
  'Kuanzhai Alley': [30.6633, 104.0533],
  'Yulin Road': [30.6333, 104.0667],
  'Leshan Giant Buddha': [29.5461, 103.7681],
  'Sichuan Opera': [30.6600, 104.0600],
  'Hotpot or Chuanchuan': [30.6500, 104.0800],
};

export const cityCenters: Record<string, [number, number]> = {
  'Guangzhou': [23.1291, 113.2644],
  'Shenzhen': [22.5431, 114.0579],
  'Chongqing': [29.5630, 106.5516],
  'Chengdu': [30.5728, 104.0668],
};

/** Where a place is, if it is one of the well-known ones. */
export const knownCoordinates = (name: string): [number, number] | undefined => {
  if (locationCoordinates[name]) return locationCoordinates[name];
  const found = Object.keys(locationCoordinates).find((key) => name.includes(key));
  return found ? locationCoordinates[found] : undefined;
};
