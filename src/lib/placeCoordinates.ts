/** Where well-known places are, for plans saved without their own coordinates. */
const locationCoordinates: Record<string, [number, number]> = {
  // Guangzhou
  'Arrival at CAN': [23.3863, 113.30227],
  'Beijing Road Pedestrian Street': [23.1235, 113.26386],
  'Shamian Island': [23.10947, 113.23931],
  'Chen Clan Ancestral Hall': [23.12983, 113.24013],
  'Yuexiu Park': [23.14251, 113.26041],
  'Dongshankou': [23.12709, 113.29109],
  'Huacheng Square': [23.12253, 113.31898],
  'Nanyue King Museum': [23.1394, 113.2561],
  'Sacred Heart Cathedral': [23.1174, 113.25473],
  'Yong Qing Fang': [23.1175, 113.2329],
  'Liwan Lake Park': [23.12423, 113.22664],
  'Dim Sum Dinner': [23.11767, 113.24273], // Approx near Shangxiajiu
  'Lunch: Roast Goose': [23.1250, 113.2600],
  'Claypot Rice': [23.1150, 113.2550],
  'Pearl River Night Cruise': [23.11718, 113.26588],
  
  // Shenzhen
  'Lianhuashan Park': [22.55663, 114.05324],
  'Shenzhen Bay Park': [22.52442, 113.98803],
  'Sea World': [22.48607, 113.91183],
  'Talent Park': [22.51366, 113.94417],
  'Dafen Oil Painting Village': [22.6125, 114.13191],
  'Nantou Ancient City': [22.54485, 113.91568],
  'OCT Harbour': [22.52595, 113.983],
  'Huaqiangbei': [22.54482, 114.08154],
  'MixC World': [22.54453, 113.9512],
  'O·POWER Culture & Art Center': [22.5333, 113.9833],
  'Civic Center Light Show': [22.54637, 114.05452],
  'Coconut Chicken Hotpot': [22.5400, 114.0500],
  
  // Chongqing
  'Arrival at CKG': [29.72673, 106.65203],
  'Hongya Cave': [29.56507, 106.57534],
  'Liziba Station': [29.55566, 106.53392],
  'Eling Park (Testbed 2)': [29.55246, 106.53204],
  'Kuixing Building': [29.56371, 106.5699],
  'Raffles City': [29.56756, 106.58313],
  'Ciqikou Ancient Town': [29.58334, 106.44665],
  'White Elephant Street': [29.55719, 106.58024],
  'Yangtze River Cableway': [29.56064, 106.57915],
  'Graffiti Street': [29.49279, 106.5404],
  'Transportation Tea House': [29.49121, 106.53944],
  'Shibati (18 Steps)': [29.55377, 106.56962],
  'Nanshan Hotpot': [29.49382, 106.58459],
  'Huguang Guild Hall': [29.5611, 106.58338],
  'Longmenhao Old Street': [29.55882, 106.59121],
  'Jiefangbei': [29.56011, 106.57337],
  'Chongqing Hotpot': [29.55925, 106.5745],
  
  // Chengdu
  'Taikoo Li & IFS': [30.65773, 104.07907],
  'Panda Base': [30.74323, 104.13293],
  'Wenshu Monastery': [30.6779, 104.07021],
  'Du Fu Thatched Cottage': [30.66285, 104.02623],
  'Wu Hou Shrine': [30.64784, 104.04566],
  'Jinli Ancient Street': [30.64871, 104.04739],
  'People\'s Park': [30.65972, 104.05482],
  'Kuanzhai Alley': [30.66619, 104.05081],
  'Yulin Road': [30.63183, 104.05355],
  'Leshan Giant Buddha': [29.54692, 103.76931],
  'Sichuan Opera': [30.66363, 104.04275],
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
