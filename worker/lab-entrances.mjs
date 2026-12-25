// Viewer-only adjustments. The signed package,
// downloadable GLB, other building signs and document title remain unchanged.
// Inspect only small regions around the literal markers. Scanning the whole
// embedded scene with variable-length regexes would delay each page load.
function near(html, marker, pattern) {
  const found = [];
  for (let at=html.indexOf(marker); at>=0; at=html.indexOf(marker,at+marker.length)) {
    const start = Math.max(0,at-256);
    for (const match of html.slice(start,at+256).matchAll(pattern)) {
      if (start+match.index+match[0].indexOf(marker)===at) found.push(match);
    }
  }
  return found;
}

export function labelEntrances(html) {
  // Match the paired number and title in the viewer's vector lettering table.
  // Capture the renderer and variable names, which vary between builds.
  const pair = /([\w$]{1,48})=([\w$]{1,48})\("21",\d+,\d+,\(\{line:[\w$]+\}\)=>[\w$]+\("21",[^()]+\)\),([\w$]{1,48})=\2\("Transformation Lab",\d+,\d+,\(\{line:[\w$]+\}\)=>[\w$]+\("Transformation Lab",0,0,\d+,\d+,\d+,([\w$]{1,48})\)\)/g;
  const matches = near(html,'("Transformation Lab",',pair);
  if (matches.length!==1) return html;
  const [signs] = matches;
  const [,number,letters,title] = signs;
  // The second number is on the opposite wall. Use its own origin, finish
  // and rotation so all lettering remains attached to the wall in 3D.
  const placement = /([\w$]{1,48})\((\d+),([\d.]+),([\d.]+),([\d.]+),[\d.]+,1,[\d.]+,!0,([\w$]{1,48}),0,Math\.PI\)/g;
  const door = near(html,',!0,'+number+',0,Math.PI)',placement).filter(m=>m[6]===number);
  if (door.length!==1) return html;
  const [original,put,finish,x,y,height] = door[0];
  const front = title+'='+letters+'("Bioengineering Transformation Lab",264,20,({line:draw})=>'+
    'draw("Bioengineering Transformation Lab",0,3,264,14,35))';
  // Equal 25-unit line pitch. Only the first line includes descenders.
  const side = letters+'("Bioengineering Transformation Lab",180,66,({line:draw})=>{'+
    'draw("Bioengineering",5,0,170,20,35);'+
    'draw("Transformation",0,25,180,16,35);'+
    'draw("Lab",71,50,38,16,35)})';
  const caption = put+'('+[finish,x,y,Number(height)-0.42,0.9,1,0.9,'!0',side,0,'Math.PI'].join(',')+')';
  return html.replace(signs[0],()=>signs[0].slice(0,signs[0].lastIndexOf(','+title+'='))+','+front)
    .replace(original,()=>original+','+caption)
    .replace('<canvas id="scene" ', '<canvas id="scene" aria-description="Both entrances to Building 21 are marked Bioengineering Transformation Lab." ');
}

// Keep the screen title clear of the map controls and the SPARK clock.
const viewerStyles = `@media screen {
  #credit .partners{display:inline-block;vertical-align:middle;white-space:nowrap}
  #credit .agenda{display:block}
}
@media screen and (max-width:1250px){
  header h1{max-width:13em;font-size:19px}
}
@media screen and (max-width:850px){
  header{top:8px}header h1{font-size:16px;line-height:1.12;max-width:10em}
}
@media screen and (max-width:550px){
  header h1{width:110px;font-size:14px}header small{line-height:1.2}
  .street header{top:5px}
}
@media screen and (max-width:430px){
  header h1{width:94px;font-size:12px}
}
@media screen and (max-width:390px){
  header h1{width:80px;font-size:10.5px}
}
@media screen and (max-width:350px){
  header h1{width:74px;font-size:10px}.street header{padding-right:5px}
}`;

// The rear crate is one contiguous group in the street scene. Match its
// green material, bottles, caps and both labels, leaving the following
// draw call intact. Skip unknown or ambiguous versions of the scene.
function removeCourtyardCrate(html) {
  const marker='=1066809;';
  const at=html.indexOf(marker);
  if (at<0 || at!==html.lastIndexOf(marker)) return html;
  const start=html.lastIndexOf('let ',at);
  if (start<0 || at-start>100) return html;
  const group=html.slice(start,start+720);
  const crate=/^let ([\w$]+)=-?[\d.]+,([\w$]+)=-?[\d.]+,([\w$]+)=1066809;([\w$]+)\(\3,\1,\2,[^()]+\);/;
  const match=crate.exec(group);
  if (!match) return html;
  const draw=match[4];
  const label=group.indexOf(draw+'(15131092,');
  if (label<0) return html;
  const end=group.indexOf('),'+draw+'(',label);
  if (end<0) return html;
  const part=group.slice(match[0].length,end+1);
  if (!part.startsWith('for(let ') || !part.includes('<4;') || /[<>"'`]/.test(part.replace('<4;',''))) return html;
  const calls=part.split(draw+'(').slice(1).map(call=>call.split(',',1)[0]);
  if (calls.join(',')!==[match[3],match[3],match[3],3156513,10982258,1193829,15131092].join(',')) return html;
  return html.slice(0,start)+html.slice(start+end+2);
}

export function renderLabPage(html) {
  const byline='<span class="byline"><strong>';
  const heading='<h1>Transformation Lab</h1>';
  let page=labelEntrances(removeCourtyardCrate(html))
    .replace('<span class="restriction">// ', '<span class="restriction">')
    .replace(byline+'1223261444</strong>',byline+'1225261555</strong>')
    .replace(/for Gemeinde Oberschneiding(?: · Made for [^<\/]+)? \/\/(?=<\/div><\/footer>)/,
      '<span class="partners">Gemeinde Oberschneiding <span class="agenda">Hightech Agenda Bayern</span></span>');
  if (page.includes(heading)) {
    page=page.replace(heading,'<h1>Bioengineering Transformation Lab</h1>')
      .replace('</style>',viewerStyles+'</style>');
  }
  return page;
}
