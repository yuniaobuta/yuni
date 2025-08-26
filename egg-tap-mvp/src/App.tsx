import React, { useEffect, useMemo, useRef, useState } from "react";

function useNow(tick=100){
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),tick);return()=>clearInterval(id)},[tick]);
  return now;
}

function randPick<T>(arr:T[]):T{return arr[Math.floor(Math.random()*arr.length)]}

function useAudio(){
  const ctxRef=useRef<AudioContext|null>(null);
  const resume=async()=>{ if(!ctxRef.current){ const Ctx=(window as any).AudioContext||(window as any).webkitAudioContext; ctxRef.current=new Ctx(); } if(ctxRef.current.state==='suspended') await ctxRef.current.resume(); return ctxRef.current; };
  const chirp=async(freq=800, dur=0.07)=>{ const ctx=await resume(); const o=ctx.createOscillator(); const g=ctx.createGain(); o.type='triangle'; o.frequency.value=freq; o.connect(g).connect(ctx.destination); g.gain.value=0.0001; o.start(); g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime+0.01); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+dur); o.stop(ctx.currentTime+dur+0.02); };
  const rooster=async()=>{ const ctx=await resume(); const o=ctx.createOscillator(); const g=ctx.createGain(); o.type='square'; o.frequency.setValueAtTime(540, ctx.currentTime); o.connect(g).connect(ctx.destination); g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime+0.02); o.frequency.exponentialRampToValueAtTime(880, ctx.currentTime+0.18); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime+0.35); o.stop(ctx.currentTime+0.4); };
  return {chirp, rooster, resume};
}

const listUnder100 = ["ナマケモノ","アルマジロ","ミーアキャット","カバ","カメレオン","マングース","カラカル","ハイエナ","センザンコウ","オカピ"];
const list101_120 = ["アザラシ","シャチ","ラッコ","イルカ","ペンギン","クジラ","マグロ","カジキ","タコ","カメ"];
const list121_140 = ["パンダ","キリン","ライオン","トラ","ゾウ","シマウマ","ゴリラ","カンガルー","レッサーパンダ","フラミンゴ"];

const emojiMap: Record<string,string> = {
  "ナマケモノ":"🦥","アルマジロ":"🦔","ミーアキャット":"🦊","カバ":"🦛","カメレオン":"🦎","マングース":"🐹","カラカル":"🐱","ハイエナ":"🐺","センザンコウ":"🦎","オカピ":"🦌",
  "アザラシ":"🦭","シャチ":"🐋","ラッコ":"🦦","イルカ":"🐬","ペンギン":"🐧","クジラ":"🐳","マグロ":"🐟","カジキ":"🐠","タコ":"🐙","カメ":"🐢",
  "パンダ":"🐼","キリン":"🦒","ライオン":"🦁","トラ":"🐯","ゾウ":"🐘","シマウマ":"🦓","ゴリラ":"🦍","カンガルー":"🦘","レッサーパンダ":"🐼","フラミンゴ":"🦩",
  "にわとり":"🐔"
};

function tierFor(score:number){
  const allAnimals = [...listUnder100, ...list101_120, ...list121_140, "にわとり"];
  if(score<=100) return {tier:"under100", options: listUnder100};
  if(score<=120) return {tier:"101_120", options: list101_120};
  if(score<=140) return {tier:"121_140", options: list121_140};
  if(score<=200) return {tier:"141_200", options: ["にわとり"]};
  return {tier:"201_+", options: allAnimals};
}

type LBEntry = { name:string; score:number; at:number };
const LS_KEY = "egg_tap_leaderboard_v1";
function loadLB():LBEntry[]{ try{ const v=localStorage.getItem(LS_KEY); const arr = v? JSON.parse(v) as LBEntry[]: []; return Array.isArray(arr)? arr: []; }catch{ return [] } }
function saveLB(list:LBEntry[]){ try{ localStorage.setItem(LS_KEY, JSON.stringify(list)); }catch{} }

function EggSVG({cracked=false, wiggle=0, reveal}:{cracked?:boolean; wiggle?:number; reveal?:React.ReactNode}){
  const rot = Math.sin((wiggle||0)*10)*2;
  return (
    <svg viewBox="0 0 240 260" style={{width:"100%",height:"100%",transform:`rotate(${rot}deg)`}}>
      <defs>
        <radialGradient id="g" cx="50%" cy="40%" r="60%"><stop offset="0%" stopColor="#fff"/><stop offset="100%" stopColor="#f3f4f6"/></radialGradient>
      </defs>
      {!cracked && (<ellipse cx="120" cy="130" rx="80" ry="105" fill="url(#g)" stroke="#e5e7eb" strokeWidth="3"/>)}
      {cracked && (<g>
        <path d="M40 130 q40 -90 80 -90 q40 0 80 90" fill="url(#g)" stroke="#e5e7eb" strokeWidth="3"/>
        <path d="M40 130 q40 90 80 90 q40 0 80 -90" fill="url(#g)" stroke="#e5e7eb" strokeWidth="3"/>
        <path d="M60 130 l25 -16 l10 16 l12 -16 l10 16 l12 -16 l25 16" stroke="#9ca3af" strokeWidth="4" fill="none"/>
      </g>)}
      {reveal && (<g>
        <circle cx="120" cy="130" r="46" fill="#fff" stroke="#e5e7eb"/>
        <foreignObject x="74" y="84" width="92" height="92">
          <div style={{width:"92px",height:"92px",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"56px"}}>{reveal}</div>
        </foreignObject>
      </g>)}
    </svg>
  )
}

export default function App(){
  const [phase,setPhase]=useState<"ready"|"playing"|"result">("ready");
  const [count,setCount]=useState(0);
  const [startedAt,setStartedAt]=useState<number|null>(null);
  const [name,setName]=useState<string>(()=>localStorage.getItem("egg_username")||"");
  const [finalAnimal,setFinalAnimal] = useState<string|null>(null);
  const now = useNow(50);
  const {chirp,rooster, resume} = useAudio();

  const remainMs = useMemo(()=>{
    if(phase!=="playing"||!startedAt) return 20000;
    const left = 20000 - (now - startedAt);
    return Math.max(0,left);
  },[now,phase,startedAt]);

  useEffect(()=>{
    if(phase==="playing" && remainMs<=0){
      const t = tierFor(count);
      const choice = randPick(t.options);
      setFinalAnimal(choice);
      if(t.tier==="141_200") rooster();
      setPhase("result");
      const player = name || "NoName";
      const lb = loadLB();
      lb.push({name:player, score:count, at:Date.now()});
      saveLB(lb);
    }
  },[remainMs,phase,count,name,rooster]);

  const lbAll = loadLB();
  const avg = lbAll.length? Math.round(lbAll.reduce((a,b)=>a+b.score,0)/lbAll.length):0;
  const top10 = [...lbAll].sort((a,b)=>b.score-a.score).slice(0,10);

  const revealNode = finalAnimal ? (emojiMap[finalAnimal] ?? "🥚") : "🥚";

  const card = (children: React.ReactNode)=>(
    <div style={{width:"100%", maxWidth:680, background:"#fff", border:"1px solid #e5e7eb", borderRadius:16, boxShadow:"0 4px 16px rgba(0,0,0,.05)", padding:12, margin:"8px 0"}}>{children}</div>
  );

  return (
    <div style={{minHeight:"100vh", background:"linear-gradient(#fff7ed,#ffe4e6)", display:"flex", flexDirection:"column", alignItems:"center"}}>
      <div style={{position:"sticky", top:0, width:"100%", background:"rgba(255,255,255,.8)", backdropFilter:"saturate(180%) blur(8px)", borderBottom:"1px solid #e5e7eb"}}>
        <div style={{maxWidth:680, margin:"0 auto", padding:"8px 16px", display:"flex", alignItems:"center", gap:8}}>
          <div style={{fontWeight:800}}>🥚 Egg Tap 20s</div>
          <div style={{flex:1}} />
          <div style={{fontSize:12, color:"#6b7280"}}>平均 {avg} / 最高 {top10[0]?.score ?? 0}</div>
        </div>
      </div>

      <main style={{width:"100%", maxWidth:680, padding:"16px"}}>
        {card(
          <div style={{display:"flex", gap:12, alignItems:"stretch", flexWrap:"wrap"}}>
            <div style={{flex:"1 1 320px", display:"grid", placeItems:"center"}}>
              <div
                style={{width:"min(90vw,360px)", height:"min(56vh,380px)", userSelect:"none", opacity: phase!=="playing" ? 0.92 : 1}}
                onPointerDown={()=>{ if(phase!=="playing") return; setCount(c=>c+1); chirp(); }}
              >
                {phase!=="result" ? (
                  <EggSVG cracked={false} wiggle={count/10} />
                ) : (
                  <EggSVG cracked reveal={<span>{revealNode}</span>} />
                )}
              </div>
            </div>
            <div style={{flex:"0 0 220px", display:"flex", flexDirection:"column", gap:8}}>
              <div style={{padding:12, textAlign:"center", background:"#fffbeb", border:"1px solid #fde68a", borderRadius:12}}>
                <div style={{fontSize:12}}>残り時間</div>
                <div style={{fontSize:24, fontWeight:700}}>{(remainMs/1000).toFixed(1)}s</div>
              </div>
              <div style={{padding:12, textAlign:"center", background:"#ffe4e6", border:"1px solid #fecdd3", borderRadius:12}}>
                <div style={{fontSize:12}}>タップ回数</div>
                <div style={{fontSize:24, fontWeight:700}}>{count}</div>
              </div>
              <div style={{padding:12, background:"#fff", border:"1px solid #e5e7eb", borderRadius:12}}>
                <div style={{fontSize:12, marginBottom:6}}>ユーザー名</div>
                <input
                  value={name}
                  onChange={(e)=>{setName(e.target.value); localStorage.setItem("egg_username", e.target.value);}}
                  placeholder="名前（任意）"
                  style={{width:"100%", padding:"8px 10px", border:"1px solid #d1d5db", borderRadius:8}}
                />
              </div>
              {phase!=="playing" ? (
                <button
                  onClick={()=>{ setCount(0); setStartedAt(Date.now()); setPhase("playing"); setFinalAnimal(null); resume(); }}
                  style={{padding:"12px 16px", borderRadius:12, border:"none", background:"#10b981", color:"#fff", fontWeight:700}}
                >{phase==='ready'? 'スタート' : 'もう一度'}</button>
              ) : (
                <button onClick={()=>{ setPhase("result"); }} style={{padding:"12px 16px", borderRadius:12, border:"1px solid #e5e7eb", background:"#fff"}}>中断</button>
              )}
            </div>
          </div>
        )}

        {card(
          phase!=="result" ? (
            <div style={{fontSize:14, color:"#374151"}}>20秒間、中央の卵をひたすら連打。何が生まれるかはお楽しみ。</div>
          ) : (
            <div style={{display:"flex", flexDirection:"column", alignItems:"center", gap:8}}>
              <div style={{fontWeight:700}}>できあがり！</div>
              <div style={{fontSize:28, fontWeight:800}}>{count} 回</div>
              <div style={{fontSize:16}}>{finalAnimal}</div>
              <div style={{display:"flex", gap:8, marginTop:4}}>
                <button
                  onClick={async()=>{
                    const text = `Egg Tap 20s で ${count} 回連打！ #EggTap #連打ゲーム`;
                    if((navigator as any).share){ try{ await (navigator as any).share({title:"Egg Tap", text, url: location.href}); }catch{} }
                    else { try{ await navigator.clipboard.writeText(text+"\n"+location.href);}catch{} }
                  }}
                  style={{padding:"8px 12px", borderRadius:10, border:"none", background:"#4f46e5", color:"#fff"}}
                >シェア</button>
                <button
                  onClick={()=>{ setCount(0); setStartedAt(Date.now()); setPhase("playing"); setFinalAnimal(null); resume(); }}
                  style={{padding:"8px 12px", borderRadius:10, border:"1px solid #e5e7eb", background:"#fff"}}
                >もう一度</button>
              </div>
            </div>
          )
        )}

        {card(
          <div>
            <div style={{fontWeight:700, marginBottom:8, fontSize:14}}>ランキング（ローカル）</div>
            <div style={{fontSize:12, color:"#6b7280", marginBottom:8}}>平均 {avg} ／ 参加 {lbAll.length} 人</div>
            <ol style={{listStyle:"none", padding:0, margin:0, display:"grid", gap:6}}>
              {top10.map((e,i)=> (
                <li key={e.at} style={{display:"flex", alignItems:"center", justifyContent:"space-between", padding:"6px 8px", background:"#f9fafb", border:"1px solid #e5e7eb", borderRadius:8}}>
                  <span style={{fontSize:12, width:20, textAlign:"right"}}>{i+1}</span>
                  <span style={{flex:1, padding:"0 8px", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap"}}>{e.name}</span>
                  <span style={{fontWeight:700}}>{e.score}</span>
                </li>
              ))}
              {top10.length===0 && <li style={{fontSize:12, color:"#6b7280"}}>まだ記録がありません</li>}
            </ol>
          </div>
        )}
      </main>

      <div style={{fontSize:12, color:"#6b7280", padding:"24px 0"}}>© Egg Tap MVP — 20s</div>
    </div>
  );
}
