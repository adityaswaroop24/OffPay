import React, {useEffect, useRef, useState} from 'react';
import {Alert, AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {CameraView, useCameraPermissions} from 'expo-camera';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Auth from 'expo-local-authentication';
import Storage from 'expo-sqlite/kv-store';
import QRCode from 'react-native-qrcode-svg';
import Checkout from './Checkout';

const uid = () => Crypto.randomUUID().replaceAll('-', '');
const money = n => '₹' + (n / 100).toLocaleString('en-IN', {minimumFractionDigits: 2});
const short = id => id.slice(0, 8).toUpperCase();
const valid = id => /^[a-f0-9]{32}$/.test(id);
const host = Constants.expoConfig?.hostUri;
const expoIOS = Platform.OS === 'ios' && Constants.executionEnvironment === 'storeClient';

function Button({label, onPress, primary, disabled}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed}) => [s.button, primary && s.primary, (pressed || disabled) && {opacity: 0.5}]}>
    <Text style={[s.action, primary && {color:'white'}]}>{label}</Text>
  </Pressable>;
}

function Wallet() {
  const [data,setData] = useState(() => JSON.parse(Storage.getItemSync('wallet-v1') || 'null'));
  const current = useRef(data);
  const [screen,setScreen] = useState('Home');
  const [to,setTo] = useState('');
  const [amount,setAmount] = useState('');
  const [online,setOnline] = useState(false);
  const [peers,setPeers] = useState([]);
  const [permission,request] = useCameraPermissions();
  const busy = useRef(false);
  const approving = useRef(false);
  const scanning = useRef(false);
  const visible = useRef(false);
  const scroll = useRef(null);

  function save(value) {
    Storage.setItemSync('wallet-v1',JSON.stringify(value));
    current.current = value;
    setData(value);
  }

  async function sync() {
    if (busy.current || !current.current || !host || AppState.currentState !== 'active') return;
    busy.current = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const {key,pending,id} = current.current;
      const response = await fetch('http://' + host + '/offpay-sync', {
        method:'POST', headers:{'Content-Type':'application/json'}, signal:controller.signal,
        body:JSON.stringify({key,pending:pending.slice(0,100),visible:visible.current})
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result.id !== id || !Number.isSafeInteger(result.balance)) throw Error();
      const done = new Set(result.history.map(row => row.ref));
      const remaining = current.current.pending.filter(row => !done.has(row.ref));
      save({key,id,pending:remaining,history:result.history,balance:result.balance});
      setOnline(true);
      setPeers(result.peers);
    } catch {
      setOnline(false);
      setPeers([]);
    } finally {
      clearTimeout(timer);
      busy.current = false;
    }
  }

  useEffect(() => {
    async function start() {
      if (!current.current) {
        const key = uid();
        const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,key);
        if (!current.current) save({key,id:hash.slice(0,32),balance:500000,pending:[],history:[]});
      }
      sync();
    }
    start().catch(() => Alert.alert('Could not open wallet','Check your device storage and reload.'));
    const interval = setInterval(sync,4000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') sync();
    });
    return () => {clearInterval(interval); listener.remove();};
  },[]);

  function go(page) {
    visible.current = page === 'Receive';
    scanning.current = page === 'Scan';
    setScreen(page);
    scroll.current?.scrollTo({y:0,animated:false});
    sync();
  }

  if (!data) return <Text style={s.title}>Opening wallet…</Text>;
  if (screen === 'Checkout') return <View style={{flex:1}}>
    <Button label="‹ Back to wallet" onPress={() => go('Home')}/><Checkout/>
  </View>;

  const available = wallet => wallet.balance - wallet.pending.reduce((sum,row) => sum + row.amount,0);
  const rows = [...data.pending].reverse().concat(data.history);
  const cents = /^\d{1,7}(\.\d{1,2})?$/.test(amount) ? Math.round(Number(amount)*100) : 0;

  function sendTo(id) {
    if (!valid(id) || id === data.id) {
      Alert.alert('Choose another OffPay test wallet');
      return;
    }
    setTo(id);
    setAmount('');
    go('Send');
  }

  async function approve() {
    if (approving.current) return;
    approving.current = true;
    try {
      if (!expoIOS && await Auth.isEnrolledAsync()) {
        const result = await Auth.authenticateAsync({promptMessage:'Approve ' + money(cents) + ' in test money'});
        if (!result.success) return;
      }
      const wallet = current.current;
      if (!valid(to) || to === wallet.id || cents <= 0 || cents > available(wallet)) {
        Alert.alert('Check the wallet ID and available balance');
        return;
      }
      const row = {ref:uid(),sender:wallet.id,to,amount:cents,time:Date.now(),status:'Pending'};
      save({...wallet,pending:[...wallet.pending,row]});
      setTo('');
      setAmount('');
      go('History');
    } catch {
      Alert.alert('Could not approve transfer','Check device authentication and storage.');
    } finally {
      approving.current = false;
    }
  }

  return <ScrollView ref={scroll} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
    <View style={s.row}>
      <Text style={s.brand}>Off<Text style={{color:'#2257DB'}}>Pay</Text></Text>
      <Text style={s.label}>TEST WALLET</Text>
    </View>
    {screen !== 'Home' && <Pressable onPress={() => go('Home')}><Text style={s.link}>‹ Home</Text></Pressable>}
    {screen === 'Home' ? <>
      <View style={s.card}>
        <Text style={s.light}>Available test money</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={s.balance}>{money(available(data))}</Text>
        <Text style={s.light}>{short(data.id)}   ·   {online ? 'Connected' : 'Offline'}   ·   {data.pending.length} pending</Text>
      </View>
      <View style={s.row}>
        <Button primary label="↗  Send" onPress={() => sendNew()}/>
        <Button label="↙  Receive" onPress={() => go('Receive')}/>
      </View>
      <View style={s.row}>
        <Button label="Scan QR" onPress={() => go('Scan')}/>
        <Button label="Nearby" onPress={() => go('Nearby')}/>
      </View>
      <View style={s.row}>
        <Text style={s.title}>Recent activity</Text>
        <Pressable onPress={() => go('History')}><Text style={s.link}>View all</Text></Pressable>
      </View>
    </> : <Text style={s.title}>{screen}</Text>}
    {screen === 'Receive' && <View style={s.panel}>
      <Text style={s.title}>Wallet {short(data.id)}</Text>
      <View style={{alignSelf:'center',padding:10}}><QRCode value={'offpay-test:' + data.id} size={196}/></View>
      <Text selectable style={s.body}>{data.id}</Text>
      <Text style={s.body}>Show this code to the sender. Your wallet is discoverable on the local relay while this screen is open.</Text>
      <Text style={s.action}>{online ? 'Connected' : 'Waiting for relay'} · {money(available(data))}</Text>
    </View>}
    {screen === 'Nearby' && <>
      <Text style={s.body}>Open Receive on a second phone running this project on the same Wi-Fi.</Text>
      {!peers.length && <Text style={s.body}>{online ? 'Looking for wallets…' : 'Waiting for the Mac relay…'}</Text>}
      {peers.map(id => <Button key={id} label={'Send to ' + short(id)} onPress={() => sendTo(id)}/>)}
    </>}
    {screen === 'Scan' && (permission?.granted ?
      <CameraView style={{height:340}} barcodeScannerSettings={{barcodeTypes:['qr']}}
        onBarcodeScanned={({data:code}) => {
          if (!scanning.current) return;
          scanning.current = false;
          go('Home');
          sendTo(code.startsWith('offpay-test:') ? code.slice(12) : '');
        }}/> :
      <Button label="Allow camera access" onPress={() => permission?.canAskAgain === false ? Linking.openSettings() : request()}/>)}
    {screen === 'Send' && <View style={s.panel}>
      <Text style={s.label}>RECIPIENT WALLET ID</Text>
      <TextInput style={s.input} autoCapitalize="none" autoCorrect={false} placeholder="Paste the 32-character ID" value={to} onChangeText={v=>setTo(v.trim().toLowerCase())}/>
      <Button label="Scan wallet QR" onPress={() => go('Scan')}/>
      <Text style={s.label}>AMOUNT IN RUPEES</Text>
      <TextInput style={s.input} keyboardType="decimal-pad" placeholder="0.00" value={amount} onChangeText={v=>setAmount(v.replace(',','.'))}/>
      <Text style={s.body}>Available {money(available(data))}</Text>
      <Button primary label="Review transfer" disabled={!valid(to) || to===data.id || !cents || cents>available(data)} onPress={()=>go('Review')}/>
    </View>}
    {screen === 'Review' && <View style={s.panel}>
      <Text style={s.title}>{money(cents)} to {short(to)}</Text>
      <Text style={s.body}>{to}</Text>
      <Text style={s.body}>Test money is reserved immediately. Both wallets must reach the same Mac relay to complete the transfer.</Text>
      <Button primary label="Confirm test transfer" onPress={approve}/>
      <Button label="Edit" onPress={()=>go('Send')}/>
    </View>}
    {['Home','History'].includes(screen) && <>
      {!rows.length && <Text style={s.body}>No transfers yet. Receive from another phone or try the café checkout below.</Text>}
      {rows.slice(0,screen==='Home'?3:rows.length).map(row=>{
        const sent = row.sender===data.id;
        return <View key={row.ref} style={s.panel}>
          <View style={s.row}>
            <Text style={s.merchant}>{sent?'To ':'From '}{short(sent?row.to:row.sender)}</Text>
            <Text style={s.merchant}>{sent?'−':'+'}{money(row.amount)}</Text>
          </View>
          <Text style={s.body}>{row.status} · {new Date(row.time).toLocaleString()}</Text>
        </View>;
      })}
      {data.pending.length>0 && <Text style={s.body}>Pending amounts are reserved. Sync retries automatically while the app is open.</Text>}
      <Button label="Try the ₹100 café checkout" onPress={()=>go('Checkout')}/>
    </>}
    <Text style={s.body}>Test money only · No real payments</Text>
  </ScrollView>;

  function sendNew() {
    setAmount('');
    setTo('');
    go('Send');
  }
}

export default function App() {
  return <SafeAreaProvider><SafeAreaView style={{flex:1,backgroundColor:'#F2F6FF'}}><Wallet/></SafeAreaView></SafeAreaProvider>;
}

const s = StyleSheet.create({
  page:{padding:20,gap:15,width:'100%',maxWidth:540,alignSelf:'center'},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap'},
  brand:{fontSize:32,fontWeight:'900',color:'#102046',letterSpacing:-1},
  title:{fontSize:23,fontWeight:'800',color:'#102046'},
  label:{fontSize:12,fontWeight:'700',color:'#47618C',letterSpacing:1,marginRight:25},
  card:{backgroundColor:'#102659',padding:24,borderRadius:26,gap:12},
  balance:{color:'white',fontSize:46,fontWeight:'800'},
  light:{color:'#D0E1FF',fontSize:15},
  panel:{padding:18,borderRadius:20,backgroundColor:'white',gap:13},
  button:{padding:16,borderRadius:16,backgroundColor:'#DFE9FF',flexGrow:1},
  primary:{backgroundColor:'#2257DB'},
  action:{textAlign:'center',fontWeight:'700',fontSize:16,color:'#1444AE'},
  link:{paddingVertical:10,fontWeight:'700',fontSize:16,color:'#2257DB'},
  merchant:{fontSize:17,fontWeight:'700',color:'#102046'},
  body:{color:'#495F80',fontSize:15,lineHeight:22},
  input:{borderWidth:1,borderColor:'#C9D6EA',padding:14,borderRadius:12,fontSize:18,color:'#102046'}
});
