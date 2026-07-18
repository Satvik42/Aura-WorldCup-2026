export const stadiums = [
  {
    id: "metlife",
    name: "MetLife Stadium",
    city: "East Rutherford, NJ",
    capacity: 82500,
    gates: [
      { id: "gate_a", name: "Gate A (Verizon)", status: "normal", crowdLevel: 0.45, accessible: true },
      { id: "gate_b", name: "Gate B (HCL)", status: "congested", crowdLevel: 0.85, accessible: true },
      { id: "gate_c", name: "Gate C (Pepsi)", status: "congested", crowdLevel: 0.90, accessible: false },
      { id: "gate_d", name: "Gate D (Bud Light)", status: "clear", crowdLevel: 0.20, accessible: true },
      { id: "gate_vip", name: "VIP Entrance", status: "clear", crowdLevel: 0.15, accessible: true }
    ],
    facilities: [
      { id: "restroom_102", name: "Restroom Section 102", type: "restroom", crowdLevel: 0.80, accessible: true, waitTimeMinutes: 12 },
      { id: "restroom_124", name: "Restroom Section 124", type: "restroom", crowdLevel: 0.25, accessible: true, waitTimeMinutes: 3 },
      { id: "restroom_208", name: "Restroom Section 208", type: "restroom", crowdLevel: 0.50, accessible: false, waitTimeMinutes: 6 },
      { id: "medical_110", name: "First Aid Station 110", type: "medical", crowdLevel: 0.10, accessible: true, waitTimeMinutes: 1 },
      { id: "food_sec_105", name: "Taco Stand Section 105", type: "food", crowdLevel: 0.70, accessible: true, waitTimeMinutes: 10 },
      { id: "food_sec_118", name: "Burger Grill Section 118", type: "food", crowdLevel: 0.30, accessible: true, waitTimeMinutes: 4 }
    ],
    accessibilityServices: {
      wheelchairRental: "Available at Guest Services booths near Sections 117 and 142.",
      assistedListening: "Receivers available at the Guest Services booths.",
      sensoryRoom: "Located on the Plaza level near Gate A."
    },
    manual: `
      FIFA WORLD CUP 2026 - METLIFE STADIUM RULES
      Bag Policy: Only clear bags smaller than 12x6x12 inches are permitted. Small clutches under 4.5x6.5 inches do not need to be clear.
      Prohibited Items: Professional cameras, laptops, banners with offensive text, outside food and beverages, plastic bottles.
      Accessible Parking: Available in Lots E, F, and G with a valid state-issued placard.
      Emergency Assembly: In case of evacuation, follow instructions from stewards to exit through the nearest gate. Do not use elevators.
    `
  },
  {
    id: "azteca",
    name: "Estadio Azteca",
    city: "Mexico City, Mexico",
    capacity: 87523,
    gates: [
      { id: "gate_1", name: "Acceso 1 (Principal)", status: "normal", crowdLevel: 0.55, accessible: true },
      { id: "gate_2", name: "Acceso 2", status: "congested", crowdLevel: 0.80, accessible: true },
      { id: "gate_3", name: "Acceso 3 (Norte)", status: "clear", crowdLevel: 0.30, accessible: false },
      { id: "gate_4", name: "Acceso 4 (Sur)", status: "clear", crowdLevel: 0.25, accessible: true }
    ],
    facilities: [
      { id: "restroom_baños_a", name: "Sanitarios Sección A", type: "restroom", crowdLevel: 0.90, accessible: true, waitTimeMinutes: 15 },
      { id: "restroom_baños_b", name: "Sanitarios Sección B", type: "restroom", crowdLevel: 0.40, accessible: true, waitTimeMinutes: 5 },
      { id: "medical_general", name: "Estación Médica Principal", type: "medical", crowdLevel: 0.15, accessible: true, waitTimeMinutes: 2 },
      { id: "food_tacos", name: "Antojitos Mexicanos Sec 12", type: "food", crowdLevel: 0.65, accessible: true, waitTimeMinutes: 8 }
    ],
    accessibilityServices: {
      wheelchairRental: "Disponibles en el módulo de Atención a Visitantes en el túnel de acceso principal.",
      assistedListening: "No disponible.",
      sensoryRoom: "Módulo sensorial disponible en Palcos Nivel 1."
    },
    manual: `
      REGLAMENTO DE COPA MUNDIAL DE LA FIFA 2026 - ESTADIO AZTECA
      Política de Bolsas: Solo bolsos transparentes de tamaño estándar. Mochilas y bultos grandes están prohibidos.
      Objetos Prohibidos: Paraguas, astas de banderas, fuegos artificiales, botellas de vidrio, latas y armas.
      Altitud: El Estadio Azteca se encuentra a 2,240 metros sobre el nivel del mar. Manténgase hidratado y evite esfuerzos excesivos si experimenta fatiga.
      Emergencias: Las rutas de evacuación dirigen hacia el campo y las rampas exteriores principales. Mantenga la calma y siga al personal de seguridad.
    `
  }
];

export const matches = [
  {
    id: "match_1",
    stadiumId: "metlife",
    homeTeam: "Argentina",
    awayTeam: "Spain",
    datetime: "2026-07-18T18:00:00Z",
    status: "scheduled",
    timeline: {
      gatesOpen: "2026-07-18T15:00:00Z",
      kickoff: "2026-07-18T18:00:00Z",
      halfTime: "2026-07-18T18:45:00Z",
      secondHalf: "2026-07-18T19:00:00Z",
      fullTime: "2026-07-18T19:45:00Z"
    }
  },
  {
    id: "match_2",
    stadiumId: "azteca",
    homeTeam: "Mexico",
    awayTeam: "Germany",
    datetime: "2026-07-19T20:00:00Z",
    status: "scheduled",
    timeline: {
      gatesOpen: "2026-07-19T17:00:00Z",
      kickoff: "2026-07-19T20:00:00Z",
      halfTime: "2026-07-19T20:45:00Z",
      secondHalf: "2026-07-19T21:00:00Z",
      fullTime: "2026-07-19T21:45:00Z"
    }
  }
];

export const weather = {
  metlife: {
    tempC: 28,
    condition: "Sunny",
    humidityPercent: 62,
    alerts: ["High heat index. Ensure adequate hydration. Free water refills near section 112."]
  },
  azteca: {
    tempC: 24,
    condition: "Partly Cloudy",
    humidityPercent: 45,
    alerts: ["Altitude: 2,240m. Take breaks while climbing access ramp steps."]
  }
};

export const alerts = [
  {
    id: "alert_1",
    stadiumId: "metlife",
    type: "congestion",
    title: "Gate C Congestion",
    message: "Gate C (Pepsi Entrance) is experiencing heavy crowd density. Average wait times are 25 minutes. We advise using Gate D (Bud Light) which is clear and accessible.",
    severity: "warning",
    timestamp: "2026-07-18T12:00:00Z"
  },
  {
    id: "alert_2",
    stadiumId: "metlife",
    type: "accessibility",
    title: "Elevator Service Outage",
    message: "The elevator near Sector 110 is temporarily out of order. Fans requiring step-free access are advised to use the ramp at Sector 114 or contact Guest Services for wheelchair assistance.",
    severity: "danger",
    timestamp: "2026-07-18T12:15:00Z"
  },
  {
    id: "alert_3",
    stadiumId: "azteca",
    type: "transit",
    title: "Tren Ligero Delay",
    message: "Tren Ligero services are operating with a 15-minute delay due to a signals malfunction near Estadio Azteca station. Consider shuttle buses as an alternative.",
    severity: "warning",
    timestamp: "2026-07-18T12:20:00Z"
  }
];

export const transport = {
  metlife: [
    { type: "train", name: "NJ Transit Meadowlands Station", status: "operating", waitMinutes: 15, crowdLevel: 0.70, accessible: true },
    { type: "bus", name: "MetLife Stadium Bus Loop", status: "delayed", waitMinutes: 25, crowdLevel: 0.80, accessible: true },
    { type: "rideshare", name: "Rideshare Zone Lot G", status: "heavy_traffic", waitMinutes: 30, crowdLevel: 0.85, accessible: true },
    { type: "parking", name: "Parking Lot F (Accessible)", status: "filling_fast", waitMinutes: 5, crowdLevel: 0.60, accessible: true }
  ],
  azteca: [
    { type: "train", name: "Estación Estadio Azteca (Tren Ligero)", status: "delayed", waitMinutes: 20, crowdLevel: 0.90, accessible: false },
    { type: "bus", name: "Parada Metrobús Calz. de Tlalpan", status: "operating", waitMinutes: 10, crowdLevel: 0.75, accessible: true },
    { type: "rideshare", name: "Zona de Taxis / Rideshare Puerta 1", status: "operating", waitMinutes: 15, crowdLevel: 0.70, accessible: true }
  ]
};
