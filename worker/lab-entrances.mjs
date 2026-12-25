// Page-only lettering for the two No. 21 entrances. The signed package,
// downloadable GLB, other building signs and page headings remain unchanged.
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
  // Equal 25-unit line pitch. The first and last lines include descenders.
  const side = letters+'("Bioengineering Transformation Laboratory",180,70,({line:draw})=>{'+
    'draw("Bioengineering",5,0,170,20,35);'+
    'draw("Transformation",0,25,180,16,35);'+
    'draw("Laboratory",29,50,122,20,35)})';
  const caption = put+'('+[finish,x,y,Number(height)-0.42,0.9,1,0.9,'!0',side,0,'Math.PI'].join(',')+')';
  return html.replace(signs[0],()=>signs[0].slice(0,signs[0].lastIndexOf(','+title+'='))+','+front)
    .replace(original,()=>original+','+caption)
    .replace('<canvas id="scene" ', '<canvas id="scene" aria-description="Building 21 is marked Bioengineering Transformation Lab at one entrance and Bioengineering Transformation Laboratory at the other." ');
}

// Keep the screen title clear of the map controls and the SPARK clock.
const viewerStyles = `@media screen {
  #credit .partners{display:inline-block;vertical-align:middle;white-space:nowrap}
  #credit .partners>span{display:inline-block;vertical-align:top}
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

export function renderLabPage(html) {
  const byline='<span class="byline"><strong>';
  const heading='<h1>Transformation Lab</h1>';
  let page=labelEntrances(html)
    .replace(byline+'1223261444</strong>',byline+'1225261555</strong>')
    .replace(/for Gemeinde Oberschneiding(?: · Made for [^<\/]+)? \/\/(?=<\/div><\/footer>)/,
      '<span class="partners">for <span>Gemeinde Oberschneiding <span class="agenda">Hightech Agenda Bayern //</span></span></span>');
  if (page.includes(heading)) {
    page=page.replace(heading,'<h1>Bioengineering Transformation Lab</h1>')
      .replace('</style>',viewerStyles+'</style>');
  }
  return page;
}
