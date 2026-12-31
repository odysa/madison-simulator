// Exterior portal targets for generic facades. See docs/teaching.md.
// OSM way (or negative relation) -> [east, south, outer ring vertex].
// The segment runs from that vertex back to the previous vertex.
// Positions include a small jamb clearance on short or irregular walls.
export const academicDoors = {
  38953058:[-945.25,66.2,1], // Agricultural Bulletin
  38856046:[-860.751,245.78,3], // Agricultural Engineering
  37550804:[-1345.65,83.6,10], // Ag Engineering Lab
  38953076:[-837.55,165.35,24], // Agricultural Hall
  37550807:[-1230.11,150.009,7], // Hanson Biomedical
  37550805:[-1200.673,88.95,14], // Animal Science
  153660089:[-548.451,696.56,10], // Atmospheric Sciences
  38856035:[-1090.2,219.1,19], // Babcock Hall
  37516023:[-1017.808,294.45,19], // Biochemistry Labs
  412585896:[-862.179,351.518,11], // DeLuca Biochemistry
  37691896:[-1835.1,84.05,6], // Biotron Laboratory
  38856044:[-906.18,224.1,0], // Bock Laboratories
  38855410:[-614.6,250.4,14], // Bradley Memorial
  39201159:[-491.9,337.53,33], // Chamberlin Hall
  153060482:[-451.376,499.5,53], // Chemistry Building
  870590639:[-2722.525,96.946,108], // University Hospital
  153660099:[-542.5,633.446,7], // Computer Sciences
  38263368:[-1540.45,269.4,13], // Dairy Barn
  38263360:[-1380.2,219.0,22], // Dairy Cattle Center
  38019750:[-1496.031,197.85,22], // Dairy Forage Research
  153640720:[-290.409,598.225,13], // Educational Sciences
  '-18849422':[48.601,317.824,0], // Elvehjem Building
  56997836:[-1073.2,426.05,6], // Engineering Centers
  56997838:[-918.361,606.86,20], // Engineering Hall
  56997837:[-914.854,489.095,9], // Engineering Research
  153660095:[-1267.3,377.25,13], // Enzyme Institute
  101606150:[187.302,320.63,6], // Extension Building
  103242254:[321.25,459.07,17], // Fluno Center
  39015619:[-816.929,288.649,0], // 445 Henry Mall
  39015620:[-817.78,344.45,3], // Genetics–Biotech
  '-2071317':[-538.05,691.15,1], // Weeks Hall
  37862323:[-1548.65,-189.913,13], // Goodnight Hall
  37748615:[-1943.6,72.484,1], // Walnut Greenhouse
  107463323:[-2433.861,-60.73,23], // Health Sciences
  38019749:[-1314.15,170.0,1], // Horse Barn
  38856040:[-975.63,223.4,0], // Horticulture
  38855398:[-706.55,158.0,14], // Nancy Nicholas Hall
  38855397:[-453.786,176.391,17], // Ingraham Hall
  38953059:[-937.8,61.45,0], // Soils Building
  39201161:[-245.31,352.203,5], // Lathrop Hall
  37749302:[-225.716,-25.21,0], // Hasler Lab
  37722267:[-1372.7,153.7,2], // Livestock Lab
  60320800:[-922.67,427.351,7], // Materials Science
  39015616:[-750.711,276.65,3], // McArdle Building
  38263351:[-1351.75,266.3,12], // Meat Science Lab
  56997835:[-1030.68,426.473,9], // Mechanical Engineering
  39015623:[-526.75,298.14,2], // Service Memorial Institute
  '-19566386':[-601.299,359.644,41], // Medical Sciences Center
  173500044:[-478.459,556.2,4], // Meiklejohn House
  38855412:[-689.2,245.95,3], // Middleton Building
  139958467:[-387.85,589.744,0], // Noland Hall
  38855842:[-717.1,223.8,23], // Nutritional Sciences
  38953095:[-626.6,93.8,9], // Observatory Hill
  37691887:[-1459.1,74.697,12], // Poultry Research
  172980983:[-583.3,941.0,7], // Primate Center
  172980982:[-477.35,924.172,1], // Harlow Primate Lab
  153063309:[-496.8,509.49,14], // Brogden Psychology
  37723613:[-138.65,93.55,6], // Radio Hall
  107463313:[-2296.2,-119.494,14], // Rennebohm Hall
  37516020:[-1134.2,181.3,27], // Russell Labs
  173499562:[-584.0,755.4,12], // Rust-Schreiner Hall
  39015624:[-674.616,297.3,6], // Social Work
  38953057:[-913.45,124.8,3], // Hiram Smith Annex
  38856039:[-1027.627,219.85,0], // Smith Greenhouse
  38953056:[-943.05,128.55,13], // Hiram Smith Hall
  37749296:[-427.161,79.435,3], // Social Sciences
  37550815:[-1063.75,91.233,4], // Steenbock Library
  39201158:[-485.675,238.79,0], // Sterling Hall
  37516017:[-1233.26,218.8,12], // Stock Pavilion
  38855843:[-816.897,245.59,0], // Stovall Building
  39015618:[-769.499,303.84,11], // Taylor Hall
  153640719:[-280.1,654.35,1], // Teacher Education
  38019751:[-1640.54,185.044,5], // Veterinary South
  107463295:[-2808.19,-123.891,13], // Waisman Center
  37256547:[-2114.201,100.192,16], // WARF
  37749299:[-157.344,-2.471,8], // Water Science Lab
  37257115:[-708.691,588.386,1], // Wendt Commons
  139958463:[-419.663,559.501,3], // Integrative Biology
  172992066:[-541.65,224.75,4], // Medical Sciences
  '-3979952':[-2109.887,297.95,12], // Cereal Crops
  38953060:[-887.45,50.8,3], // King Hall
  102234779:[408.617,842.766,8], // Art Lofts
  172980984:[-479.45,885.85,9], // Primate Annex
  38856041:[-938.85,250.55,2], // Moore Hall
  153660098:[-1178.784,385.45,2], // Naval Science
  37691885:[-1459.25,149.75,0], // Army ROTC
  38342302:[-2228.355,260.29,12], // Forest Products Lab
  38311314:[-1760.77,256.7,22], // Veterinary Diagnostics
  103321356:[-852.6,877.05,4], // Air Force ROTC
  38855860:[-954.8,187.444,28], // Microbial Sciences
  175079855:[-2527.621,-102.91,32], // Medical Research
  107463303:[-2726.75,69.1,12], // Children’s Hospital
  '-21721799':[-715.891,423.4,3], // Discovery Building
  295708135:[88.15,334.851,3], // Chazen Museum
  193490363:[-1123.0,374.25,15], // Energy Institute
  173506603:[-880.65,322.396,7], // Biochemical Sciences
  174188355:[-2300.1,-72.1,1], // Cooper Hall
  484383229:[162.71,400.658,7], // Hamel Music Center
  490171328:[-1526.8,75.15,1], // Meat Science Discovery
  '-17899257':[-1723.8,112.45,7], // Veterinary North
};
