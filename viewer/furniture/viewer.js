'use strict';
const styles={A:'燕麦白 × 焦糖',C:'鼠尾草绿 × 胡桃木',D:'陶粉 × 酒红'};
const products={
  sofa:{label:'沙发',name:'In Situ Modular Sofa',brand:'Muuto',url:'https://www.muuto.com/sofa-experience/in-situ/'},
  chair:{label:'单椅',name:'Pacha Lounge Chair',brand:'GUBI',url:'https://gubi.com/en/gb/products/pacha-lounge-chair?variant=10062197'},
  coffee:{label:'茶几',name:'Midst Coffee Table',brand:'Muuto',url:'https://www.muuto.com/product/Midst-Coffee-Table'},
  table:{label:'餐桌',name:'Moon Dining Table, Elliptical',brand:'GUBI',url:'https://gubi.com/en/us/products/moon-dining-table-elliptical?variant=10100601'},
  'dining-chair':{label:'餐椅',name:'Leopold Chair',brand:'Poliform',url:'https://www.poliform.it/en/products/leopold/'}
};
const rooms={
  living:{label:'客厅',at:[6.63,5.32],face:-147,links:{dining:[6.9,7.15]},
    items:{sofa:[4.52,3.10,.75],chair:[7.70,4.33,.67],coffee:[6.10,3.40,.42]}},
  dining:{label:'餐厅',at:[7.60,8.05],face:-148,links:{living:[6.55,4.95]},
    items:{table:[6.73,6.95,.90],'dining-chair':[7.66,7.7,.84]}}
};
const stage=document.querySelector('#stage');
const status=document.querySelector('#status');
const orientation=document.querySelector('#orientation');
const dialog=document.querySelector('#product-dialog');
const productPhoto=document.querySelector('#product-photo');
const query=new URLSearchParams(location.search);
let style=Object.hasOwn(styles,query.get('style'))?query.get('style'):'A';
let room=Object.hasOwn(rooms,query.get('room'))?query.get('room'):'living';
let active,pending,revision=0,orientationRequested=false;
const styleButtons={},roomButtons={};
for(const [key,label] of Object.entries(styles))styleButtons[key]=button('#styles',label,()=>navigate(key,room,true));
for(const [key,data] of Object.entries(rooms))roomButtons[key]=button('#rooms',data.label,()=>navigate(style,key));
function button(group,label,act){
  const b=document.createElement('button');
  b.textContent=label;
  b.addEventListener('click',act);
  document.querySelector(group).append(b);
  return b;
}
function showProduct(key){
  const item=products[key];
  document.querySelector('#product-name').textContent=item.name;
  document.querySelector('#product-brand').textContent=item.brand+' · '+item.label+'实物参考';
  document.querySelector('#product-link').href=item.url;
  productPhoto.alt=item.brand+' '+item.name+' 官方产品图';
  productPhoto.src='products/'+key+'.jpg';
  if(!dialog.open)dialog.showModal();
}
function remove(layer){
  if(layer){layer.viewer.destroy();layer.node.remove();}
}
function navigate(nextStyle,nextRoom,retain=false){
  const ticket=++revision;
  const look=retain&&active?.room===nextRoom
    ?[active.viewer.getYaw(),active.viewer.getPitch(),active.viewer.getHfov()]
    :[rooms[nextRoom].face,-11,100];
  style=nextStyle; room=nextRoom;
  history.replaceState(null,'',`?style=${style}&room=${room}`);
  for(const [key,b] of Object.entries(styleButtons))b.setAttribute('aria-pressed',key===style);
  for(const [key,b] of Object.entries(roomButtons))b.setAttribute('aria-pressed',key===room);
  document.querySelector('#products').replaceChildren();
  for(const key of Object.keys(rooms[room].items))button('#products',products[key].label+'实物图',()=>showProduct(key));
  remove(pending);pending=null;
  status.textContent='正在加载全景…';
  const base=`panoramas/${style}-${room}`;
  mount(base+'-preview.jpg',look,false,ticket);
}
function marker([x,y,z],label,kind,act,origin){
  const dx=x-origin[0], dy=y-origin[1];
  return {
    yaw:Math.atan2(dx,dy)*180/Math.PI,
    pitch:Math.atan2(z-1.5,Math.hypot(dx,dy))*180/Math.PI,
    cssClass:'marker',
    createTooltipFunc(el){
      el.dataset.kind=kind;el.textContent=label;el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label',label);
      el.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();act();}});
    },
    clickHandlerFunc:act
  };
}
function mount(url,look,hd,ticket){
  if(ticket!==revision)return;
  const spot=room;
  const node=document.createElement('div');
  node.className='sphere';node.dataset.quality=hd?'hd':'preview';node.style.visibility='hidden';
  stage.append(node);
  const here=rooms[spot];
  const hotSpots=[
    ...Object.entries(here.items).map(([key,pos])=>marker(pos,products[key].label+'实物', 'product',()=>showProduct(key),here.at)),
    ...Object.entries(here.links).map(([key,pos])=>marker([...pos,1.30],'去'+rooms[key].label+' ↗','room',()=>navigate(style,key),here.at))
  ];
  const viewer=window.pannellum.viewer(node,{type:'equirectangular',panorama:url,autoLoad:true,showControls:false,pitch:look[1],yaw:look[0],hfov:look[2],minHfov:35,maxHfov:116,hotSpots});
  const layer={node,viewer,room:spot,ticket};
  pending=layer;
  viewer.on('load',()=>{
    if(ticket!==revision)return;
    if(hd&&active?.ticket===ticket)viewer.lookAt(active.viewer.getPitch(),active.viewer.getYaw(),active.viewer.getHfov(),false);
    remove(active);active=layer;pending=null;node.style.visibility='visible';
    status.textContent='';
    orientation.hidden=!viewer.isOrientationSupported();
    if(orientationRequested)viewer.startOrientation();
    if(!hd)mount(url.replace('-preview.jpg','.jpg'),look,true,ticket);
  });
  viewer.on('error',()=>{
    if(ticket!==revision)return;
    remove(layer);pending=null;
    if(!hd)mount(url.replace('-preview.jpg','.jpg'),look,true,ticket);
    else status.textContent=active?.ticket===ticket?'':'加载失败，请重新点选房间';
  });
}
orientation.addEventListener('click',async()=>{
  if(!active||orientation.disabled)return;
  if(orientationRequested){
    active.viewer.stopOrientation();orientationRequested=false;
  }else{
    orientation.disabled=true;
    try{
      if(typeof window.DeviceOrientationEvent?.requestPermission==='function'&&await window.DeviceOrientationEvent.requestPermission()!=='granted')return;
      orientationRequested=true;active.viewer.startOrientation();
    }catch{orientationRequested=false;}
    finally{orientation.disabled=false;}
  }
  orientation.setAttribute('aria-pressed',orientationRequested);
});
navigate(style,room);
