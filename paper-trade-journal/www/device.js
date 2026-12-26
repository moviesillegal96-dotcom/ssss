// Everything that differs between the Android app and a browser: storage, saving a file, fingerprint, reminder, bars.
const cap=globalThis.Capacitor,P=cap?.isNativePlatform?.()?cap.Plugins:null;
export const native=!!P;

// In the app, data lives in Android's own app storage. It is read once at the start and kept in memory.
const mem={};
if(native)for(const key of(await P.Preferences.keys()).keys)mem[key]=(await P.Preferences.get({key})).value;
export const get=k=>native?mem[k]??null:localStorage.getItem(k);
export async function set(k,v){if(native){await P.Preferences.set({key:k,value:v});mem[k]=v}else localStorage.setItem(k,v)}
export async function remove(k){if(native){await P.Preferences.remove({key:k});delete mem[k]}else localStorage.removeItem(k)}

// Android's save screen, or a normal download in a browser. False when the person cancels.
export async function saveFile(name,text){
  if(native)return(await P.SaveFile.save({name,text})).saved;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return true}

export const canFinger=async()=>native&&(await P.BiometricAuthNative.checkBiometry()).isAvailable;
export async function finger(){try{await P.BiometricAuthNative.internalAuthenticate({androidTitle:'Paper Trade Journal',reason:'Open your journal',cancelTitle:'Use PIN',androidConfirmationRequired:false});return true}catch{return false}}

// One reminder a day. time is '20:00', or '' for off. Asks for permission only when ask is true.
export async function remind(time,ask){
  const L=P.LocalNotifications;await L.cancel({notifications:[{id:1}]});if(!time)return true;
  if((await(ask?L.requestPermissions():L.checkPermissions())).display!=='granted')return false;
  const[hour,minute]=time.split(':').map(Number);
  await L.createChannel({id:'evening',name:'Evening reminder',importance:3});
  await L.schedule({notifications:[{id:1,title:'How was today?',body:'Write one sentence in your journal.',channelId:'evening',isExactNotification:false,schedule:{on:{hour,minute,second:0},allowWhileIdle:true}}]});return true}

export const onReminder=f=>native&&P.LocalNotifications.addListener('localNotificationActionPerformed',f);
export const onBack=f=>native&&P.App.addListener('backButton',f);
export const hideApp=()=>P.App.minimizeApp();
// Light icons on a dark bar, or dark icons on a light bar
export const bars=(top,bottom)=>{if(native)for(const[bar,dark]of[['StatusBar',top],['NavigationBar',bottom]])P.SystemBars.setStyle({bar,style:dark?'DARK':'LIGHT'})};
