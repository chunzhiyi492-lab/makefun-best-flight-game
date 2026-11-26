// CLOUDBREAK — Sky Courier: tuning constants and mission definitions.
// Units inside the simulation: metres, metres/second, radians. The HUD
// converts altitude to feet and speed to knots for display.
export const CONFIG = {
  // Rendering
  viewDistance: 4200, // metres of ground drawn ahead of the camera
  focalLength: 620, // perspective focal length in screen pixels (at 1280 wide)
  groundRows: 26, // terrain strips drawn far-to-near
  groundCols: 14, // terrain cells across each strip
  groundHalfWidth: 900, // metres of ground drawn to each side

  // Flight model
  minSpeed: 24, // m/s: below this the aircraft stalls and sinks
  cruiseSpeed: 62, // m/s at half throttle, level flight
  maxSpeed: 128, // m/s at full throttle
  climbRate: 9.5, // m/s gained per second at full climb
  sinkRate: 7.0, // m/s lost per second at full descent
  turnRate: 0.55, // rad/s of heading change at full bank
  maxBank: 0.9, // rad of roll at full turn input
  maxPitch: 0.42, // rad of pitch at full pitch input
  throttleRate: 0.55, // throttle change per second while held
  fuelBurn: 0.32, // fuel percent per second at cruise throttle
  fuelBurnFull: 0.85, // fuel percent per second at full throttle
  damagePerHit: 22, // damage percent from one terrain graze
  ringRadius: 26, // metres: fly within this of a ring centre to take it
  ringScore: 250,
  landingScore: 1000,
  timeBonusRate: 10, // points per second left on the clock

  // World
  terrainBase: 0, // sea-level ground height
  terrainAmp: 46, // rolling-hill height in metres
  mountainHeight: 260, // peak height of the big mountains
  runwayLength: 620,
  runwayWidth: 46,
  runwayX: 0,
  runwayZ: 5200, // metres ahead of the start line
  cloudCount: 26,
  mountainCount: 9,
};

// Missions: three sorties with different goals, so flying stays a decision.
export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'Ring Run',
    tagline: 'Thread 10 golden rings over the valley',
    blurb:
      'A calm shakedown flight. Fly through every golden ring in order. ' +
      'Watch your fuel — a gentle throttle hand finishes with more in the tank.',
    rings: 10,
    timeLimit: 300,
    fuel: 100,
    startAlt: 260,
    startSpeed: 62,
  },
  {
    id: 'runway-landing',
    name: 'Runway Landing',
    tagline: 'Bring her home: land on Runway 27',
    blurb:
      'Take off from the valley, climb, turn downwind, and put the wheels ' +
      'on Runway 27. Touch down slow, level, and lined up with the centreline.',
    rings: 4,
    timeLimit: 420,
    fuel: 100,
    startAlt: 260,
    startSpeed: 62,
  },
  {
    id: 'storm-courier',
    name: 'Storm Courier',
    tagline: 'Six drops through the storm, against the clock',
    blurb:
      'A courier run in bad weather. Six rings, a hard clock, and storm ' +
      'clouds that shove the aircraft around. Full throttle eats your fuel.',
    rings: 6,
    timeLimit: 180,
    fuel: 100,
    startAlt: 300,
    startSpeed: 78,
  },
];

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}
