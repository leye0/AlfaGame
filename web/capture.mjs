// Aggregate render quanta on the audio thread, without monitoring the mic.
class InputCapture extends AudioWorkletProcessor {
 constructor(){
  super()
  this.block=new Float32Array(1024)
  this.offset=0
 }
 process(inputs){
  const channel=inputs[0]?.[0]
  if(channel){
   for(let i=0;i<channel.length;i++){
    this.block[this.offset++]=channel[i]
    if(this.offset===this.block.length){
     this.port.postMessage(this.block)
     this.offset=0
    }
   }
  }
  return true
 }
}
registerProcessor('alfa-input',InputCapture)
