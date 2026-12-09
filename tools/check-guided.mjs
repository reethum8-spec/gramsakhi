import {questions,resolve} from '../frontend/guided.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const directory=vm.runInNewContext(fs.readFileSync('frontend/villages.js','utf8')+';villageDirectory');
let checks=0;
for(const [village,row] of Object.entries(directory)){
  for(const kn of [false,true]){
    for(const q of questions(row.name,kn)){
      const reversed=q.text.replaceAll('?','').split(' ').reverse().join(' ');
      for(const text of [q.text,reversed]){
        const m=resolve(text,directory);
        assert.deepEqual([m.id,m.village,m.cat],[q.id,village,q.cat],text);
        checks++;
      }
    }
  }
}
console.log(checks+' guided matches passed');
