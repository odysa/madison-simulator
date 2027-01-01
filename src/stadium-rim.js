// The footprint of the lower stands in landmark-stadium-stands and
// landmark-stadium-south. Survey and source links are in those models.
// The south club returns meet the existing 45° edges exactly. The
// sideline aisles are much straighter than an ellipse at mid-field.
const c=Math.SQRT1_2;
export const spokes=[ // front x,z and rear x,z relative to the field centre
  [34.271*c,68.8*c,78.051*c,118.6*c],
  [32.1,43.6,64.1,68.8],[36.5,34,70.4,49],[38.5,22.5,75.7,29.6],
  [39.1,7.6,78.9,10],[39.1,-7.6,78.9,-10],[38.4,-22.5,75.7,-29.6],
  [35.7,-36.4,70.4,-49],[31.1,-49.3,64.1,-68.8],
  [24.1,-59.8,50.7,-93],[13,-66.3,25.8,-111],[0,-68.8,0,-118.6]
];

// Keep the north tunnel clear between its concrete cheeks. Each opening
// uses 84% of the 15% aisle. Extend its line to the rear of the opening.
export const tunnelWidth=.15,aisleFraction=.84;
const gap=tunnelWidth*aisleFraction;
const lip=spokes.at(-2),end=spokes.at(-1);
const mouth=[lip[0]*gap,end[1]+(lip[1]-end[1])*gap];
const sides=[[32.7,865.7-778],[31.4,844-778],...spokes.slice(0,-1),mouth,
  [lip[2]*gap,end[3]+(lip[3]-end[3])*gap],[58,-119],[58,89]];
// Two separate south boxes. Leave both the middle tunnel and the sloping
// passages between these boxes and the end of each sideline accessible.
const boxes=[[3.7,843.962-778],[23,843.962-778],[23,79],[3.7,79]];
export const stadiumSeats=[-1,1].flatMap(side=>[sides,boxes].map(points=>
  points.flatMap(([x,z])=>[-1032+side*x,778+z])));
