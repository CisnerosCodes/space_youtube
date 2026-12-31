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
L={'op':[
('Puck',"This is the last picture the Opportunity rover ever sent from Mars.",N+"Hushed but flowing, one continuous sentence with no pauses."),
('Puck',"The rover was only built to last ninety days.",N),
('Puck',"Six years later, it was still going. Ten years later. Still going.",N+"Speeding up, building."),
('Puck',"Then a storm swallowed the whole planet, and the rover went silent.",N+"Drop low on the word silent."),
('Puck',"NASA sent it more than a thousand commands. Nothing ever came back.",N+"Urgent, then flat and quiet on nothing ever came back."),
('Puck',"Now look at that last picture again.",N+"Slow and hushed."),
('Puck',"The camera was pointing straight at the Sun.",N+"Slow, horrified realization, almost a whisper."),
('Puck',"Something was in the way.",N+"Very quiet. Dead certain."),
('Puck',"You can stop calling.",W)]}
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
