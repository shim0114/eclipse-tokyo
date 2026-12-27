// 16th-note chart shared with the offline mix. The line is driven by the
// written harmony, including inversions, not by a second playback clock.
const inRange=(n,lo)=>lo+((n-lo)%12+12)%12;
const pulses=[
  'X..x..X...x.x...', 'X...x.x..x..X.x.', 'X..x..X.x..x..X.', 'X..x..X...x.....'
];
// The Emperor's choir enters from the sides, with a slow bow in the centre.
// Four wings answer the lead with displaced short strokes. Black Sun doubles
// the long melody in the upper voices and leaves a breath before the next bar.
const wings=['X.....x...X.....', 'X..x..X...x..x..', 'X..x..X.x.X..x..'];
function imperialChoir(phase,bar,s,ch,sec,sd,tr,S,heat,emit){
  const pedal=inRange(ch.bass+tr,43), root=inRange(ch.root+tr,55);
  const fifth=inRange(ch.root+7+tr,60);
  const end=bar===sec.bars-1;
  if(s===ch.at){
    const d=(ch.len-(end?3:.5))*sd;
    emit('legato',pedal,d,.24,-.09,.005);
    emit('choir',root,d,.25,-.39,.012);
    emit('choir',fifth,d*.94,.17,.39,.032);
  }
  const ev=sec.mel.lead?.[bar*16+s]?.[0];
  if(ev&&ev[2]>=6){
    const pitch=S.key+12+S.tr.lead.oct+ev[1]+tr;
    emit(phase===2?'choir':'legato',pitch,sd*ev[2],phase===2?.21:.17,.17,.019);
  }
  if(end&&s>=10)return;
  const mark=wings[phase][s];
  const answer=heat>.57&&((s===5&&bar%2)||(s===14&&bar%2===0));
  if(mark==='.'&&!answer)return;
  if(mark==='x'&&phase===0&&bar%2===0)return;
  const accent=mark==='X';
  const level=(accent?.27:answer?.15:.18)*(.86+.32*heat);
  emit('spiccato',accent?pedal:s===6?fifth:root,.38,level,accent?-.23:.25,accent?0:.01);
  if(accent&&phase===2)emit('spiccato',pedal+12,.38,level*.55,.23,.012);
}
export function ensembleNotes(id,phase,bar,s,ch,sec,sd,tr,S,heat,emit) {
  if(id==='emperor')return imperialChoir(phase,bar,s,ch,sec,sd,tr,S,heat,emit);
  const title=id==='title', duel=id==='mikage', city=id==='battle', quiet=title||id==='calm';
  const last=bar===sec.bars-1, step=bar*16+s;
  const climax=duel&&phase>=2, intro=title&&sec.name==='I';
  const high=climax||sec.name==='A3'||sec.name==='B';
  const bass=inRange(ch.bass+tr,46), root=inRange(ch.root+tr,55);
  const third=inRange(ch.root+ch.tones[1]+tr,60);
  const fifth=inRange(ch.root+(ch.tones[2]??7)+tr,57);
  const front=duel||title||city;
  // A single cello at the opening. Widen the register at the answer.
  if(s===ch.at) {
    const dur=ch.len*sd;
    if(!intro||bar>1) {
      emit('legato',bass,dur,quiet?.25:front?.28:.16,-.25,.007);
      if((high||bar%4>=2||phase>0)&&!intro) {
        emit('legato',third,dur*.96,front?.22:.13,.28,.017);
      }
    }
    if((duel&&(climax||phase===1&&bar>=4||bar===6))||(title&&sec.name==='B')||(city&&high&&bar>3)) {
      emit('choir',root,dur,duel?.20:.13,-.12,.01);
      if(climax||last)emit('choir',fifth+5<root?fifth+12:fifth,dur*.96,.145,.21,.028);
    }
  }
  // Double only the sung part of a phrase. The answer and ornamentation
  // stay on the solo instrument, where they can still be heard over hits.
  const line=sec.mel.str?'str':'lead';
  const ev=sec.mel[line]?.[step]?.[0];
  if(front&&ev&&ev[2]>=4&&(line==='str'||high||duel&&bar%2)) {
    const pitch=S.key+12+(S.tr[line].oct||0)+ev[1]+tr;
    emit('legato',pitch+(line==='str'&&pitch<65?12:0),ev[2]*sd,high?.34:.24,.13,0);
  }
  if(quiet||(!front&&heat<.25))return;
  // Keep the rests before a cadence. Extra offbeats answer a successful
  // string of hits without restarting the loop or changing its tempo.
  const mark=pulses[bar&3][s], accent=mark==='X';
  const pickup=heat>.6&&(s===5||s===13||s===15&&bar%2===1);
  if((last&&s>=12)||(!accent&&mark!== 'x'&&!pickup))return;
  if(!accent&&heat<.26&&!climax&&bar%2===0)return;
  const base=accent?bass:s%4===0?root:s<8?fifth:third;
  const level=(accent?.33:pickup?.17:.225)*(.75+heat*.42)*(front?1:.67);
  emit('spiccato',base,.40,level,accent?-.22:.16,accent?0:.007);
  if(accent&&(heat>.55||climax))emit('spiccato',base+12,.40,level*.56,.31,.012);
}
