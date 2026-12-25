import test from 'node:test';
import assert from 'node:assert/strict';
import { labelEntrances } from '../worker/lab-entrances.mjs';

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
  const lines = [];
  const text = (name,w,h,make) => {
    const rows = [];
    make({line:(s,x,y,width,height)=>{
      assert.ok(x>=0 && y>=0 && x+width<=w && y+height<=h);
      if (name.endsWith('Laboratory')) assert.equal(2*x+width,w);
      rows.push(s);
    }});
    return rows;
  };
  const script = result.split('<script>')[1].split('</script>')[0];
  const run = new Function('text','put','Font',script+';return Name;');
  const front = run(text,(...args)=>lines.push(args[8]),{});
  assert.deepEqual(front,['Bioengineering Transformation Lab']);
  assert.deepEqual(lines,[['21'],['21'],['Bioengineering','Transformation','Laboratory']]);
});

test('Leave unrelated or ambiguous model versions unchanged',()=>{
  for (const input of [html.replace(side,''),html+side,html.replace(title,'Name=null'),html+html,'']) {
    assert.equal(labelEntrances(input),input);
  }
});
