import React, { useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const steps = {
  ready: {
    title: 'Ready to pay',
    detail: 'Start the checkout to see what happens if your signal drops.',
    merchant: 'Waiting for payment',
    color: '#2257DB',
    actions: [['Simulate signal drop', 'pending']],
  },
  pending: {
    title: 'Pending sync',
    detail: 'Signal lost. Wait for confirmation before trying again.',
    merchant: 'Keep the order open',
    color: '#975400',
    actions: [['Reconnect and confirm', 'confirmed'], ['Reconnect and fail', 'failed']],
  },
  confirmed: {
    title: 'Payment confirmed',
    detail: 'The connection returned and the sample payment went through.',
    merchant: 'Mark the sample order paid',
    color: '#007254',
    actions: [['Start again', 'ready']],
  },
  failed: {
    title: 'Payment failed',
    detail: 'The connection returned, but the sample payment failed. You can try again.',
    merchant: 'Order still unpaid',
    color: '#B22F42',
    actions: [['Try again', 'ready']],
  },
};

export default function App() {
  const [stage, setStage] = useState('ready');
  const step = steps[stage];
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.screen}>
        <StatusBar barStyle="dark-content" />
        <ScrollView contentContainerStyle={s.page}>
          <View style={s.row}>
            <Text style={s.brand}>Off<Text style={s.blue}>Pay</Text></Text>
            <Text style={s.badge}>SIMULATION</Text>
          </View>
          <View style={s.ticket}>
            <View style={s.bill}>
              <Text style={s.store}>Corner Café</Text>
              <Text style={s.amount}>₹100</Text>
              <Text style={s.item}>2 masala chai  ·  ₹50 each</Text>
            </View>
            <View style={s.details}>
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[s.title, {color: step.color}]}>{step.title}</Text>
              <Text style={s.body}>{step.detail}</Text>
              <View style={s.divider} />
              <Text style={s.label}>SHOPKEEPER VIEW</Text>
              <Text style={s.merchant}>{step.merchant}</Text>
            </View>
          </View>
          <View style={s.actions}>
            {step.actions.map(([label, target], index) => (
              <Pressable key={target} accessibilityRole="button"
                onPress={() => setStage(target)}
                style={({pressed}) => [s.button, index === 1 && s.secondary, pressed && s.pressed]}>
                <Text style={[s.buttonText, index === 1 && s.blue]}>{label}</Text>
              </Pressable>
            ))}
            <Text style={s.note}>Demo only. No real money moves.</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#F1F5FE'},
  page: {flexGrow: 1, padding: 22, alignSelf: 'center', width: '100%', maxWidth: 520},
  row: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  brand: {fontSize: 30, fontWeight: '900', color: '#102046', letterSpacing: -1},
  blue: {color: '#2257DB'},
  badge: {fontSize: 11, fontWeight: '800', letterSpacing: 1, color: '#2257DB', backgroundColor: '#DFE9FF', padding: 9, borderRadius: 12},
  ticket: {marginVertical: 28, backgroundColor: 'white', borderRadius: 26, overflow: 'hidden'},
  bill: {backgroundColor: '#102659', alignItems: 'center', paddingVertical: 32},
  store: {color: 'white', fontWeight: '600', fontSize: 18},
  amount: {color: 'white', fontSize: 62, fontWeight: '800', marginVertical: 6},
  item: {color: '#C0D4FF', fontSize: 15},
  details: {padding: 24},
  title: {fontSize: 24, fontWeight: '800'},
  body: {fontSize: 16, color: '#465572', lineHeight: 24, marginTop: 8},
  divider: {height: 1, backgroundColor: '#DEE6F5', marginVertical: 20},
  label: {fontSize: 11, fontWeight: '700', letterSpacing: 1.3, color: '#536685'},
  merchant: {fontSize: 17, fontWeight: '600', color: '#102046', marginTop: 6},
  actions: {marginTop: 'auto', gap: 12},
  button: {padding: 18, backgroundColor: '#2257DB', borderRadius: 16},
  secondary: {backgroundColor: '#DFE9FF'},
  pressed: {opacity: 0.7},
  buttonText: {color: 'white', fontWeight: '700', fontSize: 17, textAlign: 'center'},
  note: {textAlign: 'center', color: '#526482', fontSize: 14, paddingVertical: 6},
});
