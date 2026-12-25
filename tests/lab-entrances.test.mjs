import test from 'node:test';
import assert from 'node:assert/strict';
import { labelEntrances, renderLabPage } from '../worker/lab-entrances.mjs';

// Synthetic scene with independent wall placements and an unrelated heading.
const number = 'Num=text("21",28,25,({line:q})=>q("21",0,0,28,25,20,Font))';
const title = 'Name=text("Transformation Lab",264,20,({line:q})=>q("Transformation Lab",0,0,264,20,35,Font))';
const side = 'put(123,8.5,4.2,2,.4,1,.4,!0,Num,0,Math.PI)';
const html = '<h1>Transformation Lab</h1><canvas id="scene" aria-label="Interactive architectural model"></canvas>'+
  '<script>var '+number+','+title+';put(123,2,4,2,.4,1,.4,!0,Num,0,0);'+side+';</script>';

test('Building 21 uses one road-facing line and three centred lines on the narrow wall',()=>{
  const result = labelEntrances(html);
  assert.ok(result.startsWith('<h1>Transformation Lab</h1>'));
  assert.ok(result.includes(number));
  assert.ok(result.includes(side+',put(123,8.5,4.2,1.58,0.9,1,0.9,!0,'));
  assert.equal(labelEntrances(result),result);
  const lines = [], tops = [];
  const text = (name,w,h,make) => {
    const rows = [];
    make({line:(s,x,y,width,height)=>{
      assert.ok(x>=0 && y>=0 && x+width<=w && y+height<=h);
      if (name==='Bioengineering Transformation Lab' && w===180) { assert.equal(2*x+width,w); tops.push(y); }
      rows.push(s);
    }});
    return rows;
  };
  const script = result.split('<script>')[1].split('</script>')[0];
  const run = new Function('text','put','Font',script+';return Name;');
  const front = run(text,(...args)=>lines.push(args[8]),{});
  assert.equal(tops[1]-tops[0],tops[2]-tops[1]);
  assert.deepEqual(front,['Bioengineering Transformation Lab']);
  assert.deepEqual(lines,[['21'],['21'],['Bioengineering','Transformation','Lab']]);
});

test('Leave unrelated or ambiguous model versions unchanged',()=>{
  for (const input of [html.replace(side,''),html+side,html.replace(title,'Name=null'),html+html,'']) {
    assert.equal(labelEntrances(input),input);
  }
});

test('The viewer header and byline change without affecting the logo clock or document title',()=>{
  const head='<title>Transformation Lab</title><style></style><time>1223261444</time>';
  const footer='<footer><div id="credit"><span class="restriction">// <b class="restricted">RESTRICTED</b></span> <span class="byline"><strong>1223261444</strong> '+
    '<b>CSR#BAYERN</b></span> for Gemeinde Oberschneiding · Made for A, B, C //</div></footer>';
  const result=renderLabPage(head+html+footer);
  assert.ok(result.startsWith('<title>Transformation Lab</title>'));
  assert.ok(result.includes('<time>1223261444</time><h1>Bioengineering Transformation Lab</h1>'));
  assert.ok(result.includes('<span class="restriction"><b class="restricted">RESTRICTED</b></span> <span class="byline"><strong>1225261555</strong> <b>CSR#BAYERN</b>'));
  assert.doesNotMatch(result.split('<footer>')[1],/\/\/|\bfor\b/);
  assert.ok(result.endsWith('<span class="partners">Gemeinde Oberschneiding <span class="agenda">Hightech Agenda Bayern</span></span></div></footer>'));
  assert.equal(renderLabPage(result),result);
});

test('Only the complete rear crate group is removed, with both adjacent objects preserved',()=>{
  const crate='let x=2,z=-3,green=1066809;box(green,x,z,1);'+
    'for(let a of[-1,1]){box(green,x,a),box(green,z,a);for(let b of[-1,1])box(green,a,b)}'+
    'for(let n=0;n<4;n++)for(let a of[-1,1])box(3156513,n,a),box(10982258,n,a);'+
    'box(1193829,x,z),box(15131092,x,z),';
  const before='<script>box(1,2,3);', after='box(4,5,6),box(7,8,9);</script>';
  const scene=before+crate+after;
  assert.equal(renderLabPage(scene),before+after);
  for(const other of [scene+scene,scene.replace('10982258','22'),scene.replace('15131092','23'),before+crate.slice(0,-1)]) {
    assert.equal(renderLabPage(other),other);
  }
});
