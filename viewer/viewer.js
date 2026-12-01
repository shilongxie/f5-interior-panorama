'use strict';
const styles={A:'现代意式',B:'新中式',C:'奶油原木',D:'法式轻奢'};
const rooms={
  living:{label:'客厅',at:[6.63,5.32],face:170,links:{dining:[6.7,7.5],master:[3.9,5.35],child:[10.3,4.7]}},
  dining:{label:'餐厅',at:[7.6,8.05],face:-148,links:{living:[6.55,5.4],kitchen:[10.40,6.65],study:[9.85,11.7]}},
  master:{label:'主卧',at:[2.69,2.87],face:-121,links:{living:[3.9,5.38]}},
  child:{label:'儿童房',at:[11.47,3.55],face:118,links:{living:[10.3,4.7]}},
  study:{label:'书房',at:[11.22,12.77],face:72,links:{dining:[10.3,11.9]}},
  kitchen:{label:'厨房',at:[12.4,6.57],face:84,links:{dining:[10.4,6.65]}}
};
const stage=document.querySelector('#stage');
const status=document.querySelector('#status');
const orientation=document.querySelector('#orientation');
const styleButtons={}, roomButtons={};
const query=new URLSearchParams(location.search);
let style=Object.hasOwn(styles,query.get('style'))?query.get('style'):'A';
let room=Object.hasOwn(rooms,query.get('room'))?query.get('room'):'living';
let active, pending, generation=0, orientationRequested=false;
for(const [key,label] of Object.entries(styles))
  styleButtons[key]=addButton('#styles',key+' '+label,()=>switchTo(key,room,true));
for(const [key,data] of Object.entries(rooms))
  roomButtons[key]=addButton('#rooms',data.label,()=>switchTo(style,key,false));

function addButton(nav,label,click){
  const button=document.createElement('button');
  button.textContent=label;
  button.addEventListener('click',click);
  document.querySelector(nav).append(button);
  return button;
}
function remove(layer){
  if(!layer)return;
  layer.viewer.destroy();
  layer.node.remove();
}
function switchTo(nextStyle,nextRoom,preserve){
  const ticket=++generation;
  const look=preserve&&active?[active.viewer.getYaw(),active.viewer.getPitch(),active.viewer.getHfov()]:[rooms[nextRoom].face,-3,93];
  style=nextStyle;
  room=nextRoom;
  history.replaceState(null,'',`?style=${style}&room=${room}`);
  for(const [key,button] of Object.entries(styleButtons))button.setAttribute('aria-pressed',key===style);
  for(const [key,button] of Object.entries(roomButtons))button.setAttribute('aria-pressed',key===room);
  remove(pending);
  pending=null;
  status.textContent='正在加载全景…';
  const base=`../output/panorama/F5_${style}/${room}`;
  mount(base+'_preview.jpg',look,false,ticket,()=>mount(base+'.jpg',look,true,ticket));
}
function mount(url,look,hd,ticket,ready){
  if(ticket!==generation)return;
  const node=document.createElement('div');
  node.className='sphere';
  node.dataset.quality=hd?'hd':'preview';
  node.style.visibility='hidden';
  stage.append(node);
  const options=rooms[room];
  const hotSpots=Object.entries(options.links).map(([key,[x,y]])=>({
    pitch:-7,
    yaw:Math.atan2(x-options.at[0],y-options.at[1])*180/Math.PI,
    type:'info',
    text:rooms[key].label,
    cssClass:'travel',
    createTooltipFunc:(el)=>{
      el.textContent='↗';
      el.title='前往'+rooms[key].label;
      el.setAttribute('role','button');
      el.setAttribute('aria-label',el.title);
      el.tabIndex=0;
      el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();switchTo(style,key,false);}});
    },
    clickHandlerFunc:()=>switchTo(style,key,false)
  }));
  const viewer=window.pannellum.viewer(node,{type:'equirectangular',panorama:url,autoLoad:true,showControls:false,mouseZoom:true,keyboardZoom:true,pitch:look[1],yaw:look[0],hfov:look[2],minHfov:35,maxHfov:113,hotSpots});
  pending={viewer,node};
  viewer.on('load',()=>{
    if(ticket!==generation)return;
    if(hd&&active){
      viewer.lookAt(active.viewer.getPitch(),active.viewer.getYaw(),active.viewer.getHfov(),false);
    }
    remove(active);
    active=pending;
    pending=null;
    active.node.style.visibility='visible';
    status.textContent='';
    orientation.hidden=!viewer.isOrientationSupported();
    if(orientationRequested)viewer.startOrientation();
    ready?.();
  });
  viewer.on('error',()=>{
    if(ticket!==generation)return;
    remove(pending);
    pending=null;
    if(!hd)mount(url.replace('_preview.jpg','.jpg'),look,true,ticket);
    else status.textContent=active?'':'全景加载失败，可点选房间重试';
  });
}
orientation.addEventListener('click',async()=>{
  if(!active||orientation.disabled)return;
  if(orientationRequested){
    active.viewer.stopOrientation();
    orientationRequested=false;
  }else{
    orientation.disabled=true;
    try{
      if(typeof window.DeviceOrientationEvent?.requestPermission==='function'&&
        await window.DeviceOrientationEvent.requestPermission()!=='granted')return;
      orientationRequested=true;
      active.viewer.startOrientation();
    }catch{
      orientationRequested=false;
    }finally{
      orientation.disabled=false;
    }
  }
  orientation.setAttribute('aria-pressed',orientationRequested);
});
switchTo(style,room,false);
