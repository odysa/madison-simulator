// Keep the running bond in metres rather than restarting it at the border
// of the old colour tile (17 courses). Filter each axis separately so a
// grazing view cannot turn a fine sand joint into a full row of dark pixels.
export const paverFinish=`
  vec2 brickDx=dFdx(uv),brickDy=dFdy(uv);
  vec2 footprint=max(abs(brickDx)+abs(brickDy),vec2(.0001));
  float extent=max(footprint.x,footprint.y);
  blocks=matchScan(blocks,vec3(.682,.392,.298),campusPaver,.80,.67);
  float brickMix=smoothstep(.28,.86,m.r*m.b*(1.-m.g))*(1.-smoothstep(.041,.115,extent));
  float brickHeight=0.,brickSand=0.,brickGrain=0.;
  if(brickMix>.001){
    vec2 size=vec2(.209,.1045);
    // Weathered, slightly rounded edges. Distortion stays in world
    // space, with the filtered, undistorted UV controlling mip choice.
    float resolved=1.-smoothstep(.004,.027,extent);
    vec2 course=(uv+.005*resolved*(fineStone.rg-vec2(.682,.620)))/size;
    course.x+=.5*mod(floor(course.y),2.);
    vec2 tileID=floor(course);
    float clay=hash12(tileID+vec2(17.38,9.21))-.5;
    float fired=hash12(tileID.yx+vec2(12.71,39.57))-.5;
    vec2 gap=abs(fract(course+.5)-.5)*size;
    vec2 corner=max(.007-gap,0.);
    gap-=length(corner)-max(corner.x,corner.y);
    float halfJoint=.00215+resolved*(.0014*clay+.0031*(fineStone.g-.62));
    vec2 jointCoverage=clamp((halfJoint-gap)/footprint+.5,vec2(0.),min(vec2(1.),2.*halfJoint/footprint));
    brickSand=1.-(1.-jointCoverage.x)*(1.-jointCoverage.y);
    vec2 edgeCoverage=clamp((halfJoint+.0035-gap)/footprint+.5,vec2(0.),min(vec2(1.),2.*(halfJoint+.0035)/footprint));
    float rim=1.-(1.-edgeCoverage.x)*(1.-edgeCoverage.y)-brickSand;
    // A finer scan supplies mineral flecks without reproducing any of the
    // old grout lines. Vary its origin per paver, but not its derivatives.
    vec2 fineUV=uv*2.67+vec2(clay,fired);
    vec3 mineral=textureGrad(palette,vec3(fineUV,37.),brickDx*2.67,brickDy*2.67).rgb;
    // Random crops from the interiors of the existing wall scan.
    // The source joints would conflict with the measured paving bond.
    vec2 pitch=vec2(.163,.053);
    float row=floor(9.99*(clay+.5));
    float center=.541-.021*step(3.5,row)-.137*mod(row,2.);
    vec2 st=vec2(center+.253*(floor(2.99*(fired+.5))-1.),.956-.098*row);
    st+=(fract(course)-.5)*pitch;
    vec3 firedClay=textureGrad(palette,vec3(st,39.),brickDx*pitch/size,brickDy*pitch/size).rgb;
    float kiln=materialValue(firedClay-vec3(.569,.384,.290));
    brickGrain=(mineral.g-.62)*resolved+.62*kiln;
    float age=detail.r*.32+detail.b*.18+(fineStone.g-.62)*.31;
    vec3 body=campusPaver*(1.+.245*clay+age+.76*brickGrain);
    body+=vec3(.013,.079,.068)*fired;
    body*=1.-.135*rim;
    vec3 bedding=vec3(.378,.322,.265)*(1.+.63*brickGrain+.26*detail.g);
    blocks=mix(blocks,mix(body,bedding,brickSand),brickMix);
    brickHeight=(.0016*brickGrain-.0021*brickSand-.00077*rim+.00043*fired)*(1.-smoothstep(.004,.019,extent));
  }
`;
