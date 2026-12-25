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
  const side = letters+'("Bioengineering Transformation Laboratory",180,66,({line:draw})=>{'+
    'draw("Bioengineering",5,0,170,20,35);'+
    'draw("Transformation",0,26,180,16,35);'+
    'draw("Laboratory",29,47,122,19,35)})';
  const caption = put+'('+[finish,x,y,Number(height)-0.42,0.9,1,0.9,'!0',side,0,'Math.PI'].join(',')+')';
  return html.replace(signs[0],()=>signs[0].slice(0,signs[0].lastIndexOf(','+title+'='))+','+front)
    .replace(original,()=>original+','+caption)
    .replace('<canvas id="scene" ', '<canvas id="scene" aria-description="Building 21 is marked Bioengineering Transformation Lab at one entrance and Bioengineering Transformation Laboratory at the other." ');
}
