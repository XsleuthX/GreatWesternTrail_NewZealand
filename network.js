export function connectRoom(url,request,receive,failure){
  let socket,closed=false,delay=750,attempt=0;
  function open(){
    if(closed)return;
    try{ socket=new WebSocket(url) }catch{failure('Check the room server address.',true);return}
    const timer=setTimeout(()=>{if(socket.readyState!==1)socket.close()},7000);
    socket.addEventListener('open',()=>{clearTimeout(timer);socket.send(JSON.stringify(request))});
    socket.addEventListener('message',e=>{
      if(closed)return;
      let data;
      try{data=JSON.parse(e.data)}catch{socket.close();return}
      if(data.type==='openHandNotice'){receive(data);return}
      if(data.type==='state'){
        request={type:'resume',room:data.room,token:data.token};
        attempt=0;delay=750;
        receive(data);
      }else if(data.type==='error'){
        const fatal=!!data.fatal||(!data.state&&request.type!=='resume');
        if(fatal)closed=true;
        failure(data.message,fatal);
      }
    });
    socket.addEventListener('close',()=>{
      clearTimeout(timer);
      if(closed)return;
      if(request.type!=='resume'||++attempt>5){
        failure('Could not reach the room server. Check its address and connection.',true);return;
      }
      failure('Connection lost. Reconnecting…',false);
      setTimeout(open,delay);delay=Math.min(8000,delay*2);
    });
  }
  open();
  return {act:(id,revision)=>{
    if(socket?.readyState!==1){failure('Waiting to reconnect.',false);return}
    socket.send(JSON.stringify({type:'act',id,revision}));
  },close:()=>{closed=true;socket?.close()}};
}
