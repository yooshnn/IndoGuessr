// Indonesian (and regional) placename -> Hangul reading, loosely after the
// National Institute of Korean Language Malay-Indonesian transcription rules.
interface Phoneme { c?: string; v?: string }
interface Syllable { on: number; gl?: string | null; v: string; co: number }

export function toHangul(word: string): string {
  const s=word.toLowerCase().replace(/[^a-z]/g,'');
  if(!s||!/[aeiou]/.test(s)||/^[ivx]+$/.test(s))return '';
  // 1. phonemes
  const ph: Phoneme[]=[];
  for(let i=0;i<s.length;){
    const two=s.slice(i,i+2);
    if(two==='eu'){ph.push({v:'ɨ'});i+=2;continue}
    if('aeiou'.includes(s[i])){ph.push({v:s[i]});i++;continue}
    if(['ng','ny','sy','kh','tj','dj'].includes(two)){ph.push({c:two==='tj'?'c':two==='dj'?'j':two});i+=2;continue}
    ph.push({c:s[i]});i++;
  }
  // y / w that are not followed by a vowel act as vowels i / u
  ph.forEach((p,i)=>{if((p.c==='y'||p.c==='w')&&!(ph[i+1]&&ph[i+1].v)){const c=p.c;delete p.c;p.v=c==='y'?'i':'u'}});
  // 2. syllables
  const out: Syllable[]=[];
  const ONSET: Record<string, number>={b:7,c:14,d:3,f:17,g:0,h:18,j:12,k:15,kh:18,l:5,m:6,n:2,p:17,q:15,r:5,s:9,t:16,v:7,z:12,x:9,ny:2,sy:9,w:11,y:11,ng:11};
  const CODA: Record<string, number>={k:1,g:1,p:17,b:17,t:19,d:19,m:16,n:4,ng:21,l:8};
  const SOLO: Record<string, number>={r:5,s:9,h:18,j:12,c:14,f:17,z:12,v:7,x:9,kh:18,ny:2,sy:9,q:15};
  const soloSyl=(c: string): Syllable=>({on:ONSET[c]??11,v:'ɨ',co:0});
  let i=0;
  while(i<ph.length){
    const run: string[]=[];while(i<ph.length&&ph[i].c)run.push(ph[i++].c!);
    const prev=out[out.length-1];
    if(i>=ph.length){ // word-final consonants (final h is silent)
      run.filter((c,j)=>!(c==='h'&&j===run.length-1)).forEach((c,j)=>{
        if(j===0&&prev&&!prev.co&&CODA[c]!==undefined)prev.co=CODA[c];
        else out.push(c==='ng'?{on:11,v:'ɨ',co:21}:soloSyl(c));
      });
      break;
    }
    // split run into coda (for prev) + middle + onset
    let onset: string|null=run.length?run[run.length-1]:null;const mid=run.slice(0,-1);
    if(onset==='ng'){ // ng before vowel: coda of previous, empty onset
      if(prev&&!prev.co&&!mid.length)prev.co=21; else {mid.push('NG')}
      onset=null;
    }
    if(mid.length&&prev&&!prev.co){
      const c=mid[0];
      if(CODA[c]!==undefined&&!(mid.length===1&&(onset==='l'||onset==='r')&&'pbtdkgf'.includes(c))){mid.shift();prev.co=CODA[c]}
      else if(SOLO[c]!==undefined&&c===onset&&mid.length===1){mid.shift()} // geminate like ss
    }
    mid.forEach(c=>out.push(c==='NG'?{on:11,v:'ɨ',co:21}:soloSyl(c)));
    const v=ph[i++].v!;
    let gl: string|null=null,on=11;
    if(onset){
      if(onset==='y'||onset==='w'){gl=onset;on=11}
      else if(onset==='ny'||onset==='sy'){gl='y';on=ONSET[onset]}
      else on=ONSET[onset];
      if(onset==='l'){const p2=out[out.length-1];if(p2&&!p2.co)p2.co=8}
    }
    out.push({on,gl,v,co:0});
  }
  const VI: Record<string, number>={a:0,e:5,i:20,o:8,u:13,'ɨ':18};
  const GY: Record<string, number>={a:2,e:7,o:12,u:17,i:20,'ɨ':18},GW: Record<string, number>={a:9,e:15,i:16,o:14,u:13,'ɨ':18};
  return out.map(x=>{
    const vi=x.gl==='y'?GY[x.v]:x.gl==='w'?GW[x.v]:VI[x.v];
    return String.fromCharCode(0xAC00+(x.on*21+vi)*28+x.co);
  }).join('');
}
