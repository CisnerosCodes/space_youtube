import sys,json,os,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,'/home/user/space_youtube/pipeline')
import voice as V, urllib.request
key=os.environ.get('OPENROUTER_API_KEY') or 'proxy-injected'
def tts(t,d,v):
    b={"model":V.TTS_MODEL,"voice":v,"input":t,"instructions":d,"response_format":"pcm"}
    r=urllib.request.Request('https://openrouter.ai/api/v1/audio/speech',data=json.dumps(b).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
    import time
    for n in range(5):
        try: return urllib.request.urlopen(r,timeout=120).read()
        except urllib.error.HTTPError as e:
            if e.code not in (402,429,502,503) or n==4: raise
            time.sleep(3+3*n)
N="Tell a scary true story to a friend in the dark. Quick, close to the microphone, tense and human. Never an announcer. "
H="You are the host of a late night local television channel in 1987. Low, smooth, far too calm, slightly wrong. Brisk, not slow. "
C="You are the recorded voice of an airline safety video. Bright, polite, perfectly even, a little too cheerful. Brisk. "
W="Whisper, very close to the microphone, slow and gentle and unsettling. "
L={
'giant':[('Puck',"On Mars, there was a robot that was only built to last ninety days.",N),
('Puck',"Day ninety came. It kept going.",N+"Curious, a little uneasy."),
('Puck',"Day one thousand. Still going. Day five thousand. Still going.",N+"Speeding up, building."),
('Puck',"Then a storm swallowed the whole planet, and the robot went silent.",N+"Drop low on the word silent."),
('Puck',"NASA called it more than a thousand times. It never answered.",N+"Urgent, then flat and quiet on never answered."),
('Puck',"This is the last picture it ever sent.",N+"Slow and hushed."),
('Puck',"It looks broken. It is not.",N+"Hushed, certain."),
('Puck',"The camera was pointing straight at the Sun.",N+"Slow, horrified realization, almost a whisper."),
('Puck',"You can stop calling.",W)],
'channel':[('Puck',"This is Channel 9. If your radio starts talking at night, do not answer it.",H),
('Puck',"In 2018, a man in Canada was listening to satellites. He heard one that should have been dead.",H),
('Puck',"It belonged to NASA. It had been missing for twelve years.",H+"Lean in on twelve years."),
('Puck',"The mission was over. Everyone had moved on. But it was still up there. Still spinning. Still calling.",H+"Each short sentence a little quieter."),
('Puck',"Nobody was calling back.",H+"Very quiet."),
('Puck',"In other news, Channel 9 went off the air in 1987.",H+"Suddenly cheerful and casual, as if it were nothing."),
('Puck',"So who are you listening to?",W)],
'music':[('Puck',"This is Channel 9. If you hear music tonight, do not hum along.",H),
('Puck',"In 1969, three astronauts flew behind the Moon. No contact with Earth. Then, the music started.",H),
('Puck',"One of them said, you hear that? That whistling sound? The man in the other ship heard it too.",H+"Lean in, quieter, on you hear that."),
('Puck',"He said, nobody will believe us.",H+"Slow and low."),
('Puck',"It took them an hour and a half to find it. It was on their own radio.",H+"Each sentence a little quieter."),
('Puck',"In other news, Channel 9 has never played any music.",H+"Suddenly cheerful and casual, as if it were nothing."),
('Puck',"So what are you humming?",W)],
'photo':[('Puck',"This is Channel 9. If everyone is in the photograph, ask who took it.",H),
('Puck',"In 1969, two men walked on the Moon. The third stayed in orbit. Alone.",H),
('Puck',"Every time he went behind the Moon, he lost the Earth for 47 minutes. Mission Control said nobody had been that alone since Adam.",H+"Quieter as it goes."),
('Puck',"Then he took this picture. Two men in the lander. Behind them, the Earth. Everyone alive is somewhere in this picture.",H+"Slow down on everyone alive."),
('Puck',"Everyone except him.",H+"Very quiet."),
('Puck',"In other news, we did a second count. There are two people behind the camera.",H+"Suddenly cheerful and casual, as if it were nothing."),
('Puck',"Do not turn around.",W)],
'card':[('Kore',"Welcome aboard. If you hear knocking from outside your spacecraft, please remain calm.",C),
('Kore',"Step one. Check who is outside. You are in space. Nobody is outside.",C),
('Kore',"Step two. Know that you are not the first. In 2003, China's first astronaut was alone in orbit when he heard it.",C),
('Kore',"Like a wooden hammer on an iron bucket. He looked out of the window. Nothing was there.",C+"Slightly less cheerful."),
('Kore',"Later crews heard it too. The best guess is the cabin walls, flexing as the pressure changes.",C+"Reassuring."),
('Kore',"So it is only the walls.",C+"Too reassuring."),
('Kore',"Step three. Do not knock back.",C+"Suddenly serious and quiet.")]}
def go(a):
    k,i,(v,t,d)=a; w=Path(f'v/{k}{i}.wav');m=Path(f'v/{k}{i}.mp3')
    V.pcm_to_files(tts(t,d,v),w,m); doc=V.transcribe(m,key); doc=doc[0] if isinstance(doc,tuple) else doc
    return k,i,t,doc
only=sys.argv[1:]
jobs=[(k,i,x) for k in L for i,x in enumerate(L[k]) if not only or f'{k}{i}' in only]
old=json.load(open('v/words.json')) if os.path.exists('v/words.json') else {}
with ThreadPoolExecutor(2) as ex:
    for k,i,t,doc in ex.map(go,jobs):
        old[f'{k}{i}']={'text':t,'doc':doc}; ws=doc.get('words') or []
        dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f'v/{k}{i}.wav'],capture_output=True,text=True).stdout)
        print(k,i,round(dur,2),ws and (round(ws[0]['start'],2),round(ws[-1]['end'],2)),'|',doc.get('text'))
json.dump(old,open('v/words.json','w'))
