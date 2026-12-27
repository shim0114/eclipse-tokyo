// A compact, square Edo-style display cut for the two characters on the lamp.
// The two screens are printed together so the rim stays inset on every device.
// Coordinates are font units. No dependence on canvas CJK fallback or font load.
export function gatePrint(lite){
  const sheet=document.createElement('canvas'),n=lite?512:1024;
  sheet.width=sheet.height=n;
  const g=sheet.getContext('2d');
  g.fillStyle='#000';g.fillRect(0,0,n,n);
  g.scale(n/448,n/832);
  g.lineJoin='round';g.lineCap='round';
  function contour(...points){
    g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.closePath();
  }
  function thunder(){
    contour(36,15,373,15,391,9,381,53,34,53,24,16);
    contour(18,70,393,70,407,63,401,166,339,184,343,103,65,103,69,173,4,182,10,61);
    contour(173,41,232,41,230,181,204,197,173,184);
    for(const x of [81,244]){
      contour(x,115,x+69,115,x+79,140,x+7,140);
      contour(x+6,153,x+79,153,x+72,179,x,179);
    }
    contour(40,198,354,198,379,187,368,362,304,387,305,233,96,233,99,367,37,385,29,188);
    contour(68,266,343,266,343,298,68,298);
    contour(169,213,231,213,228,357,174,357);
    contour(55,329,355,329,355,366,55,366);
  }
  function gate(){
    contour(6,6,32,15,181,15,196,8,193,199,126,217,126,54,71,54,76,354,13,381,0,383,10,337);
    contour(46,91,159,91,159,126,46,126);
    contour(54,161,173,161,173,198,54,198);
    contour(211,9,231,15,377,15,403,3,398,333,386,359,339,384,
      246,342,233,328,307,330,320,325,324,314,328,54,273,54,276,196,211,214);
    contour(238,91,359,91,359,126,238,126);
    contour(242,161,351,161,351,198,242,198);
  }
  for(const [ink,w] of [['#f00',15],['#ff0',2.6]]){
    g.strokeStyle=g.fillStyle=ink;g.lineWidth=w;
    for(const [glyph,y] of [[thunder,17],[gate,426]]){
      g.save();g.translate(24,y);g.beginPath();glyph();g.fill();g.stroke();g.restore();
    }
  }
  const print=new THREE.CanvasTexture(sheet);
  print.anisotropy=4;
  return print;
}
