import subprocess, json, base64, os
import imageio_ffmpeg
from playwright.sync_api import sync_playwright
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y','-i','web/host-reply.mp3','-af','apad=pad_dur=1.1','-ar','48000','-ac','1','/tmp/voix.wav'],check=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture=/tmp/voix.wav'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 p.set_default_timeout(15000)
 p.on('pageerror',lambda e:print('ERROR',e))
 p.add_init_script("""const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
 window.opens=0
 navigator.mediaDevices.getUserMedia=async args=>{
  window.opens++
  const stream=await original(args)
  window.track=stream.getAudioTracks()[0]
  return stream
 }""")
 clips=[]
 def stt(route):
  audio=route.request.post_data_json['input_audio']
  data=base64.b64decode(audio['data'])
  print('CAPTURE',audio['format'],len(data))
  if audio['format']=='wav' and len(data)>11500:
   open('/tmp/from-browser.wav','wb').write(data)
  clips.append(audio['format'])
  route.fulfill(headers={'Access-Control-Allow-Origin':'*'},json={'text':'avocat' if len(clips)==1 else 'je passe'})
 p.route('https://openrouter.ai/**',lambda r:r.abort())
 p.route('**/audio/transcriptions',stt)
 p.goto('http://127.0.0.1:3000')
 p.fill('#password','test-only');p.tap('#enter')
 p.tap('#testSound');p.tap('#testMic')
 p.wait_for_function("document.querySelector('#checkStatus').innerText.includes('Entendu')")
 p.tap('#closeSound');p.tap('#play')
 p.wait_for_function("document.querySelector('#letter').textContent==='B'")
 assert p.evaluate('opens')==1
 p.tap('#listen')
 p.wait_for_selector('#listen.live')
 p.tap('#listen')
 p.wait_for_selector('#listen.recording')
 p.wait_for_timeout(1250)
 p.tap('#listen')
 p.wait_for_function("document.querySelector('#letter').textContent==='C'")
 assert clips[:2]==['wav','wav'] and clips[2] in ['webm','m4a','ogg'],clips
 p.tap('#pause');p.tap('#quit')
 assert p.evaluate("opens===1 && track.readyState==='ended'")
 assert os.path.exists('/tmp/from-browser.wav')
 print('CAPTURE navigateur, WebRTC VAD, audio automatique et manuel OK')
